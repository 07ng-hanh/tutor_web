"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Download,
  FileImage,
  FilePlus2,
  Pencil,
  Trash2,
} from "lucide-react";
import {
  createPhaseReportDraftAction,
  deleteReportAction,
} from "@/app/actions/reports";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatShortRangeVN } from "@/lib/date-utils";
import type { PlanPhaseRow, ReportRow } from "@/lib/types/database";

export function ReportsTabPanel({
  studentId,
  reports,
  phases,
  subjectCodes,
}: {
  studentId: string;
  reports: ReportRow[];
  phases: PlanPhaseRow[];
  subjectCodes: string[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  // Unique phases by phase_number
  const phaseByNumber = new Map<number, PlanPhaseRow>();
  for (const ph of phases) {
    if (!phaseByNumber.has(ph.phase_number)) {
      phaseByNumber.set(ph.phase_number, ph);
    }
  }
  const uniquePhases = Array.from(phaseByNumber.values()).sort(
    (a, b) => a.phase_number - b.phase_number
  );

  const reportByPhase = new Map(reports.map((r) => [r.phase_number, r]));

  function handleCreateOrOpen(phaseNumber: number, overwriteExisting = false) {
    setError(null);
    startTransition(async () => {
      const res = await createPhaseReportDraftAction({
        studentId,
        phaseNumber,
        subjectCodes,
        overwriteExisting,
      });

      if (!res.ok || !res.reportId) {
        setError(res.error ?? "Không tạo được báo cáo.");
        return;
      }

      router.push(`/students/${studentId}/reports/${res.reportId}`);
    });
  }

  function handleDelete(reportId: string) {
    setError(null);
    startTransition(async () => {
      const res = await deleteReportAction({ reportId, studentId });
      if (!res.ok) {
        setError(res.error ?? "Không xóa được báo cáo.");
        return;
      }
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col gap-5">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Tạo nhanh báo cáo A4 theo Phase (2 tuần)
          </CardTitle>
          <CardDescription>
            Tự động tổng hợp dữ liệu đã duyệt ({subjectCodes.join(" + ")}) trên
            một trang A4 để sửa trực tiếp và xuất PNG/PDF gửi phụ huynh.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {error ? (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          ) : null}

          <div className="flex flex-wrap gap-2">
            {uniquePhases.map((phase) => {
              const existing = reportByPhase.get(phase.phase_number);
              return (
                <Button
                  key={phase.phase_number}
                  type="button"
                  variant={existing ? "outline" : "default"}
                  disabled={isPending}
                  onClick={() => handleCreateOrOpen(phase.phase_number, false)}
                  className="min-h-10 cursor-pointer text-xs"
                >
                  <FilePlus2 data-icon="inline-start" aria-hidden="true" />
                  {existing ? "Mở " : "Tạo "}Phase {phase.phase_number} (
                  {formatShortRangeVN(phase.start_date, phase.end_date)})
                </Button>
              );
            })}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Danh sách báo cáo ({reports.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Phase / Giai đoạn</TableHead>
                  <TableHead>Môn gộp</TableHead>
                  <TableHead>Trạng thái</TableHead>
                  <TableHead>Thao tác &amp; Xuất file</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {reports.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={4}
                      className="py-6 text-center text-muted-foreground"
                    >
                      Chưa có báo cáo nào. Bấm nút Phase 1 ở trên để tạo báo cáo
                      tuần 1–2 ngay.
                    </TableCell>
                  </TableRow>
                ) : (
                  reports.map((report) => (
                    <TableRow key={report.id}>
                      <TableCell className="font-medium">
                        {report.period_label}
                      </TableCell>
                      <TableCell translate="no">
                        {report.include_subject_codes.join(" + ")}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            report.status === "finalized"
                              ? "default"
                              : "secondary"
                          }
                        >
                          {report.status === "finalized"
                            ? "Hoàn tất"
                            : "Bản nháp"}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Link
                            href={`/students/${studentId}/reports/${report.id}`}
                            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-primary px-2.5 text-xs font-medium text-primary-foreground hover:bg-primary/90"
                          >
                            <Pencil className="size-3.5" aria-hidden="true" />
                            Sửa A4
                          </Link>
                          <a
                            href={`/api/reports/${report.id}/png`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-border bg-card px-2.5 text-xs font-medium text-foreground hover:bg-muted"
                          >
                            <FileImage className="size-3.5" aria-hidden="true" />
                            PNG
                          </a>
                          <a
                            href={`/api/reports/${report.id}/pdf`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-border bg-card px-2.5 text-xs font-medium text-foreground hover:bg-muted"
                          >
                            <Download className="size-3.5" aria-hidden="true" />
                            PDF
                          </a>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            aria-label={`Xóa báo cáo ${report.period_label}`}
                            disabled={isPending}
                            onClick={() => handleDelete(report.id)}
                            className="cursor-pointer text-muted-foreground hover:text-destructive"
                          >
                            <Trash2 className="size-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
