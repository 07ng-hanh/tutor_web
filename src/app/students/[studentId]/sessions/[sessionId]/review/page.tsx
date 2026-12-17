import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { FeedbackReviewClient } from "@/components/review/feedback-review-client";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { isB1PrelimSubjectCode } from "@/lib/ai/generate-feedback";
import { formatIsoDateVN } from "@/lib/date-utils";
import { fetchSessionWorkspaceData } from "@/lib/queries/tutor-data";
import { requireOwner } from "@/lib/supabase/auth";

async function ReviewPageContent({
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

  const { student, session, subjects, assessments } = data;
  const subjectMap = new Map(subjects.map((s) => [s.id, s]));

  const b1Assessment =
    assessments.find((a) =>
      isB1PrelimSubjectCode(subjectMap.get(a.subject_id)?.code ?? "")
    ) ?? null;
  const eslAssessment =
    assessments.find(
      (a) => !isB1PrelimSubjectCode(subjectMap.get(a.subject_id)?.code ?? "")
    ) ?? null;

  const hasAny = Boolean(eslAssessment || b1Assessment);
  const assessmentSubjects = subjects.filter((s) =>
    assessments.some((a) => a.subject_id === s.id)
  );
  const reviewKey = [
    eslAssessment?.id,
    eslAssessment?.updated_at,
    b1Assessment?.id,
    b1Assessment?.updated_at,
  ].join("|");

  return (
    <AppShell
      ownerEmail={email}
      activeNav="quick-log"
      primaryStudentId={student.id}
    >
      <div className="flex flex-col gap-5">
        <div className="flex flex-col gap-2">
          <Link
            href={`/students/${student.id}/sessions/${session.id}`}
            className="inline-flex w-fit items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-primary"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            Quay lại Buổi {session.session_number} (
            {formatIsoDateVN(session.session_date)})
          </Link>
          <h1 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
            Duyệt Feedback chung Buổi {session.session_number} —{" "}
            {student.full_name}
          </h1>
          <p className="text-sm text-muted-foreground">
            Rà soát trích dẫn gốc và toàn bộ tham số chung (
            {assessmentSubjects.map((s) => s.code).join(" + ") ||
              "ESL + B1 Preliminary"}
            ) trên cùng một trang rồi bấm{" "}
            <strong>&ldquo;Duyệt &amp; đưa vào tiến độ&rdquo;</strong>.
          </p>
        </div>

        {!hasAny ? (
          <Card>
            <CardHeader>
              <CardTitle>Chưa có bản nháp feedback nào</CardTitle>
              <CardDescription>
                Quay lại buổi học để nhập ghi chú / upload bài làm và bấm phân
                tích bằng AI.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Link
                href={`/students/${student.id}/sessions/${session.id}`}
                className="inline-flex min-h-11 items-center rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90"
              >
                Mở buổi học
              </Link>
            </CardContent>
          </Card>
        ) : (
          <FeedbackReviewClient
            key={reviewKey}
            eslAssessment={eslAssessment}
            b1Assessment={b1Assessment}
            subjects={
              assessmentSubjects.length > 0 ? assessmentSubjects : subjects
            }
            studentId={student.id}
            sessionId={session.id}
          />
        )}
      </div>
    </AppShell>
  );
}

export default function SessionReviewPage({
  params,
}: {
  params: Promise<{ studentId: string; sessionId: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto w-full max-w-6xl px-4 py-8 text-sm text-muted-foreground">
          Đang tải màn hình duyệt feedback…
        </div>
      }
    >
      <ReviewPageContent params={params} />
    </Suspense>
  );
}
