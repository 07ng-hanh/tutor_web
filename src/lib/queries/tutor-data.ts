import type { SupabaseClient } from "@supabase/supabase-js";
import { getTodayIsoDateVN, shiftIsoDate } from "@/lib/date-utils";
import {
  buildSubjectComparison,
  type DiffTone,
} from "@/lib/progress-comparison";
import { ensureEndedPhaseDraftReports } from "@/lib/reports/auto-draft";
import type { PhaseSubmissionLite } from "@/lib/phase-study-pack";
import type {
  AssessmentRow,
  AssignmentRow,
  ErrorItemRow,
  ExamRow,
  ExamUsageRow,
  NoteRow,
  PlanPhaseRow,
  PlanRow,
  ReportRow,
  SessionRow,
  SessionSubjectRow,
  StudentRow,
  SubjectRow,
  SubjectTemplateRow,
  SubmissionRow,
  TextbookVocabBatchRow,
  TuitionPaymentRow,
  VocabCardRow,
} from "@/lib/types/database";

export interface DashboardRowData {
  subjectId: string;
  subjectCode: string;
  subjectName: string;
  studentId: string;
  studentCode: string;
  studentName: string;
  targetLevel: string | null;
  latestSessionId: string | null;
  latestSessionLabel: string;
  currentPhaseName: string;
  phaseStatus: "on_track" | "delayed" | "completed";
  expectedSummary: string;
  actualSummary: string;
  diffLabel: string;
  diffTone: DiffTone;
  alertCount: number;
  hasIntakeApproved: boolean;
  pendingHomeworkCount: number;
  draftCount: number;
  latestDraftSessionId: string | null;
}

export interface UpcomingSessionItem {
  sessionId: string;
  studentId: string;
  studentCode: string;
  studentName: string;
  sessionNumber: number;
  sessionDate: string;
  startTime: string | null;
  durationMinutes: number;
  deliveryMode: "offline" | "online";
  meetingUrl: string | null;
  subjectCodes: string[];
}

