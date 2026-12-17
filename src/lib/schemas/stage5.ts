import { z } from "zod";

export const ERROR_CATEGORIES = [
  "grammar",
  "vocab",
  "pronunciation",
  "reading",
  "listening",
  "speaking",
  "writing",
  "b1_prelim",
  "fluency",
] as const;

export const ERROR_STATUSES = ["active", "improving", "resolved"] as const;

export const createErrorItemSchema = z.object({
  studentId: z.string().uuid(),
  subjectId: z.string().uuid().nullable().optional(),
  sessionId: z.string().uuid().nullable().optional(),
  category: z.enum(ERROR_CATEGORIES),
  errorPattern: z
    .string()
    .trim()
    .min(2, "Mô tả lỗi tối thiểu 2 ký tự.")
    .max(300, "Mô tả lỗi tối đa 300 ký tự."),
  studentQuote: z.string().trim().max(500).optional(),
  correction: z.string().trim().max(500).optional(),
  notes: z.string().trim().max(500).optional(),
});

export const updateErrorItemStatusSchema = z.object({
  errorId: z.string().uuid(),
  studentId: z.string().uuid(),
  status: z.enum(ERROR_STATUSES),
});

export const incrementErrorSchema = z.object({
  errorId: z.string().uuid(),
  studentId: z.string().uuid(),
  delta: z.number().int().min(-1).max(5).default(1),
});

export const deleteErrorItemSchema = z.object({
  errorId: z.string().uuid(),
  studentId: z.string().uuid(),
});

export const generateErrorDrillInputSchema = z.object({
  studentId: z.string().uuid(),
  errorIds: z.array(z.string().uuid()).min(1, "Chọn ít nhất 1 lỗi lặp.").max(10),
  exerciseCount: z.number().int().min(4).max(15).default(8),
});

export const errorDrillExerciseSchema = z.object({
  questionNumber: z.number().int().min(1),
  exerciseType: z.string().trim().min(1),
  promptEn: z.string().trim().min(1),
  answerKey: z.string().trim().min(1),
  explanationVi: z.string().trim().min(1),
  targetErrorPattern: z.string().trim().min(1),
});

export const errorDrillOutputSchema = z.object({
  title: z.string().trim().min(1),
  instructionsVi: z.string().trim().min(1),
  exercises: z.array(errorDrillExerciseSchema).min(1),
  teacherTipVi: z.string().trim().min(1),
});

export type ErrorDrillOutput = z.infer<typeof errorDrillOutputSchema>;

export const textbookVocabItemSchema = z.object({
  word: z.string().trim().min(1).max(120),
  partOfSpeech: z.string().trim().max(40).default("noun"),
  meaningVi: z.string().trim().min(1).max(240),
  cefrLevel: z.enum(["A1", "A2", "B1", "B2", "C1"]).default("A2"),
  exampleSentence: z.string().trim().max(300).default(""),
  topic: z.string().trim().max(120).default(""),
});

export type TextbookVocabItem = z.infer<typeof textbookVocabItemSchema>;

export const textbookVocabOutputSchema = z.object({
  detectedTopic: z.string().trim().max(120).default(""),
  items: z.array(textbookVocabItemSchema).min(1).max(40),
});

export const requestTextbookUploadSchema = z.object({
  studentId: z.string().uuid(),
  fileName: z.string().trim().min(1).max(200),
  mimeType: z.enum([
    "image/jpeg",
    "image/png",
    "image/webp",
    "image/heic",
    "application/pdf",
  ]),
  fileSizeBytes: z.number().int().positive().max(12 * 1024 * 1024),
});

export const extractTextbookVocabInputSchema = z
  .object({
    studentId: z.string().uuid(),
    subjectId: z.string().uuid().nullable().optional(),
    sourceTitle: z
      .string()
      .trim()
      .min(2, "Vui lòng nhập tên bài / trang sách trường.")
      .max(180),
    rawExcerpt: z.string().trim().max(12000).optional(),
    storagePath: z.string().trim().max(500).nullable().optional(),
    mimeType: z.string().trim().max(120).nullable().optional(),
  })
  .refine(
    (val) =>
      Boolean(val.storagePath && val.storagePath.length > 0) ||
      Boolean(val.rawExcerpt && val.rawExcerpt.length >= 10),
    {
      message: "Cần tải ảnh/PDF trang sách hoặc dán ít nhất 10 ký tự đoạn văn.",
    }
  );

export const approveTextbookBatchSchema = z.object({
  batchId: z.string().uuid(),
  studentId: z.string().uuid(),
  subjectId: z.string().uuid().nullable().optional(),
  items: z.array(textbookVocabItemSchema).min(1, "Chọn ít nhất 1 từ để duyệt."),
});

export const deleteTextbookBatchSchema = z.object({
  batchId: z.string().uuid(),
  studentId: z.string().uuid(),
});

export const TUITION_STATUSES = ["unpaid", "partial", "paid"] as const;

export const updateStudentTuitionSchema = z.object({
  studentId: z.string().uuid(),
  tuitionRateVnd: z.number().int().min(0).max(50_000_000),
  tuitionBillingNote: z.string().trim().max(400).optional(),
});

export const createTuitionPaymentSchema = z.object({
  studentId: z.string().uuid(),
  periodLabel: z
    .string()
    .trim()
    .min(2, "Nhập kỳ thu học phí (ví dụ: Tháng 12/2026).")
    .max(120),
  sessionsCount: z.number().int().min(0).max(100),
  amountVnd: z.number().int().min(0).max(500_000_000),
  status: z.enum(TUITION_STATUSES).default("paid"),
  paidDate: z
    .string()
    .trim()
    .refine(
      (v) => v === "" || /^\d{4}-\d{2}-\d{2}$/.test(v),
      "Ngày thu phải đúng định dạng YYYY-MM-DD."
    )
    .optional(),
  note: z.string().trim().max(400).optional(),
});

export const updateTuitionPaymentStatusSchema = z.object({
  paymentId: z.string().uuid(),
  studentId: z.string().uuid(),
  status: z.enum(TUITION_STATUSES),
});

export const deleteTuitionPaymentSchema = z.object({
  paymentId: z.string().uuid(),
  studentId: z.string().uuid(),
});
