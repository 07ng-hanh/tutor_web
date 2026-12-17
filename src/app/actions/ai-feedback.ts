"use server";

import { revalidatePath } from "next/cache";
import {
  generateUnifiedSessionFeedback,
  isB1PrelimSubjectCode,
} from "@/lib/ai/generate-feedback";
import {
  discardSessionDraftsInputSchema,
  generateFeedbackInputSchema,
  reviewSessionFeedbackInputSchema,
} from "@/lib/schemas/ai-feedback";
import { requireOwnerForAction } from "@/lib/supabase/auth";
import type {
  NoteRow,
  SessionRow,
  SessionSubjectRow,
  StudentRow,
  SubjectRow,
  SubmissionRow,
} from "@/lib/types/database";

function revalidateFeedbackPaths(studentId: string, sessionId: string) {
  revalidatePath("/");
  revalidatePath(`/students/${studentId}`);
  revalidatePath(`/students/${studentId}/sessions/${sessionId}`);
  revalidatePath(`/students/${studentId}/sessions/${sessionId}/review`);
}

/**
 * Sinh 1 bộ feedback nháp chung cho toàn bộ buổi học (gộp ESL + B1 Preliminary trong 1 lần gọi AI).
 * Luôn lưu với status = 'draft' và approved_at = null (human-in-the-loop).
 */
export async function generateSessionFeedbackDraftAction(
  rawInput: unknown
): Promise<{ ok: boolean; modelUsed?: string; error?: string }> {
  try {
    const parsed = generateFeedbackInputSchema.safeParse(rawInput);
    if (!parsed.success) {
      return { ok: false, error: "Thông tin yêu cầu phân tích không hợp lệ." };
    }

    const { supabase, userId } = await requireOwnerForAction();
    const { studentId, sessionId } = parsed.data;

    const [
      { data: student },
      { data: subjects },
      { data: sessionSubjects },
      { data: session },
      { data: notes },
      { data: submissions },
    ] = await Promise.all([
      supabase
        .from("students")
        .select("*")
        .eq("id", studentId)
        .eq("owner_id", userId)
        .maybeSingle(),
      supabase
        .from("subjects")
        .select("*")
        .eq("student_id", studentId)
        .eq("owner_id", userId)
        .order("created_at", { ascending: true }),
      supabase
        .from("session_subjects")
        .select("*")
        .eq("session_id", sessionId)
        .eq("owner_id", userId),
      supabase
        .from("sessions")
        .select("*")
        .eq("id", sessionId)
        .eq("student_id", studentId)
        .eq("owner_id", userId)
        .maybeSingle(),
      supabase
        .from("notes")
        .select("*")
        .eq("session_id", sessionId)
        .eq("owner_id", userId)
        .order("created_at", { ascending: true }),
      supabase
        .from("submissions")
        .select("*")
        .eq("session_id", sessionId)
        .eq("owner_id", userId)
        .order("created_at", { ascending: true }),
    ]);

    const allSubjects = (subjects ?? []) as SubjectRow[];
    if (!student || !session || allSubjects.length === 0) {
      return {
        ok: false,
        error: "Không tìm thấy học sinh, môn học hoặc buổi học.",
      };
    }

    const linkedIds = new Set(
      ((sessionSubjects ?? []) as SessionSubjectRow[]).map((ss) => ss.subject_id)
    );
    const linkedSubjects = allSubjects.filter((s) => linkedIds.has(s.id));
    const targetSubjects = linkedSubjects.length > 0 ? linkedSubjects : allSubjects;

    const sessionNotes = (notes ?? []) as NoteRow[];
    const sessionSubmissions = (submissions ?? []) as SubmissionRow[];

    if (sessionNotes.length === 0 && sessionSubmissions.length === 0) {
      return {
        ok: false,
        error:
          "Buổi học chưa có ghi chú hoặc bài làm nào. Hãy nhập ghi chú hoặc upload bài làm trước khi sinh feedback.",
      };
    }

    const aiResult = await generateUnifiedSessionFeedback({
      supabase,
      student: student as StudentRow,
      subjects: targetSubjects,
      session: session as SessionRow,
      notes: sessionNotes,
      submissions: sessionSubmissions,
    });

    const upsertPayloads = targetSubjects.flatMap((subj) => {
      const isB1 = isB1PrelimSubjectCode(subj.code);
      const metrics = isB1 ? aiResult.b1Metrics : aiResult.eslMetrics;
      const evidence = isB1 ? aiResult.b1Evidence : aiResult.eslEvidence;
      if (!metrics || !evidence) return [];

      return [
        {
          owner_id: userId,
          session_id: session.id,
          student_id: student.id,
          subject_id: subj.id,
          is_intake: session.session_type === "intake",
          status: "draft" as const,
          source: "ai_draft" as const,
          metrics,
          evidence,
          summary: aiResult.summary,
          approved_at: null,
        },
      ];
    });

    if (upsertPayloads.length === 0) {
      return { ok: false, error: "Không ánh xạ được tham số đánh giá cho môn học của buổi này." };
    }

    const { error: upsertErr } = await supabase
      .from("assessments")
      .upsert(upsertPayloads, { onConflict: "session_id,subject_id" });

    if (upsertErr) {
      return {
        ok: false,
        error: `Không lưu được bản nháp feedback: ${upsertErr.message}`,
      };
    }

    revalidateFeedbackPaths(student.id, session.id);
    return { ok: true, modelUsed: aiResult.modelUsed };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : "Lỗi khi gọi Gemini sinh feedback nháp.",
    };
  }
}

