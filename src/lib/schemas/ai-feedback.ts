import { z } from "zod";
import {
  aeasMetricsSchema,
  eslMetricsSchema,
} from "@/lib/schemas/assessment";

export const evidenceItemSchema = z.object({
  quote: z.string(),
  source: z.string(),
});

export type EvidenceItem = z.infer<typeof evidenceItemSchema>;

export const ocrExtractSchema = z.object({
  submissionTitle: z.string(),
  extractedText: z.string(),
});

export type OcrExtract = z.infer<typeof ocrExtractSchema>;

export const eslEvidenceSchema = z.object({
  levels: evidenceItemSchema,
  vocabulary: evidenceItemSchema,
  grammar: evidenceItemSchema,
  pronunciation: evidenceItemSchema,
  fluency: evidenceItemSchema,
  confidence: evidenceItemSchema,
  schoolTextbook: evidenceItemSchema,
  learningStyle: evidenceItemSchema,
});

export type EslEvidence = z.infer<typeof eslEvidenceSchema>;

export const aeasEvidenceSchema = z.object({
  learningStyle: evidenceItemSchema,
  questionTypes: evidenceItemSchema,
  scoreBySection: evidenceItemSchema,
});

export type AeasEvidence = z.infer<typeof aeasEvidenceSchema>;

/** Bộ trích dẫn gộp chung 10 nhóm tham số cho cả buổi học ESL + AEAS. */
export const combinedEvidenceSchema = z.object({
  levels: evidenceItemSchema,
  vocabulary: evidenceItemSchema,
  grammar: evidenceItemSchema,
  pronunciation: evidenceItemSchema,
  fluency: evidenceItemSchema,
  confidence: evidenceItemSchema,
  schoolTextbook: evidenceItemSchema,
  learningStyle: evidenceItemSchema,
  questionTypes: evidenceItemSchema,
  scoreBySection: evidenceItemSchema,
});

export type CombinedEvidence = z.infer<typeof combinedEvidenceSchema>;

export const eslAiFeedbackSchema = z.object({
  metrics: eslMetricsSchema,
  evidence: eslEvidenceSchema,
  ocrTranscripts: z.array(ocrExtractSchema),
  summary: z.string().trim().min(1),
});

export type EslAiFeedback = z.infer<typeof eslAiFeedbackSchema>;

export const aeasAiFeedbackSchema = z.object({
  metrics: aeasMetricsSchema,
  evidence: aeasEvidenceSchema,
  ocrTranscripts: z.array(ocrExtractSchema),
  summary: z.string().trim().min(1),
});

export type AeasAiFeedback = z.infer<typeof aeasAiFeedbackSchema>;

export const combinedSessionAiFeedbackSchema = z.object({
  eslMetrics: eslMetricsSchema,
  aeasMetrics: aeasMetricsSchema,
  evidence: combinedEvidenceSchema,
  ocrTranscripts: z.array(ocrExtractSchema),
  summary: z.string().trim().min(1),
});

export type CombinedSessionAiFeedback = z.infer<
  typeof combinedSessionAiFeedbackSchema
>;

export const generateFeedbackInputSchema = z.object({
  studentId: z.string().uuid(),
  sessionId: z.string().uuid(),
});

export const reviewSessionFeedbackInputSchema = z.object({
  studentId: z.string().uuid(),
  sessionId: z.string().uuid(),
  eslAssessmentId: z.string().uuid().nullable(),
  aeasAssessmentId: z.string().uuid().nullable(),
  eslMetrics: eslMetricsSchema.nullable(),
  aeasMetrics: aeasMetricsSchema.nullable(),
  summary: z.string().trim().max(3000),
});

export const discardSessionDraftsInputSchema = z.object({
  studentId: z.string().uuid(),
  sessionId: z.string().uuid(),
});
