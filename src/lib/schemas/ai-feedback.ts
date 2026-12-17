import { z } from "zod";
import {
  b1PrelimMetricsSchema,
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

export const b1EvidenceSchema = z.object({
  learningStyle: evidenceItemSchema,
  questionTypes: evidenceItemSchema,
  scoreBySection: evidenceItemSchema,
});

export type B1Evidence = z.infer<typeof b1EvidenceSchema>;

/** Bộ trích dẫn gộp chung 10 nhóm tham số cho cả buổi học ESL + B1 Preliminary. */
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

export const b1AiFeedbackSchema = z.object({
  metrics: b1PrelimMetricsSchema,
  evidence: b1EvidenceSchema,
  ocrTranscripts: z.array(ocrExtractSchema),
  summary: z.string().trim().min(1),
});

export type B1AiFeedback = z.infer<typeof b1AiFeedbackSchema>;

export const combinedSessionAiFeedbackSchema = z.object({
  eslMetrics: eslMetricsSchema,
  b1Metrics: b1PrelimMetricsSchema,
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
  b1AssessmentId: z.string().uuid().nullable(),
  eslMetrics: eslMetricsSchema.nullable(),
  b1Metrics: b1PrelimMetricsSchema.nullable(),
  summary: z.string().trim().max(3000),
});

export const discardSessionDraftsInputSchema = z.object({
  studentId: z.string().uuid(),
  sessionId: z.string().uuid(),
});
