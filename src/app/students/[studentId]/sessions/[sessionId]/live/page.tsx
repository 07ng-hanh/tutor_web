import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { SessionLiveMode } from "@/components/sessions/session-live-mode";
import { Badge } from "@/components/ui/badge";
import { formatIsoDateVN } from "@/lib/date-utils";
import { fetchSessionWorkspaceData } from "@/lib/queries/tutor-data";
import { requireOwner } from "@/lib/supabase/auth";

async function SessionLivePageContent({
  params,
}: {
  params: Promise<{ studentId: string; sessionId: string }>;
}) {
  const { studentId, sessionId } = await params;
  const { supabase, userId, email } = await requireOwner();
  const data = await fetchSessionWorkspaceData(
    supabase,
    userId,
    studentId,
    sessionId
  );

  if (!data) {
    notFound();
  }

  const {
    student,
    session,
    subjects,
    sessionSubjects,
    notes,
    pendingAssignments,
    exams,
    sessionExamUsages,
    studentExamUsages,
    vocabCards,
  } = data;

  const activeSubjectIds = new Set(sessionSubjects.map((ss) => ss.subject_id));
  const linkedSubjects = subjects.filter((s) => activeSubjectIds.has(s.id));
  const availableSubjects = linkedSubjects.length > 0 ? linkedSubjects : subjects;

  return (
    <AppShell
      ownerEmail={email}
      activeNav="quick-log"
      primaryStudentId={student.id}
    >
      <div className="flex flex-col gap-5">
        <div className="flex flex-col gap-1.5">
          <Link
            href={`/students/${student.id}/sessions/${session.id}`}
            className="inline-flex w-fit items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-primary"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            Quay lại màn hình ghi chú Buổi {session.session_number}
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
              {student.full_name} ({student.student_code}) · Buổi{" "}
              {session.session_number}
            </h1>
            {availableSubjects.map((s) => (
              <Badge key={s.id} variant="outline" translate="no">
                {s.code}
              </Badge>
            ))}
          </div>
          <p className="text-xs tabular-nums text-muted-foreground">
            Ngày {formatIsoDateVN(session.session_date)}
            {session.start_time ? ` · ${session.start_time}` : ""} ·{" "}
            {session.duration_minutes} phút ({session.delivery_mode})
          </p>
        </div>

        <SessionLiveMode
          student={student}
          session={session}
          subjects={availableSubjects}
          notes={notes}
          pendingAssignments={pendingAssignments}
          exams={exams}
          sessionExamUsages={sessionExamUsages}
          studentExamUsages={studentExamUsages}
          vocabCards={vocabCards}
        />
      </div>
    </AppShell>
  );
}

export default function SessionLivePage({
  params,
}: {
  params: Promise<{ studentId: string; sessionId: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto w-full max-w-6xl px-4 py-8 text-sm text-muted-foreground">
          Đang tải chế độ buổi học 120 phút…
        </div>
      }
    >
      <SessionLivePageContent params={params} />
    </Suspense>
  );
}