export async function fetchDashboardData(
  supabase: SupabaseClient,
  userId: string
): Promise<{
  rows: DashboardRowData[];
  primaryStudentId: string | undefined;
  studentsCount: number;
  draftReports: ReportRow[];
  templates: SubjectTemplateRow[];
  existingStudentCodes: string[];
  upcomingSessions: UpcomingSessionItem[];
}> {
  const [
    { data: students },
    { data: subjects },
    { data: templatesData },
    { data: plans },
    { data: phases },
    { data: sessions },
    { data: sessionSubjects },
    { data: assessments },
    { data: assignmentsData },
  ] = await Promise.all([
    supabase
      .from("students")
      .select("*")
      .eq("owner_id", userId)
      .order("created_at", { ascending: true }),
    supabase
      .from("subjects")
      .select("*")
      .eq("owner_id", userId)
      .order("created_at", { ascending: true }),
    supabase
      .from("subject_templates")
      .select("*")
      .eq("owner_id", userId)
      .order("code", { ascending: true }),
    supabase.from("plans").select("*").eq("owner_id", userId),
    supabase
      .from("plan_phases")
      .select("*")
      .eq("owner_id", userId)
      .order("phase_number", { ascending: true }),
    supabase
      .from("sessions")
      .select("*")
      .eq("owner_id", userId)
      .order("session_date", { ascending: false })
      .order("session_number", { ascending: false }),
    supabase.from("session_subjects").select("*").eq("owner_id", userId),
    supabase
      .from("assessments")
      .select("*")
      .eq("owner_id", userId)
      .order("created_at", { ascending: false }),
    supabase
      .from("assignments")
      .select("id, student_id, subject_id, status")
      .eq("owner_id", userId)
      .eq("status", "assigned"),
  ]);

  const studentRows = (students ?? []) as StudentRow[];
  if (studentRows.length > 0) {
    await Promise.all(
      studentRows.map((s) =>
        ensureEndedPhaseDraftReports(supabase, userId, s.id)
      )
    );
  }

  const { data: reportsData } = await supabase
    .from("reports")
    .select("*")
    .eq("owner_id", userId)
    .order("phase_number", { ascending: false });

  const draftReports = ((reportsData ?? []) as ReportRow[]).filter(
    (r) => r.status === "draft"
  );
  const subjectRows = (subjects ?? []) as SubjectRow[];
  const planRows = (plans ?? []) as PlanRow[];
  const phaseRows = (phases ?? []) as PlanPhaseRow[];
  const sessionRows = (sessions ?? []) as SessionRow[];
  const sessionSubRows = (sessionSubjects ?? []) as SessionSubjectRow[];
  const assessmentRows = (assessments ?? []) as AssessmentRow[];
  const pendingAssignmentRows = (assignmentsData ?? []) as Array<{
    id: string;
    student_id: string;
    subject_id: string | null;
    status: string;
  }>;
  const templateRows = (templatesData ?? []) as SubjectTemplateRow[];

  const studentMap = new Map(studentRows.map((s) => [s.id, s]));
  const subjectById = new Map(subjectRows.map((s) => [s.id, s]));
  const planBySubject = new Map(planRows.map((p) => [p.subject_id, p]));
  const sessionMap = new Map(sessionRows.map((s) => [s.id, s]));
  const todayIso = getTodayIsoDateVN();
  const horizonIso = shiftIsoDate(todayIso, 2);

  const upcomingSessions: UpcomingSessionItem[] = sessionRows
    .filter(
      (s) =>
        s.status !== "cancelled" &&
        s.status !== "completed" &&
        s.session_date >= todayIso &&
        s.session_date <= horizonIso
    )
    .sort((a, b) => {
      const dateCmp = a.session_date.localeCompare(b.session_date);
      if (dateCmp !== 0) return dateCmp;
      return (a.start_time ?? "23:59").localeCompare(b.start_time ?? "23:59");
    })
    .flatMap((sess) => {
      const st = studentMap.get(sess.student_id);
      if (!st) return [];
      const codes = sessionSubRows
        .filter((ss) => ss.session_id === sess.id)
        .map((ss) => subjectById.get(ss.subject_id)?.code)
        .filter((c): c is string => Boolean(c));
      return [
        {
          sessionId: sess.id,
          studentId: st.id,
          studentCode: st.student_code,
          studentName: st.full_name,
          sessionNumber: sess.session_number,
          sessionDate: sess.session_date,
          startTime: sess.start_time,
          durationMinutes: sess.duration_minutes,
          deliveryMode: sess.delivery_mode,
          meetingUrl: sess.meeting_url,
          subjectCodes: codes,
        },
      ];
    });

  const rows: DashboardRowData[] = subjectRows.flatMap((subject) => {
    const student = studentMap.get(subject.student_id);
    if (!student) return [];

    const plan = planBySubject.get(subject.id);
    const subjectPhases = plan
      ? phaseRows.filter((p) => p.plan_id === plan.id)
      : [];
    const currentPhase =
      subjectPhases.find((p) => p.phase_number === subject.current_phase_index) ??
      subjectPhases[0];

    const linkedSessionIds = new Set(
      sessionSubRows
        .filter((ss) => ss.subject_id === subject.id)
        .map((ss) => ss.session_id)
    );
    const subjectSessions = sessionRows.filter(
      (s) => s.student_id === student.id && linkedSessionIds.has(s.id)
    );
    const latestSession =
      subjectSessions[0] ??
      sessionRows.find((s) => s.student_id === student.id) ??
      null;

    const subjectAssessments = assessmentRows.filter(
      (a) => a.subject_id === subject.id
    );
    const approvedAssessments = subjectAssessments.filter(
      (a) => a.status === "approved"
    );
    const approvedIntake = approvedAssessments.find((a) => a.is_intake);
    const latestApproved = approvedAssessments[0];
    const draftAssessments = subjectAssessments.filter(
      (a) => a.status === "draft"
    );
    const draftCount = draftAssessments.length;

    const comparison = buildSubjectComparison({
      subjectCode: subject.code,
      currentPhase,
      allPhases: subjectPhases,
      approvedAssessments,
      todayIso,
    });

    let actualSummary = "Chưa có đánh giá đã duyệt";
    if (latestApproved) {
      const metrics = latestApproved.metrics as Record<string, unknown>;
      if (subject.code === "ESL" && metrics.levels && typeof metrics.levels === "object") {
        const lv = metrics.levels as Record<string, string>;
        actualSummary = `L:${lv.listening ?? "?"} S:${lv.speaking ?? "?"} R:${lv.reading ?? "?"} W:${lv.writing ?? "?"}`;
      } else if (
        (subject.code === "B1_PRELIM" || subject.code === "AEAS") &&
        Array.isArray(metrics.scoreBySection)
      ) {
        const sections = metrics.scoreBySection as Array<{
          section?: string;
          correct?: number;
          total?: number;
        }>;
        const totalCorrect = sections.reduce((acc, item) => acc + (item.correct ?? 0), 0);
        const totalMax = sections.reduce((acc, item) => acc + (item.total ?? 0), 0);
        actualSummary =
          totalMax > 0
            ? `${totalCorrect}/${totalMax} (${Math.round((totalCorrect / totalMax) * 100)}%)`
            : "Đã duyệt đánh giá B1 Preliminary";
      } else {
        actualSummary = "Đã lưu đánh giá đã duyệt";
      }
    }

    let latestSessionLabel = "Chưa có buổi học";
    if (latestSession) {
      const typeLabel =
        latestSession.session_type === "intake" ? "Đầu vào" : `Buổi ${latestSession.session_number}`;
      latestSessionLabel = `${typeLabel} (${latestSession.session_date.slice(8, 10)}/${latestSession.session_date.slice(5, 7)})`;
    }

    const expectedSummary = currentPhase
      ? currentPhase.expected_skills || currentPhase.expected_vocab || "Theo lộ trình"
      : student.target_level ?? "Chưa có Plan";

    const pendingHomeworkCount = pendingAssignmentRows.filter(
      (a) =>
        a.student_id === student.id &&
        (a.subject_id === subject.id || a.subject_id === null)
    ).length;

    return [
      {
        subjectId: subject.id,
        subjectCode: subject.code,
        subjectName: subject.name,
        studentId: student.id,
        studentCode: student.student_code,
        studentName: student.full_name,
        targetLevel: student.target_level,
        latestSessionId: latestSession?.id ?? sessionMap.values().next().value?.id ?? null,
        latestSessionLabel,
        currentPhaseName: currentPhase?.name ?? `Phase ${subject.current_phase_index}`,
        phaseStatus: currentPhase?.status ?? "on_track",
        expectedSummary,
        actualSummary,
        diffLabel: comparison.overallDiffLabel,
        diffTone: comparison.overallTone,
        alertCount: comparison.alerts.length,
        hasIntakeApproved: Boolean(approvedIntake),
        pendingHomeworkCount,
        draftCount,
        latestDraftSessionId: draftAssessments[0]?.session_id ?? null,
      },
    ];
  });

  return {
    rows,
    primaryStudentId: studentRows[0]?.id,
    studentsCount: studentRows.length,
    draftReports,
    templates: templateRows,
    existingStudentCodes: studentRows.map((s) => s.student_code),
    upcomingSessions,
  };
}

