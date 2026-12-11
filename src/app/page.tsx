import { Suspense } from "react";
import Link from "next/link";
import { ClipboardEdit, PlusCircle } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { DashboardTable } from "@/components/dashboard/dashboard-table";
import { SeedDemoButton } from "@/components/dashboard/seed-demo-button";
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
  const { rows, primaryStudentId, studentsCount } = await fetchDashboardData(
    supabase,
    userId
  );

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
              Mỗi hàng là một học sinh theo từng môn. Tối đa 2 thao tác để ghi
              chú buổi học hoặc nhập đánh giá đầu vào.
            </p>
          </div>

          {primaryStudentId ? (
            <div className="flex flex-wrap items-center gap-2">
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
                Ghi nhanh buổi học
              </Link>
            </div>
          ) : null}
        </div>

        {studentsCount === 0 ? (
          <Card>
            <CardHeader>
              <CardTitle>Chưa có học sinh nào</CardTitle>
              <CardDescription>
                Khởi tạo ngay học sinh mẫu đầu tiên (Minh Anh · HS-001) với 2
                môn riêng ESL và AEAS, lộ trình 5 phase (14/12/2026 – 28/02/2027)
                và Buổi 1 đầu vào để test ngay.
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
