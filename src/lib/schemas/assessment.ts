import { z } from "zod";
import { CEFR_OPTIONS } from "@/lib/schemas/template";

export const cefrLevelSchema = z.enum(CEFR_OPTIONS);
export type CefrLevel = z.infer<typeof cefrLevelSchema>;

const CEFR_RANK_MAP: Record<CefrLevel, number> = {
  "A1-": 1,
  A1: 2,
  "A1+": 3,
  "A2-": 4,
  A2: 5,
  "A2+": 6,
  "B1-": 7,
  B1: 8,
  "B1+": 9,
  "B2-": 10,
  B2: 11,
  "B2+": 12,
};

export function getCefrRank(level: CefrLevel): number {
  return CEFR_RANK_MAP[level];
}

export const eslMetricsSchema = z.object({
  levels: z.object({
    listening: cefrLevelSchema,
    speaking: cefrLevelSchema,
    reading: cefrLevelSchema,
    writing: cefrLevelSchema,
  }),
  vocabulary: z.object({
    quizScore: z.number().min(0).max(100).nullable(),
    weakGroups: z.array(z.string().trim().min(1)),
  }),
  grammar: z.object({
    correctStructures: z.array(z.string().trim().min(1)),
    wrongStructures: z.array(z.string().trim().min(1)),
    repeatedErrors: z.array(z.string().trim().min(1)),
  }),
  pronunciation: z.object({
    finalSounds: z.string().trim(),
    wordStress: z.string().trim(),
    difficultSounds: z.array(z.string().trim().min(1)),
  }),
  fluency: z.object({
    wordsPerResponse: z.number().min(0).max(500).nullable(),
    hesitationCount: z.number().int().min(0).max(200).nullable(),
    selfCorrectionCount: z.number().int().min(0).max(200).nullable(),
  }),
  confidence: z.number().int().min(1).max(5),
  schoolTextbook: z.object({
    hardLesson: z.string().trim(),
    difficultyLevel: z.enum(["easy", "medium", "hard", "very_hard"]),
  }),
  learningStyle: z.object({
    preferredActivities: z.array(z.string().trim().min(1)),
    attentionSpanMinutes: z.number().int().min(5).max(180).nullable(),
  }),
});

export type EslMetrics = z.infer<typeof eslMetricsSchema>;

export const b1PrelimSectionScoreSchema = z.object({
  section: z.string().trim().min(1),
  correct: z.number().int().min(0),
  total: z.number().int().min(1),
  durationMinutes: z.number().min(0).max(180).nullable(),
});

export type B1PrelimSectionScore = z.infer<typeof b1PrelimSectionScoreSchema>;

export const b1PrelimMetricsSchema = z.object({
  learningStyle: z.object({
    preferredActivities: z.array(z.string().trim().min(1)),
    attentionSpanMinutes: z.number().int().min(5).max(180).nullable(),
  }),
  questionTypes: z.object({
    familiarTypes: z.array(z.string().trim().min(1)),
    weakTypes: z.array(z.string().trim().min(1)),
    pacingNote: z.enum(["slow", "moderate", "fast"]),
  }),
  scoreBySection: z.array(b1PrelimSectionScoreSchema),
});

export type B1PrelimMetrics = z.infer<typeof b1PrelimMetricsSchema>;

export const intakeSubmissionSchema = z
  .object({
    studentId: z.string().uuid(),
    sessionId: z.string().uuid().optional(),
    sessionDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    phaseNumber: z.number().int().min(1).max(20).nullable(),
    weekNumber: z.number().int().min(1).max(52).nullable(),
    durationMinutes: z.number().int().min(15).max(300).default(120),
    deliveryMode: z.enum(["offline", "online"]).default("offline"),
    eslSubjectId: z.string().uuid().optional(),
    b1SubjectId: z.string().uuid().optional(),
    eslMetrics: eslMetricsSchema.optional(),
    b1Metrics: b1PrelimMetricsSchema.optional(),
    summary: z.string().trim().max(2000).optional(),
  })
  .refine((data) => Boolean(data.eslSubjectId || data.b1SubjectId), {
    message: "Cần chọn ít nhất một môn học để lưu đánh giá đầu vào.",
  });

export type IntakeSubmissionInput = z.infer<typeof intakeSubmissionSchema>;

export function createDefaultEslMetrics(): EslMetrics {
  return {
    levels: {
      listening: "A2",
      speaking: "A2-",
      reading: "A2+",
      writing: "A2",
    },
    vocabulary: {
      quizScore: null,
      weakGroups: [],
    },
    grammar: {
      correctStructures: [],
      wrongStructures: [],
      repeatedErrors: [],
    },
    pronunciation: {
      finalSounds: "",
      wordStress: "",
      difficultSounds: [],
    },
    fluency: {
      wordsPerResponse: null,
      hesitationCount: null,
      selfCorrectionCount: null,
    },
    confidence: 3,
    schoolTextbook: {
      hardLesson: "",
      difficultyLevel: "medium",
    },
    learningStyle: {
      preferredActivities: ["speaking"],
      attentionSpanMinutes: 25,
    },
  };
}

export function createDefaultB1PrelimMetrics(): B1PrelimMetrics {
  return {
    learningStyle: {
      preferredActivities: ["reading", "speaking"],
      attentionSpanMinutes: 25,
    },
    questionTypes: {
      familiarTypes: [],
      weakTypes: [],
      pacingNote: "moderate",
    },
    scoreBySection: [
      { section: "Reading (Parts 1–6)", correct: 0, total: 32, durationMinutes: 45 },
      { section: "Listening (Parts 1–4)", correct: 0, total: 25, durationMinutes: 30 },
      { section: "Speaking (Parts 1–4)", correct: 0, total: 30, durationMinutes: 12 },
      { section: "Writing (Về nhà · Part 1/2)", correct: 0, total: 20, durationMinutes: null },
      { section: "Vocabulary (Ôn buổi trước)", correct: 0, total: 20, durationMinutes: 15 },
    ],
  };
}
