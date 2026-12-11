"use server";

import { revalidatePath } from "next/cache";
import {
  buildIntakeSuggestions,
  type AdjustmentSuggestion,
} from "@/lib/intake-suggestions";
import { intakeSubmissionSchema } from "@/lib/schemas/assessment";
import { requireOwnerForAction } from "@/lib/supabase/auth";

export interface SaveIntakeResult {
  ok: boolean;
  sessionId?: string;
  suggestions?: AdjustmentSuggestion[];
  error?: string;
}

export async function saveIntakeAssessmentAction(
  rawInput: unknown
): Promise<SaveIntakeResult> {
  try {
    const parsed = intakeSubmissionSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        ok: false,
        error:
          parsed.error.issues[0]?.message ??
          "Dữ liệu đánh giá đầu vào chưa hợp lệ.",
      };
    }

    const data = parsed.data;
    const { supabase, userId } = await requireOwnerForAction();

    const { data: student, error: studentError } = await supabase
      .from("students")
      .select("id")
      .eq("id", data.studentId)
      .eq("owner_id", userId)
      .maybeSingle();

    if (studentError || !student) {
      return { ok: false, error: "Không tìm thấy học sinh." };
    }

    // Resolve or create intake session
    let targetSessionId = data.sessionId;
    if (!targetSessionId) {
      const { data: existingIntake } = await supabase
        .from("sessions")
        .select("id")
        .eq("student_id", student.id)
        .eq("owner_id", userId)
        .eq("session_type", "intake")
        .order("created_at", { ascending: true })
        .limit(1)
        .maybeSingle();

      targetSessionId = existingIntake?.id;
    }

    if (targetSessionId) {
      const { error: updateSessionErr } = await supabase
        .from("sessions")
        .update({
          session_date: data.sessionDate,
          phase_number: data.phaseNumber,
          week_number: data.weekNumber,
          duration_minutes: data.durationMinutes,
          delivery_mode: data.deliveryMode,
          status: "completed",
        })
        .eq("id", targetSessionId)
        .eq("owner_id", userId)
        .eq("student_id", student.id);

      if (updateSessionErr) {
        return {
          ok: false,
          error: `Không cập nhật được buổi đầu vào: ${updateSessionErr.message}`,
        };
      }
    } else {
      const { data: createdSession, error: insertSessionErr } = await supabase
        .from("sessions")
        .insert({
          owner_id: userId,
          student_id: student.id,
          session_number: 1,
          session_type: "intake",
          session_date: data.sessionDate,
          phase_number: data.phaseNumber,
          week_number: data.weekNumber,
          duration_minutes: data.durationMinutes,
          delivery_mode: data.deliveryMode,
          status: "completed",
        })
        .select("id")
        .single();

      if (insertSessionErr || !createdSession) {
        return {
          ok: false,
          error: `Không tạo được buổi đầu vào: ${insertSessionErr?.message ?? ""}`,
        };
      }
      targetSessionId = createdSession.id;
    }

    if (!targetSessionId) {
      return { ok: false, error: "Không xác định được buổi đầu vào." };
    }
    const resolvedSessionId: string = targetSessionId;

    const selectedSubjectIds = [
      data.eslSubjectId,
      data.aeasSubjectId,
    ].filter((id): id is string => Boolean(id));

    if (selectedSubjectIds.length > 0) {
      const links = selectedSubjectIds.map((subjectId) => ({
        session_id: resolvedSessionId,
        subject_id: subjectId,
        owner_id: userId,
      }));
      await supabase.from("session_subjects").upsert(links, {
        onConflict: "session_id,subject_id",
      });
    }

    const nowIso = new Date().toISOString();
    const assessmentRows: Array<{
      owner_id: string;
      session_id: string;
      student_id: string;
      subject_id: string;
      is_intake: boolean;
      status: "approved";
      source: "manual";
      metrics: Record<string, unknown>;
      evidence: Record<string, unknown>;
      summary: string | null;
      approved_at: string;
    }> = [];

    if (data.eslSubjectId && data.eslMetrics) {
      assessmentRows.push({
        owner_id: userId,
        session_id: resolvedSessionId,
        student_id: student.id,
        subject_id: data.eslSubjectId,
        is_intake: true,
        status: "approved",
        source: "manual",
        metrics: data.eslMetrics,
        evidence: {},
        summary: data.summary ?? null,
        approved_at: nowIso,
      });
    }

    if (data.aeasSubjectId && data.aeasMetrics) {
      assessmentRows.push({
        owner_id: userId,
        session_id: resolvedSessionId,
        student_id: student.id,
        subject_id: data.aeasSubjectId,
        is_intake: true,
        status: "approved",
        source: "manual",
        metrics: data.aeasMetrics,
        evidence: {},
        summary: data.summary ?? null,
        approved_at: nowIso,
      });
    }

    if (assessmentRows.length > 0) {
      const { error: assessErr } = await supabase
        .from("assessments")
        .upsert(assessmentRows, { onConflict: "session_id,subject_id" });

      if (assessErr) {
        return {
          ok: false,
          error: `Không lưu được đánh giá đầu vào: ${assessErr.message}`,
        };
      }
    }

    const suggestions = buildIntakeSuggestions(
      data.eslSubjectId ? data.eslMetrics : null,
      data.aeasSubjectId ? data.aeasMetrics : null
    );

    revalidatePath("/");
    revalidatePath(`/students/${student.id}`);
    revalidatePath(`/students/${student.id}/intake`);
    revalidatePath(`/students/${student.id}/sessions/${targetSessionId}`);

    return {
      ok: true,
      sessionId: targetSessionId,
      suggestions,
    };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : "Lỗi lưu đánh giá đầu vào Buổi 1.",
    };
  }
}
