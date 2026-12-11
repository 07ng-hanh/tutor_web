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
import { formatIsoDateVN } from "@/lib/date-utils";
import { fetchSessionWorkspaceData } from "@/lib/queries/tutor-data";
import { requireOwner } from "@/lib/supabase/auth";

async function ReviewPageContent({
  params,
  searchParams,
}: {
  params: Promise<{ studentId: string; sessionId: string }>;
  searchParams: Promise<{ subjectId?: string }>;
}) {
  const [{ studentId, sessionId }, query] = await Promise.all([
    params,
    searchParams,
  ]);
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

  const selectedAssessment =
    (query.subjectId
      ? assessments.find((a) => a.subject_id === query.subjectId)
      : undefined) ??
    assessments.find((a) => a.status === "draft") ??
    assessments[0];

  const selectedSubject = selectedAssessment
    ? subjectMap.get(selectedAssessment.subject_id)
    : undefined;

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
            Duyệt Feedback Buổi {session.session_number} — {student.full_name}
          </h1>
          <p className="text-sm text-muted-foreground">
            Kiểm tra trích dẫn gốc, chỉnh sửa các chỉ số rồi bấm{" "}
            <strong>&ldquo;Duyệt &amp; đưa vào tiến độ&rdquo;</strong>.
          </p>
        </div>

        {assessments.length > 1 ? (
          <div className="flex flex-wrap gap-2">
            {assessments.map((item) => {
              const subj = subjectMap.get(item.subject_id);
              const active = item.id === selectedAssessment?.id;
              return (
                <Link
                  key={item.id}
                  href={`/students/${student.id}/sessions/${session.id}/review?subjectId=${item.subject_id}`}
                  className={`inline-flex min-h-10 items-center rounded-lg border px-3 text-sm font-medium ${
                    active
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-card text-foreground hover:bg-muted"
                  }`}
                >
                  {subj?.code ?? "Môn"} (
                  {item.status === "draft" ? "Bản nháp" : "Đã duyệt"})
                </Link>
              );
            })}
          </div>
        ) : null}

        {!selectedAssessment || !selectedSubject ? (
          <Card>
            <CardHeader>
              <CardTitle>Chưa có bản nháp feedback nào</CardTitle>
              <CardDescription>
                Quay lại buổi học để nhập ghi chú thô / upload bài làm và bấm
                &ldquo;Phân tích &amp; tạo bản nháp AI&rdquo;.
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
            key={selectedAssessment.id}
            assessment={selectedAssessment}
            subject={selectedSubject}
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
  searchParams,
}: {
  params: Promise<{ studentId: string; sessionId: string }>;
  searchParams: Promise<{ subjectId?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto w-full max-w-6xl px-4 py-8 text-sm text-muted-foreground">
          Đang tải màn hình duyệt feedback…
        </div>
      }
    >
      <ReviewPageContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}
