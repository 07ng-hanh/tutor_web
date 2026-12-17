import { z } from "zod";
import { cefrLevelSchema } from "@/lib/schemas/assessment";

export const expectedMetricsSchema = z.object({
  levels: z
    .object({
      listening: cefrLevelSchema,
      speaking: cefrLevelSchema,
      reading: cefrLevelSchema,
      writing: cefrLevelSchema,
    })
    .optional(),
  vocabQuizTarget: z.number().min(0).max(100).nullable().optional(),
  confidenceTarget: z.number().int().min(1).max(5).nullable().optional(),
  b1AccuracyTarget: z.number().min(0).max(100).nullable().optional(),
});

export type ExpectedMetrics = z.infer<typeof expectedMetricsSchema>;

export const planPhaseStatusSchema = z.enum([
  "on_track",
  "delayed",
  "completed",
]);
export type PlanPhaseStatus = z.infer<typeof planPhaseStatusSchema>;

export const updatePlanPhaseSchema = z.object({
  phaseId: z.string().uuid(),
  studentId: z.string().uuid(),
  name: z.string().trim().min(1, "Tên phase không được để trống.").max(200),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  sessionsPerWeek: z.number().int().min(1).max(7),
  deliveryMode: z.enum(["offline", "online", "hybrid"]),
  expectedVocab: z.string().trim().max(500).nullable(),
  expectedGrammar: z.string().trim().max(500).nullable(),
  expectedSkills: z.string().trim().max(500).nullable(),
  expectedAssessment: z.string().trim().max(500).nullable(),
  expectedMetrics: expectedMetricsSchema,
  status: planPhaseStatusSchema,
});

export type UpdatePlanPhaseInput = z.infer<typeof updatePlanPhaseSchema>;

export function getDefaultExpectedMetricsForPhase(
  subjectCode: string,
  phaseNumber: number
): ExpectedMetrics {
  const code = subjectCode.toUpperCase();

  if (code === "ESL") {
    if (phaseNumber <= 1) {
      return {
        levels: {
          listening: "A2",
          speaking: "A2-",
          reading: "A2+",
          writing: "A2",
        },
        vocabQuizTarget: 65,
        confidenceTarget: 3,
      };
    }
    if (phaseNumber === 2) {
      return {
        levels: {
          listening: "A2+",
          speaking: "A2",
          reading: "A2+",
          writing: "A2+",
        },
        vocabQuizTarget: 72,
        confidenceTarget: 3,
      };
    }
    if (phaseNumber === 3) {
      return {
        levels: {
          listening: "A2+",
          speaking: "A2+",
          reading: "B1-",
          writing: "B1-",
        },
        vocabQuizTarget: 75,
        confidenceTarget: 4,
      };
    }
    if (phaseNumber === 4) {
      return {
        levels: {
          listening: "B1-",
          speaking: "B1-",
          reading: "B1",
          writing: "B1-",
        },
        vocabQuizTarget: 80,
        confidenceTarget: 4,
      };
    }
    return {
      levels: {
        listening: "B1",
        speaking: "B1",
        reading: "B1+",
        writing: "B1",
      },
      vocabQuizTarget: 85,
      confidenceTarget: 4,
    };
  }

  if (code === "B1_PRELIM" || code === "AEAS") {
    const accuracyByPhase: Record<number, number> = {
      1: 55,
      2: 62,
      3: 68,
      4: 74,
      5: 80,
    };
    return {
      b1AccuracyTarget: accuracyByPhase[phaseNumber] ?? 75,
    };
  }

  return {};
}

export function resolveExpectedMetrics(
  rawMetrics: Record<string, unknown> | null | undefined,
  subjectCode: string,
  phaseNumber: number
): ExpectedMetrics {
  const normalizedRaw: Record<string, unknown> = { ...(rawMetrics ?? {}) };
  if (
    normalizedRaw.b1AccuracyTarget === undefined &&
    normalizedRaw.aeasAccuracyTarget !== undefined
  ) {
    normalizedRaw.b1AccuracyTarget = normalizedRaw.aeasAccuracyTarget;
  }
  const parsed = expectedMetricsSchema.safeParse(normalizedRaw);
  const defaults = getDefaultExpectedMetricsForPhase(subjectCode, phaseNumber);
  if (!parsed.success) return defaults;

  const data = parsed.data;
  const hasAny =
    Boolean(data.levels) ||
    data.vocabQuizTarget !== undefined ||
    data.confidenceTarget !== undefined ||
    data.b1AccuracyTarget !== undefined;

  return hasAny ? data : defaults;
}
