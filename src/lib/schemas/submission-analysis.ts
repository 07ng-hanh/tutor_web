import { z } from "zod";

export const vocabPairSchema = z.object({
  word: z.string().trim().min(1),
  meaningVi: z.string().trim().min(1),
});

export type VocabPair = z.infer<typeof vocabPairSchema>;

export const grammarPairSchema = z.object({
  phrase: z.string().trim().min(1),
  meaningVi: z.string().trim().min(1),
});

export type GrammarPair = z.infer<typeof grammarPairSchema>;

export const writeCriterionResultSchema = z.object({
  id: z.enum([
    "content",
    "communicative_achievement",
    "organisation",
    "language",
  ]),
  score: z.number().int().min(0).max(5).nullable(),
  band_matched: z.string(),
  reason_vi: z.string(),
  strengths: z.array(
    z.object({
      quote: z.string(),
      note_vi: z.string(),
    })
  ),
  weaknesses: z.array(
    z.object({
      quote: z.string(),
      issue_type: z.string(),
      impact: z.enum([
        "impedes_meaning",
        "noticeable_meaning_clear",
        "minor_slip",
      ]),
      explanation_vi: z.string(),
      suggested_fix_en: z.string(),
    })
  ),
});

export type WriteCriterionResult = z.infer<typeof writeCriterionResultSchema>;

export const writingErrorCategorySchema = z.enum([
  "grammar",
  "vocabulary",
  "meaning",
  "spelling",
  "cohesion",
  "content",
]);

export type WritingErrorCategory = z.infer<typeof writingErrorCategorySchema>;

export const writingAnnotationScopeSchema = z.enum([
  "word",
  "phrase",
  "sentence",
  "paragraph",
]);

export type WritingAnnotationScope = z.infer<typeof writingAnnotationScopeSchema>;

export const writingAnnotationSchema = z.object({
  quote: z.string().trim().min(1),
  category: writingErrorCategorySchema,
  scope: writingAnnotationScopeSchema,
  severity: z.enum([
    "impedes_meaning",
    "noticeable_meaning_clear",
    "minor_slip",
  ]),
  short_label_vi: z.string().trim().min(1),
  explanation_vi: z.string().trim().min(1),
  correction_en: z.string().trim().min(1),
});

export type WritingAnnotation = z.infer<typeof writingAnnotationSchema>;

export const writingImprovementPointSchema = z.object({
  title_vi: z.string().trim().min(1),
  detail_vi: z.string().trim().min(1),
  action_tip_vi: z.string().trim().min(1),
});

export type WritingImprovementPoint = z.infer<
  typeof writingImprovementPointSchema
>;

export const b1WriteGradingSchema = z.object({
  skill: z.enum(["Write"]),
  level: z.enum(["B1 Prelim"]),
  part: z.number().int().min(1).max(2),
  task_type: z.enum(["email", "article", "story"]),
  word_count: z.number().int().nonnegative(),
  flags: z.array(z.string()),
  content_points_check: z.array(
    z.object({
      point: z.string(),
      status: z.enum(["covered", "partial", "missing"]),
      evidence_quote: z.string().nullable(),
    })
  ),
  criteria: z.array(writeCriterionResultSchema).min(4).max(4),
  linking_devices: z.object({
    used_correctly: z.array(z.string()),
    used_incorrectly: z.array(
      z.object({
        quote: z.string(),
        problem_vi: z.string(),
      })
    ),
    missing_types_vi: z.array(z.string()),
  }),
  total_score: z.number().int().min(0).max(20).nullable(),
  average_band: z.number().nullable(),
  indicative_level: z.string(),
  top_3_priorities_vi: z.array(z.string()).max(3),
  annotations: z.array(writingAnnotationSchema).optional(),
  main_improvements_vi: z.array(writingImprovementPointSchema).optional(),
});

export type B1WriteGrading = z.infer<typeof b1WriteGradingSchema>;

export const b1WriteGradingAiOutputSchema = b1WriteGradingSchema.extend({
  annotations: z.array(writingAnnotationSchema),
  main_improvements_vi: z.array(writingImprovementPointSchema).min(1).max(4),
});

export type B1WriteGradingAiOutput = z.infer<
  typeof b1WriteGradingAiOutputSchema
>;

export const MAX_WRITING_TASKS_PER_SESSION = 3;

export const extractedWritingTaskSchema = z.object({
  pageNumbers: z.array(z.number().int().min(1)),
  taskPrompt: z.string().trim(),
  part: z.number().int().min(1).max(2),
  taskType: z.enum(["email", "article", "story"]),
  ocrText: z.string().trim(),
});

