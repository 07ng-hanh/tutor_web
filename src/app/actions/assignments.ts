"use server";

import { revalidatePath } from "next/cache";
import { getTodayIsoDateVN } from "@/lib/date-utils";
import {
  createAssignmentSchema,
  deleteAssignmentSchema,
  updateAssignmentSchema,
} from "@/lib/schemas/assignment";
import { requireOwnerForAction } from "@/lib/supabase/auth";
import type { AssignmentRow } from "@/lib/types/database";

export async function createAssignmentAction(rawInput: unknown): Promise<{
  ok: boolean;
  assignment?: AssignmentRow;
  error?: string;
}> {
  try {
    const parsed = createAssignmentSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Dữ liệu bài về nhà không hợp lệ.",
      };
    }

    const { supabase, userId } = await requireOwnerForAction();
    const input = parsed.data;

    const { data, error } = await supabase
      .from("assignments")
      .insert({
        owner_id: userId,
        student_id: input.studentId,
        subject_id: input.subjectId,
        session_id: input.sessionId ?? null,
        title: input.title,
        description: input.description || null,
        assigned_date: input.assignedDate || getTodayIsoDateVN(),
        due_date: input.dueDate || null,
        status: "assigned",
      })
      .select("*")
      .single();

    if (error || !data) {
      return {
        ok: false,
        error: `Không giao được bài về nhà: ${error?.message ?? ""}`,
      };
    }

    revalidatePath("/");
    revalidatePath(`/students/${input.studentId}`);
    if (input.sessionId) {
      revalidatePath(`/students/${input.studentId}/sessions/${input.sessionId}`);
      revalidatePath(`/students/${input.studentId}/sessions/${input.sessionId}/live`);
    }

    return { ok: true, assignment: data as AssignmentRow };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Lỗi giao bài về nhà.",
    };
  }
}

export async function updateAssignmentAction(rawInput: unknown): Promise<{
  ok: boolean;
  error?: string;
}> {
  try {
    const parsed = updateAssignmentSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Cập nhật bài về nhà không hợp lệ.",
      };
    }

    const { supabase, userId } = await requireOwnerForAction();
    const input = parsed.data;

    const { data: existing } = await supabase
      .from("assignments")
      .select("id, submitted_at, session_id")
      .eq("id", input.assignmentId)
      .eq("student_id", input.studentId)
      .eq("owner_id", userId)
      .maybeSingle();

    if (!existing) {
      return { ok: false, error: "Không tìm thấy bài về nhà." };
    }

    const shouldSetSubmittedAt =
      (input.status === "submitted" || input.status === "graded") &&
      !existing.submitted_at;

    const { error } = await supabase
      .from("assignments")
      .update({
        status: input.status,
        submitted_at: shouldSetSubmittedAt
          ? new Date().toISOString()
          : input.status === "assigned" || input.status === "missed"
            ? null
            : existing.submitted_at,
        score: input.score !== undefined ? input.score : undefined,
        max_score: input.maxScore !== undefined ? input.maxScore : undefined,
        feedback_note:
          input.feedbackNote !== undefined ? input.feedbackNote : undefined,
      })
      .eq("id", existing.id)
      .eq("owner_id", userId);

    if (error) {
      return {
        ok: false,
        error: `Không cập nhật được bài về nhà: ${error.message}`,
      };
    }

    revalidatePath("/");
    revalidatePath(`/students/${input.studentId}`);
    if (existing.session_id) {
      revalidatePath(`/students/${input.studentId}/sessions/${existing.session_id}`);
      revalidatePath(
        `/students/${input.studentId}/sessions/${existing.session_id}/live`
      );
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Lỗi cập nhật bài về nhà.",
    };
  }
}

export async function deleteAssignmentAction(rawInput: unknown): Promise<{
  ok: boolean;
  error?: string;
}> {
  try {
    const parsed = deleteAssignmentSchema.safeParse(rawInput);
    if (!parsed.success) {
      return { ok: false, error: "Dữ liệu xóa không hợp lệ." };
    }

    const { supabase, userId } = await requireOwnerForAction();
    const { assignmentId, studentId } = parsed.data;

    const { error } = await supabase
      .from("assignments")
      .delete()
      .eq("id", assignmentId)
      .eq("student_id", studentId)
      .eq("owner_id", userId);

    if (error) {
      return { ok: false, error: `Không xóa được bài về nhà: ${error.message}` };
    }

    revalidatePath("/");
    revalidatePath(`/students/${studentId}`);
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Lỗi xóa bài về nhà.",
    };
  }
}
