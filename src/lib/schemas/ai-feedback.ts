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

export const generateFeedbackInputSchema = z.object({
  studentId: z.string().uuid(),
  sessionId: z.string().uuid(),
  subjectId: z.string().uuid(),
});

export const reviewAssessmentInputSchema = z.object({
  assessmentId: z.string().uuid(),
  studentId: z.string().uuid(),
  sessionId: z.string().uuid(),
  subjectCode: z.string().min(1),
  metrics: z.union([eslMetricsSchema, aeasMetricsSchema]),
  summary: z.string().trim().max(3000),
});

export const discardDraftInputSchema = z.object({
  assessmentId: z.string().uuid(),
  studentId: z.string().uuid(),
  sessionId: z.string().uuid(),
});