export type ExtractedWritingTask = z.infer<typeof extractedWritingTaskSchema>;

export const fullSubmissionExtractionSchema = z.object({
  vocabulary: z.object({
    found: z.boolean(),
    pageNumbers: z.array(z.number().int().min(1)),
    items: z.array(vocabPairSchema),
    summaryVi: z.string().trim(),
  }),
  grammar: z.object({
    found: z.boolean(),
    pageNumbers: z.array(z.number().int().min(1)),
    items: z.array(grammarPairSchema),
    summaryVi: z.string().trim(),
  }),
  writingTasks: z.array(extractedWritingTaskSchema).max(MAX_WRITING_TASKS_PER_SESSION),
});

export type FullSubmissionExtraction = z.infer<
  typeof fullSubmissionExtractionSchema
>;

export const vocabPracticeQuestionSchema = z.object({
  number: z.number().int().min(1),
  targetWord: z.string().trim().min(1),
  promptEn: z.string().trim().min(1),
  options: z.array(z.string().trim().min(1)).length(4),
  answerEn: z.string().trim().min(1),
  explanationVi: z.string().trim().min(1),
});

export type VocabPracticeQuestion = z.infer<
  typeof vocabPracticeQuestionSchema
>;

export const vocabPracticeSetSchema = z.object({
  questions: z.array(vocabPracticeQuestionSchema),
  generatedAt: z.string().optional(),
});

export type VocabPracticeSet = z.infer<typeof vocabPracticeSetSchema>;

export const vocabSectionAnalysisSchema = z.object({
  found: z.boolean(),
  items: z.array(vocabPairSchema),
  summaryVi: z.string(),
  practiceSet: vocabPracticeSetSchema.nullable().optional(),
});

export type VocabSectionAnalysis = z.infer<typeof vocabSectionAnalysisSchema>;

export const grammarStructureRuleSchema = z.object({
  ruleTitleEn: z.string().trim().min(1),
  correctFormula: z.string().trim().min(1),
  explanationVi: z.string().trim().min(1),
  exampleEn: z.string().trim().min(1),
});

export type GrammarStructureRule = z.infer<typeof grammarStructureRuleSchema>;

export const grammarPracticeQuestionSchema = z.object({
  number: z.number().int().min(1),
  exerciseType: z.enum([
    "fill_in_the_blank",
    "multiple_choice",
    "error_correction",
    "sentence_rewrite",
  ]),
  promptEn: z.string().trim().min(1),
  options: z.array(z.string().trim()),
  answerEn: z.string().trim().min(1),
  explanationVi: z.string().trim().min(1),
});

export type GrammarPracticeQuestion = z.infer<
  typeof grammarPracticeQuestionSchema
>;

export const grammarPracticeSetSchema = z.object({
  structures: z.array(grammarStructureRuleSchema),
  questions: z.array(grammarPracticeQuestionSchema),
  sourceWritingSubmissionId: z.string().optional(),
  generatedAt: z.string().optional(),
});

export type GrammarPracticeSet = z.infer<typeof grammarPracticeSetSchema>;

export const grammarSectionAnalysisSchema = z.object({
  found: z.boolean(),
  items: z.array(grammarPairSchema),
  summaryVi: z.string(),
  practiceSet: grammarPracticeSetSchema.nullable().optional(),
});

export type GrammarSectionAnalysis = z.infer<
  typeof grammarSectionAnalysisSchema
>;

export const writingSectionAnalysisSchema = z.object({
  found: z.boolean(),
  taskPrompt: z.string(),
  part: z.number().int().min(1).max(2),
  taskType: z.enum(["email", "article", "story"]),
  grading: b1WriteGradingSchema.nullable(),
});

export type WritingSectionAnalysis = z.infer<
  typeof writingSectionAnalysisSchema
>;

export const writingPromptOcrSchema = z.object({
  taskPrompt: z.string().trim(),
  part: z.number().int().min(1).max(2).nullable(),
  taskType: z.enum(["email", "article", "story"]).nullable(),
});

export type WritingPromptOcr = z.infer<typeof writingPromptOcrSchema>;

export const writingWorkOcrSchema = z.object({
  ocrText: z.string().trim(),
});

export type WritingWorkOcr = z.infer<typeof writingWorkOcrSchema>;

export const createWritingTaskSchema = z.object({
  studentId: z.string().uuid(),
  sessionId: z.string().uuid(),
  title: z.string().trim().max(200).optional(),
  part: z.number().int().min(1).max(2).default(1),
  taskType: z.enum(["email", "article", "story"]).default("email"),
});

