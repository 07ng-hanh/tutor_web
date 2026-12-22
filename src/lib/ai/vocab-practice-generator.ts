import { randomInt } from "node:crypto";
import { z } from "zod";
import { anonymizeStudentText } from "@/lib/ai/anonymize";
import { runGeminiStructuredOutput } from "@/lib/ai/gemini-client";
import type {
  VocabPair,
  VocabPracticeQuestion,
  VocabPracticeSet,
} from "@/lib/schemas/submission-analysis";

const OPTION_LETTERS = ["A", "B", "C", "D"] as const;
const BATCH_SIZE = 20;
const FALLBACK_DISTRACTORS = [
  "important",
  "different",
  "possible",
  "helpful",
] as const;

const rawVocabQuestionSchema = z.object({
  targetWord: z.string().trim().min(1),
  promptEn: z.string().trim().min(1),
  distractors: z.array(z.string().trim().min(1)).max(6),
  explanationVi: z.string().trim().min(1),
});

const generatedVocabBatchSchema = z.object({
  questions: z.array(rawVocabQuestionSchema),
});

export type RawVocabQuestionOutput = z.infer<typeof rawVocabQuestionSchema>;

export function shuffleArray<T>(items: readonly T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = randomInt(0, i + 1);
    const current = copy[i];
    const swap = copy[j];
    if (current !== undefined && swap !== undefined) {
      copy[i] = swap;
      copy[j] = current;
    }
  }
  return copy;
}

export function dedupeVocabItems(items: VocabPair[]): VocabPair[] {
  const seen = new Set<string>();
  const unique: VocabPair[] = [];

  for (const item of items) {
    const word = item.word.trim();
    if (!word) continue;
    const key = word.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push({
      word,
      meaningVi: item.meaningVi.trim(),
    });
  }

  return unique;
}

function normalizeBlankInPrompt(promptEn: string): string {
  const cleaned = promptEn.trim().replace(/_{2,}/g, "______");
  if (cleaned.includes("______")) {
    return cleaned;
  }
  return `${cleaned.replace(/[.!?]\s*$/, "")} ______ .`.replace(/\s+\./g, ".");
}

function pickFourOptionWords({
  targetWord,
  rawDistractors,
  uniqueItems,
}: {
  targetWord: string;
  rawDistractors: string[];
  uniqueItems: VocabPair[];
}): string[] {
  const targetKey = targetWord.toLowerCase();
  const canonicalMap = new Map<string, string>();
  for (const item of uniqueItems) {
    canonicalMap.set(item.word.toLowerCase(), item.word);
  }

  const chosen: string[] = [targetWord];
  const chosenKeys = new Set<string>([targetKey]);

  const tryAdd = (candidate: string) => {
    const trimmed = candidate.trim();
    const key = trimmed.toLowerCase();
    if (!trimmed || chosenKeys.has(key) || chosen.length >= 4) return;
    chosen.push(trimmed);
    chosenKeys.add(key);
  };

  if (uniqueItems.length >= 4) {
    for (const rawDist of rawDistractors) {
      const canonical = canonicalMap.get(rawDist.trim().toLowerCase());
      if (canonical) {
        tryAdd(canonical);
      }
    }

    if (chosen.length < 4) {
      const otherWords = uniqueItems
        .map((item) => item.word)
        .filter((word) => word.toLowerCase() !== targetKey);
      for (const word of shuffleArray(otherWords)) {
        tryAdd(word);
        if (chosen.length >= 4) break;
      }
    }
  } else {
    for (const item of shuffleArray(uniqueItems)) {
      tryAdd(item.word);
    }
    for (const rawDist of rawDistractors) {
      tryAdd(rawDist);
    }
    for (const fallback of FALLBACK_DISTRACTORS) {
      tryAdd(fallback);
    }
  }

  return shuffleArray(chosen).slice(0, 4);
}

/**
 * Chuẩn hóa, gắn đáp án A/B/C/D, bảo đảm 100% từ trong list đều có đúng 1 câu,
 * ép 4 đáp án đều lấy từ list (khi list >= 4 từ), và xáo trộn toàn bộ thứ tự câu.
 */
