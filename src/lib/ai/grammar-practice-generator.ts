import { z } from "zod";
import { anonymizeStudentText } from "@/lib/ai/anonymize";
import { runGeminiStructuredOutput } from "@/lib/ai/gemini-client";
import {
  grammarPracticeQuestionSchema,
  grammarStructureRuleSchema,
  type B1WriteGrading,
  type GrammarPair,
  type GrammarPracticeSet,
} from "@/lib/schemas/submission-analysis";

export interface WritingGrammarErrorInput {
  quote: string;
  issueType: string;
  explanationVi: string;
  suggestedFixEn: string;
  impact: "impedes_meaning" | "noticeable_meaning_clear" | "minor_slip";
}

const GRAMMAR_ERROR_TOKENS = [
  "tense_error",
  "subject_verb_agreement",
  "missing_verb_or_copula",
  "article_error",
  "preposition_error",
  "word_order",
  "plural_or_countable_error",
  "pronoun_error",
  "modal_verb_error",
  "verb_pattern_error",
  "comparative_superlative_error",
  "conditional_or_clause_error",
  "run_on_or_fragment",
  "wrong_word_form",
  "grammar",
] as const;

const PURE_VOCAB_TOKENS = [
  "wrong_word_choice",
  "collocation_error",
  "spelling_error",
  "register_mismatch",
  "repetition",
  "vague_word",
  "l1_transfer",
] as const;

const IMPACT_RANK: Record<string, number> = {
  impedes_meaning: 0,
  noticeable_meaning_clear: 1,
  minor_slip: 2,
};

const generatedGrammarPayloadSchema = z.object({
  structures: z.array(grammarStructureRuleSchema),
  questions: z.array(grammarPracticeQuestionSchema),
});

function isGrammarWeakness(criterionId: string, issueType: string): boolean {
  const normalized = issueType.toLowerCase().trim();
  if (GRAMMAR_ERROR_TOKENS.some((token) => normalized.includes(token))) {
    return true;
  }
  if (criterionId === "language") {
    return !PURE_VOCAB_TOKENS.some((token) => normalized.includes(token));
  }
  return false;
}

export function extractGrammarErrorsFromWritingGrading(
  grading: B1WriteGrading
): WritingGrammarErrorInput[] {
  const results: WritingGrammarErrorInput[] = [];
  const seen = new Set<string>();

  for (const criterion of grading.criteria) {
    for (const weakness of criterion.weaknesses) {
      if (!isGrammarWeakness(criterion.id, weakness.issue_type)) continue;
      const quote = weakness.quote.trim();
      const fix = weakness.suggested_fix_en.trim();
      if (!quote || !fix) continue;

      const key = quote.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);

      results.push({
        quote,
        issueType: weakness.issue_type.trim(),
        explanationVi: weakness.explanation_vi.trim(),
        suggestedFixEn: fix,
        impact: weakness.impact,
      });
    }
  }

  for (const annotation of grading.annotations ?? []) {
    if (annotation.category !== "grammar") continue;
    const quote = annotation.quote.trim();
    const fix = annotation.correction_en.trim();
    if (!quote || !fix) continue;

    const key = quote.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);

    results.push({
      quote,
      issueType: annotation.short_label_vi.trim() || "grammar_error",
      explanationVi: annotation.explanation_vi.trim(),
      suggestedFixEn: fix,
      impact: annotation.severity,
    });
  }

  results.sort(
    (a, b) => (IMPACT_RANK[a.impact] ?? 2) - (IMPACT_RANK[b.impact] ?? 2)
  );

  return results.slice(0, 8);
}

/**
 * Gộp lỗi ngữ pháp từ nhiều đề Writing (tối đa 3 đề trong 1 buổi học) thành 1 danh sách duy nhất.
 * Khử trùng theo câu trích dẫn (không phân biệt hoa/thường) và lấy vòng tròn (round-robin)
 * giữa các đề theo mức độ ảnh hưởng để đảm bảo đề 2/3 không bị đề 1 chiếm hết chỗ.
 */
