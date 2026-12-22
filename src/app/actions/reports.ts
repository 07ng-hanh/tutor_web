"use server";

import { revalidatePath } from "next/cache";
import type { SubmissionSummaryLite } from "@/lib/four-skills-summary";
import { buildPhaseReportDraftContent } from "@/lib/report-builder";
import {
  createPhaseReportSchema,
  deleteReportSchema,
  saveZaloSummarySchema,
  updateReportSchema,
} from "@/lib/schemas/report";
import { requireOwnerForAction } from "@/lib/supabase/auth";
import type {
  AssessmentRow,
  PlanPhaseRow,
  PlanRow,
  ReportRow,
  StudentRow,
  SubjectRow,
} from "@/lib/types/database";

export async function createPhaseReportDraftAction(rawInput: unknown): Promise<{
  ok: boolean;
  reportId?: string;
  error?: string;
}> {
  try {
    const parsed = createPhaseReportSchema.safeParse(rawInput);
    if (!parsed.success) {
      return { ok: false, error: "Thông tin tạo báo cáo không hợp lệ." };
    }

    const { supabase, userId } = await requireOwnerForAction();
    const { studentId, phaseNumber, subjectCodes, overwriteExisting } =
      parsed.data;

    if (!overwriteExisting) {
      const { data: existing } = await supabase
        .from("reports")
        .select("id")
        .eq("student_id", studentId)
        .eq("phase_number", phaseNumber)
        .eq("owner_id", userId)
        .maybeSingle();

      if (existing) {
        return { ok: true, reportId: existing.id };
      }
    }

    const [
      { data: student },
      { data: subjects },
      { data: plans },
      { data: phases },
      { data: assessments },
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
      supabase.from("plans").select("*").eq("owner_id", userId),
      supabase
        .from("plan_phases")
        .select("*")
        .eq("owner_id", userId)
        .order("phase_number", { ascending: true }),
      supabase
        .from("assessments")
        .select("*")
        .eq("student_id", studentId)
        .eq("owner_id", userId)
        .eq("status", "approved"),
      supabase
        .from("submissions")
        .select("id, session_id, section_kind, ai_analysis, created_at")
        .eq("student_id", studentId)
        .eq("owner_id", userId)
        .eq("section_kind", "writing")
        .order("created_at", { ascending: false }),
    ]);

    if (!student) {
      return { ok: false, error: "Không tìm thấy học sinh." };
    }

    const subjectRows = (subjects ?? []) as SubjectRow[];
    const subjectIds = new Set(subjectRows.map((s) => s.id));
    const studentPlans = ((plans ?? []) as PlanRow[]).filter((p) =>
      subjectIds.has(p.subject_id)
    );
    const planIds = new Set(studentPlans.map((p) => p.id));
    const studentPhases = ((phases ?? []) as PlanPhaseRow[]).filter((ph) =>
      planIds.has(ph.plan_id)
    );

    const built = buildPhaseReportDraftContent({
      student: student as StudentRow,
      subjects: subjectRows,
      plans: studentPlans,
      phases: studentPhases,
      approvedAssessments: (assessments ?? []) as AssessmentRow[],
      submissions: (submissions ?? []) as SubmissionSummaryLite[],
      phaseNumber,
      subjectCodes,
    });

    const { data: report, error } = await supabase
      .from("reports")
      .upsert(
        {
          owner_id: userId,
          student_id: studentId,
          phase_number: phaseNumber,
          period_label: built.periodLabel,
          include_subject_codes: built.subjectCodes,
          status: "draft",
          content: built.content,
        },
        { onConflict: "student_id,phase_number" }
      )
      .select("id")
      .single();

    if (error || !report) {
      return {
        ok: false,
        error: `Không tạo được báo cáo: ${error?.message ?? ""}`,
      };
    }

    revalidatePath("/");
    revalidatePath(`/students/${studentId}`);
    return { ok: true, reportId: (report as ReportRow).id };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Lỗi tạo bản nháp báo cáo.",
    };
  }
}

export async function updateReportAction(rawInput: unknown): Promise<{
  ok: boolean;
  error?: string;
}> {
  try {
    const parsed = updateReportSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        ok: false,
        error:
          parsed.error.issues[0]?.message ?? "Nội dung báo cáo chưa hợp lệ.",
      };
    }

    const { supabase, userId } = await requireOwnerForAction();
    const input = parsed.data;

    const { error } = await supabase
      .from("reports")
      .update({
        status: input.status,
        include_subject_codes: input.includeSubjectCodes,
        period_label: input.content.periodLabel,
        content: input.content,
      })
      .eq("id", input.reportId)
      .eq("student_id", input.studentId)
      .eq("owner_id", userId);

    if (error) {
      return {
        ok: false,
        error: `Không lưu được báo cáo: ${error.message}`,
      };
    }

    revalidatePath("/");
    revalidatePath(`/students/${input.studentId}`);
    revalidatePath(`/students/${input.studentId}/reports/${input.reportId}`);
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Lỗi cập nhật báo cáo.",
    };
  }
}

export async function deleteReportAction(rawInput: unknown): Promise<{
  ok: boolean;
  error?: string;
}> {
  try {
    const parsed = deleteReportSchema.safeParse(rawInput);
    if (!parsed.success) {
      return { ok: false, error: "Thông tin xóa báo cáo không hợp lệ." };
    }

    const { supabase, userId } = await requireOwnerForAction();
    const { reportId, studentId } = parsed.data;

    const { error } = await supabase
      .from("reports")
      .delete()
      .eq("id", reportId)
      .eq("student_id", studentId)
      .eq("owner_id", userId);

    if (error) {
      return {
        ok: false,
        error: `Không xóa được báo cáo: ${error.message}`,
      };
    }

    revalidatePath("/");
    revalidatePath(`/students/${studentId}`);
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Lỗi xóa báo cáo.",
    };
  }
}

export async function saveSessionZaloSummaryAction(rawInput: unknown): Promise<{
  ok: boolean;
  error?: string;
}> {
  try {
    const parsed = saveZaloSummarySchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        ok: false,
        error:
          parsed.error.issues[0]?.message ?? "Tóm tắt Zalo không hợp lệ.",
      };
    }

    const { supabase, userId } = await requireOwnerForAction();
    const { sessionId, studentId, zaloSummary } = parsed.data;

    const { error } = await supabase
      .from("sessions")
      .update({ zalo_summary: zaloSummary })
      .eq("id", sessionId)
      .eq("student_id", studentId)
      .eq("owner_id", userId);

    if (error) {
      return {
        ok: false,
        error: `Không lưu được tóm tắt Zalo: ${error.message}`,
      };
    }

    revalidatePath(`/students/${studentId}/sessions/${sessionId}`);
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Lỗi lưu tóm tắt Zalo.",
    };
  }
}
