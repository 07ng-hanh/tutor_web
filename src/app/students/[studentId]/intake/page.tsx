import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { IntakeForm } from "@/components/intake/intake-form";
import { isB1PrelimSubjectCode } from "@/lib/ai/generate-feedback";
import { getTodayIsoDateVN } from "@/lib/date-utils";
import { fetchStudentDetailData } from "@/lib/queries/tutor-data";
import {
  b1PrelimMetricsSchema,
  eslMetricsSchema,
  type B1PrelimMetrics,
  type EslMetrics,
} from "@/lib/schemas/assessment";
import { requireOwner } from "@/lib/supabase/auth";

async function IntakePageContent({
  params,
}: {
  params: Promise<{ studentId: string }>;
}) {
  const { studentId } = await params;
  const { supabase, userId, email } = await requireOwner();
  const detail = await fetchStudentDetailData(supabase, userId, studentId);

  if (!detail) {
    notFound();
  }

  const { student, subjects, phases, sessions, assessments } = detail;
  const eslSubject = subjects.find((s) => s.code.toUpperCase() === "ESL");
  const b1Subject = subjects.find((s) => isB1PrelimSubjectCode(s.code));

  const intakeSession = sessions.find((s) => s.session_type === "intake");
  const eslIntake = eslSubject
    ? assessments.find((a) => a.subject_id === eslSubject.id && a.is_intake)
    : undefined;
  const b1Intake = b1Subject
    ? assessments.find((a) => a.subject_id === b1Subject.id && a.is_intake)
    : undefined;

  const parsedEsl = eslIntake
    ? eslMetricsSchema.safeParse(eslIntake.metrics)
    : null;
  const parsedB1 = b1Intake
    ? b1PrelimMetricsSchema.safeParse(b1Intake.metrics)
    : null;
  const initialEslMetrics: EslMetrics | null =
    parsedEsl && parsedEsl.success ? parsedEsl.data : null;
  const initialB1Metrics: B1PrelimMetrics | null =
    parsedB1 && parsedB1.success ? parsedB1.data : null;

  const initialDate = intakeSession?.session_date ?? getTodayIsoDateVN();
  const initialSummary = eslIntake?.summary ?? b1Intake?.summary ?? "";

  return (
    <AppShell
      ownerEmail={email}
      activeNav="students"
      primaryStudentId={student.id}
    >
      <div className="flex flex-col gap-5">
        <div className="flex flex-col gap-2">
          <Link
            href={`/students/${student.id}`}
            className="inline-flex w-fit items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-primary"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            Quay lại {student.student_code} · {student.full_name}
          </Link>
          <h1 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
            Đánh giá đầu vào Buổi 1 — {student.full_name}
          </h1>
          <p className="text-sm text-muted-foreground">
            Nhập đủ tham số <span translate="no">ESL</span> và/hoặc{" "}
            <span translate="no">B1 Preliminary</span> trong một lần. Sau khi
            lưu, hệ thống tự sinh gợi ý điều chỉnh lộ trình.
          </p>
        </div>

        <IntakeForm
          studentId={student.id}
          studentStartDate={student.start_date}
          initialSessionId={intakeSession?.id}
          initialSessionDate={initialDate}
          initialDurationMinutes={intakeSession?.duration_minutes ?? 120}
          initialDeliveryMode={intakeSession?.delivery_mode ?? "offline"}
          eslSubjectId={eslSubject?.id}
          b1SubjectId={b1Subject?.id}
          initialEslMetrics={initialEslMetrics}
          initialB1Metrics={initialB1Metrics}
          initialSummary={initialSummary}
          phases={phases}
        />
      </div>
    </AppShell>
  );
}

export default function IntakePage({
  params,
}: {
  params: Promise<{ studentId: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto w-full max-w-6xl px-4 py-8 text-sm text-muted-foreground">
          Đang tải biểu mẫu đánh giá đầu vào…
        </div>
      }
    >
      <IntakePageContent params={params} />
    </Suspense>
  );
}