async function persistSessionFeedback(
  rawInput: unknown,
  nextStatus: "draft" | "approved"
): Promise<{ ok: boolean; error?: string }> {
  const parsed = reviewSessionFeedbackInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Dữ liệu đánh giá không hợp lệ.",
    };
  }

  const { supabase, userId } = await requireOwnerForAction();
  const input = parsed.data;
  const approvedAt = nextStatus === "approved" ? new Date().toISOString() : null;
  const summaryVal = input.summary || null;

  const updates: PromiseLike<{ error: { message: string } | null }>[] = [];

  if (input.eslAssessmentId && input.eslMetrics) {
    updates.push(
      supabase
        .from("assessments")
        .update({
          metrics: input.eslMetrics,
          summary: summaryVal,
          status: nextStatus,
          approved_at: approvedAt,
        })
        .eq("id", input.eslAssessmentId)
        .eq("session_id", input.sessionId)
        .eq("owner_id", userId)
    );
  }

  if (input.b1AssessmentId && input.b1Metrics) {
    const syncedB1Metrics = input.eslMetrics
      ? {
          ...input.b1Metrics,
          learningStyle: input.eslMetrics.learningStyle,
        }
      : input.b1Metrics;

    updates.push(
      supabase
        .from("assessments")
        .update({
          metrics: syncedB1Metrics,
          summary: summaryVal,
          status: nextStatus,
          approved_at: approvedAt,
        })
        .eq("id", input.b1AssessmentId)
        .eq("session_id", input.sessionId)
        .eq("owner_id", userId)
    );
  }

  if (updates.length === 0) {
    return { ok: false, error: "Không có bản đánh giá nào để cập nhật." };
  }

  const results = await Promise.all(updates);
  const firstError = results.find((r) => r.error)?.error;
  if (firstError) {
    return {
      ok: false,
      error:
        nextStatus === "approved"
          ? `Không duyệt được đánh giá: ${firstError.message}`
          : `Không lưu được bản nháp: ${firstError.message}`,
    };
  }

  revalidateFeedbackPaths(input.studentId, input.sessionId);
  return { ok: true };
}

export async function saveSessionFeedbackDraftAction(
  rawInput: unknown
): Promise<{ ok: boolean; error?: string }> {
  try {
    return await persistSessionFeedback(rawInput, "draft");
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Lỗi lưu chỉnh sửa bản nháp.",
    };
  }
}

export async function approveSessionFeedbackAction(
  rawInput: unknown
): Promise<{ ok: boolean; error?: string }> {
  try {
    return await persistSessionFeedback(rawInput, "approved");
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Lỗi khi duyệt đánh giá.",
    };
  }
}

export async function discardSessionFeedbackDraftAction(
  rawInput: unknown
): Promise<{ ok: boolean; error?: string }> {
  try {
    const parsed = discardSessionDraftsInputSchema.safeParse(rawInput);
    if (!parsed.success) {
      return { ok: false, error: "Thông tin bản nháp không hợp lệ." };
    }

    const { supabase, userId } = await requireOwnerForAction();
    const { studentId, sessionId } = parsed.data;

    const { error } = await supabase
      .from("assessments")
      .delete()
      .eq("session_id", sessionId)
      .eq("student_id", studentId)
      .eq("owner_id", userId)
      .eq("status", "draft");

    if (error) {
      return { ok: false, error: `Không xóa được bản nháp: ${error.message}` };
    }

    revalidateFeedbackPaths(studentId, sessionId);
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Lỗi xóa bản nháp.",
    };
  }
}
