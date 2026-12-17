import { Suspense } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { SeedDemoButton } from "@/components/dashboard/seed-demo-button";
import { CreateSessionButton } from "@/components/students/create-session-button";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { formatIsoDateVN } from "@/lib/date-utils";
import { requireOwner } from "@/lib/supabase/auth";
import type { SessionRow, StudentRow, SubjectRow } from "@/lib/types/database";

async function QuickLogContent() {
  const { supabase, userId, email } = await requireOwner();

  const [{ data: students }, { data: subjects }, { data: sessions }] =
    await Promise.all([
      supabase
        .from("students")
        .select("*")
        .eq("owner_id", userId)
        .order("created_at", { ascending: true }),
      supabase.from("subjects").select("*").eq("owner_id", userId),
      supabase
        .from("sessions")
        .select("*")
        .eq("owner_id", userId)
        .order("session_date", { ascending: false })
        .order("session_number", { ascending: false }),
    ]);

  const studentRows = (students ?? []) as StudentRow[];
  const subjectRows = (subjects ?? []) as SubjectRow[];
  const sessionRows = (sessions ?? []) as SessionRow[];

  return (
    <AppShell
      ownerEmail={email}
      activeNav="quick-log"
      primaryStudentId={studentRows[0]?.id}
    >
      <div className="flex flex-col gap-5">
        <div className="flex flex-col gap-1">
          <h1 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
            Ghi chú buổi học &amp; bài làm
          </h1>
          <p className="text-sm text-muted-foreground">
            Chọn buổi học gần nhất hoặc tạo buổi học cho ngày bất kỳ để viết ghi
            chú chung (ESL + B1 Preliminary) và upload bài làm (tối đa 2 thao
            tác).
          </p>
        </div>

        {studentRows.length === 0 ? (
          <Card>
            <CardHeader>
              <CardTitle>Chưa có học sinh</CardTitle>
              <CardDescription>
                Khởi tạo học sinh mẫu trước để bắt đầu ghi chú buổi học.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <SeedDemoButton />
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {studentRows.map((student) => {
              const studentSubjects = subjectRows.filter(
                (s) => s.student_id === student.id
              );
              const latestSession = sessionRows.find(
                (sess) => sess.student_id === student.id
              );

              return (
                <Card key={student.id}>
                  <CardHeader>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <CardTitle className="text-base">
                        {student.full_name}
                      </CardTitle>
                      <Badge variant="outline" translate="no">
                        {student.student_code}
                      </Badge>
                    </div>
                    <CardDescription>
                      Môn học:{" "}
                      {studentSubjects.map((s) => s.code).join(", ") || "—"}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="flex flex-col gap-3">
                    {latestSession ? (
                      <Link
                        href={`/students/${student.id}/sessions/${latestSession.id}`}
                        className="inline-flex min-h-11 items-center justify-between rounded-lg border border-border bg-background px-3.5 text-sm font-medium text-foreground transition-colors hover:bg-muted"
                      >
                        <span>
                          Mở buổi gần nhất (Buổi {latestSession.session_number} ·{" "}
                          {formatIsoDateVN(latestSession.session_date)})
                        </span>
                        <ArrowRight className="size-4 text-primary" aria-hidden="true" />
                      </Link>
                    ) : null}

                    <CreateSessionButton
                      studentId={student.id}
                      subjectIds={studentSubjects.map((s) => s.id)}
                      label="+ Tạo buổi học & ghi chú"
                    />
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </AppShell>
  );
}

export default function QuickLogPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto w-full max-w-6xl px-4 py-8 text-sm text-muted-foreground">
          Đang tải danh sách buổi học…
        </div>
      }
    >
      <QuickLogContent />
    </Suspense>
  );
}
