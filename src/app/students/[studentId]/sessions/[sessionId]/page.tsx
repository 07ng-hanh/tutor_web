import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ClipboardCheck, Play, Video } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { SessionExamsCard } from "@/components/exams/session-exams-card";
import { PendingHomeworkBanner } from "@/components/homework/pending-homework-banner";
import { GenerateFeedbackCard } from "@/components/sessions/generate-feedback-card";
import { SessionNoteEditor } from "@/components/sessions/session-note-editor";
import { SubmissionUploadPanel } from "@/components/sessions/submission-upload-panel";
import { SubmissionsList } from "@/components/sessions/submissions-list";
import { ZaloSummaryCard } from "@/components/sessions/zalo-summary-card";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { formatIsoDateVN } from "@/lib/date-utils";
import { isGeminiConfigured } from "@/lib/env";
import { fetchSessionWorkspaceData } from "@/lib/queries/tutor-data";
import { requireOwner } from "@/lib/supabase/auth";
import { buildZaloSessionSummary } from "@/lib/zalo-summary";

async function SessionWorkspaceContent({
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
    submissions,
    assessments,
    pendingAssignments,
    exams,
    sessionExamUsages,
    studentExamUsages,
  } = data;

  const activeSubjectIds = new Set(sessionSubjects.map((ss) => ss.subject_id));
  const sessionNote = notes[0] ?? null;
  const sessionLinkedSubjects = subjects.filter((s) =>
    activeSubjectIds.has(s.id)
  );
  const availableSubjects =
    sessionLinkedSubjects.length > 0 ? sessionLinkedSubjects : subjects;

  const ocrFilesCount = submissions.filter(
    (s) => s.submission_type === "image" || s.submission_type === "pdf"
  ).length;
  const textSubmissionsCount = submissions.filter(
    (s) => s.submission_type === "text"
  ).length;
  const approvedAssessments = assessments.filter(
    (a) => a.status === "approved"
  );
  const suggestedZalo = buildZaloSessionSummary({
    studentName: student.full_name,
    session,
    subjects: availableSubjects,
    notes,
    approvedAssessments,
  });

  return (
    <AppShell
      ownerEmail={email}
      activeNav="quick-log"
      primaryStudentId={student.id}
    >
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex flex-col gap-1.5">
            <Link
              href={`/students/${student.id}`}
              className="inline-flex w-fit items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-primary"
            >
              <ArrowLeft className="size-4" aria-hidden="true" />
              Hồ sơ {student.student_code} · {student.full_name}
            </Link>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
                {session.session_type === "intake"
                  ? `Buổi ${session.session_number} (Đầu vào)`
                  : `Buổi ${session.session_number}`}
              </h1>
              {availableSubjects.map((s) => (
                <Badge key={s.id} variant="outline" translate="no">
                  {s.code}
                </Badge>
              ))}
            </div>
            <p className="text-sm tabular-nums text-muted-foreground">
              Ngày {formatIsoDateVN(session.session_date)} · Phase{" "}
              {session.phase_number ?? "—"} · Tuần {session.week_number ?? "—"}{" "}
              · {session.duration_minutes} phút ({session.delivery_mode})
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {session.delivery_mode === "online" && session.meeting_url ? (
              <a
                href={session.meeting_url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border bg-card px-3.5 text-sm font-medium text-foreground transition-colors hover:bg-muted"
              >
                <Video className="size-4 text-primary" aria-hidden="true" />
                Mở link họp
              </a>
            ) : null}
            <Link
              href={`/students/${student.id}/sessions/${session.id}/live`}
              className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-primary px-3.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
            >
              <Play className="size-4" aria-hidden="true" />
              Chế độ buổi học (120 phút)
            </Link>
            {session.session_type === "intake" ? (
              <Link
                href={`/students/${student.id}/intake`}
                className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border bg-card px-3.5 text-sm font-medium text-foreground transition-colors hover:bg-muted"
              >
                <ClipboardCheck className="size-4 text-primary" aria-hidden="true" />
                Mở form đánh giá đầu vào
              </Link>
            ) : null}
          </div>
        </div>

        <PendingHomeworkBanner
          studentId={student.id}
          assignments={pendingAssignments}
          subjects={subjects}
        />

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Ghi chú buổi học</CardTitle>
            <CardDescription>
              Mỗi buổi chỉ có 1 ghi chú chung cho cả{" "}
              {availableSubjects.map((s) => s.code).join(" + ")}. AI sẽ đọc ghi
              chú này để tạo một bản feedback chung cho buổi.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <SessionNoteEditor
              key={sessionNote?.updated_at ?? "new"}
              studentId={student.id}
              sessionId={session.id}
              note={sessionNote}
              isIntakeSession={session.session_type === "intake"}
            />
          </CardContent>
        </Card>

        <div className="grid gap-5 lg:grid-cols-2">
          <SubmissionUploadPanel
            studentId={student.id}
            sessionId={session.id}
            subjects={availableSubjects}
          />
          <SubmissionsList
            submissions={submissions}
            subjects={subjects}
            studentId={student.id}
            sessionId={session.id}
          />
        </div>

        <GenerateFeedbackCard
          studentId={student.id}
          studentCode={student.student_code}
          sessionId={session.id}
          subjects={availableSubjects}
          assessments={assessments}
          hasNote={sessionNote !== null}
          ocrFilesCount={ocrFilesCount}
          textSubmissionsCount={textSubmissionsCount}
          geminiConfigured={isGeminiConfigured()}
        />

        <ZaloSummaryCard
          studentId={student.id}
          sessionId={session.id}
          initialSummary={session.zalo_summary}
          suggestedTemplate={suggestedZalo}
        />

        <SessionExamsCard
          studentId={student.id}
          sessionId={session.id}
          subjects={availableSubjects}
          exams={exams}
          sessionExamUsages={sessionExamUsages}
          studentExamUsages={studentExamUsages}
        />
      </div>
    </AppShell>
  );
}

export default function SessionWorkspacePage({
  params,
}: {
  params: Promise<{ studentId: string; sessionId: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto w-full max-w-6xl px-4 py-8 text-sm text-muted-foreground">
          Đang tải buổi học…
        </div>
      }
    >
      <SessionWorkspaceContent params={params} />
    </Suspense>
  );
}