export const updateSubmissionFeedbackSchema = z.object({
  submissionId: z.string().uuid(),
  studentId: z.string().uuid(),
  sessionId: z.string().uuid(),
  teacherFeedback: z.string().trim().max(8000),
  ocrText: z.string().trim().max(20000).optional(),
  taskPrompt: z.string().trim().max(20000).optional(),
  part: z.number().int().min(1).max(2).optional(),
  taskType: z.enum(["email", "article", "story"]).optional(),
});

export const regradeWritingSubmissionSchema = z.object({
  submissionId: z.string().uuid(),
  studentId: z.string().uuid(),
  sessionId: z.string().uuid(),
  ocrText: z
    .string()
    .trim()
    .min(5, "Nội dung OCR bài viết Writing cần ít nhất 5 ký tự để chấm.")
    .max(20000),
  taskPrompt: z.string().trim().max(20000).default(""),
  part: z.number().int().min(1).max(2).default(1),
  taskType: z.enum(["email", "article", "story"]).default("email"),
});

export const reanalyzeSubmissionSchema = z.object({
  submissionId: z.string().uuid(),
  studentId: z.string().uuid(),
  sessionId: z.string().uuid(),
});

export const editablePairRowSchema = z.object({
  term: z.string().trim().min(1, "Từ/cụm từ tiếng Anh không được để trống.").max(300),
  meaningVi: z.string().trim().max(500),
});

export const updateSubmissionPairsSchema = z.object({
  submissionId: z.string().uuid(),
  studentId: z.string().uuid(),
  sessionId: z.string().uuid(),
  items: z.array(editablePairRowSchema).max(300),
});

function sanitizePairField(text: string): string {
  return text
    .replace(/\r?\n+/g, " ")
    .replace(/\s*;\s*/g, " / ")
    .replace(/\s*,\s*/g, " - ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Tạo chuỗi đúng định dạng: `Word1,Definition1;Word2,Definition2;Word3,Definition3`
 */
export function formatSemicolonPairs(
  pairs: Array<{ term: string; meaning: string }>
): string {
  return pairs
    .map((p) => {
      const term = sanitizePairField(p.term);
      const meaning = sanitizePairField(p.meaning);
      return term && meaning ? `${term},${meaning}` : "";
    })
    .filter((entry) => entry.length > 0)
    .join(";");
}

export function buildDefaultVocabComment(
  items: VocabPair[],
  summaryVi: string
): string {
  if (items.length === 0) {
    return (
      summaryVi ||
      "Không phát hiện từ nào được khoanh tròn hoặc gạch chân trong file."
    );
  }
  const preview = items
    .slice(0, 5)
    .map((i) => `${i.word} (${i.meaningVi})`)
    .join("; ");
  const extra = items.length > 5 ? ` … (+${items.length - 5} từ)` : "";
  return summaryVi
    ? `${items.length} từ/cụm từ: ${preview}${extra}. ${summaryVi}`
    : `Trích được ${items.length} từ/cụm từ: ${preview}${extra}.`;
}

export function buildDefaultGrammarComment(
  items: GrammarPair[],
  summaryVi: string
): string {
  if (items.length === 0) {
    return summaryVi || "Không phát hiện bài tập ngữ pháp hoặc lỗi ngữ pháp gạch chân trong file.";
  }
  const preview = items
    .slice(0, 4)
    .map((i) => `${i.phrase} (${i.meaningVi})`)
    .join("; ");
  const extra = items.length > 4 ? ` … (+${items.length - 4} mục)` : "";
  return summaryVi
    ? `${items.length} điểm/lỗi ngữ pháp: ${preview}${extra}. ${summaryVi}`
    : `Trích được ${items.length} điểm/lỗi ngữ pháp: ${preview}${extra}.`;
}

export function buildDefaultWritingComment(grading: B1WriteGrading): string {
  const fromPriorities = grading.top_3_priorities_vi
    .map((item) => item.trim())
    .filter((item) => item.length > 0);

  const items =
    fromPriorities.length > 0
      ? fromPriorities
      : (grading.main_improvements_vi ?? [])
          .map((item) => item.action_tip_vi.trim() || item.title_vi.trim())
          .filter((item) => item.length > 0);

  if (items.length === 0) {
    return "• Tiếp tục rà soát lại chính tả, ngữ pháp và dấu câu trước khi nộp bài.";
  }

  return items.map((item) => `• ${item.replace(/^[•\-*\s]+/, "")}`).join("\n");
}
