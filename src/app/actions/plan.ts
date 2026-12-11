"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { ensureEndedPhaseDraftReports } from "@/lib/reports/auto-draft";
import {
  planPhaseStatusSchema,
  updatePlanPhaseSchema,
} from "@/lib/schemas/plan";
import { requireOwnerForAction } from "@/lib/supabase/auth";

export async function updatePlanPhaseAction(
  rawInput: unknown
): Promise<{ ok: boolean; error?: string }> {
  try {
    const parsed = updatePlanPhaseSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Dữ liệu phase không hợp lệ.",
      };
    }

    const { supabase, userId } = await requireOwnerForAction();
    const input = parsed.data;

    const { error } = await supabase
      .from("plan_phases")
      .update({
        name: input.name,
        start_date: input.startDate,
        end_date: input.endDate,
        sessions_per_week: input.sessionsPerWeek,
        delivery_mode: input.deliveryMode,
        expected_vocab: input.expectedVocab,
        expected_grammar: input.expectedGrammar,
        expected_skills: input.expectedSkills,
        expected_assessment: input.expectedAssessment,
        expected_metrics: input.expectedMetrics,
        status: input.status,
      })
      .eq("id", input.phaseId)
      .eq("owner_id", userId);

    if (error) {
      return {
        ok: false,
        error: `Không cập nhật được phase: ${error.message}`,
      };
    }

    await ensureEndedPhaseDraftReports(supabase, userId, input.studentId);
    revalidatePath("/");
    revalidatePath(`/students/${input.studentId}`);
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Lỗi cập nhật phase.",
    };
  }
}

const quickStatusSchema = z.object({
  phaseId: z.string().uuid(),
  studentId: z.string().uuid(),
  status: planPhaseStatusSchema,
});

export async function updatePlanPhaseStatusAction(
  rawInput: unknown
): Promise<{ ok: boolean; error?: string }> {
  try {
    const parsed = quickStatusSchema.safeParse(rawInput);
    if (!parsed.success) {
      return { ok: false, error: "Trạng thái phase không hợp lệ." };
    }

    const { supabase, userId } = await requireOwnerForAction();
    const { phaseId, studentId, status } = parsed.data;

    const { error } = await supabase
      .from("plan_phases")
      .update({ status })
      .eq("id", phaseId)
      .eq("owner_id", userId);

    if (error) {
      return { ok: false, error: `Không đổi được trạng thái: ${error.message}` };
    }

    await ensureEndedPhaseDraftReports(supabase, userId, studentId);
    revalidatePath("/");
    revalidatePath(`/students/${studentId}`);
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Lỗi cập nhật trạng thái phase.",
    };
  }
}

const setCurrentPhaseSchema = z.object({
  subjectId: z.string().uuid(),
  studentId: z.string().uuid(),
  phaseNumber: z.number().int().min(1).max(20),
});

export async function setSubjectCurrentPhaseAction(
  rawInput: unknown
): Promise<{ ok: boolean; error?: string }> {
  try {
    const parsed = setCurrentPhaseSchema.safeParse(rawInput);
    if (!parsed.success) {
      return { ok: false, error: "Phase hiện tại không hợp lệ." };
    }

    const { supabase, userId } = await requireOwnerForAction();
    const { subjectId, studentId, phaseNumber } = parsed.data;

    const { error } = await supabase
      .from("subjects")
      .update({ current_phase_index: phaseNumber })
      .eq("id", subjectId)
      .eq("student_id", studentId)
      .eq("owner_id", userId);

    if (error) {
      return { ok: false, error: `Không đổi được phase hiện tại: ${error.message}` };
    }

    revalidatePath("/");
    revalidatePath(`/students/${studentId}`);
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Lỗi đổi phase hiện tại.",
    };
  }
}
