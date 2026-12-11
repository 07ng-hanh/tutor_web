"use server";

import { revalidatePath } from "next/cache";
import { generateStructuredSessionFeedback } from "@/lib/ai/generate-feedback";
import {
  discardDraftInputSchema,
  generateFeedbackInputSchema,
  reviewAssessmentInputSchema,
} from "@/lib/schemas/ai-feedback";
import { requireOwnerForAction } from "@/lib/supabase/auth";
import type {
  NoteRow,
  SessionRow,
  StudentRow,
  SubjectRow,
  SubmissionRow,
} from "@/lib/types/database";

export async function generateSessionFeedbackDraftAction(
  rawInput: unknown
): Promise<{ ok: boolean; assessmentId?: string; error?: string }> {
  try {
    const parsed = generateFeedbackInputSchema.safeParse(rawInput);
    if (!parsed.success) {
      return { ok: false, error: "Thông tin yêu cầu phân tích không hợp lệ." };
    }

    const { supabase, userId } = await requireOwnerForAction();
    const { studentId, sessionId, subjectId } = parsed.data;

    const [
      { data: student },
      { data: subject },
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
        .eq("id", subjectId)
        .eq("student_id", studentId)
        .eq("owner_id", userId)
        .maybeSingle(),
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

    if (!student || !subject || !session) {
      return {
        ok: false,
        error: "Không tìm thấy học sinh, môn học hoặc buổi học.",
      };
    }

    const relevantNotes = ((notes ?? []) as NoteRow[]).filter(
      (n) => n.subject_id === null || n.subject_id === subject.id
    );
    const relevantSubmissions = ((submissions ?? []) as SubmissionRow[]).filter(
      (sub) => sub.subject_id === null || sub.subject_id === subject.id
    );

    if (relevantNotes.length === 0 && relevantSubmissions.length === 0) {
      return {
        ok: false,
        error:
          "Buổi học chưa có ghi chú thô hoặc bài làm nào. Hãy nhập ghi chú hoặc upload bài làm trước khi sinh feedback.",
      };
    }

    const aiResult = await generateStructuredSessionFeedback({
      supabase,
      student: student as StudentRow,
      subject: subject as SubjectRow,
      session: session as SessionRow,
      notes: relevantNotes,
      submissions: relevantSubmissions,
    });

    // Strict human-in-the-loop: always save AI output as draft with approved_at = null
    const { data: saved, error: upsertErr } = await supabase
      .from("assessments")
      .upsert(
        {
          owner_id: userId,
          session_id: session.id,
          student_id: student.id,
          subject_id: subject.id,
          is_intake: session.session_type === "intake",
          status: "draft",
          source: "ai_draft",
          metrics: aiResult.metrics,
          evidence: aiResult.evidence,
          summary: aiResult.summary,
          approved_at: null,
        },
        { onConflict: "session_id,subject_id" }
      )
      .select("id")
      .single();

    if (upsertErr || !saved) {
      return {
        ok: false,
        error: `Không lưu được bản nháp feedback: ${upsertErr?.message ?? ""}`,
      };
    }

    revalidatePath("/");
    revalidatePath(`/students/${student.id}`);
    revalidatePath(`/students/${student.id}/sessions/${session.id}`);
    revalidatePath(`/students/${student.id}/sessions/${session.id}/review`);

    return { ok: true, assessmentId: saved.id };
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

export async function saveAssessmentDraftEditsAction(
  rawInput: unknown
): Promise<{ ok: boolean; error?: string }> {
  try {
    const parsed = reviewAssessmentInputSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Dữ liệu bản nháp không hợp lệ.",
      };
    }

    const { supabase, userId } = await requireOwnerForAction();
    const input = parsed.data;

    const { error } = await supabase
      .from("assessments")
      .update({
        metrics: input.metrics,
        summary: input.summary || null,
        status: "draft",
        approved_at: null,
      })
      .eq("id", input.assessmentId)
      .eq("owner_id", userId);

    if (error) {
      return { ok: false, error: `Không lưu được bản nháp: ${error.message}` };
    }

    revalidatePath("/");
    revalidatePath(`/students/${input.studentId}`);
    revalidatePath(`/students/${input.studentId}/sessions/${input.sessionId}`);
    revalidatePath(`/students/${input.studentId}/sessions/${input.sessionId}/review`);
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Lỗi lưu chỉnh sửa bản nháp.",
    };
  }
}

export async function approveAssessmentDraftAction(
  rawInput: unknown
): Promise<{ ok: boolean; error?: string }> {
  try {
    const parsed = reviewAssessmentInputSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Dữ liệu đánh giá không hợp lệ.",
      };
    }

    const { supabase, userId } = await requireOwnerForAction();
    const input = parsed.data;

    const { error } = await supabase
      .from("assessments")
      .update({
        metrics: input.metrics,
        summary: input.summary || null,
        status: "approved",
        approved_at: new Date().toISOString(),
      })
      .eq("id", input.assessmentId)
      .eq("owner_id", userId);

    if (error) {
      return { ok: false, error: `Không duyệt được đánh giá: ${error.message}` };
    }

    revalidatePath("/");
    revalidatePath(`/students/${input.studentId}`);
    revalidatePath(`/students/${input.studentId}/sessions/${input.sessionId}`);
    revalidatePath(`/students/${input.studentId}/sessions/${input.sessionId}/review`);
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Lỗi khi duyệt đánh giá.",
    };
  }
}

export async function discardAssessmentDraftAction(
  rawInput: unknown
): Promise<{ ok: boolean; error?: string }> {
  try {
    const parsed = discardDraftInputSchema.safeParse(rawInput);
    if (!parsed.success) {
      return { ok: false, error: "Thông tin bản nháp không hợp lệ." };
    }

    const { supabase, userId } = await requireOwnerForAction();
    const { assessmentId, studentId, sessionId } = parsed.data;

    const { error } = await supabase
      .from("assessments")
      .delete()
      .eq("id", assessmentId)
      .eq("owner_id", userId)
      .eq("status", "draft");

    if (error) {
      return { ok: false, error: `Không xóa được bản nháp: ${error.message}` };
    }

    revalidatePath("/");
    revalidatePath(`/students/${studentId}`);
    revalidatePath(`/students/${studentId}/sessions/${sessionId}`);
    revalidatePath(`/students/${studentId}/sessions/${sessionId}/review`);
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Lỗi xóa bản nháp.",
    };
  }
}