export function extractGrammarErrorsFromMultipleWritingGradings(
  gradings: B1WriteGrading[],
  maxErrors = 10
): WritingGrammarErrorInput[] {
  if (gradings.length === 0) return [];
  if (gradings.length === 1) {
    const single = gradings[0];
    return single ? extractGrammarErrorsFromWritingGrading(single).slice(0, maxErrors) : [];
  }

  const perTaskLists = gradings.map((g) => extractGrammarErrorsFromWritingGrading(g));
  const merged: WritingGrammarErrorInput[] = [];
  const seen = new Set<string>();
  const maxLen = Math.max(...perTaskLists.map((list) => list.length));

  for (let round = 0; round < maxLen && merged.length < maxErrors; round += 1) {
    for (const list of perTaskLists) {
      const candidate = list[round];
      if (!candidate) continue;
      const key = candidate.quote.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      merged.push(candidate);
      if (merged.length >= maxErrors) break;
    }
  }

  merged.sort(
    (a, b) => (IMPACT_RANK[a.impact] ?? 2) - (IMPACT_RANK[b.impact] ?? 2)
  );

  return merged;
}

export function buildGrammarPairsFromWritingErrors(
  errors: WritingGrammarErrorInput[]
): GrammarPair[] {
  return errors.map((err) => ({
    phrase: `${err.quote} -> ${err.suggestedFixEn}`,
    meaningVi: err.explanationVi,
  }));
}

export function buildWritingErrorsFromGrammarPairs(
  items: GrammarPair[]
): WritingGrammarErrorInput[] {
  return items
    .map((item) => {
      const phrase = item.phrase.trim();
      const arrowParts = phrase.split(/\s*(?:->|→)\s*/);
      const quote = (arrowParts[0] ?? phrase).trim();
      const suggestedFixEn = (arrowParts[1] ?? phrase).trim();
      return {
        quote,
        issueType: "grammar_error",
        explanationVi: item.meaningVi.trim(),
        suggestedFixEn,
        impact: "noticeable_meaning_clear" as const,
      };
    })
    .filter((item) => item.quote.length > 0 && item.explanationVi.length > 0)
    .slice(0, 8);
}

