"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  ExternalLink,
  FileCheck2,
  FileDown,
  MessageSquareText,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import {
  generateVocabPracticeAction,
  getSubmissionSignedUrlAction,
  reanalyzeSubmissionAction,
} from "@/app/actions/sessions";
import { SubmissionDetailDialog } from "@/components/sessions/submission-detail-dialog";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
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
    if (!p.success) return null;
    const questionCount = p.data.practiceSet?.questions.length ?? 0;
    return questionCount > 0
      ? `${p.data.items.length} từ · ${questionCount} câu BT`
      : `${p.data.items.length} từ`;
  }
  if (sub.section_kind === "grammar") {
    const p = grammarSectionAnalysisSchema.safeParse(sub.ai_analysis);
    if (!p.success) return null;
    const questionCount = p.data.practiceSet?.questions.length ?? 0;
    return questionCount > 0
      ? `${p.data.items.length} mục · ${questionCount} câu BT`
      : `${p.data.items.length} mục`;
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

function canReanalyzeSubmission(sub: SubmissionRow): boolean {
  if (sub.section_kind === "grammar") {
    return true;
  }
  if (sub.submission_type === "pdf" || sub.submission_type === "image") {
    return Boolean(sub.storage_path);
  }
  if (sub.submission_type === "text") {
    return Boolean((sub.ocr_text ?? sub.text_content)?.trim());
  }
  return false;
}

function hasWritingGrading(sub: SubmissionRow): boolean {
  if (sub.section_kind !== "writing" || !sub.ai_analysis) return false;
  const parsed = writingSectionAnalysisSchema.safeParse(sub.ai_analysis);
  return parsed.success && parsed.data.grading !== null;
}

function hasVocabItems(sub: SubmissionRow): boolean {
  if (sub.section_kind !== "vocabulary" || !sub.ai_analysis) return false;
  const parsed = vocabSectionAnalysisSchema.safeParse(sub.ai_analysis);
  return parsed.success && parsed.data.items.length > 0;
}

function hasVocabPracticeSet(sub: SubmissionRow): boolean {
  if (sub.section_kind !== "vocabulary" || !sub.ai_analysis) return false;
  const parsed = vocabSectionAnalysisSchema.safeParse(sub.ai_analysis);
  return (
    parsed.success &&
    Boolean(parsed.data.practiceSet) &&
    (parsed.data.practiceSet?.questions.length ?? 0) > 0
  );
}

function hasGrammarPracticeSet(sub: SubmissionRow): boolean {
  if (sub.section_kind !== "grammar" || !sub.ai_analysis) return false;
  const parsed = grammarSectionAnalysisSchema.safeParse(sub.ai_analysis);
  return (
    parsed.success &&
    Boolean(parsed.data.practiceSet) &&
    (parsed.data.practiceSet?.questions.length ?? 0) > 0
  );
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
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [reloadingId, setReloadingId] = useState<string | null>(null);
  const [generatingVocabId, setGeneratingVocabId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [activeSubId, setActiveSubId] = useState<string | null>(null);

  const activeSub = submissions.find((s) => s.id === activeSubId) ?? null;

  function handleOpenFile(sub: SubmissionRow) {
    if (!sub.storage_path) {
      setActiveSubId(sub.id);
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

  function handleGenerateVocabPractice(sub: SubmissionRow) {
    setError(null);
    setNotice(null);
    setGeneratingVocabId(sub.id);
    startTransition(async () => {
      try {
        const res = await generateVocabPracticeAction({
          submissionId: sub.id,
          studentId,
          sessionId,
        });
        if (!res.ok) {
          setError(res.error ?? "Không tạo được 2 file PDF bài tập Từ vựng.");
          return;
        }
        setNotice(
          `Đã tạo bộ bài tập Từ vựng (${res.questionCount ?? 0} câu đã xáo trộn) kèm 2 file PDF (Đề bài & Đáp án) cho "${sub.title}".`
        );
        router.refresh();
      } finally {
        setGeneratingVocabId(null);
      }
    });
  }

  function handleReanalyze(sub: SubmissionRow) {
    setError(null);
    setNotice(null);
    setReloadingId(sub.id);
    startTransition(async () => {
      try {
        const res = await reanalyzeSubmissionAction({
          submissionId: sub.id,
          studentId,
          sessionId,
        });
        if (!res.ok) {
          setError(res.error ?? "Không phân tích lại được bài làm bằng AI.");
          return;
        }
        if (res.warning) {
          setNotice(
            `AI đã phân tích lại "${sub.title}", nhưng chưa tạo xong bộ bài tập PDF: ${res.warning}`
          );
        } else {
          setNotice(
            res.mode === "split"
              ? `AI đã phân tích lại và tách "${sub.title}" thành 3 phần (Từ vựng, Ngữ pháp, Writing).`
              : sub.section_kind === "grammar"
                ? `Đã tạo bộ bài tập Ngữ pháp kèm 2 file PDF (Đề bài & Đáp án) cho "${sub.title}".`
                : `AI đã phân tích lại "${sub.title}".`
          );
        }
        router.refresh();
      } finally {
        setReloadingId(null);
      }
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
                  const isReloading = reloadingId === sub.id;
                  const isGeneratingVocab = generatingVocabId === sub.id;
                  const isBusyRow = isPending || reloadingId !== null || generatingVocabId !== null;
                  const vocabHasItems = hasVocabItems(sub);
                  const vocabHasPractice = hasVocabPracticeSet(sub);

                  return (
                    <TableRow key={sub.id}>
                      <TableCell className="align-top whitespace-normal">
                        <div className="flex flex-col items-start gap-1.5">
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
                            <p className="text-[11px] tabular-nums text-muted-foreground">
                              Trang: {sub.page_numbers.join(", ")}
                            </p>
                          ) : null}
                          {canReanalyzeSubmission(sub) ||
                          vocabHasItems ||
                          vocabHasPractice ||
                          hasWritingGrading(sub) ||
                          hasGrammarPracticeSet(sub) ? (
                            <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                              {vocabHasItems ? (
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  disabled={isBusyRow}
                                  onClick={() => handleGenerateVocabPractice(sub)}
                                  className="h-8 min-h-8 cursor-pointer px-2.5 text-xs"
                                >
                                  <Sparkles
                                    data-icon="inline-start"
                                    aria-hidden="true"
                                    className={isGeneratingVocab ? "animate-pulse" : undefined}
                                  />
                                  {isGeneratingVocab
                                    ? "Đang tạo 2 PDF…"
                                    : vocabHasPractice
                                      ? "Xáo trộn & tạo lại 2 PDF"
                                      : "Tạo 2 PDF bài tập AI"}
                                </Button>
                              ) : null}
                              {vocabHasPractice ? (
                                <>
                                  <a
                                    href={`/api/submissions/${sub.id}/vocab-pdf?type=exercises`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className={buttonVariants({
                                      variant: "outline",
                                      size: "sm",
                                      className:
                                        "h-8 min-h-8 cursor-pointer px-2.5 text-xs",
                                    })}
                                  >
                                    <FileDown
                                      data-icon="inline-start"
                                      aria-hidden="true"
                                    />
                                    PDF Đề bài
                                  </a>
                                  <a
                                    href={`/api/submissions/${sub.id}/vocab-pdf?type=answers`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className={buttonVariants({
                                      variant: "outline",
                                      size: "sm",
                                      className:
                                        "h-8 min-h-8 cursor-pointer px-2.5 text-xs",
                                    })}
                                  >
                                    <FileCheck2
                                      data-icon="inline-start"
                                      aria-hidden="true"
                                    />
                                    PDF Đáp án
                                  </a>
                                </>
                              ) : null}
                              {canReanalyzeSubmission(sub) ? (
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  disabled={isBusyRow}
                                  onClick={() => handleReanalyze(sub)}
                                  className="h-8 min-h-8 cursor-pointer px-2.5 text-xs"
                                >
                                  <RefreshCw
                                    data-icon="inline-start"
                                    aria-hidden="true"
                                    className={isReloading ? "animate-spin" : undefined}
                                  />
                                  {isReloading
                                    ? "Đang phân tích lại…"
                                    : sub.section_kind === "grammar" &&
                                        !hasGrammarPracticeSet(sub)
                                      ? "Tạo 2 PDF bài tập AI"
                                      : "Phân tích lại AI"}
                                </Button>
                              ) : null}
                              {hasWritingGrading(sub) ? (
                                <a
                                  href={`/api/submissions/${sub.id}/writing-pdf`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className={buttonVariants({
                                    variant: "outline",
                                    size: "sm",
                                    className:
                                      "h-8 min-h-8 cursor-pointer px-2.5 text-xs",
                                  })}
                                >
                                  <FileDown
                                    data-icon="inline-start"
                                    aria-hidden="true"
                                  />
                                  Xuất PDF A4
                                </a>
                              ) : null}
                              {hasGrammarPracticeSet(sub) ? (
                                <>
                                  <a
                                    href={`/api/submissions/${sub.id}/grammar-pdf?type=exercises`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className={buttonVariants({
                                      variant: "outline",
                                      size: "sm",
                                      className:
                                        "h-8 min-h-8 cursor-pointer px-2.5 text-xs",
                                    })}
                                  >
                                    <FileDown
                                      data-icon="inline-start"
                                      aria-hidden="true"
                                    />
                                    PDF Đề bài
                                  </a>
                                  <a
                                    href={`/api/submissions/${sub.id}/grammar-pdf?type=answers`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className={buttonVariants({
                                      variant: "outline",
                                      size: "sm",
                                      className:
                                        "h-8 min-h-8 cursor-pointer px-2.5 text-xs",
                                    })}
                                  >
                                    <FileCheck2
                                      data-icon="inline-start"
                                      aria-hidden="true"
                                    />
                                    PDF Đáp án
                                  </a>
                                </>
                              ) : null}
                            </div>
                          ) : null}
                        </div>
                      </TableCell>
                      <TableCell className="align-top whitespace-normal">
                        <button
                          type="button"
                          onClick={() => setActiveSubId(sub.id)}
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
          ảnh/PDF trong tab mới, bấm Phân tích lại AI để chạy lại OCR/chấm bài,
          hoặc bấm vào cột Nhận xét để xem bảng/copy danh sách và chỉnh sửa.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {error ? (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : null}

        {notice ? (
          <Alert>
            <AlertDescription>{notice}</AlertDescription>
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
              if (!nextOpen) setActiveSubId(null);
            }}
          />
        ) : null}
      </CardContent>
    </Card>
  );
}
