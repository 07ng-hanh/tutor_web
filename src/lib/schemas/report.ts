import { z } from "zod";

export const reportComparisonRowSchema = z.object({
  subjectCode: z.string().trim().min(1).max(30),
  parameter: z.string().trim().min(1).max(120),
  previousPeriod: z.string().trim().max(200),
  currentPeriod: z.string().trim().max(200),
  statusText: z.string().trim().max(120),
});

export type ReportComparisonRow = z.infer<typeof reportComparisonRowSchema>;

export const parentReportContentSchema = z.object({
  title: z.string().trim().min(1).max(200),
  studentDisplayName: z.string().trim().min(1).max(120),
  periodLabel: z.string().trim().min(1).max(120),
  subjectCodes: z.array(z.string().trim().min(1)).optional().default(["4_SKILLS"]),
  comparisonRows: z.array(reportComparisonRowSchema).optional().default([]),
  highlights: z.string().trim().max(3000),
  newVocabulary: z.array(z.string().trim().min(1)).optional().default([]),
  studentQuote: z.string().trim().max(500).optional().default(""),
  areasToPractice: z.string().trim().max(3000),
  parentHomeTips: z.string().trim().max(2000),
  nextTwoWeeksPlan: z.string().trim().max(3000),
});

export type ParentReportContent = z.infer<typeof parentReportContentSchema>;

export const reportStatusSchema = z.enum(["draft", "finalized"]);
export type ReportStatus = z.infer<typeof reportStatusSchema>;

export const createPhaseReportSchema = z.object({
  studentId: z.string().uuid(),
  phaseNumber: z.number().int().min(1).max(20),
  subjectCodes: z.array(z.string().trim().min(1)).optional(),
  overwriteExisting: z.boolean().optional(),
});

export const updateReportSchema = z.object({
  reportId: z.string().uuid(),
  studentId: z.string().uuid(),
  status: reportStatusSchema,
  includeSubjectCodes: z.array(z.string().trim().min(1)).optional().default(["4_SKILLS"]),
  content: parentReportContentSchema,
});

export const deleteReportSchema = z.object({
  reportId: z.string().uuid(),
  studentId: z.string().uuid(),
});

export const saveZaloSummarySchema = z.object({
  sessionId: z.string().uuid(),
  studentId: z.string().uuid(),
  zaloSummary: z.string().trim().min(1).max(2000),
});

export const generateReportSectionsRequestSchema = z
  .object({
    highlights: z.string().trim().max(3000),
    areasToPractice: z.string().trim().max(3000),
    periodLabel: z.string().trim().max(120).optional().default(""),
  })
  .refine(
    (data) =>
      data.highlights.length >= 3 || data.areasToPractice.length >= 3,
    {
      message:
        "Vui lòng nhập ít nhất Phần 1 (Điểm nổi bật) hoặc Phần 2 (Cần tập trung cải thiện) trước khi tạo Phần 3 & 4.",
    }
  );

export type GenerateReportSectionsRequest = z.infer<
  typeof generateReportSectionsRequestSchema
>;

export const generatedReportSectionsAiOutputSchema = z.object({
  nextTwoWeeksPlan: z.string().trim().min(1).max(3000),
  parentHomeTips: z.string().trim().min(1).max(2000),
});

export type GeneratedReportSectionsAiOutput = z.infer<
  typeof generatedReportSectionsAiOutputSchema
>;
