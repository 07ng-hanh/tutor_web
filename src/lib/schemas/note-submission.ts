import { z } from "zod";

export const NOTE_CATEGORIES = [
  "general",
  "listening",
  "speaking",
  "reading",
  "writing",
  "vocab",
  "grammar",
  "b1_prelim",
  "homework",
] as const;

export const ALLOWED_UPLOAD_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "application/pdf",
  "text/plain",
  "audio/mpeg",
  "audio/mp4",
  "audio/wav",
  "audio/ogg",
] as const;

export const MAX_UPLOAD_BYTES = 25 * 1024 * 1024; // 25 MB

export const createSessionSchema = z.object({
  studentId: z.string().uuid(),
  sessionType: z.enum(["intake", "regular", "review"]).default("regular"),
  sessionDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  startTime: z
    .string()
    .trim()
    .refine(
      (value) =>
        value === "" || /^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(value),
      "Giờ học phải đúng định dạng HH:MM (ví dụ 19:00)."
    )
    .optional(),
  durationMinutes: z.number().int().min(15).max(300).default(120),
  deliveryMode: z.enum(["offline", "online"]).default("offline"),
  meetingUrl: z.string().trim().max(500).optional(),
  status: z
    .enum(["scheduled", "in_progress", "completed", "cancelled"])
    .default("in_progress"),
  subjectIds: z.array(z.string().uuid()).min(1, "Chọn ít nhất 1 môn học."),
});

export type CreateSessionInput = z.infer<typeof createSessionSchema>;

export const updateSessionScheduleSchema = z.object({
  sessionId: z.string().uuid(),
  studentId: z.string().uuid(),
  sessionDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  startTime: z
    .string()
    .trim()
    .refine(
      (value) =>
        value === "" || /^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(value),
      "Giờ học phải đúng định dạng HH:MM (ví dụ 19:00)."
    )
    .optional(),
  durationMinutes: z.number().int().min(15).max(300),
  deliveryMode: z.enum(["offline", "online"]),
  meetingUrl: z.string().trim().max(500).optional(),
  status: z.enum(["scheduled", "in_progress", "completed", "cancelled"]),
});

export const updateSessionAgendaSchema = z.object({
  sessionId: z.string().uuid(),
  studentId: z.string().uuid(),
  completedSections: z.array(z.string().min(1).max(40)),
  activeSectionId: z.string().min(1).max(40).nullable().optional(),
});

/** Mỗi buổi học có đúng 1 ghi chú chung cho cả ESL + B1 Preliminary. */
export const SESSION_NOTE_MAX_CHARS = 30000;

const sessionNoteContentSchema = z
  .string()
  .trim()
  .min(1, "Nội dung ghi chú không được để trống.")
  .max(SESSION_NOTE_MAX_CHARS, "Ghi chú tối đa 30.000 ký tự.");

export const saveSessionNoteSchema = z.object({
  sessionId: z.string().uuid(),
  studentId: z.string().uuid(),
  content: sessionNoteContentSchema,
});

export type SaveSessionNoteInput = z.infer<typeof saveSessionNoteSchema>;

export const appendSessionNoteSchema = z.object({
  sessionId: z.string().uuid(),
  studentId: z.string().uuid(),
  heading: z.string().trim().min(1).max(120),
  content: z
    .string()
    .trim()
    .min(1, "Nội dung ghi chú không được để trống.")
    .max(10000, "Mỗi lần thêm tối đa 10.000 ký tự."),
});

export const deleteSessionSchema = z.object({
  sessionId: z.string().uuid(),
  studentId: z.string().uuid(),
});

export const deleteSessionNoteSchema = z.object({
  noteId: z.string().uuid(),
  sessionId: z.string().uuid(),
  studentId: z.string().uuid(),
});

export const requestUploadUrlSchema = z.object({
  studentId: z.string().uuid(),
  sessionId: z.string().uuid(),
  fileName: z.string().trim().min(1).max(200),
  mimeType: z.enum(ALLOWED_UPLOAD_MIME_TYPES),
  fileSizeBytes: z
    .number()
    .int()
    .positive()
    .max(MAX_UPLOAD_BYTES, "Dung lượng file tối đa 25 MB."),
});

export type RequestUploadUrlInput = z.infer<typeof requestUploadUrlSchema>;

export const createSubmissionSchema = z
  .object({
    sessionId: z.string().uuid(),
    studentId: z.string().uuid(),
    subjectId: z.string().uuid().nullable(),
    title: z
      .string()
      .trim()
      .min(1, "Vui lòng nhập tiêu đề bài làm.")
      .max(200),
    submissionType: z.enum(["image", "pdf", "text", "audio"]),
    textContent: z.string().trim().max(20000).nullable().optional(),
    storagePath: z.string().trim().max(500).nullable().optional(),
    fileName: z.string().trim().max(255).nullable().optional(),
    mimeType: z.string().trim().max(120).nullable().optional(),
    fileSizeBytes: z.number().int().nonnegative().nullable().optional(),
    autoSplitAndAnalyze: z.boolean().optional(),
    sectionKind: z
      .enum(["vocabulary", "grammar", "writing", "original"])
      .optional(),
  })
  .refine(
    (data) =>
      data.submissionType === "text"
        ? Boolean(data.textContent && data.textContent.length > 0)
        : Boolean(data.storagePath && data.storagePath.length > 0),
    {
      message: "Thiếu nội dung text hoặc đường dẫn file bài làm.",
    }
  );

export type CreateSubmissionInput = z.infer<typeof createSubmissionSchema>;

export const deleteStudentConfirmSchema = z.object({
  studentId: z.string().uuid(),
  confirmCode: z.string().trim().min(1),
});

export type DeleteStudentConfirmInput = z.infer<
  typeof deleteStudentConfirmSchema
>;
