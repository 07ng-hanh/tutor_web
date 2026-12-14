import { Suspense } from "react";
import Link from "next/link";
import { ArrowRight, CalendarDays, ClipboardEdit, Play } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { DataExportCard } from "@/components/export/data-export-card";
import { CreateSessionButton } from "@/components/students/create-session-button";
import { CreateStudentDialog } from "@/components/students/create-student-dialog";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatIsoDateVN } from "@/lib/date-utils";
import { fetchStudentsDirectoryData } from "@/lib/queries/phase2-data";
import { requireOwner } from "@/lib/supabase/auth";

const WEEKDAY_SHORT: Record<number, string> = {
  1: "Thứ 2",
  2: "Thứ 3",
  3: "Thứ 4",
  4: "Thứ 5",
  5: "Thứ 6",
  6: "Thứ 7",
  7: "CN",
};

async function StudentsDirectoryContent() {
  const { supabase, userId, email } = await requireOwner();
  const { items, templates, existingStudentCodes } =
    await fetchStudentsDirectoryData(supabase, userId);

  return (
    <AppShell
      ownerEmail={email}
      activeNav="students"
      primaryStudentId={items[0]?.student.id}
    >
      <div className="flex flex-col gap-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-col gap-1">
            <h1 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
              Danh sách học sinh
            </h1>
            <p className="text-sm text-muted-foreground">
              Chọn học sinh (+ môn, buổi tiếp theo) để vào ghi chú / sửa ghi
              chú buổi học, lộ trình hoặc bài về nhà.
            </p>
          </div>

          <CreateStudentDialog
            templates={templates}
            existingStudentCodes={existingStudentCodes}
          />
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Học sinh đang theo dõi ({items.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            {items.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                Chưa có học sinh nào. Bấm &ldquo;Thêm học sinh&rdquo; ở trên để
                khởi tạo.
              </p>
            ) : (
              <div className="rounded-lg border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Học sinh</TableHead>
                      <TableHead>Môn học</TableHead>
                      <TableHead>Buổi tiếp theo / Lịch cố định</TableHead>
                      <TableHead>Thao tác nhanh</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {items.map((item) => {
                      const focusSession = item.nextSession ?? item.latestSession;
                      return (
                        <TableRow key={item.student.id}>
                          <TableCell className="whitespace-normal">
                            <div className="flex flex-col gap-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <Link
                                  href={`/students/${item.student.id}`}
                                  className="font-semibold text-primary underline-offset-4 hover:underline"
                                >
                                  {item.student.full_name}
                                </Link>
                                <Badge variant="outline" translate="no">
                                  {item.student.student_code}
                                </Badge>
                              </div>
                              <span className="text-xs text-muted-foreground">
                                Mục tiêu: {item.student.target_level ?? "—"} · Từ{" "}
                                {formatIsoDateVN(item.student.start_date)}
                              </span>
                            </div>
                          </TableCell>

                          <TableCell className="whitespace-normal">
                            <div className="flex flex-wrap gap-1.5">
                              {item.subjects.map((sub) => (
                                <Badge key={sub.id} variant="secondary" translate="no">
                                  {sub.code}
                                </Badge>
                              ))}
                              {item.pendingHomeworkCount > 0 ? (
                                <Badge variant="destructive">
                                  {item.pendingHomeworkCount} BTVN chưa nộp
                                </Badge>
                              ) : null}
                            </div>
                          </TableCell>

                          <TableCell className="whitespace-normal text-xs">
                            <div className="flex flex-col gap-1.5">
                              {item.nextSession ? (
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <Badge variant="default">Sắp tới</Badge>
                                  <span className="font-semibold tabular-nums">
                                    Buổi {item.nextSession.session_number} ·{" "}
                                    {formatIsoDateVN(item.nextSession.session_date)}
                                    {item.nextSession.start_time
                                      ? ` (${item.nextSession.start_time})`
                                      : ""}
                                  </span>
                                  <Badge variant="outline" translate="no">
                                    {item.nextSessionSubjectCodes.join(" + ") || "ESL"}
                                  </Badge>
                                </div>
                              ) : item.latestSession ? (
                                <span className="text-muted-foreground tabular-nums">
                                  Gần nhất: Buổi {item.latestSession.session_number} (
                                  {formatIsoDateVN(item.latestSession.session_date)})
                                </span>
                              ) : (
                                <span className="text-muted-foreground">
                                  Chưa có buổi học
                                </span>
                              )}

                              {item.recurringSlots.length > 0 ? (
                                <div className="flex flex-wrap items-center gap-1 text-[11px] text-muted-foreground">
                                  <CalendarDays
                                    className="size-3.5 text-primary"
                                    aria-hidden="true"
                                  />
                                  {item.recurringSlots
                                    .map(
                                      (s) =>
                                        `${WEEKDAY_SHORT[s.weekday] ?? `T${s.weekday}`} ${s.start_time}–${s.end_time}`
                                    )
                                    .join(" · ")}
                                </div>
                              ) : null}
                            </div>
                          </TableCell>

                          <TableCell>
                            <div className="flex flex-wrap items-center gap-2">
                              <Link
                                href={`/students/${item.student.id}`}
                                className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-border bg-card px-2.5 text-xs font-medium hover:bg-muted"
                              >
                                Hồ sơ &amp; Buổi học
                                <ArrowRight className="size-3.5" aria-hidden="true" />
                              </Link>
                              {focusSession ? (
                                <>
                                  <Link
                                    href={`/students/${item.student.id}/sessions/${focusSession.id}`}
                                    className="inline-flex min-h-9 items-center gap-1 rounded-lg bg-primary px-2.5 text-xs font-medium text-primary-foreground hover:bg-primary/90"
                                  >
                                    <ClipboardEdit
                                      className="size-3.5"
                                      aria-hidden="true"
                                    />
                                    Mở buổi {focusSession.session_number}
                                  </Link>
                                  <Link
                                    href={`/students/${item.student.id}/sessions/${focusSession.id}/live`}
                                    className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-border bg-card px-2.5 text-xs font-medium hover:bg-muted"
                                  >
                                    <Play className="size-3.5 text-primary" aria-hidden="true" />
                                    120p
                                  </Link>
                                </>
                              ) : (
                                <CreateSessionButton
                                  studentId={item.student.id}
                                  subjectIds={item.subjects.map((s) => s.id)}
                                  label="+ Tạo buổi học"
                                  variant="outline"
                                />
                              )}
                            </div>
                            <div className="mt-2 flex flex-wrap items-center gap-1.5">
                              {[
                                { tab: "sessions", label: "Buổi học" },
                                { tab: "vocab", label: "Từ vựng" },
                                { tab: "errors", label: "Ngân hàng lỗi" },
                                { tab: "tuition", label: "Học phí" },
                                { tab: "reports", label: "Báo cáo A4" },
                              ].map((shortcut) => (
                                <Link
                                  key={shortcut.tab}
                                  href={`/students/${item.student.id}?tab=${shortcut.tab}`}
                                  className="inline-flex min-h-8 items-center rounded-md border border-border/70 bg-muted/40 px-2.5 text-[11px] font-medium text-foreground transition-colors hover:border-primary/40 hover:bg-accent hover:text-primary"
                                >
                                  {shortcut.label}
                                </Link>
                              ))}
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>

        <DataExportCard />
      </div>
    </AppShell>
  );
}

export default function StudentsDirectoryPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto w-full max-w-6xl px-4 py-8 text-sm text-muted-foreground">
          Đang tải danh sách học sinh…
        </div>
      }
    >
      <StudentsDirectoryContent />
    </Suspense>
  );
}
