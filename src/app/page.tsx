import { Suspense } from "react";
import Link from "next/link";
import { ClipboardEdit, FileText, PlusCircle } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { DashboardTable } from "@/components/dashboard/dashboard-table";
import { SeedDemoButton } from "@/components/dashboard/seed-demo-button";
import { UpcomingSessionReminder } from "@/components/schedule/upcoming-session-reminder";
import { CreateStudentDialog } from "@/components/students/create-student-dialog";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { fetchDashboardData } from "@/lib/queries/tutor-data";
import { requireOwner } from "@/lib/supabase/auth";

async function DashboardContent() {
  const { supabase, userId, email } = await requireOwner();
  const {
    rows,
    primaryStudentId,
    studentsCount,
    draftReports,
    templates,
    existingStudentCodes,
    upcomingSessions,
  } = await fetchDashboardData(supabase, userId);

  return (
    <AppShell
      ownerEmail={email}
      activeNav="dashboard"
      primaryStudentId={primaryStudentId}
    >
      <div className="flex flex-col gap-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-col gap-1">
            <h1 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
              Bảng theo dõi học sinh
            </h1>
            <p className="text-sm text-muted-foreground">
              Theo dõi 4 kỹ năng (Nghe · Nói · Đọc · Viết) với bài tập B1
              Preliminary: tập trung vào điểm làm tốt và điểm cần cải thiện.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <CreateStudentDialog
              templates={templates}
              existingStudentCodes={existingStudentCodes}
            />
            {primaryStudentId ? (
              <>
                <Link
                  href={`/students/${primaryStudentId}/intake`}
                  className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border bg-card px-3.5 text-sm font-medium text-foreground transition-colors hover:bg-muted"
                >
                  <PlusCircle className="size-4 text-primary" aria-hidden="true" />
                  Đánh giá đầu vào
                </Link>
                <Link
                  href="/quick-log"
                  className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-primary px-3.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
                >
                  <ClipboardEdit className="size-4" aria-hidden="true" />
                  Ghi chú
                </Link>
              </>
            ) : null}
          </div>
        </div>

        <UpcomingSessionReminder sessions={upcomingSessions} />

        {draftReports.length > 0 ? (
          <Alert className="border-primary/40 bg-accent/50">
            <FileText aria-hidden="true" />
            <AlertTitle>
              Có {draftReports.length} báo cáo 2 tuần (bản nháp) vừa sẵn sàng
            </AlertTitle>
            <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
              <span>
                Báo cáo tự động sinh khi kết thúc phase (
                {draftReports[0]?.period_label ?? "giai đoạn vừa qua"}) để bạn
                rà soát và xuất PNG/PDF gửi phụ huynh.
              </span>
              <div className="flex flex-wrap gap-2">
                {draftReports.slice(0, 2).map((rep) => (
                  <Link
                    key={rep.id}
                    href={`/students/${rep.student_id}/reports/${rep.id}`}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-primary px-3 text-xs font-medium text-primary-foreground hover:bg-primary/90"
                  >
                    Mở {rep.period_label}
                  </Link>
                ))}
              </div>
            </AlertDescription>
          </Alert>
        ) : null}

        {studentsCount === 0 ? (
          <Card>
            <CardHeader>
              <CardTitle>Chưa có học sinh nào</CardTitle>
              <CardDescription>
                Khởi tạo ngay học sinh mẫu đầu tiên (Minh Anh · HS-001) với lộ
                trình 4 kỹ năng (Nghe · Nói · Đọc · Viết) và bài tập B1
                Preliminary, 5 phase (12/12/2026 – 01/03/2027) để test ngay.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <SeedDemoButton />
            </CardContent>
          </Card>
        ) : (
          <DashboardTable data={rows} />
        )}
      </div>
    </AppShell>
  );
}

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto w-full max-w-6xl px-4 py-8 text-sm text-muted-foreground">
          Đang tải bảng điều khiển…
        </div>
      }
    >
      <DashboardContent />
    </Suspense>
  );
}
