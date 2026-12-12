import type { SupabaseClient } from "@supabase/supabase-js";
import { getTodayIsoDateVN, shiftIsoDate } from "@/lib/date-utils";
import type { UpcomingSessionItem } from "@/lib/queries/tutor-data";
import type {
  ExamRow,
  ExamUsageRow,
  SessionRow,
  SessionSubjectRow,
  StudentRow,
  SubjectRow,
  SubjectTemplateRow,
  WeeklyScheduleSlotRow,
} from "@/lib/types/database";

export async function fetchExamBankData(
  supabase: SupabaseClient,
  userId: string
): Promise<{
  exams: ExamRow[];
  usages: ExamUsageRow[];
  students: StudentRow[];
  subjects: SubjectRow[];
  sessions: SessionRow[];
}> {
  const [
    { data: exams },
    { data: usages },
    { data: students },
    { data: subjects },
    { data: sessions },
  ] = await Promise.all([
    supabase
      .from("exams")
      .select(
        "id, owner_id, title, file_type, storage_path, file_name, mime_type, file_size_bytes, exam_type, skill, question_type, topic, cefr_level, duration_minutes, has_answer_key, notes, ai_suggested_labels, label_status, created_at, updated_at"
      )
      .eq("owner_id", userId)
      .order("created_at", { ascending: false }),
    supabase
      .from("exam_usages")
      .select("*")
      .eq("owner_id", userId)
      .order("assigned_date", { ascending: false }),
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
      .from("sessions")
      .select("*")
      .eq("owner_id", userId)
      .order("session_date", { ascending: false })
      .order("session_number", { ascending: false })
      .limit(40),
  ]);

  return {
    exams: (exams ?? []) as ExamRow[],
    usages: (usages ?? []) as ExamUsageRow[],
    students: (students ?? []) as StudentRow[],
    subjects: (subjects ?? []) as SubjectRow[],
    sessions: (sessions ?? []) as SessionRow[],
  };
}

export interface ScheduleSessionItem extends SessionRow {
  studentCode: string;
  studentName: string;
  subjectCodes: string[];
}

export async function fetchWeeklyScheduleData(
  supabase: SupabaseClient,
  userId: string,
  weekStartIso: string
): Promise<{
  weekSessions: ScheduleSessionItem[];
  upcomingSessions: UpcomingSessionItem[];
  scheduleSlots: WeeklyScheduleSlotRow[];
  students: StudentRow[];
  subjects: SubjectRow[];
}> {
  const weekEndIso = shiftIsoDate(weekStartIso, 6);
  const todayIso = getTodayIsoDateVN();
  const reminderHorizonIso = shiftIsoDate(todayIso, 2);

  const [
    { data: weekRows },
    { data: upcomingRows },
    { data: slotsData },
    { data: students },
    { data: subjects },
    { data: sessionSubjects },
  ] = await Promise.all([
    supabase
      .from("sessions")
      .select("*")
      .eq("owner_id", userId)
      .gte("session_date", weekStartIso)
      .lte("session_date", weekEndIso)
      .order("session_date", { ascending: true })
      .order("start_time", { ascending: true, nullsFirst: false }),
    supabase
      .from("sessions")
      .select("*")
      .eq("owner_id", userId)
      .neq("status", "cancelled")
      .neq("status", "completed")
      .gte("session_date", todayIso)
      .lte("session_date", reminderHorizonIso)
      .order("session_date", { ascending: true })
      .order("start_time", { ascending: true, nullsFirst: false }),
    supabase
      .from("weekly_schedule_slots")
      .select("*")
      .eq("owner_id", userId)
      .order("weekday", { ascending: true })
      .order("start_time", { ascending: true }),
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
    supabase.from("session_subjects").select("*").eq("owner_id", userId),
  ]);

  const studentRows = (students ?? []) as StudentRow[];
  const subjectRows = (subjects ?? []) as SubjectRow[];
  const sessionSubRows = (sessionSubjects ?? []) as SessionSubjectRow[];

  const studentMap = new Map(studentRows.map((s) => [s.id, s]));
  const subjectById = new Map(subjectRows.map((s) => [s.id, s]));

  const subjectCodesForSession = (sessionId: string): string[] =>
    sessionSubRows
      .filter((ss) => ss.session_id === sessionId)
      .map((ss) => subjectById.get(ss.subject_id)?.code)
      .filter((c): c is string => Boolean(c));

  const weekSessions: ScheduleSessionItem[] = ((weekRows ?? []) as SessionRow[]).flatMap(
    (sess) => {
      const st = studentMap.get(sess.student_id);
      if (!st) return [];
      return [
        {
          ...sess,
          studentCode: st.student_code,
          studentName: st.full_name,
          subjectCodes: subjectCodesForSession(sess.id),
        },
      ];
    }
  );

  const upcomingSessions: UpcomingSessionItem[] = (
    (upcomingRows ?? []) as SessionRow[]
  ).flatMap((sess) => {
    const st = studentMap.get(sess.student_id);
    if (!st) return [];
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
        subjectCodes: subjectCodesForSession(sess.id),
      },
    ];
  });

  return {
    weekSessions,
    upcomingSessions,
    scheduleSlots: (slotsData ?? []) as WeeklyScheduleSlotRow[],
    students: studentRows,
    subjects: subjectRows,
  };
}

