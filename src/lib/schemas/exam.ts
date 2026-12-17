import { z } from "zod";
import { ALLOWED_UPLOAD_MIME_TYPES, MAX_UPLOAD_BYTES } from "@/lib/schemas/note-submission";

export const EXAM_FOUR_SKILLS = [
  "Reading",
  "Listening",
  "Speaking",
  "Writing",
] as const;

export type ExamFourSkill = (typeof EXAM_FOUR_SKILLS)[number];

export const EXAM_SKILL_SHORT_CODES: Record<ExamFourSkill, "R" | "L" | "S" | "W"> =
  {
    Reading: "R",
    Listening: "L",
    Speaking: "S",
    Writing: "W",
  };

export const EXAM_CEFR_LEVELS = [
  "A1",
  "A2",
  "A2-B1",
  "B1",
  "B1+",
  "B2",
  "C1",
] as const;

export type ExamCefrLevel = (typeof EXAM_CEFR_LEVELS)[number];

export const EXAM_TYPES = [
  "B1 Preliminary",
  "Cambridge",
  "ESL",
  "IELTS",
  "School Test",
  "Khác",
] as const;

export const EXAM_SKILLS = [
  "Mixed",
  "Listening",
  "Speaking",
  "Reading",
  "Writing",
  "Vocabulary",
  "Grammar",
  "Reasoning",
] as const;

export const examLabelSuggestionSchema = z.object({
  examType: z
    .string()
    .trim()
    .min(1)
    .max(60)
    .describe("Kỳ thi phù hợp nhất, ví dụ: B1 Preliminary, Cambridge, ESL, IELTS, School Test."),
  skill: z
    .string()
    .trim()
    .min(1)
    .max(60)
    .describe("Kỹ năng chính: Reading, Writing, Listening, Speaking, Vocabulary, Grammar, Reasoning hoặc Mixed."),
  questionType: z
    .string()
    .trim()
    .max(150)
    .describe("Các dạng bài chính có trong đề, giữ nguyên thuật ngữ tiếng Anh nếu cần (ví dụ: MCQ, Cloze, Essay)."),
  topic: z
    .string()
    .trim()
    .max(150)
    .describe("Chủ đề của bài thi bằng tiếng Việt hoặc English ngắn gọn."),
  cefrLevel: z
    .string()
    .trim()
    .max(30)
    .describe("Mức CEFR ước lượng, ví dụ A2, A2–B1, B1, B1+."),
  durationMinutes: z
    .number()
    .int()
    .min(5)
    .max(240)
    .nullable()
    .describe("Thời lượng làm bài ước tính (phút), null nếu không rõ."),
  hasAnswerKey: z
    .boolean()
    .describe("true nếu tài liệu có đáp án hoặc answer key kèm theo."),
  summary: z
    .string()
    .trim()
    .max(400)
    .describe("Ghi chú ngắn gọn bằng tiếng Việt mô tả nội dung đề."),
});

export type ExamLabelSuggestion = z.infer<typeof examLabelSuggestionSchema>;

export const EXAM_ALLOWED_MIME_TYPES = ALLOWED_UPLOAD_MIME_TYPES;

export const requestExamUploadUrlSchema = z.object({
  fileName: z.string().trim().min(1).max(200),
  mimeType: z.enum(EXAM_ALLOWED_MIME_TYPES),
  fileSizeBytes: z
    .number()
    .int()
    .positive()
    .max(MAX_UPLOAD_BYTES, "Dung lượng đề thi tối đa 25 MB."),
});

export const createExamSchema = z.object({
  title: z.string().trim().min(2, "Nhập tên đề thi.").max(200),
  fileType: z.enum(["pdf", "image", "audio"]),
  storagePath: z.string().trim().min(1).max(500),
  fileName: z.string().trim().min(1).max(255),
  mimeType: z.enum(EXAM_ALLOWED_MIME_TYPES),
  fileSizeBytes: z.number().int().positive().max(MAX_UPLOAD_BYTES),
  examType: z.string().trim().min(1).max(60).default("B1 Preliminary"),
  skill: z.string().trim().min(1).max(60).default("Mixed"),
  questionType: z.string().trim().max(150).optional(),
  topic: z.string().trim().max(150).optional(),
  cefrLevel: z.string().trim().max(30).optional(),
  durationMinutes: z.number().int().min(1).max(300).nullable().optional(),
  hasAnswerKey: z.boolean().default(false),
  notes: z.string().trim().max(1000).optional(),
  requestAiLabels: z.boolean().default(false),
});

export const updateExamLabelsSchema = z.object({
  examId: z.string().uuid(),
  title: z.string().trim().min(2, "Nhập tên đề thi.").max(200),
  examType: z.string().trim().min(1).max(60),
  skill: z.string().trim().min(1).max(60),
  questionType: z.string().trim().max(150).nullable().optional(),
  topic: z.string().trim().max(150).nullable().optional(),
  cefrLevel: z.string().trim().max(30).nullable().optional(),
  durationMinutes: z.number().int().min(1).max(300).nullable().optional(),
  hasAnswerKey: z.boolean(),
  notes: z.string().trim().max(1000).nullable().optional(),
  labelStatus: z.enum(["draft", "approved"]).default("approved"),
});

export const assignExamUsageSchema = z.object({
  examId: z.string().uuid(),
  studentId: z.string().uuid(),
  sessionId: z.string().uuid().nullable().optional(),
  subjectId: z.string().uuid().nullable().optional(),
  assignedDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

export const recordExamResultSchema = z.object({
  usageId: z.string().uuid(),
  studentId: z.string().uuid(),
  sessionId: z.string().uuid().nullable().optional(),
  scoreCorrect: z.number().int().min(0).max(500).nullable(),
  scoreTotal: z.number().int().min(1).max(500).nullable(),
  durationMinutes: z.number().int().min(1).max(300).nullable(),
  resultNote: z.string().trim().max(1500).optional(),
});
