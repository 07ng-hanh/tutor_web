"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  ExternalLink,
  FileDown,
  ImagePlus,
  Save,
  Sparkles,
  Trash2,
} from "lucide-react";
import {
  deleteSubmissionAction,
  getSubmissionSignedUrlAction,
  regradeWritingSubmissionAction,
  updateSubmissionFeedbackAction,
} from "@/app/actions/sessions";
import { WritingGradingView } from "@/components/sessions/writing-grading-view";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { writingSectionAnalysisSchema } from "@/lib/schemas/submission-analysis";
import type { SubmissionRow } from "@/lib/types/database";

export function WritingTaskCard({
  submission,
  taskNumber,
  studentId,
  sessionId,
  onDeleted,
}: {
  submission: SubmissionRow;
  taskNumber: number;
  studentId: string;
  sessionId: string;
  onDeleted: () => void;
}) {
  const router = useRouter();
  const promptFileRef = useRef<HTMLInputElement | null>(null);
  const workFileRef = useRef<HTMLInputElement | null>(null);

  const [isPending, startTransition] = useTransition();
  const [isReadingPrompt, setIsReadingPrompt] = useState(false);
  const [isReadingWork, setIsReadingWork] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const parsedWriting = submission.ai_analysis
    ? writingSectionAnalysisSchema.safeParse(submission.ai_analysis)
    : null;

  const [taskPrompt, setTaskPrompt] = useState(
    parsedWriting?.success ? parsedWriting.data.taskPrompt : ""
  );
  const [part, setPart] = useState<number>(
    parsedWriting?.success ? parsedWriting.data.part : 1
  );
  const [taskType, setTaskType] = useState<"email" | "article" | "story">(
    parsedWriting?.success ? parsedWriting.data.taskType : "email"
  );
  const [ocrText, setOcrText] = useState(
    submission.ocr_text ?? submission.text_content ?? ""
  );
  const [teacherFeedback, setTeacherFeedback] = useState(
    submission.teacher_feedback ?? ""
  );

  const grading = parsedWriting?.success ? parsedWriting.data.grading : null;

  async function handlePromptUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setError(null);
    setNotice(null);
    setIsReadingPrompt(true);

    try {
      const formData = new FormData();
      formData.append("file", file);
      const response = await fetch(
        `/api/submissions/${submission.id}/writing-prompt-ocr`,
        { method: "POST", body: formData }
      );
      const data = (await response.json()) as {
        ok?: boolean;
        taskPrompt?: string;
        part?: number | null;
        taskType?: "email" | "article" | "story" | null;
        error?: string;
      };

      if (!response.ok || !data.ok || !data.taskPrompt) {
        setError(
          data.error ?? "Không đọc được nội dung đề bài từ ảnh/PDF."
        );
        return;
      }

      setTaskPrompt(data.taskPrompt);
      if (data.part === 1 || data.part === 2) setPart(data.part);
      if (
        data.taskType === "email" ||
        data.taskType === "article" ||
        data.taskType === "story"
      ) {
        setTaskType(data.taskType);
      }
      setNotice(
        `Đã đọc đề bài cho Đề ${taskNumber}. Kiểm tra lại rồi bấm "Lưu" hoặc "Chấm bài Writing AI".`
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Không kết nối được khi đọc ảnh/PDF đề bài."
      );
    } finally {
      setIsReadingPrompt(false);
    }
  }

  async function handleWorkUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setError(null);
    setNotice(null);
    setIsReadingWork(true);

    try {
      const formData = new FormData();
      formData.append("file", file);
      const response = await fetch(
        `/api/submissions/${submission.id}/writing-work-ocr`,
        { method: "POST", body: formData }
      );
      const data = (await response.json()) as {
        ok?: boolean;
        ocrText?: string;
        error?: string;
      };

      if (!response.ok || !data.ok || !data.ocrText) {
        setError(
          data.error ?? "Không đọc được bài làm của học sinh từ ảnh/PDF."
        );
        return;
      }

      setOcrText(data.ocrText);
      setNotice(
        `Đã OCR nguyên văn bài làm cho Đề ${taskNumber}. Bấm "Chấm bài Writing AI" để tạo feedback.`
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Không kết nối được khi đọc ảnh/PDF bài làm."
      );
    } finally {
      setIsReadingWork(false);
    }
  }

  function handleOpenSourceFile() {
    setError(null);
    startTransition(async () => {
      const res = await getSubmissionSignedUrlAction(submission.id);
      if (!res.ok || !res.url) {
        setError(res.error ?? "Không mở được tệp gốc.");
        return;
      }
      window.open(res.url, "_blank", "noopener,noreferrer");
    });
  }

  function handleRegrade() {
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
        setError(res.error ?? "Không chấm được bài Writing bằng AI.");
        return;
      }
      if (res.teacherFeedback) {
        setTeacherFeedback(res.teacherFeedback);
      }
      setNotice(
        res.warning
          ? `Đã chấm Đề ${taskNumber}, nhưng gộp bài tập Ngữ pháp gặp lỗi: ${res.warning}`
          : `Đã chấm Đề ${taskNumber} và gộp các lỗi ngữ pháp vào chung 1 file Ngữ pháp của buổi học.`
      );
      router.refresh();
    });
  }

  function handleSaveAll() {
    setError(null);
    setNotice(null);
    startTransition(async () => {
      const res = await updateSubmissionFeedbackAction({
        submissionId: submission.id,
        studentId,
        sessionId,
        teacherFeedback,
        ocrText,
        taskPrompt,
        part,
        taskType,
      });
      if (!res.ok) {
        setError(res.error ?? "Không lưu được dữ liệu đề Writing.");
        return;
      }
      setNotice(`Đã lưu đề bài, bài làm và feedback cho Đề ${taskNumber}.`);
      router.refresh();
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
        setError(res.error ?? "Không xóa được đề Writing này.");
        return;
      }
      onDeleted();
      router.refresh();
    });
  }

  const isBusy = isPending || isReadingPrompt || isReadingWork;

  return (
    <div className="flex flex-col gap-4">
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

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Khung 1: Tải đề */}
        <section className="flex flex-col gap-3 rounded-lg border bg-card p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-foreground">
              1. Tải đề (Đề {taskNumber})
            </h3>
            <div>
              <input
                ref={promptFileRef}
                type="file"
                accept="image/*,application/pdf"
                className="hidden"
                onChange={handlePromptUpload}
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isBusy}
                onClick={() => promptFileRef.current?.click()}
                className="min-h-9 cursor-pointer text-xs"
              >
                <ImagePlus
                  data-icon="inline-start"
                  aria-hidden="true"
                  className={isReadingPrompt ? "animate-pulse" : undefined}
                />
                {isReadingPrompt
                  ? "Đang đọc đề…"
                  : "Tải ảnh/PDF đề bài (OCR)"}
              </Button>
            </div>
          </div>

          <div className="grid gap-2 sm:grid-cols-2">
            <div className="flex flex-col gap-1">
              <Label htmlFor={`wt-part-${submission.id}`} className="text-xs">
                Part
              </Label>
              <select
                id={`wt-part-${submission.id}`}
                value={part}
                onChange={(e) => setPart(Number(e.target.value) || 1)}
                className="h-10 rounded-lg border border-input bg-card px-2.5 text-xs text-foreground"
              >
                <option value={1}>Part 1 (Email)</option>
                <option value={2}>Part 2 (Article / Story)</option>
              </select>
            </div>
            <div className="flex flex-col gap-1">
              <Label htmlFor={`wt-type-${submission.id}`} className="text-xs">
                Thể loại
              </Label>
              <select
                id={`wt-type-${submission.id}`}
                value={taskType}
                onChange={(e) =>
                  setTaskType(e.target.value as "email" | "article" | "story")
                }
                className="h-10 rounded-lg border border-input bg-card px-2.5 text-xs text-foreground"
              >
                <option value="email">email</option>
                <option value="article">article</option>
                <option value="story">story</option>
              </select>
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`wt-prompt-${submission.id}`} className="text-xs">
              Nội dung đề bài
            </Label>
            <Textarea
              id={`wt-prompt-${submission.id}`}
              rows={6}
              value={taskPrompt}
              onChange={(e) => setTaskPrompt(e.target.value)}
              placeholder="Dán đầy đủ đề bài hoặc bấm Tải ảnh/PDF đề bài (OCR)…"
              className="text-xs leading-relaxed"
            />
          </div>
        </section>

        {/* Khung 2: Bài làm */}
        <section className="flex flex-col gap-3 rounded-lg border bg-card p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-foreground">
              2. Bài làm (Đề {taskNumber})
            </h3>
            <div className="flex flex-wrap items-center gap-1.5">
              <input
                ref={workFileRef}
                type="file"
                accept="image/*,application/pdf"
                className="hidden"
                onChange={handleWorkUpload}
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isBusy}
                onClick={() => workFileRef.current?.click()}
                className="min-h-9 cursor-pointer text-xs"
              >
                <ImagePlus
                  data-icon="inline-start"
                  aria-hidden="true"
                  className={isReadingWork ? "animate-pulse" : undefined}
                />
                {isReadingWork
                  ? "Đang OCR bài…"
                  : "Tải ảnh/PDF bài làm (OCR)"}
              </Button>
              {submission.storage_path ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isBusy}
                  onClick={handleOpenSourceFile}
                  className="min-h-9 cursor-pointer text-xs"
                >
                  <ExternalLink data-icon="inline-start" aria-hidden="true" />
                  Mở file gốc
                </Button>
              ) : null}
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`wt-work-${submission.id}`} className="text-xs">
              Nội dung bài làm (nguyên văn của học sinh)
            </Label>
            <Textarea
              id={`wt-work-${submission.id}`}
              rows={8}
              value={ocrText}
              onChange={(e) => setOcrText(e.target.value)}
              placeholder="Dán nguyên văn bài viết hoặc tải ảnh/PDF bài làm để OCR tự động…"
              className="text-xs leading-relaxed"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            <Button
              type="button"
              disabled={isBusy || ocrText.trim().length < 5}
              onClick={handleRegrade}
              className="min-h-10 cursor-pointer text-xs"
            >
              <Sparkles data-icon="inline-start" aria-hidden="true" />
              {isPending ? "Đang chấm bài AI…" : "Chấm bài Writing AI"}
            </Button>
          </div>
        </section>
      </div>

      {/* Khung 3: Feedback & PDF riêng */}
      <section className="flex flex-col gap-3 rounded-lg border bg-card p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-foreground">
            3. Feedback &amp; Xuất PDF (Đề {taskNumber})
          </h3>
          {grading ? (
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
              Xuất PDF A4 (Đề {taskNumber})
            </a>
          ) : null}
        </div>

        {grading ? (
          <WritingGradingView
            grading={grading}
            studentText={ocrText}
            taskPrompt={taskPrompt}
          />
        ) : (
          <p className="rounded-md border border-dashed bg-muted/30 px-3 py-4 text-center text-xs text-muted-foreground">
            Chưa có feedback AI cho Đề {taskNumber}. Hãy nhập/tải đề bài và bài
            làm rồi bấm <strong>Chấm bài Writing AI</strong>.
          </p>
        )}

        <div className="flex flex-col gap-1.5 border-t pt-3">
          <Label htmlFor={`wt-fb-${submission.id}`} className="text-xs font-semibold">
            Lời nhắn của giáo viên (khuyến nghị cho học sinh dạng bullet point)
          </Label>
          <Textarea
            id={`wt-fb-${submission.id}`}
            rows={4}
            value={teacherFeedback}
            onChange={(e) => setTeacherFeedback(e.target.value)}
            placeholder={"• Khuyến nghị 1...\n• Khuyến nghị 2...\n• Khuyến nghị 3..."}
            className="text-sm leading-relaxed"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <Button
            type="button"
            variant={confirmDelete ? "destructive" : "ghost"}
            size="sm"
            disabled={isBusy}
            onClick={handleDelete}
            className="min-h-10 cursor-pointer text-xs text-destructive"
          >
            <Trash2 data-icon="inline-start" aria-hidden="true" />
            {confirmDelete ? "Bấm lần nữa để xóa" : `Xóa Đề ${taskNumber}`}
          </Button>
          <Button
            type="button"
            disabled={isBusy}
            onClick={handleSaveAll}
            className="min-h-10 cursor-pointer"
          >
            <Save data-icon="inline-start" aria-hidden="true" />
            Lưu đề, bài làm &amp; feedback
          </Button>
        </div>
      </section>
    </div>
  );
}