export async function fetchStudentDetailData(
  supabase: SupabaseClient,
  userId: string,
  studentId: string
) {
  await ensureEndedPhaseDraftReports(supabase, userId, studentId);

  const [
    { data: student },
    { data: subjects },
    { data: templates },
    { data: sessions },
    { data: sessionSubjects },
    { data: assessments },
    { data: notes },
    { data: submissions },
    { data: reports },
    { data: assignments },
    { data: vocabCards },
    { data: examUsages },
    { data: exams },
    { data: errorItems },
    { data: textbookBatches },
    { data: tuitionPayments },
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
      .from("subject_templates")
      .select("*")
      .eq("owner_id", userId)
      .order("code", { ascending: true }),
    supabase
      .from("sessions")
      .select("*")
      .eq("student_id", studentId)
      .eq("owner_id", userId)
      .order("session_number", { ascending: false })
      .order("session_date", { ascending: false }),
    supabase
      .from("session_subjects")
      .select("*")
      .eq("owner_id", userId),
    supabase
      .from("assessments")
      .select("*")
      .eq("student_id", studentId)
      .eq("owner_id", userId)
      .order("created_at", { ascending: false }),
    supabase
      .from("notes")
      .select("*")
      .eq("student_id", studentId)
      .eq("owner_id", userId)
      .order("updated_at", { ascending: false }),
    supabase
      .from("submissions")
      .select("id, session_id, section_kind, title, ai_analysis, created_at, updated_at")
      .eq("student_id", studentId)
      .eq("owner_id", userId)
      .order("created_at", { ascending: true }),
    supabase
      .from("reports")
      .select("*")
      .eq("student_id", studentId)
      .eq("owner_id", userId)
      .order("phase_number", { ascending: false }),
    supabase
      .from("assignments")
      .select("*")
      .eq("student_id", studentId)
      .eq("owner_id", userId)
      .order("due_date", { ascending: true, nullsFirst: false })
      .order("created_at", { ascending: false }),
    supabase
      .from("vocab_cards")
      .select("*")
      .eq("student_id", studentId)
      .eq("owner_id", userId)
      .order("fsrs_due", { ascending: true }),
    supabase
      .from("exam_usages")
      .select("*")
      .eq("student_id", studentId)
      .eq("owner_id", userId)
      .order("assigned_date", { ascending: false }),
    supabase
      .from("exams")
      .select(
        "id, owner_id, title, file_type, storage_path, file_name, mime_type, file_size_bytes, exam_type, skill, question_type, topic, cefr_level, duration_minutes, has_answer_key, notes, ai_suggested_labels, label_status, created_at, updated_at"
      )
      .eq("owner_id", userId)
      .order("created_at", { ascending: false }),
    supabase
      .from("error_items")
      .select("*")
      .eq("student_id", studentId)
      .eq("owner_id", userId)
      .order("status", { ascending: true })
      .order("occurrence_count", { ascending: false })
      .order("last_seen_date", { ascending: false }),
    supabase
      .from("textbook_vocab_batches")
      .select("*")
      .eq("student_id", studentId)
      .eq("owner_id", userId)
      .order("created_at", { ascending: false }),
    supabase
      .from("tuition_payments")
      .select("*")
      .eq("student_id", studentId)
      .eq("owner_id", userId)
      .order("paid_date", { ascending: false, nullsFirst: true })
      .order("created_at", { ascending: false }),
  ]);

  if (!student) return null;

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

  return {
    student: student as StudentRow,
    subjects: subjectRows,
    templates: (templates ?? []) as SubjectTemplateRow[],
    plans: planRows,
    phases: (phases ?? []) as PlanPhaseRow[],
    sessions: (sessions ?? []) as SessionRow[],
    sessionSubjects: (sessionSubjects ?? []) as SessionSubjectRow[],
    assessments: (assessments ?? []) as AssessmentRow[],
    notes: (notes ?? []) as NoteRow[],
    submissionCountsBySession: (submissions ?? []) as Array<{
      id: string;
      session_id: string;
    }>,
    submissions: (submissions ?? []) as PhaseSubmissionLite[],
    reports: (reports ?? []) as ReportRow[],
    assignments: (assignments ?? []) as AssignmentRow[],
    vocabCards: (vocabCards ?? []) as VocabCardRow[],
    examUsages: (examUsages ?? []) as ExamUsageRow[],
    exams: (exams ?? []) as ExamRow[],
    errorItems: (errorItems ?? []) as ErrorItemRow[],
    textbookBatches: (textbookBatches ?? []) as TextbookVocabBatchRow[],
    tuitionPayments: (tuitionPayments ?? []) as TuitionPaymentRow[],
  };
}

