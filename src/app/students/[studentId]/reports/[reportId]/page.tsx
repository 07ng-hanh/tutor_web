import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { A4ReportEditor } from "@/components/reports/a4-report-editor";
import { fetchReportDetailData } from "@/lib/queries/tutor-data";
import { parentReportContentSchema } from "@/lib/schemas/report";
import { requireOwner } from "@/lib/supabase/auth";

async function ReportEditorPageContent({
  params,
}: {
  params: Promise<{ studentId: string; reportId: string }>;
}) {
  const { studentId, reportId } = await params;
  const { supabase, userId, email } = await requireOwner();
  const detail = await fetchReportDetailData(
    supabase,
    userId,
    studentId,
    reportId
  );

  if (!detail) {
    notFound();
  }

  const { report, student, subjects } = detail;
  const parsedContent = parentReportContentSchema.safeParse(report.content);
  if (!parsedContent.success) {
    notFound();
  }

  return (
    <AppShell
      ownerEmail={email}
      activeNav="students"
      primaryStudentId={student.id}
    >
      <div className="flex flex-col gap-5">
        <div className="flex flex-col gap-1.5">
          <Link
            href={`/students/${student.id}`}
            className="inline-flex w-fit items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-primary"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            Quay lại hồ sơ {student.student_code} · {student.full_name}
          </Link>
          <h1 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
            Báo cáo phụ huynh khổ A4 — {report.period_label}
          </h1>
          <p className="text-sm text-muted-foreground">
            Chỉnh sửa trực tiếp nội dung trên trang A4 rồi xuất file PNG hoặc
            PDF gửi phụ huynh.
          </p>
        </div>

        <A4ReportEditor
          key={`${report.id}-${report.updated_at}`}
          reportId={report.id}
          studentId={student.id}
          phaseNumber={report.phase_number}
          initialStatus={report.status}
          initialContent={parsedContent.data}
          subjects={subjects}
        />
      </div>
    </AppShell>
  );
}

export default function ReportEditorPage({
  params,
}: {
  params: Promise<{ studentId: string; reportId: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto w-full max-w-6xl px-4 py-8 text-sm text-muted-foreground">
          Đang tải trình soạn báo cáo A4…
        </div>
      }
    >
      <ReportEditorPageContent params={params} />
    </Suspense>
  );
}
