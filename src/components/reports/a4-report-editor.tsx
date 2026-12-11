"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Download,
  FileImage,
  Plus,
  Save,
  Trash2,
} from "lucide-react";
import { updateReportAction } from "@/app/actions/reports";
import { CsvTextInput } from "@/components/intake/csv-text-input";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type {
  ParentReportContent,
  ReportComparisonRow,
  ReportStatus,
} from "@/lib/schemas/report";
import type { SubjectRow } from "@/lib/types/database";

export function A4ReportEditor({
  reportId,
  studentId,
  initialStatus,
  initialContent,
  subjects,
}: {
  reportId: string;
  studentId: string;
  initialStatus: ReportStatus;
  initialContent: ParentReportContent;
  subjects: SubjectRow[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [status, setStatus] = useState<ReportStatus>(initialStatus);
  const [content, setContent] = useState<ParentReportContent>(initialContent);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  function toggleSubject(code: string) {
    const exists = content.subjectCodes.includes(code);
    const next = exists
      ? content.subjectCodes.filter((c) => c !== code)
      : [...content.subjectCodes, code];
    if (next.length === 0) return;
    setContent({
      ...content,
      subjectCodes: next,
      title: `Báo cáo tiến độ học tập (${next.join(" + ")})`,
    });
  }

  function updateRow(idx: number, patch: Partial<ReportComparisonRow>) {
    setContent({
      ...content,
      comparisonRows: content.comparisonRows.map((row, i) =>
        i === idx ? { ...row, ...patch } : row
      ),
    });
  }

  function addRow() {
    const firstCode = content.subjectCodes[0] ?? "ESL";
    setContent({
      ...content,
      comparisonRows: [
        ...content.comparisonRows,
        {
          subjectCode: firstCode,
          parameter: "Tham số mới",
          previousPeriod: "—",
          currentPeriod: "",
          statusText: "Đạt",
        },
      ],
    });
  }

  function removeRow(idx: number) {
    setContent({
      ...content,
      comparisonRows: content.comparisonRows.filter((_, i) => i !== idx),
    });
  }

  function handleSave(nextStatus: ReportStatus, exportKind?: "png" | "pdf") {
    setError(null);
    setNotice(null);

    startTransition(async () => {
      const res = await updateReportAction({
        reportId,
        studentId,
        status: nextStatus,
        includeSubjectCodes: content.subjectCodes,
        content,
      });

      if (!res.ok) {
        setError(res.error ?? "Không lưu được báo cáo.");
        return;
      }

      setStatus(nextStatus);
      setNotice(
        nextStatus === "finalized"
          ? "Đã lưu và đánh dấu Hoàn tất."
          : "Đã lưu bản nháp báo cáo."
      );
      router.refresh();

      if (exportKind) {
        window.open(
          `/api/reports/${reportId}/${exportKind}?t=${Date.now()}`,
          "_blank",
          "noopener,noreferrer"
        );
      }
    });
  }

  const visibleRows = content.comparisonRows
    .map((row, idx) => ({ row, idx }))
    .filter(({ row }) => content.subjectCodes.includes(row.subjectCode));

  return (
    <div className="flex flex-col gap-5">
      {/* Toolbar */}
      <Card>
        <CardContent className="flex flex-col gap-4 pt-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <Badge variant={status === "finalized" ? "default" : "secondary"}>
                {status === "finalized" ? "Đã hoàn tất" : "Bản nháp"}
              </Badge>
              <div className="flex flex-wrap items-center gap-4">
                {subjects.map((subj) => (
                  <label
                    key={subj.id}
                    className="flex min-h-9 cursor-pointer items-center gap-2 text-sm font-medium"
                  >
                    <Checkbox
                      checked={content.subjectCodes.includes(subj.code)}
                      onCheckedChange={() => toggleSubject(subj.code)}
                    />
                    <span translate="no">Gộp {subj.code}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={isPending}
                onClick={() => handleSave("draft")}
                className="min-h-10 cursor-pointer"
              >
                <Save data-icon="inline-start" aria-hidden="true" />
                Lưu nháp
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={isPending}
                onClick={() => handleSave("finalized")}
                className="min-h-10 cursor-pointer"
              >
                <CheckCircle2 data-icon="inline-start" aria-hidden="true" />
                Hoàn tất
              </Button>
              <Button
                type="button"
                variant="secondary"
                disabled={isPending}
                onClick={() => handleSave(status, "png")}
                className="min-h-10 cursor-pointer"
              >
                <FileImage data-icon="inline-start" aria-hidden="true" />
                Xuất PNG
              </Button>
              <Button
                type="button"
                disabled={isPending}
                onClick={() => handleSave(status, "pdf")}
                className="min-h-10 cursor-pointer"
              >
                <Download data-icon="inline-start" aria-hidden="true" />
                Xuất PDF
              </Button>
            </div>
          </div>

          {error ? (
            <Alert variant="destructive">
              <AlertTitle>Lỗi báo cáo</AlertTitle>
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          ) : null}

          {notice ? (
            <Alert>
              <CheckCircle2 aria-hidden="true" />
              <AlertDescription>{notice}</AlertDescription>
            </Alert>
          ) : null}
        </CardContent>
      </Card>

      {/* A4 Visual Preview Editor */}
      <div className="mx-auto w-full max-w-[820px] rounded-xl border-2 border-border bg-white p-4 shadow-sm sm:p-8">
        <div className="flex flex-col gap-5">
          {/* Header on A4 */}
          <div className="flex flex-col gap-3 border-b-2 border-primary pb-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex-1">
                <Label htmlFor="report-title" className="sr-only">
                  Tiêu đề báo cáo
                </Label>
                <Input
                  id="report-title"
                  value={content.title}
                  onChange={(e) =>
                    setContent({ ...content, title: e.target.value })
                  }
                  className="h-10 border-dashed text-base font-bold text-primary sm:text-lg"
                />
              </div>
              <Badge variant="outline" translate="no">
                {content.subjectCodes.join(" + ")}
              </Badge>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1">
                <Label htmlFor="report-student" className="text-xs">
                  Học sinh
                </Label>
                <Input
                  id="report-student"
                  value={content.studentDisplayName}
                  onChange={(e) =>
                    setContent({
                      ...content,
                      studentDisplayName: e.target.value,
                    })
                  }
                  className="h-9 text-sm"
                />
              </div>
              <div className="flex flex-col gap-1">
                <Label htmlFor="report-period" className="text-xs">
                  Giai đoạn
                </Label>
                <Input
                  id="report-period"
                  value={content.periodLabel}
                  onChange={(e) =>
                    setContent({ ...content, periodLabel: e.target.value })
                  }
                  className="h-9 text-sm"
                />
              </div>
            </div>
          </div>

          {/* Section 1: Comparison Table */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-primary">
                1. So sánh tiến độ kỳ trước và kỳ này
              </h2>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={addRow}
                className="min-h-8 cursor-pointer text-xs"
              >
                <Plus data-icon="inline-start" aria-hidden="true" />
                Thêm dòng
              </Button>
            </div>

            <div className="overflow-x-auto rounded-lg border">
              <table className="w-full text-left text-xs">
                <thead className="bg-primary text-primary-foreground">
                  <tr>
                    <th className="p-2">Môn</th>
                    <th className="p-2">Tham số</th>
                    <th className="p-2">Kỳ trước</th>
                    <th className="p-2">Kỳ này</th>
                    <th className="p-2">Đánh giá</th>
                    <th className="p-2">Xóa</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleRows.map(({ row, idx }) => (
                    <tr key={`${row.subjectCode}-${idx}`} className="border-t">
                      <td className="p-1.5">
                        <Input
                          aria-label={`Môn dòng ${idx + 1}`}
                          value={row.subjectCode}
                          onChange={(e) =>
                            updateRow(idx, { subjectCode: e.target.value })
                          }
                          className="h-8 w-16 text-xs font-semibold"
                        />
                      </td>
                      <td className="p-1.5">
                        <Input
                          aria-label={`Tham số dòng ${idx + 1}`}
                          value={row.parameter}
                          onChange={(e) =>
                            updateRow(idx, { parameter: e.target.value })
                          }
                          className="h-8 min-w-28 text-xs font-medium"
                        />
                      </td>
                      <td className="p-1.5">
                        <Input
                          aria-label={`Kỳ trước dòng ${idx + 1}`}
                          value={row.previousPeriod}
                          onChange={(e) =>
                            updateRow(idx, { previousPeriod: e.target.value })
                          }
                          className="h-8 min-w-28 text-xs"
                        />
                      </td>
                      <td className="p-1.5">
                        <Input
                          aria-label={`Kỳ này dòng ${idx + 1}`}
                          value={row.currentPeriod}
                          onChange={(e) =>
                            updateRow(idx, { currentPeriod: e.target.value })
                          }
                          className="h-8 min-w-32 text-xs font-medium"
                        />
                      </td>
                      <td className="p-1.5">
                        <Input
                          aria-label={`Đánh giá dòng ${idx + 1}`}
                          value={row.statusText}
                          onChange={(e) =>
                            updateRow(idx, { statusText: e.target.value })
                          }
                          className="h-8 w-24 text-xs font-semibold text-primary"
                        />
                      </td>
                      <td className="p-1.5">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-xs"
                          aria-label={`Xóa dòng ${row.parameter}`}
                          onClick={() => removeRow(idx)}
                          className="cursor-pointer"
                        >
                          <Trash2 className="size-3.5 text-muted-foreground" />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Section 2 & 3 */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5 rounded-lg border bg-muted/20 p-3">
              <Label htmlFor="report-highlights" className="text-xs font-bold text-primary">
                2. Điểm nổi bật
              </Label>
              <Textarea
                id="report-highlights"
                rows={4}
                value={content.highlights}
                onChange={(e) =>
                  setContent({ ...content, highlights: e.target.value })
                }
                className="bg-white text-xs leading-relaxed"
              />
            </div>

            <div className="flex flex-col gap-1.5 rounded-lg border bg-muted/20 p-3">
              <Label htmlFor="report-practice" className="text-xs font-bold text-primary">
                3. Điều cần luyện thêm
              </Label>
              <Textarea
                id="report-practice"
                rows={4}
                value={content.areasToPractice}
                onChange={(e) =>
                  setContent({ ...content, areasToPractice: e.target.value })
                }
                className="bg-white text-xs leading-relaxed"
              />
            </div>
          </div>

          {/* Section 4 & 5 */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-2 rounded-lg border p-3">
              <Label htmlFor="report-vocab" className="text-xs font-bold text-foreground">
                4. Từ vựng mới (English — cách nhau dấu phẩy)
              </Label>
              <CsvTextInput
                id="report-vocab"
                value={content.newVocabulary}
                onChange={(newVocabulary) =>
                  setContent({ ...content, newVocabulary })
                }
                placeholder="summarize, compare, evidence…"
              />
              <div className="flex flex-wrap gap-1">
                {content.newVocabulary.map((w, idx) => (
                  <Badge key={`${w}-${idx}`} variant="secondary" translate="no">
                    {w}
                  </Badge>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-1.5 rounded-lg border border-primary/30 bg-accent/40 p-3">
              <Label htmlFor="report-quote" className="text-xs font-bold text-primary">
                5. Một câu tiêu biểu của em (giữ nguyên tiếng Anh)
              </Label>
              <Textarea
                id="report-quote"
                rows={3}
                value={content.studentQuote}
                onChange={(e) =>
                  setContent({ ...content, studentQuote: e.target.value })
                }
                className="bg-white text-sm font-medium italic"
              />
            </div>
          </div>

          {/* Section 6 & 7 */}
          <div className="flex flex-col gap-1.5 rounded-lg border p-3">
            <Label htmlFor="report-parent-tips" className="text-xs font-bold text-foreground">
              6. Gợi ý cho phụ huynh ở nhà
            </Label>
            <Textarea
              id="report-parent-tips"
              rows={3}
              value={content.parentHomeTips}
              onChange={(e) =>
                setContent({ ...content, parentHomeTips: e.target.value })
              }
              className="text-xs leading-relaxed"
            />
          </div>

          <div className="flex flex-col gap-1.5 rounded-lg border p-3">
            <Label htmlFor="report-next-plan" className="text-xs font-bold text-foreground">
              7. Kế hoạch 2 tuần tới
            </Label>
            <Textarea
              id="report-next-plan"
              rows={3}
              value={content.nextTwoWeeksPlan}
              onChange={(e) =>
                setContent({ ...content, nextTwoWeeksPlan: e.target.value })
              }
              className="text-xs leading-relaxed"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