export interface StudentDirectoryItem {
  student: StudentRow;
  subjects: SubjectRow[];
  nextSession: SessionRow | null;
  latestSession: SessionRow | null;
  nextSessionSubjectCodes: string[];
  recurringSlots: WeeklyScheduleSlotRow[];
  pendingHomeworkCount: number;
}

export async function fetchStudentsDirectoryData(
  supabase: SupabaseClient,
  userId: string
): Promise<{
  items: StudentDirectoryItem[];
  templates: SubjectTemplateRow[];
  existingStudentCodes: string[];
}> {
  const todayIso = getTodayIsoDateVN();
  const [
    { data: studentsData },
    { data: subjectsData },
    { data: templatesData },
    { data: sessionsData },
    { data: sessionSubjectsData },
    { data: slotsData },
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
    supabase
      .from("sessions")
      .select("*")
      .eq("owner_id", userId)
      .order("session_date", { ascending: true })
      .order("start_time", { ascending: true, nullsFirst: false }),
    supabase.from("session_subjects").select("*").eq("owner_id", userId),
    supabase
      .from("weekly_schedule_slots")
      .select("*")
      .eq("owner_id", userId)
      .eq("is_active", true)
      .order("weekday", { ascending: true })
      .order("start_time", { ascending: true }),
    supabase
      .from("assignments")
      .select("id, student_id")
      .eq("owner_id", userId)
      .eq("status", "assigned"),
  ]);

  const students = (studentsData ?? []) as StudentRow[];
  const subjects = (subjectsData ?? []) as SubjectRow[];
  const sessions = (sessionsData ?? []) as SessionRow[];
  const sessionSubjects = (sessionSubjectsData ?? []) as SessionSubjectRow[];
  const slots = (slotsData ?? []) as WeeklyScheduleSlotRow[];
  const pendingAssignments = (assignmentsData ?? []) as Array<{
    id: string;
    student_id: string;
  }>;

  const subjectById = new Map(subjects.map((s) => [s.id, s]));

  const items: StudentDirectoryItem[] = students.map((student) => {
    const studentSubjects = subjects.filter((s) => s.student_id === student.id);
    const studentSessions = sessions.filter((s) => s.student_id === student.id);

    const nextSession =
      studentSessions.find(
        (s) =>
          s.status !== "cancelled" &&
          s.status !== "completed" &&
          s.session_date >= todayIso
      ) ?? null;

    const latestSession =
      [...studentSessions].sort((a, b) => {
        const d = b.session_date.localeCompare(a.session_date);
        if (d !== 0) return d;
        return b.session_number - a.session_number;
      })[0] ?? null;

    const targetSession = nextSession ?? latestSession;
    const nextSessionSubjectCodes = targetSession
      ? sessionSubjects
          .filter((ss) => ss.session_id === targetSession.id)
          .map((ss) => subjectById.get(ss.subject_id)?.code)
          .filter((c): c is string => Boolean(c))
      : studentSubjects.map((s) => s.code);

    const recurringSlots = slots.filter(
      (slot) => slot.student_id === student.id || slot.student_id === null
    );

    const pendingHomeworkCount = pendingAssignments.filter(
      (a) => a.student_id === student.id
    ).length;

    return {
      student,
      subjects: studentSubjects,
      nextSession,
      latestSession,
      nextSessionSubjectCodes,
      recurringSlots,
      pendingHomeworkCount,
    };
  });

  return {
    items,
    templates: (templatesData ?? []) as SubjectTemplateRow[],
    existingStudentCodes: students.map((s) => s.student_code),
  };
}
