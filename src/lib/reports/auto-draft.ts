import type { SupabaseClient } from "@supabase/supabase-js";
import { getTodayIsoDateVN } from "@/lib/date-utils";
import type { SubmissionSummaryLite } from "@/lib/four-skills-summary";
import { buildPhaseReportDraftContent } from "@/lib/report-builder";
import type {
  AssessmentRow,
  PlanPhaseRow,
  PlanRow,
  StudentRow,
  SubjectRow,
} from "@/lib/types/database";

export async function ensureEndedPhaseDraftReports(
  supabase: SupabaseClient,
  userId: string,
  studentId: string
): Promise<number> {
  const todayIso = getTodayIsoDateVN();

  const [
    { data: student },
    { data: subjects },
    { data: plans },
    { data: phases },
    { data: assessments },
    { data: submissions },
    { data: existingReports },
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
    supabase
      .from("reports")
      .select("phase_number")
      .eq("student_id", studentId)
      .eq("owner_id", userId),
  ]);

  if (!student) return 0;

  const studentRow = student as StudentRow;
  const subjectRows = (subjects ?? []) as SubjectRow[];
  const subjectIds = new Set(subjectRows.map((s) => s.id));
  const studentPlans = ((plans ?? []) as PlanRow[]).filter((p) =>
    subjectIds.has(p.subject_id)
  );
  const planIds = new Set(studentPlans.map((p) => p.id));
  const studentPhases = ((phases ?? []) as PlanPhaseRow[]).filter((ph) =>
    planIds.has(ph.plan_id)
  );

  const existingPhaseNumbers = new Set(
    (existingReports ?? []).map((r) => Number(r.phase_number))
  );

  const endedPhaseNumbers = Array.from(
    new Set(
      studentPhases
        .filter((ph) => ph.status === "completed" || ph.end_date <= todayIso)
        .map((ph) => ph.phase_number)
    )
  ).filter((phaseNumber) => !existingPhaseNumbers.has(phaseNumber));

  if (endedPhaseNumbers.length === 0) return 0;

  const inserts = endedPhaseNumbers.map((phaseNumber) => {
    const built = buildPhaseReportDraftContent({
      student: studentRow,
      subjects: subjectRows,
      plans: studentPlans,
      phases: studentPhases,
      approvedAssessments: (assessments ?? []) as AssessmentRow[],
      submissions: (submissions ?? []) as SubmissionSummaryLite[],
      phaseNumber,
    });

    return {
      owner_id: userId,
      student_id: studentRow.id,
      phase_number: phaseNumber,
      period_label: built.periodLabel,
      include_subject_codes: built.subjectCodes,
      status: "draft" as const,
      content: built.content,
    };
  });

  const { error } = await supabase
    .from("reports")
    .upsert(inserts, { onConflict: "student_id,phase_number" });

  return error ? 0 : inserts.length;
}
