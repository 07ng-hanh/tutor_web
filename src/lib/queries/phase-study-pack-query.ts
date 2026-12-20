import type { SupabaseClient } from "@supabase/supabase-js";
import {
  buildPhaseStudyPacks,
  type PhaseStudyPack,
  type PhaseSubmissionLite,
} from "@/lib/phase-study-pack";
import type {
  PlanPhaseRow,
  PlanRow,
  SessionRow,
  StudentRow,
  SubjectRow,
} from "@/lib/types/database";

export async function fetchStudentPhaseStudyPack(
  supabase: SupabaseClient,
  userId: string,
  studentId: string,
  phaseNumber: number
): Promise<{ student: StudentRow; pack: PhaseStudyPack } | null> {
  const [
    { data: student },
    { data: subjects },
    { data: sessions },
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
      .from("sessions")
      .select("*")
      .eq("student_id", studentId)
      .eq("owner_id", userId)
      .order("session_date", { ascending: true })
      .order("session_number", { ascending: true }),
    supabase
      .from("submissions")
      .select("id, session_id, section_kind, title, ai_analysis, created_at, updated_at")
      .eq("student_id", studentId)
      .eq("owner_id", userId)
      .in("section_kind", ["vocabulary", "grammar"])
      .order("created_at", { ascending: true }),
  ]);

  if (!student) return null;

  const studentRow = student as StudentRow;
  const subjectRows = (subjects ?? []) as SubjectRow[];
  const subjectIds = subjectRows.map((s) => s.id);

  const { data: plans } =
    subjectIds.length > 0
      ? await supabase
          .from("plans")
          .select("*")
          .eq("owner_id", userId)
          .in("subject_id", subjectIds)
      : { data: [] };

  const planRows = (plans ?? []) as PlanRow[];
  const planIds = planRows.map((p) => p.id);

  const { data: phases } =
    planIds.length > 0
      ? await supabase
          .from("plan_phases")
          .select("*")
          .eq("owner_id", userId)
          .in("plan_id", planIds)
          .order("phase_number", { ascending: true })
      : { data: [] };

  const currentPhaseNumber = subjectRows[0]?.current_phase_index ?? null;
  const packs = buildPhaseStudyPacks({
    studentStartDate: studentRow.start_date,
    currentPhaseNumber,
    phases: (phases ?? []) as PlanPhaseRow[],
    sessions: (sessions ?? []) as SessionRow[],
    submissions: (submissions ?? []) as PhaseSubmissionLite[],
  });

  const pack = packs.find((p) => p.phaseNumber === phaseNumber);
  if (!pack) return null;

  return { student: studentRow, pack };
}