export function buildNormalizedVocabQuestions({
  uniqueItems,
  rawOutputs,
  studentName,
  studentCode,
}: {
  uniqueItems: VocabPair[];
  rawOutputs: RawVocabQuestionOutput[];
  studentName: string;
  studentCode: string;
}): VocabPracticeQuestion[] {
  const byWord = new Map<string, RawVocabQuestionOutput>();
  for (const row of rawOutputs) {
    const key = row.targetWord.trim().toLowerCase();
    if (key && !byWord.has(key)) {
      byWord.set(key, row);
    }
  }

  const built: VocabPracticeQuestion[] = [];

  for (const item of uniqueItems) {
    const match = byWord.get(item.word.toLowerCase());
    if (!match) continue;

    const optionWords = pickFourOptionWords({
      targetWord: item.word,
      rawDistractors: match.distractors,
      uniqueItems,
    });

    const formattedOptions = optionWords.map(
      (word, idx) => `${OPTION_LETTERS[idx] ?? "A"}. ${word}`
    );

    const correctIndex = optionWords.findIndex(
      (word) => word.toLowerCase() === item.word.toLowerCase()
    );
    const safeCorrectIndex = correctIndex >= 0 ? correctIndex : 0;
    const answerLetter = OPTION_LETTERS[safeCorrectIndex] ?? "A";
    const answerText = `${answerLetter}. ${item.word}`;

    built.push({
      number: 1,
      targetWord: item.word,
      promptEn: anonymizeStudentText(
        normalizeBlankInPrompt(match.promptEn),
        studentName,
        studentCode
      ),
      options: formattedOptions,
      answerEn: anonymizeStudentText(answerText, studentName, studentCode),
      explanationVi: anonymizeStudentText(
        match.explanationVi,
        studentName,
        studentCode
      ),
    });
  }

  return shuffleArray(built).map((question, idx) => ({
    ...question,
    number: idx + 1,
  }));
}

async function requestVocabBatch({
  targetBatch,
  fullWordBank,
  studentCode,
}: {
  targetBatch: VocabPair[];
  fullWordBank: VocabPair[];
  studentCode: string;
}): Promise<{ questions: RawVocabQuestionOutput[]; modelUsed: string }> {
  const listHasAtLeastFour = fullWordBank.length >= 4;

  const instructions = [
    `Bạn là gia sư tiếng Anh (mã học sinh: ${studentCode}, trình độ A2+/B1 Preliminary).`,
    "Nhiệm vụ: Tạo câu hỏi trắc nghiệm điền vào chỗ trống trình độ A2+/B1 cho TẤT CẢ các từ/cụm từ trong danh sách mục tiêu (`targetBatch`).",
    "",
    "QUY TẮC BẮT BUỘC:",
    `1. Tạo ĐÚNG ${targetBatch.length} mục trong \`questions\`, mỗi từ/cụm từ trong danh sách mục tiêu đúng 1 câu; giữ NGUYÊN VĂN chính tả \`targetWord\` đúng như danh sách.`,
    "2. Mỗi `promptEn` là 1 câu tiếng Anh tự nhiên trình độ A2+/B1 có ĐÚNG 1 chỗ trống viết bằng `______`.",
    "   - TUYỆT ĐỐI KHÔNG xuất hiện `targetWord` ở bất kỳ chỗ nào khác trong `promptEn`.",
    "   - Ngữ cảnh của câu phải đủ rõ ràng để CHỈ `targetWord` phù hợp nhất về nghĩa (không mơ hồ với các đáp án nhiễu).",
    listHasAtLeastFour
      ? "3. `distractors`: chọn ĐÚNG 3 từ/cụm từ KHÁC NHAU lấy CHÍNH XÁC TỪ danh sách toàn bộ từ vựng (`WORD BANK`) đã cung cấp (ưu tiên cùng loại từ nếu có; không trùng `targetWord`; tuyệt đối không bịa từ ngoài danh sách)."
      : "3. `distractors`: ưu tiên lấy tất cả các từ còn lại trong `WORD BANK` trước, phần còn thiếu mới bổ sung từ tiếng Anh A2+/B1 phù hợp để đủ 3 đáp án nhiễu khác nhau (không trùng `targetWord`).",
    "4. `explanationVi`: giải thích ngắn gọn bằng tiếng Việt có dấu đầy đủ chuẩn Unicode UTF-8 nghĩa của `targetWord` và vì sao nó phù hợp ngữ cảnh câu (viết câu đầy đủ, tuyệt đối không cắt bằng dấu `...` hoặc `…`, không dùng nhãn trong ngoặc vuông `[...]`, tuyệt đối cấm viết tiếng Việt không dấu).",
  ].join("\n");

  const wordBankText = fullWordBank
    .map((item, idx) => `${idx + 1}. ${item.word} — ${item.meaningVi || "(không ghi nghĩa)"}`)
    .join("\n");

  const targetListText = targetBatch
    .map((item, idx) => `${idx + 1}. ${item.word} — ${item.meaningVi || "(không ghi nghĩa)"}`)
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
              `=== WORD BANK (TOÀN BỘ ${fullWordBank.length} TỪ TRONG BÀI) ===`,
              wordBankText,
              "",
              `=== TARGET WORDS (CẦN TẠO ĐÚNG ${targetBatch.length} CÂU HỎI) ===`,
              targetListText,
              "",
              `Hãy trả về đúng ${targetBatch.length} câu hỏi theo schema JSON, mỗi targetWord 1 câu duy nhất.`,
            ].join("\n"),
          },
        ],
      },
    ],
    schema: generatedVocabBatchSchema,
  });

  return { questions: output.questions, modelUsed };
}

