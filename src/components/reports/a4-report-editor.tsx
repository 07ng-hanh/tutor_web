"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Download,
  FileImage,
  RefreshCw,
  Save,
} from "lucide-react";
import {
  createPhaseReportDraftAction,
  updateReportAction,
} from "@/app/actions/reports";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { ParentReportContent, ReportStatus } from "@/lib/schemas/report";
import type { SubjectRow } from "@/lib/types/database";

const SKILL_PLACEHOLDER = [
  "Nghe (Listening):",
  "• ...",
  "",
  "Nói (Speaking):",
  "• ...",
  "",
  "Đọc (Reading):",
  "• ...",
  "",
  "Viết (Writing):",
  "• ...",
].join("\n");

export function A4ReportEditor({
  reportId,
  studentId,
  phaseNumber,
  initialStatus,
  initialContent,
}: {
  reportId: string;
  studentId: string;
  phaseNumber: number;
  initialStatus: ReportStatus;
  initialContent: ParentReportContent;
  subjects?: SubjectRow[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [status, setStatus] = useState<ReportStatus>(initialStatus);
  const [content, setContent] = useState<ParentReportContent>(() => ({
    ...initialContent,
    subjectCodes: ["4_SKILLS"],
    comparisonRows: [],
    newVocabulary: [],
    studentQuote: "",
  }));
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  function handleSave(nextStatus: ReportStatus, exportKind?: "png" | "pdf") {
    setError(null);
    setNotice(null);

    const payloadContent: ParentReportContent = {
      ...content,
      subjectCodes: ["4_SKILLS"],
      comparisonRows: [],
      newVocabulary: [],
      studentQuote: "",
    };

    startTransition(async () => {
      const res = await updateReportAction({
        reportId,
        studentId,
        status: nextStatus,
        includeSubjectCodes: ["4_SKILLS"],
        content: payloadContent,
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

  function handleRegenerateDraft() {
    setError(null);
    setNotice(null);

    startTransition(async () => {
      const res = await createPhaseReportDraftAction({
        studentId,
        phaseNumber,
        overwriteExisting: true,
      });

      if (!res.ok) {
        setError(res.error ?? "Không tạo lại được nháp báo cáo 4 kỹ năng.");
        return;
      }

      setStatus("draft");
      setNotice(
        "Đã tạo lại bản nháp theo mẫu 4 kỹ năng (Nghe · Nói · Đọc · Viết)."
      );
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col gap-5">
      {/* Toolbar */}
      <Card>
        <CardContent className="flex flex-col gap-4 pt-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={status === "finalized" ? "default" : "secondary"}>
                {status === "finalized" ? "Đã hoàn tất" : "Bản nháp"}
              </Badge>
              <Badge variant="outline">4 kỹ năng · Nghe · Nói · Đọc · Viết</Badge>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={isPending}
                onClick={handleRegenerateDraft}
                className="min-h-10 cursor-pointer"
              >
                <RefreshCw data-icon="inline-start" aria-hidden="true" />
                Tạo lại nháp 4 kỹ năng
              </Button>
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
      <div className="mx-auto w-full max-w-[820px] rounded-xl border-2 border-border bg-white p-4 text-slate-900 shadow-sm sm:p-8">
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
                  className="h-10 border-dashed bg-white text-base font-bold text-primary sm:text-lg"
                />
              </div>
              <Badge variant="outline" className="text-slate-700">
                Nghe · Nói · Đọc · Viết
              </Badge>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1">
                <Label htmlFor="report-student" className="text-xs text-slate-700">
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
                  className="h-9 bg-white text-sm text-slate-900"
                />
              </div>
              <div className="flex flex-col gap-1">
                <Label htmlFor="report-period" className="text-xs text-slate-700">
                  Giai đoạn
                </Label>
                <Input
                  id="report-period"
                  value={content.periodLabel}
                  onChange={(e) =>
                    setContent({ ...content, periodLabel: e.target.value })
                  }
                  className="h-9 bg-white text-sm text-slate-900"
                />
              </div>
            </div>
          </div>

          <p className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
            Mẹo trình bày: mỗi kỹ năng đặt một dòng tiêu đề (
            <code>Nghe (Listening):</code>, <code>Nói (Speaking):</code>,{" "}
            <code>Đọc (Reading):</code>, <code>Viết (Writing):</code>) kèm các
            gạch đầu dòng ngắn (<code>• ...</code>) để bản xuất PNG/PDF gọn và
            dễ đọc cho phụ huynh.
          </p>

          {/* Sections 1 & 2 */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5 rounded-lg border border-slate-200 bg-slate-50 p-3">
              <Label
                htmlFor="report-highlights"
                className="text-xs font-bold text-teal-700"
              >
                1. Điểm nổi bật (Nghe · Nói · Đọc · Viết)
              </Label>
              <Textarea
                id="report-highlights"
                rows={10}
                value={content.highlights}
                placeholder={SKILL_PLACEHOLDER}
                onChange={(e) =>
                  setContent({ ...content, highlights: e.target.value })
                }
                className="bg-white text-xs leading-relaxed text-slate-900"
              />
            </div>

            <div className="flex flex-col gap-1.5 rounded-lg border border-slate-200 bg-slate-50 p-3">
              <Label
                htmlFor="report-practice"
                className="text-xs font-bold text-teal-700"
              >
                2. Cần tập trung cải thiện (Nghe · Nói · Đọc · Viết)
              </Label>
              <Textarea
                id="report-practice"
                rows={10}
                value={content.areasToPractice}
                placeholder={SKILL_PLACEHOLDER}
                onChange={(e) =>
                  setContent({ ...content, areasToPractice: e.target.value })
                }
                className="bg-white text-xs leading-relaxed text-slate-900"
              />
            </div>
          </div>

          {/* Section 3: Next 2 weeks plan */}
          <div className="flex flex-col gap-1.5 rounded-lg border border-slate-200 bg-white p-3">
            <Label
              htmlFor="report-next-plan"
              className="text-xs font-bold text-teal-700"
            >
              3. Kế hoạch 2 tuần tới (Nghe · Nói · Đọc · Viết)
            </Label>
            <Textarea
              id="report-next-plan"
              rows={9}
              value={content.nextTwoWeeksPlan}
              placeholder={SKILL_PLACEHOLDER}
              onChange={(e) =>
                setContent({ ...content, nextTwoWeeksPlan: e.target.value })
              }
              className="bg-white text-xs leading-relaxed text-slate-900"
            />
          </div>

          {/* Section 4: Parent tips */}
          <div className="flex flex-col gap-1.5 rounded-lg border border-teal-200 bg-teal-50/50 p-3">
            <Label
              htmlFor="report-parent-tips"
              className="text-xs font-bold text-teal-800"
            >
              4. Gợi ý đồng hành cho phụ huynh ở nhà
            </Label>
            <Textarea
              id="report-parent-tips"
              rows={4}
              value={content.parentHomeTips}
              placeholder="• Gợi ý 1 ngắn gọn&#10;• Gợi ý 2 ngắn gọn"
              onChange={(e) =>
                setContent({ ...content, parentHomeTips: e.target.value })
              }
              className="bg-white text-xs leading-relaxed text-slate-900"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