export async function generateGrammarPracticeFromWritingErrors({
  studentCode,
  studentName,
  indicativeLevel,
  grammarErrors,
}: {
  studentCode: string;
  studentName: string;
  indicativeLevel: string;
  grammarErrors: WritingGrammarErrorInput[];
}): Promise<{ practiceSet: GrammarPracticeSet; modelUsed: string }> {
  const safeErrors = grammarErrors.map((err, idx) => ({
    index: idx + 1,
    issueType: err.issueType,
    wrongQuote: anonymizeStudentText(err.quote, studentName, studentCode),
    suggestedFix: anonymizeStudentText(
      err.suggestedFixEn,
      studentName,
      studentCode
    ),
    explanationVi: anonymizeStudentText(
      err.explanationVi,
      studentName,
      studentCode
    ),
  }));

  const expectedQuestionCount = safeErrors.length * 3;

  const instructions = [
    `Bạn là gia sư tiếng Anh (mã học sinh: ${studentCode}, trình độ ước lượng: ${indicativeLevel}).`,
    "Nhiệm vụ: từ danh sách lỗi ngữ pháp trích ra trong bài Writing của học sinh, hãy tạo bộ tài liệu luyện ngữ pháp gồm 2 phần:",
    "",
    "1) `structures`: Liệt kê ĐẦY ĐỦ các cấu trúc ngữ pháp ĐÚNG tương ứng với từng nhóm lỗi sai học sinh đã mắc.",
    "   - Mỗi cấu trúc gồm:",
    "     + `ruleTitleEn`: tên chủ điểm ngữ pháp bằng tiếng Anh ngắn gọn (VD: 'Past Simple for completed past actions', 'Subject-Verb Agreement (3rd person singular)', 'Prepositions of Time (in / on / at)').",
    "     + `correctFormula`: công thức chuẩn rõ ràng (VD: 'S + V2/V-ed (did + not + V-inf)').",
    "     + `explanationVi`: giải thích cách dùng ngắn gọn, dễ hiểu bằng tiếng Việt (câu đầy đủ, không dùng ngoặc vuông `[...]` và không cắt dấu `...`).",
    "     + `exampleEn`: 1 câu ví dụ tiếng Anh hoàn chỉnh minh họa cấu trúc đúng.",
    "",
    `2) \`questions\`: Tạo ĐÚNG 3 câu bài tập thực hành cho MỖI lỗi sai (tổng cộng đúng ${expectedQuestionCount} câu cho ${safeErrors.length} lỗi).`,
    "   - Ưu tiên dạng `fill_in_the_blank` (điền từ/chia động từ trong ngoặc, chỗ trống viết rõ bằng `______`, ví dụ `Yesterday, she ______ (go) to school by bus.`) và `multiple_choice` (chọn đáp án A/B/C/D với `options: [\"A. ...\", \"B. ...\", \"C. ...\", \"D. ...\"]`). Cũng có thể dùng `error_correction` hoặc `sentence_rewrite` nếu phù hợp hơn cho lỗi trật tự từ/câu dính liền.",
    "   - Với các dạng KHÔNG phải `multiple_choice`, để `options: []`.",
    "   - Trong `promptEn`: CHỈ viết câu hỏi sạch (và từ gợi ý trong ngoặc nếu là điền từ), KHÔNG ghi đáp án vào đề bài.",
    "   - `answerEn`: ghi chính xác đáp án ngắn gọn (VD: `went`, `B. plays`, hoặc câu viết lại đúng) để đặt vào file PDF Đáp án riêng.",
    "   - `explanationVi`: giải thích ngắn gọn vì sao chọn đáp án đó bằng tiếng Việt có dấu đầy đủ chuẩn Unicode UTF-8 (viết câu đầy đủ, không cắt `...`, không dùng `[...]`, tuyệt đối cấm viết tiếng Việt không dấu).",
  ].join("\n");

  const errorListText = safeErrors
    .map(
      (e) =>
        `${e.index}. Loại lỗi: ${e.issueType} | Học sinh viết: "${e.wrongQuote}" | Sửa đúng: "${e.suggestedFix}" | Ghi chú: ${e.explanationVi}`
    )
    .join("\n");

  const { output, modelUsed } = await runGeminiStructuredOutput({
    instructions,
    messages: [
      {
        role: "user",
        content: [
          {
            type: "text",
            text: [
              `Học sinh có ${safeErrors.length} lỗi ngữ pháp sau trong bài Writing:`,
              errorListText,
              "",
              `Hãy sinh ${safeErrors.length * 3} câu bài tập (mỗi lỗi 3 câu) kèm bảng cấu trúc đúng ở đầu và đáp án riêng.`,
            ].join("\n"),
          },
        ],
      },
    ],
    schema: generatedGrammarPayloadSchema,
  });

  const normalizedQuestions = output.questions.map((q, idx) => ({
    ...q,
    number: idx + 1,
    options:
      q.exerciseType === "multiple_choice" ? q.options : [],
    promptEn: anonymizeStudentText(q.promptEn, studentName, studentCode),
    answerEn: anonymizeStudentText(q.answerEn, studentName, studentCode),
    explanationVi: anonymizeStudentText(
      q.explanationVi,
      studentName,
      studentCode
    ),
  }));

  const normalizedStructures = output.structures.map((s) => ({
    ...s,
    explanationVi: anonymizeStudentText(
      s.explanationVi,
      studentName,
      studentCode
    ),
    exampleEn: anonymizeStudentText(s.exampleEn, studentName, studentCode),
  }));

  return {
    practiceSet: {
      structures: normalizedStructures,
      questions: normalizedQuestions,
      generatedAt: new Date().toISOString(),
    },
    modelUsed,
  };
}
