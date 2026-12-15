"use client";

import { useState, useTransition } from "react";
import { ExternalLink, MessageSquareText } from "lucide-react";
import { getSubmissionSignedUrlAction } from "@/app/actions/sessions";
import { SubmissionDetailDialog } from "@/components/sessions/submission-detail-dialog";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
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
import {
  grammarSectionAnalysisSchema,
  vocabSectionAnalysisSchema,
  writingSectionAnalysisSchema,
} from "@/lib/schemas/submission-analysis";
import type { SubmissionRow } from "@/lib/types/database";

const SECTION_GROUPS: Array<{
  kind: "vocabulary" | "grammar" | "writing";
  title: string;
}> = [
  { kind: "vocabulary", title: "1. Từ vựng" },
  { kind: "grammar", title: "2. Ngữ pháp" },
  { kind: "writing", title: "3. Writing" },
];

function getSectionMetricBadge(sub: SubmissionRow): string | null {
  if (!sub.ai_analysis) return null;
  if (sub.section_kind === "vocabulary") {
    const p = vocabSectionAnalysisSchema.safeParse(sub.ai_analysis);
    return p.success ? `${p.data.items.length} từ` : null;
  }
  if (sub.section_kind === "grammar") {
    const p = grammarSectionAnalysisSchema.safeParse(sub.ai_analysis);
    return p.success ? `${p.data.items.length} mục` : null;
  }
  if (sub.section_kind === "writing") {
    const p = writingSectionAnalysisSchema.safeParse(sub.ai_analysis);
    if (!p.success || !p.data.grading) return null;
    const g = p.data.grading;
    return g.total_score !== null
      ? `${g.total_score}/20 · ${g.indicative_level}`
      : `${g.word_count} từ`;
  }
  return null;
}

export function SubmissionsList({
  submissions,
  studentId,
  sessionId,
}: {
  submissions: SubmissionRow[];
  studentId: string;
  sessionId: string;
}) {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [activeSub, setActiveSub] = useState<SubmissionRow | null>(null);

  function handleOpenFile(sub: SubmissionRow) {
    if (!sub.storage_path) {
      setActiveSub(sub);
      return;
    }
    setError(null);
    startTransition(async () => {
      const res = await getSubmissionSignedUrlAction(sub.id);
      if (!res.ok || !res.url) {
        setError(res.error ?? "Không mở được tệp bài làm.");
        return;
      }
      window.open(res.url, "_blank", "noopener,noreferrer");
    });
  }

  const uncategorized = submissions.filter(
    (s) =>
      s.section_kind !== "vocabulary" &&
      s.section_kind !== "grammar" &&
      s.section_kind !== "writing"
  );

  function renderGroupTable(label: string, items: SubmissionRow[]) {
    return (
      <div key={label} className="flex flex-col gap-2">
        <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
          {label} ({items.length})
        </h3>
        <div className="rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-2/5">Bài làm</TableHead>
                <TableHead>Nhận xét</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={2}
                    className="py-3 text-center text-xs text-muted-foreground"
                  >
                    Chưa có mục nào trong phần {label.toLowerCase()}.
                  </TableCell>
                </TableRow>
              ) : (
                items.map((sub) => {
                  const badgeText = getSectionMetricBadge(sub);
                  const commentText =
                    sub.teacher_feedback?.trim() ||
                    "Chưa có nhận xét — bấm để xem / chấm bài hoặc ghi nhận xét.";

                  return (
                    <TableRow key={sub.id}>
                      <TableCell className="align-top whitespace-normal">
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() => handleOpenFile(sub)}
                          className="inline-flex cursor-pointer items-center gap-1.5 text-left text-xs font-semibold text-primary underline-offset-4 hover:underline"
                        >
                          <span>{sub.title}</span>
                          {sub.storage_path ? (
                            <ExternalLink
                              className="size-3.5 shrink-0"
                              aria-hidden="true"
                            />
                          ) : null}
                        </button>
                        {sub.page_numbers && sub.page_numbers.length > 0 ? (
                          <p className="mt-0.5 text-[11px] tabular-nums text-muted-foreground">
                            Trang: {sub.page_numbers.join(", ")}
                          </p>
                        ) : null}
                      </TableCell>
                      <TableCell className="align-top whitespace-normal">
                        <button
                          type="button"
                          onClick={() => setActiveSub(sub)}
                          className="flex w-full cursor-pointer flex-col items-start gap-1 rounded-md p-1.5 text-left transition-colors hover:bg-muted/60"
                        >
                          <div className="flex flex-wrap items-center gap-1.5">
                            {badgeText ? (
                              <Badge variant="secondary" className="text-[11px]">
                                {badgeText}
                              </Badge>
                            ) : null}
                            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-primary">
                              <MessageSquareText className="size-3" aria-hidden="true" />
                              Xem / sửa nhận xét
                            </span>
                          </div>
                          <p className="line-clamp-3 text-xs leading-relaxed text-foreground">
                            {commentText}
                          </p>
                        </button>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>
      </div>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">
          Bài làm đã lưu ({submissions.length})
        </CardTitle>
        <CardDescription>
          Tách thành 3 phần (Từ vựng, Ngữ pháp, Writing). Bấm tên bài để mở
          ảnh/PDF trong tab mới; bấm vào cột Nhận xét để xem bảng/copy danh
          sách, sửa OCR hoặc chỉnh sửa nhận xét.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {error ? (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : null}

        {submissions.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Chưa có bài làm nào được tải lên trong buổi này.
          </p>
        ) : (
          <div className="flex flex-col gap-4">
            {SECTION_GROUPS.map((group) =>
              renderGroupTable(
                group.title,
                submissions.filter((s) => s.section_kind === group.kind)
              )
            )}
            {uncategorized.length > 0
              ? renderGroupTable("Tệp gốc / Khác", uncategorized)
              : null}
          </div>
        )}

        {activeSub ? (
          <SubmissionDetailDialog
            key={`${activeSub.id}-${activeSub.updated_at}`}
            submission={activeSub}
            studentId={studentId}
            sessionId={sessionId}
            open={true}
            onOpenChange={(nextOpen) => {
              if (!nextOpen) setActiveSub(null);
            }}
          />
        ) : null}
      </CardContent>
    </Card>
  );
}
