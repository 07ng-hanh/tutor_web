"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  ClipboardCopy,
  ExternalLink,
  FileCheck2,
  FileDown,
  RefreshCw,
  Save,
  Sparkles,
  Trash2,
} from "lucide-react";
import {
  deleteSubmissionAction,
  generateVocabPracticeAction,
  getSubmissionSignedUrlAction,
  reanalyzeSubmissionAction,
  regradeWritingSubmissionAction,
  updateSubmissionFeedbackAction,
} from "@/app/actions/sessions";
import { WritingGradingView } from "@/components/sessions/writing-grading-view";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import {
  formatSemicolonPairs,
  grammarSectionAnalysisSchema,
  vocabSectionAnalysisSchema,
  writingSectionAnalysisSchema,
} from "@/lib/schemas/submission-analysis";
import type { SubmissionRow } from "@/lib/types/database";

export function SubmissionDetailDialog({
  submission,
  studentId,
  sessionId,
  open,
  onOpenChange,
}: {
  submission: SubmissionRow;
  studentId: string;
  sessionId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [isReloading, setIsReloading] = useState(false);
  const [isGeneratingVocab, setIsGeneratingVocab] = useState(false);
  const [copied, setCopied] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [teacherFeedback, setTeacherFeedback] = useState(
    submission.teacher_feedback ?? ""
  );

  const parsedVocab =
    submission.section_kind === "vocabulary" && submission.ai_analysis
      ? vocabSectionAnalysisSchema.safeParse(submission.ai_analysis)
      : null;

  const parsedGrammar =
    submission.section_kind === "grammar" && submission.ai_analysis
      ? grammarSectionAnalysisSchema.safeParse(submission.ai_analysis)
      : null;

  const parsedWriting =
    submission.section_kind === "writing" && submission.ai_analysis
      ? writingSectionAnalysisSchema.safeParse(submission.ai_analysis)
      : null;

  const [ocrText, setOcrText] = useState(
    submission.ocr_text ?? submission.text_content ?? ""
  );
  const [taskPrompt, setTaskPrompt] = useState(
    parsedWriting?.success ? parsedWriting.data.taskPrompt : ""
  );
  const [part, setPart] = useState<number>(
    parsedWriting?.success ? parsedWriting.data.part : 1
  );
  const [taskType, setTaskType] = useState<"email" | "article" | "story">(
    parsedWriting?.success ? parsedWriting.data.taskType : "email"
  );

  const pairString =
    parsedVocab?.success
      ? formatSemicolonPairs(
          parsedVocab.data.items.map((i) => ({
            term: i.word,
            meaning: i.meaningVi,
          }))
        )
      : parsedGrammar?.success
        ? formatSemicolonPairs(
            parsedGrammar.data.items.map((i) => ({
              term: i.phrase,
              meaning: i.meaningVi,
            }))
          )
        : "";

  async function handleCopyList() {
    if (!pairString) return;
    await navigator.clipboard.writeText(pairString);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  function handleOpenFile() {
    setError(null);
    startTransition(async () => {
      const res = await getSubmissionSignedUrlAction(submission.id);
      if (!res.ok || !res.url) {
        setError(res.error ?? "Không mở được tệp bài làm.");
        return;
      }
      window.open(res.url, "_blank", "noopener,noreferrer");
    });
  }

  function handleSaveFeedback(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    startTransition(async () => {
      const res = await updateSubmissionFeedbackAction({
        submissionId: submission.id,
        studentId,
        sessionId,
        teacherFeedback,
        ocrText: submission.section_kind === "writing" ? ocrText : undefined,
      });
      if (!res.ok) {
        setError(res.error ?? "Không lưu được nhận xét.");
        return;
      }
      setNotice("Đã lưu nhận xét (và text OCR) cho phần bài làm này.");
      router.refresh();
    });
  }

  function handleRegradeWriting() {
    setError(null);
    setNotice(null);
    startTransition(async () => {
      const res = await regradeWritingSubmissionAction({
        submissionId: submission.id,
        studentId,
        sessionId,
        ocrText,
        taskPrompt,
        part,
        taskType,
      });
      if (!res.ok) {
        setError(res.error ?? "Không chấm lại được Writing.");
        return;
      }
      if (res.teacherFeedback) {
        setTeacherFeedback(res.teacherFeedback);
      }
      setNotice(
        res.warning
          ? `Đã chấm lại Writing STRICT theo Write.json, nhưng phần bài tập Ngữ pháp gặp lỗi: ${res.warning}`
          : "Đã chấm lại bài Writing STRICT theo chuẩn B1 Prelim Write.json (và cập nhật bài tập Ngữ pháp nếu có lỗi)."
      );
      router.refresh();
    });
  }

  function handleGenerateVocabPractice() {
    setError(null);
    setNotice(null);
    setIsGeneratingVocab(true);
    startTransition(async () => {
      try {
        const res = await generateVocabPracticeAction({
          submissionId: submission.id,
          studentId,
          sessionId,
        });
        if (!res.ok) {
          setError(res.error ?? "Không tạo được 2 file PDF bài tập Từ vựng.");
          return;
        }
        setNotice(
          `Đã tạo bộ bài tập Từ vựng (${res.questionCount ?? 0} câu đã xáo trộn) và 2 file PDF (Đề bài & Đáp án).`
        );
        router.refresh();
      } finally {
        setIsGeneratingVocab(false);
      }
    });
  }

  function handleReanalyzeFile() {
    setError(null);
    setNotice(null);
    setIsReloading(true);
    startTransition(async () => {
      try {
        const res = await reanalyzeSubmissionAction({
          submissionId: submission.id,
          studentId,
          sessionId,
        });
        if (!res.ok) {
          setError(res.error ?? "Không phân tích lại được tệp bài làm bằng AI.");
          return;
        }
        router.refresh();
        if (res.mode === "split") {
          onOpenChange(false);
          return;
        }
        setNotice(
          res.warning
            ? `Đã phân tích lại nhưng chưa tạo xong bộ bài tập PDF: ${res.warning}`
            : submission.section_kind === "grammar"
              ? "Đã tạo bộ bài tập Ngữ pháp và 2 file PDF (Đề bài & Đáp án)."
              : "AI đã phân tích lại tài liệu và cập nhật kết quả mới nhất."
        );
      } finally {
        setIsReloading(false);
      }
    });
  }

  function handleDelete() {
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    setError(null);
    startTransition(async () => {
      const res = await deleteSubmissionAction({
        submissionId: submission.id,
        studentId,
        sessionId,
      });
      if (!res.ok) {
        setError(res.error ?? "Không xóa được phần bài làm.");
        return;
      }
      onOpenChange(false);
      router.refresh();
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <div className="flex flex-wrap items-center justify-between gap-2 pr-6">
            <DialogTitle className="text-base">{submission.title}</DialogTitle>
            <div className="flex flex-wrap items-center gap-2">
              {parsedVocab?.success && parsedVocab.data.items.length > 0 ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isPending || isReloading || isGeneratingVocab}
                  onClick={handleGenerateVocabPractice}
                  className="min-h-9 cursor-pointer text-xs"
                >
                  <Sparkles
                    data-icon="inline-start"
                    aria-hidden="true"
                    className={isGeneratingVocab ? "animate-pulse" : undefined}
                  />
                  {isGeneratingVocab
                    ? "Đang tạo 2 PDF…"
                    : parsedVocab.data.practiceSet &&
                        parsedVocab.data.practiceSet.questions.length > 0
                      ? "Xáo trộn & tạo lại 2 PDF"
                      : "Tạo 2 PDF bài tập AI"}
                </Button>
              ) : null}
              {parsedVocab?.success &&
              parsedVocab.data.practiceSet &&
              parsedVocab.data.practiceSet.questions.length > 0 ? (
                <>
                  <a
                    href={`/api/submissions/${submission.id}/vocab-pdf?type=exercises`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={buttonVariants({
                      variant: "outline",
                      size: "sm",
                      className: "min-h-9 cursor-pointer text-xs",
                    })}
                  >
                    <FileDown data-icon="inline-start" aria-hidden="true" />
                    PDF Đề bài
                  </a>
                  <a
                    href={`/api/submissions/${submission.id}/vocab-pdf?type=answers`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={buttonVariants({
                      variant: "outline",
                      size: "sm",
                      className: "min-h-9 cursor-pointer text-xs",
                    })}
                  >
                    <FileCheck2 data-icon="inline-start" aria-hidden="true" />
                    PDF Đáp án
                  </a>
                </>
              ) : null}
              {parsedGrammar?.success &&
              parsedGrammar.data.practiceSet &&
              parsedGrammar.data.practiceSet.questions.length > 0 ? (
                <>
                  <a
                    href={`/api/submissions/${submission.id}/grammar-pdf?type=exercises`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={buttonVariants({
                      variant: "outline",
                      size: "sm",
                      className: "min-h-9 cursor-pointer text-xs",
                    })}
                  >
                    <FileDown data-icon="inline-start" aria-hidden="true" />
                    PDF Đề bài
                  </a>
                  <a
                    href={`/api/submissions/${submission.id}/grammar-pdf?type=answers`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={buttonVariants({
                      variant: "outline",
                      size: "sm",
                      className: "min-h-9 cursor-pointer text-xs",
                    })}
                  >
                    <FileCheck2 data-icon="inline-start" aria-hidden="true" />
                    PDF Đáp án
                  </a>
                </>
              ) : null}
              {parsedWriting?.success && parsedWriting.data.grading ? (
                <a
                  href={`/api/submissions/${submission.id}/writing-pdf`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={buttonVariants({
                    variant: "outline",
                    size: "sm",
                    className: "min-h-9 cursor-pointer text-xs",
                  })}
                >
                  <FileDown data-icon="inline-start" aria-hidden="true" />
                  Xuất PDF A4
                </a>
              ) : null}
              {submission.section_kind === "grammar" ||
              ((submission.submission_type === "pdf" ||
                submission.submission_type === "image") &&
                Boolean(submission.storage_path)) ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isPending || isReloading}
                  onClick={handleReanalyzeFile}
                  className="min-h-9 cursor-pointer text-xs"
                >
                  <RefreshCw
                    data-icon="inline-start"
                    aria-hidden="true"
                    className={isReloading ? "animate-spin" : undefined}
                  />
                  {isReloading
                    ? "Đang phân tích lại…"
                    : submission.section_kind === "grammar" &&
                        !(
                          parsedGrammar?.success &&
                          parsedGrammar.data.practiceSet &&
                          parsedGrammar.data.practiceSet.questions.length > 0
                        )
                      ? "Tạo 2 PDF bài tập AI"
                      : "Phân tích lại AI"}
                </Button>
              ) : null}
              {submission.storage_path ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isPending || isReloading}
                  onClick={handleOpenFile}
                  className="min-h-9 cursor-pointer text-xs"
                >
                  <ExternalLink data-icon="inline-start" aria-hidden="true" />
                  Mở file trong tab mới
                </Button>
              ) : null}
            </div>
          </div>
          <DialogDescription>
            Xem kết quả tách / chấm bài AI, sửa nhận xét hoặc chỉnh sửa text OCR
            rồi chấm lại.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4">
          {parsedVocab?.success ? (
            <div className="flex flex-col gap-3">
              <div className="rounded-lg border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Từ gốc tiếng Anh</TableHead>
                      <TableHead>Nghĩa tiếng Việt</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {parsedVocab.data.items.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={2} className="text-center text-xs text-muted-foreground">
                          Chưa có từ vựng nào được khoanh tròn hoặc gạch chân bằng mực đỏ.
                        </TableCell>
                      </TableRow>
                    ) : (
                      parsedVocab.data.items.map((item, idx) => (
                        <TableRow key={idx}>
                          <TableCell className="font-medium text-xs" translate="no">
                            {item.word}
                          </TableCell>
                          <TableCell className="whitespace-normal text-xs">
                            {item.meaningVi}
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>

              {pairString ? (
                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <Label className="text-xs">
                      Danh sách copy (Word1,Definition1;Word2,Definition2…)
                    </Label>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handleCopyList}
                      className="min-h-8 cursor-pointer text-xs"
                    >
                      {copied ? (
                        <>
                          <Check data-icon="inline-start" aria-hidden="true" />
                          Đã copy
                        </>
                      ) : (
                        <>
                          <ClipboardCopy data-icon="inline-start" aria-hidden="true" />
                          Copy
                        </>
                      )}
                    </Button>
                  </div>
                  <Textarea rows={3} readOnly value={pairString} className="text-xs font-mono" />
                </div>
              ) : null}

              {parsedVocab.data.practiceSet &&
              parsedVocab.data.practiceSet.questions.length > 0 ? (
                <div className="flex flex-col gap-2 rounded-lg border bg-muted/25 p-3">
                  <p className="text-xs font-semibold text-foreground">
                    Bộ bài tập Từ vựng A2+/B1 (
                    {parsedVocab.data.practiceSet.questions.length} câu · đã xáo
                    trộn thứ tự — 2 file PDF: Đề bài &amp; Đáp án)
                  </p>
                  <ul className="flex flex-col gap-1.5 text-xs">
                    {parsedVocab.data.practiceSet.questions
                      .slice(0, 5)
                      .map((q) => (
                        <li
                          key={q.number}
                          className="rounded-md border bg-card px-2.5 py-2"
                        >
                          <p className="font-medium text-foreground" translate="no">
                            {q.number}. {q.promptEn}
                          </p>
                          <p
                            className="mt-1 text-[11px] text-muted-foreground"
                            translate="no"
                          >
                            {q.options.join("   ")}
                          </p>
                        </li>
                      ))}
                  </ul>
                  {parsedVocab.data.practiceSet.questions.length > 5 ? (
                    <p className="text-[11px] text-muted-foreground">
                      Hiển thị 5 / {parsedVocab.data.practiceSet.questions.length}{" "}
                      câu — bấm <strong>PDF Đề bài</strong> /{" "}
                      <strong>PDF Đáp án</strong> ở góc trên để xem đầy đủ.
                    </p>
                  ) : null}
                </div>
              ) : parsedVocab.data.items.length > 0 ? (
                <Alert>
                  <AlertDescription className="text-xs">
                    Chưa có 2 file PDF bài tập Từ vựng (Đề bài &amp; Đáp án).
                    Bấm nút <strong>Tạo 2 PDF bài tập AI</strong> ở góc trên để
                    sinh bộ câu trắc nghiệm A2+/B1 (mỗi từ 1 câu, 4 đáp án lấy
                    từ danh sách, xáo trộn thứ tự).
                  </AlertDescription>
                </Alert>
              ) : null}
            </div>
          ) : null}

          {parsedGrammar?.success ? (
            <div className="flex flex-col gap-3">
              <div className="rounded-lg border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Từ / Phrase gốc tiếng Anh</TableHead>
                      <TableHead>Nghĩa tiếng Việt</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {parsedGrammar.data.items.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={2} className="text-center text-xs text-muted-foreground">
                          Chưa trích xuất được điểm ngữ pháp hoặc lỗi gạch chân nào.
                        </TableCell>
                      </TableRow>
                    ) : (
                      parsedGrammar.data.items.map((item, idx) => (
                        <TableRow key={idx}>
                          <TableCell className="font-medium text-xs" translate="no">
                            {item.phrase}
                          </TableCell>
                          <TableCell className="whitespace-normal text-xs">
                            {item.meaningVi}
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>

              {pairString ? (
                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <Label className="text-xs">
                      Danh sách copy (Word/Phrase1,Definition1;…)
                    </Label>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handleCopyList}
                      className="min-h-8 cursor-pointer text-xs"
                    >
                      {copied ? (
                        <>
                          <Check data-icon="inline-start" aria-hidden="true" />
                          Đã copy
                        </>
                      ) : (
                        <>
                          <ClipboardCopy data-icon="inline-start" aria-hidden="true" />
                          Copy
                        </>
                      )}
                    </Button>
                  </div>
                  <Textarea rows={3} readOnly value={pairString} className="text-xs font-mono" />
                </div>
              ) : null}

              {parsedGrammar.data.practiceSet &&
              parsedGrammar.data.practiceSet.questions.length > 0 ? (
                <div className="flex flex-col gap-2 rounded-lg border bg-muted/25 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-foreground">
                      Bộ bài tập ngữ pháp tự động từ Writing (
                      {parsedGrammar.data.practiceSet.structures.length} cấu trúc ·{" "}
                      {parsedGrammar.data.practiceSet.questions.length} câu bài tập — 2 file
                      PDF: Đề bài &amp; Đáp án)
                    </p>
                  </div>
                  {parsedGrammar.data.practiceSet.structures.length > 0 ? (
                    <ul className="flex flex-col gap-1.5 text-xs">
                      {parsedGrammar.data.practiceSet.structures.map((rule, idx) => (
                        <li
                          key={idx}
                          className="rounded-md border bg-card px-2.5 py-2"
                        >
                          <p className="font-semibold text-foreground" translate="no">
                            {idx + 1}. {rule.ruleTitleEn}
                          </p>
                          <p className="font-mono text-[11px] font-medium text-primary" translate="no">
                            {rule.correctFormula}
                          </p>
                          <p className="mt-0.5 text-muted-foreground">
                            {rule.explanationVi} —{" "}
                            <span className="italic text-foreground" translate="no">
                              {rule.exampleEn}
                            </span>
                          </p>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              ) : (
                <Alert>
                  <AlertDescription className="text-xs">
                    Chưa có 2 file PDF bài tập (Đề bài &amp; Đáp án) cho mục Ngữ
                    pháp này. Bấm nút <strong>Tạo 2 PDF bài tập AI</strong> ở góc
                    trên để sinh ngay câu hỏi luyện tập theo từng lỗi sai.
                  </AlertDescription>
                </Alert>
              )}
            </div>
          ) : null}

          {submission.section_kind === "writing" ? (
            <div className="flex flex-col gap-3">
              <div className="grid gap-2 sm:grid-cols-4">
                <div className="flex flex-col gap-1 sm:col-span-2">
                  <Label htmlFor={`prompt-${submission.id}`} className="text-xs">
                    Đề bài Writing (nếu có)
                  </Label>
                  <Input
                    id={`prompt-${submission.id}`}
                    value={taskPrompt}
                    onChange={(e) => setTaskPrompt(e.target.value)}
                    placeholder="Dán đề bài / notes email / tiêu đề story…"
                    className="h-9 text-xs"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <Label htmlFor={`part-${submission.id}`} className="text-xs">
                    Part
                  </Label>
                  <select
                    id={`part-${submission.id}`}
                    value={part}
                    onChange={(e) => setPart(Number(e.target.value) || 1)}
                    className="h-9 rounded-lg border border-input bg-card px-2 text-xs text-foreground"
                  >
                    <option value={1}>Part 1 (Email)</option>
                    <option value={2}>Part 2 (Article/Story)</option>
                  </select>
                </div>
                <div className="flex flex-col gap-1">
                  <Label htmlFor={`tasktype-${submission.id}`} className="text-xs">
                    Thể loại
                  </Label>
                  <select
                    id={`tasktype-${submission.id}`}
                    value={taskType}
                    onChange={(e) =>
                      setTaskType(e.target.value as "email" | "article" | "story")
                    }
                    className="h-9 rounded-lg border border-input bg-card px-2 text-xs text-foreground"
                  >
                    <option value="email">email</option>
                    <option value="article">article</option>
                    <option value="story">story</option>
                  </select>
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Label htmlFor={`ocr-${submission.id}`} className="text-xs">
                    Văn bản OCR (có thể sửa/ghi đè trực tiếp trước khi chấm lại)
                  </Label>
                  <Button
                    type="button"
                    size="sm"
                    disabled={isPending || ocrText.trim().length < 5}
                    onClick={handleRegradeWriting}
                    className="min-h-8 cursor-pointer text-xs"
                  >
                    <Sparkles data-icon="inline-start" aria-hidden="true" />
                    Chấm lại theo B1 Write.json
                  </Button>
                </div>
                <Textarea
                  id={`ocr-${submission.id}`}
                  rows={5}
                  value={ocrText}
                  onChange={(e) => setOcrText(e.target.value)}
                  placeholder="Chỉnh sửa hoặc dán nguyên văn bài viết của học sinh…"
                  className="text-xs leading-relaxed"
                />
              </div>

              {parsedWriting?.success && parsedWriting.data.grading ? (
                <WritingGradingView grading={parsedWriting.data.grading} />
              ) : null}
            </div>
          ) : null}

          <form onSubmit={handleSaveFeedback} className="flex flex-col gap-2 border-t pt-3">
            <Label htmlFor={`fb-${submission.id}`} className="text-xs font-semibold">
              Nhận xét cho phần này (AI tổng hợp · Giáo viên có thể sửa)
            </Label>
            <Textarea
              id={`fb-${submission.id}`}
              rows={3}
              value={teacherFeedback}
              onChange={(e) => setTeacherFeedback(e.target.value)}
              placeholder="Nhập hoặc chỉnh sửa nhận xét cho phần bài làm này…"
              className="text-sm"
            />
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
            <DialogFooter className="flex flex-wrap items-center justify-between gap-2 pt-1 sm:justify-between">
              <Button
                type="button"
                variant={confirmDelete ? "destructive" : "ghost"}
                size="sm"
                disabled={isPending}
                onClick={handleDelete}
                className="min-h-9 cursor-pointer text-xs text-destructive"
              >
                <Trash2 data-icon="inline-start" aria-hidden="true" />
                {confirmDelete ? "Bấm lần nữa để xóa" : "Xóa phần này"}
              </Button>
              <Button
                type="submit"
                disabled={isPending}
                className="min-h-10 cursor-pointer"
              >
                <Save data-icon="inline-start" aria-hidden="true" />
                Lưu nhận xét
              </Button>
            </DialogFooter>
          </form>
        </div>
      </DialogContent>
    </Dialog>
  );
}