export async function fetchReportDetailData(
  supabase: SupabaseClient,
  userId: string,
  studentId: string,
  reportId: string
) {
  const [{ data: report }, { data: student }, { data: subjects }] =
    await Promise.all([
      supabase
        .from("reports")
        .select("*")
        .eq("id", reportId)
        .eq("student_id", studentId)
        .eq("owner_id", userId)
        .maybeSingle(),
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
    ]);

  if (!report || !student) return null;

  return {
    report: report as ReportRow,
    student: student as StudentRow,
    subjects: (subjects ?? []) as SubjectRow[],
  };
}

export async function fetchSessionWorkspaceData(
  supabase: SupabaseClient,
  userId: string,
  studentId: string,
  sessionId: string
) {
  const [
    { data: student },
    { data: session },
    { data: subjects },
    { data: sessionSubjects },
    { data: notes },
    { data: submissions },
    { data: assessments },
    { data: assignments },
    { data: examUsages },
    { data: exams },
    { data: vocabCards },
  ] = await Promise.all([
    supabase
      .from("students")
      .select("*")
      .eq("id", studentId)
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
      .from("notes")
      .select("*")
      .eq("session_id", sessionId)
      .eq("owner_id", userId)
      .order("created_at", { ascending: false }),
    supabase
      .from("submissions")
      .select("*")
      .eq("session_id", sessionId)
      .eq("owner_id", userId)
      .order("created_at", { ascending: false }),
    supabase
      .from("assessments")
      .select("*")
      .eq("session_id", sessionId)
      .eq("owner_id", userId)
      .order("created_at", { ascending: false }),
    supabase
      .from("assignments")
      .select("*")
      .eq("student_id", studentId)
      .eq("owner_id", userId)
      .order("due_date", { ascending: true, nullsFirst: false })
      .order("created_at", { ascending: false }),
    supabase
      .from("exam_usages")
      .select("*")
      .eq("student_id", studentId)
      .eq("owner_id", userId)
      .order("assigned_date", { ascending: false }),
    supabase
      .from("exams")
      .select(
        "id, owner_id, title, file_type, storage_path, file_name, mime_type, file_size_bytes, exam_type, skill, question_type, topic, cefr_level, duration_minutes, has_answer_key, notes, ai_suggested_labels, label_status, created_at, updated_at"
      )
      .eq("owner_id", userId)
      .order("created_at", { ascending: false }),
    supabase
      .from("vocab_cards")
      .select("*")
      .eq("student_id", studentId)
      .eq("owner_id", userId)
      .order("fsrs_due", { ascending: true }),
  ]);

  if (!student || !session) return null;

  const allStudentAssignments = (assignments ?? []) as AssignmentRow[];
  const allStudentExamUsages = (examUsages ?? []) as ExamUsageRow[];

  return {
    student: student as StudentRow,
    session: session as SessionRow,
    subjects: (subjects ?? []) as SubjectRow[],
    sessionSubjects: (sessionSubjects ?? []) as SessionSubjectRow[],
    notes: (notes ?? []) as NoteRow[],
    submissions: (submissions ?? []) as SubmissionRow[],
    assessments: (assessments ?? []) as AssessmentRow[],
    pendingAssignments: allStudentAssignments.filter(
      (a) =>
        a.status === "assigned" ||
        (a.status === "missed" && a.session_id !== sessionId)
    ),
    sessionAssignments: allStudentAssignments.filter(
      (a) => a.session_id === sessionId
    ),
    sessionExamUsages: allStudentExamUsages.filter(
      (u) => u.session_id === sessionId
    ),
    studentExamUsages: allStudentExamUsages,
    exams: (exams ?? []) as ExamRow[],
    vocabCards: (vocabCards ?? []) as VocabCardRow[],
  };
}
