"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  FolderKanban,
  Plus,
  Trash2,
} from "lucide-react";
import {
  assignExamToStudentAction,
  deleteExamUsageAction,
  getExamSignedUrlAction,
  recordExamUsageResultAction,
} from "@/app/actions/exams";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { ExamRow, ExamUsageRow, SubjectRow } from "@/lib/types/database";

export function SessionExamsCard({
  studentId,
  sessionId,
  subjects,
  exams,
  sessionExamUsages,
  studentExamUsages,
}: {
  studentId: string;
  sessionId: string;
  subjects: SubjectRow[];
  exams: ExamRow[];
  sessionExamUsages: ExamUsageRow[];
  studentExamUsages: ExamUsageRow[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const [selectedExamId, setSelectedExamId] = useState(exams[0]?.id ?? "");
  const [selectedSubjectId, setSelectedSubjectId] = useState(
    subjects.find((s) => s.code === "AEAS")?.id ?? subjects[0]?.id ?? ""
  );

  const [editingUsageId, setEditingUsageId] = useState<string | null>(null);
  const [scoreCorrect, setScoreCorrect] = useState("");
  const [scoreTotal, setScoreTotal] = useState("");
  const [durationMinutes, setDurationMinutes] = useState("");
  const [resultNote, setResultNote] = useState("");

  const examById = new Map(exams.map((e) => [e.id, e]));
  const alreadyDidSelected = studentExamUsages.some(
    (u) => u.exam_id === selectedExamId
  );

  function handleAttachExam() {
    if (!selectedExamId) return;
    setError(null);
    startTransition(async () => {
      const res = await assignExamToStudentAction({
        examId: selectedExamId,
        studentId,
        sessionId,
        subjectId: selectedSubjectId || null,
      });
      if (!res.ok) {
        setError(res.error ?? "Không gắn được đề vào buổi học.");
        return;
      }
      router.refresh();
    });
  }

  function startLogResult(usage: ExamUsageRow) {
    setEditingUsageId(usage.id);
    setScoreCorrect(
      usage.score_correct !== null ? String(usage.score_correct) : ""
    );
    setScoreTotal(usage.score_total !== null ? String(usage.score_total) : "");
    setDurationMinutes(
      usage.duration_minutes !== null ? String(usage.duration_minutes) : ""
    );
    setResultNote(usage.result_note ?? "");
  }

  function handleSaveResult(e: React.FormEvent, usage: ExamUsageRow) {
    e.preventDefault();
    setError(null);
    const c = scoreCorrect.trim() ? Number.parseInt(scoreCorrect, 10) : null;
    const t = scoreTotal.trim() ? Number.parseInt(scoreTotal, 10) : null;
    const d = durationMinutes.trim()
      ? Number.parseInt(durationMinutes, 10)
      : null;

    startTransition(async () => {
      const res = await recordExamUsageResultAction({
        usageId: usage.id,
        studentId,
        sessionId,
        scoreCorrect: c !== null && !Number.isNaN(c) ? c : null,
        scoreTotal: t !== null && !Number.isNaN(t) ? t : null,
        durationMinutes: d !== null && !Number.isNaN(d) ? d : null,
        resultNote,
      });
      if (!res.ok) {
        setError(res.error ?? "Không lưu được kết quả đề.");
        return;
      }
      setEditingUsageId(null);
      router.refresh();
    });
  }

  function handleOpenExamFile(examId: string) {
    setError(null);
    startTransition(async () => {
      const res = await getExamSignedUrlAction(examId);
      if (!res.ok || !res.url) {
        setError(res.error ?? "Không mở được tệp đề.");
        return;
      }
      window.open(res.url, "_blank", "noopener,noreferrer");
    });
  }

  function handleRemoveUsage(usageId: string) {
    setError(null);
    startTransition(async () => {
      const res = await deleteExamUsageAction({
        usageId,
        studentId,
        sessionId,
      });
      if (!res.ok) {
        setError(res.error ?? "Không gỡ được đề.");
        return;
      }
      router.refresh();
    });
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <FolderKanban className="size-5 text-primary" aria-hidden="true" />
          <CardTitle className="text-base">Đề thi gắn với buổi học</CardTitle>
        </div>
        <CardDescription>
          Chọn đề từ Kho đề và nhập kết quả làm bài để tự động đồng bộ về ghi
          chú feedback buổi học.
        </CardDescription>
      </CardHeader>

      <CardContent className="flex flex-col gap-4">
        {error ? (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : null}

        {exams.length > 0 ? (
          <div className="flex flex-col gap-2 rounded-lg border bg-muted/25 p-3">
            <div className="grid gap-2 sm:grid-cols-[1fr_140px_auto]">
              <select
                aria-label="Chọn đề từ kho đề"
                value={selectedExamId}
                onChange={(e) => setSelectedExamId(e.target.value)}
                className="h-10 rounded-lg border border-input bg-background px-2.5 text-sm"
              >
                {exams.map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    [{ex.exam_type} · {ex.skill}] {ex.title}
                  </option>
                ))}
              </select>
              <select
                aria-label="Môn gắn kết quả"
                value={selectedSubjectId}
                onChange={(e) => setSelectedSubjectId(e.target.value)}
                className="h-10 rounded-lg border border-input bg-background px-2.5 text-sm"
              >
                {subjects.map((sub) => (
                  <option key={sub.id} value={sub.id}>
                    {sub.code}
                  </option>
                ))}
              </select>
              <Button
                type="button"
                disabled={isPending || !selectedExamId}
                onClick={handleAttachExam}
                className="min-h-10 cursor-pointer text-xs"
              >
                <Plus data-icon="inline-start" aria-hidden="true" />
                Gắn đề vào buổi
              </Button>
            </div>

            {alreadyDidSelected ? (
              <p className="flex items-center gap-1.5 text-xs text-amber-700 dark:text-amber-400">
                <AlertTriangle className="size-3.5 shrink-0" aria-hidden="true" />
                Lưu ý: học sinh đã từng làm/được giao đề này trước đây.
              </p>
            ) : null}
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">
            Kho đề hiện chưa có đề nào. Vào mục Kho đề ở thanh điều hướng để tải
            đề lên.
          </p>
        )}

        {sessionExamUsages.length > 0 ? (
          <div className="flex flex-col gap-3">
            {sessionExamUsages.map((usage) => {
              const exam = examById.get(usage.exam_id);
              const isEditing = editingUsageId === usage.id;
              return (
                <div
                  key={usage.id}
                  className="flex flex-col gap-2 rounded-lg border p-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 text-sm">
                      <button
                        type="button"
                        onClick={() => handleOpenExamFile(usage.exam_id)}
                        className="inline-flex cursor-pointer items-center gap-1 font-semibold text-primary hover:underline"
                      >
                        {exam?.title ?? "Đề thi"}
                        <ExternalLink className="size-3.5" aria-hidden="true" />
                      </button>
                      {exam ? (
                        <Badge variant="outline" translate="no">
                          {exam.exam_type} · {exam.skill}
                        </Badge>
                      ) : null}
                      {usage.status === "completed" ? (
                        <Badge variant="default" className="gap-1">
                          <CheckCircle2 className="size-3" aria-hidden="true" />
                          {usage.score_correct !== null &&
                          usage.score_total !== null
                            ? `${usage.score_correct}/${usage.score_total}`
                            : "Đã chấm"}
                          {usage.duration_minutes
                            ? ` · ${usage.duration_minutes}p`
                            : ""}
                        </Badge>
                      ) : (
                        <Badge variant="secondary">Chưa nhập kết quả</Badge>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          isEditing
                            ? setEditingUsageId(null)
                            : startLogResult(usage)
                        }
                        className="min-h-9 cursor-pointer text-xs"
                      >
                        {isEditing ? "Đóng" : "Nhập kết quả"}
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        disabled={isPending}
                        onClick={() => handleRemoveUsage(usage.id)}
                        aria-label="Gỡ đề khỏi buổi học"
                        className="size-9 cursor-pointer text-destructive"
                      >
                        <Trash2 className="size-4" aria-hidden="true" />
                      </Button>
                    </div>
                  </div>

                  {usage.result_note && !isEditing ? (
                    <p className="text-xs text-muted-foreground">
                      Nhận xét: {usage.result_note}
                    </p>
                  ) : null}

                  {isEditing ? (
                    <form
                      onSubmit={(e) => handleSaveResult(e, usage)}
                      className="grid gap-2 border-t pt-2 sm:grid-cols-4"
                    >
                      <div className="flex flex-col gap-1">
                        <Label htmlFor={`sc-${usage.id}`} className="text-xs">
                          Số câu đúng
                        </Label>
                        <Input
                          id={`sc-${usage.id}`}
                          type="number"
                          min={0}
                          value={scoreCorrect}
                          onChange={(e) => setScoreCorrect(e.target.value)}
                          className="h-9"
                        />
                      </div>
                      <div className="flex flex-col gap-1">
                        <Label htmlFor={`st-${usage.id}`} className="text-xs">
                          Tổng số câu
                        </Label>
                        <Input
                          id={`st-${usage.id}`}
                          type="number"
                          min={1}
                          value={scoreTotal}
                          onChange={(e) => setScoreTotal(e.target.value)}
                          className="h-9"
                        />
                      </div>
                      <div className="flex flex-col gap-1">
                        <Label htmlFor={`sd-${usage.id}`} className="text-xs">
                          Thời gian (phút)
                        </Label>
                        <Input
                          id={`sd-${usage.id}`}
                          type="number"
                          min={1}
                          value={durationMinutes}
                          onChange={(e) => setDurationMinutes(e.target.value)}
                          className="h-9"
                        />
                      </div>
                      <div className="flex items-end">
                        <Button
                          type="submit"
                          disabled={isPending}
                          className="h-9 w-full cursor-pointer text-xs"
                        >
                          Lưu &amp; đồng bộ note
                        </Button>
                      </div>
                      <div className="sm:col-span-4">
                        <Input
                          value={resultNote}
                          onChange={(e) => setResultNote(e.target.value)}
                          placeholder="Ghi chú lỗi sai, tốc độ làm bài…"
                          aria-label="Nhận xét bài làm"
                          className="h-9"
                        />
                      </div>
                    </form>
                  ) : null}
                </div>
              );
            })}
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