/**
 * Sinh bộ bài tập trắc nghiệm A2+/B1 cho TOÀN BỘ từ vựng đã lưu (mỗi từ 1 câu,
 * 4 đáp án chọn từ list, xáo trộn cả đáp án lẫn thứ tự câu).
 */
export async function generateVocabPracticeFromItems({
  studentCode,
  studentName,
  items,
}: {
  studentCode: string;
  studentName: string;
  items: VocabPair[];
}): Promise<{ practiceSet: VocabPracticeSet; modelUsed: string }> {
  const uniqueItems = dedupeVocabItems(items);
  if (uniqueItems.length === 0) {
    throw new Error(
      "Danh sách Từ vựng đang trống, chưa thể tạo 2 file PDF bài tập."
    );
  }

  const allRaw: RawVocabQuestionOutput[] = [];
  let lastModelUsed = "";

  for (let start = 0; start < uniqueItems.length; start += BATCH_SIZE) {
    const batch = uniqueItems.slice(start, start + BATCH_SIZE);
    const res = await requestVocabBatch({
      targetBatch: batch,
      fullWordBank: uniqueItems,
      studentCode,
    });
    allRaw.push(...res.questions);
    lastModelUsed = res.modelUsed;
  }

  const coveredKeys = new Set(
    allRaw.map((row) => row.targetWord.trim().toLowerCase())
  );
  const missingItems = uniqueItems.filter(
    (item) => !coveredKeys.has(item.word.toLowerCase())
  );

  if (missingItems.length > 0) {
    const retryRes = await requestVocabBatch({
      targetBatch: missingItems,
      fullWordBank: uniqueItems,
      studentCode,
    });
    allRaw.push(...retryRes.questions);
    lastModelUsed = retryRes.modelUsed;
  }

  const questions = buildNormalizedVocabQuestions({
    uniqueItems,
    rawOutputs: allRaw,
    studentName,
    studentCode,
  });

  if (questions.length === 0) {
    throw new Error(
      "AI chưa tạo được câu hỏi hợp lệ từ danh sách Từ vựng. Vui lòng thử lại."
    );
  }

  return {
    practiceSet: {
      questions,
      generatedAt: new Date().toISOString(),
    },
    modelUsed: lastModelUsed,
  };
}
