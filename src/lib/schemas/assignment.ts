import { z } from "zod";

export const ASSIGNMENT_STATUSES = [
  "assigned",
  "submitted",
  "graded",
  "missed",
] as const;

export const assignmentStatusSchema = z.enum(ASSIGNMENT_STATUSES);

export const createAssignmentSchema = z.object({
  studentId: z.string().uuid(),
  subjectId: z.string().uuid().nullable(),
  sessionId: z.string().uuid().nullable().optional(),
  title: z
    .string()
    .trim()
    .min(2, "Nhập tên bài về nhà.")
    .max(200),
  description: z.string().trim().max(2000).optional(),
  assignedDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  dueDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .or(z.literal(""))
    .optional(),
});

export type CreateAssignmentInput = z.infer<typeof createAssignmentSchema>;

export const updateAssignmentSchema = z.object({
  assignmentId: z.string().uuid(),
  studentId: z.string().uuid(),
  status: assignmentStatusSchema,
  score: z.number().min(0).max(1000).nullable().optional(),
  maxScore: z.number().positive().max(1000).nullable().optional(),
  feedbackNote: z.string().trim().max(1000).nullable().optional(),
});

export type UpdateAssignmentInput = z.infer<typeof updateAssignmentSchema>;

export const deleteAssignmentSchema = z.object({
  assignmentId: z.string().uuid(),
  studentId: z.string().uuid(),
});
