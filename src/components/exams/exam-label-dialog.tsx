"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Sparkles } from "lucide-react";
import {
  suggestExamLabelsAction,
  updateExamLabelsAction,
} from "@/app/actions/exams";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { EXAM_SKILLS, EXAM_TYPES } from "@/lib/schemas/exam";
import type { ExamRow } from "@/lib/types/database";

export function ExamLabelDialog({ exam }: { exam: ExamRow }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const [title, setTitle] = useState(exam.title);
  const [examType, setExamType] = useState(exam.exam_type);
  const [skill, setSkill] = useState(exam.skill);
  const [questionType, setQuestionType] = useState(exam.question_type ?? "");
  const [topic, setTopic] = useState(exam.topic ?? "");
  const [cefrLevel, setCefrLevel] = useState(exam.cefr_level ?? "");
  const [durationMinutes, setDurationMinutes] = useState(
    exam.duration_minutes ? String(exam.duration_minutes) : ""
  );
  const [hasAnswerKey, setHasAnswerKey] = useState(exam.has_answer_key);
  const [notes, setNotes] = useState(exam.notes ?? "");

  function handleAiResuggest() {
    setError(null);
    startTransition(async () => {
      const res = await suggestExamLabelsAction(exam.id);
      if (!res.ok || !res.exam) {
        setError(res.error ?? "AI chưa gợi ý được nhãn.");
        return;
      }
      setExamType(res.exam.exam_type);
      setSkill(res.exam.skill);
      setQuestionType(res.exam.question_type ?? "");
      setTopic(res.exam.topic ?? "");
      setCefrLevel(res.exam.cefr_level ?? "");
      setDurationMinutes(
        res.exam.duration_minutes ? String(res.exam.duration_minutes) : ""
      );
      setHasAnswerKey(res.exam.has_answer_key);
      setNotes(res.exam.notes ?? "");
      router.refresh();
    });
  }

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const parsedDur = Number.parseInt(durationMinutes, 10);

    startTransition(async () => {
      const res = await updateExamLabelsAction({
        examId: exam.id,
        title,
        examType,
        skill,
        questionType: questionType || null,
        topic: topic || null,
        cefrLevel: cefrLevel || null,
        durationMinutes:
          !Number.isNaN(parsedDur) && parsedDur > 0 ? parsedDur : null,
        hasAnswerKey,
        notes: notes || null,
        labelStatus: "approved",
      });

      if (!res.ok) {
        setError(res.error ?? "Không lưu được nhãn đề.");
        return;
      }

      setOpen(false);
      router.refresh();
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="min-h-9 cursor-pointer text-xs"
          />
        }
      >
        <Pencil data-icon="inline-start" aria-hidden="true" />
        Sửa nhãn
      </DialogTrigger>

      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Chỉnh sửa &amp; Duyệt nhãn đề thi</DialogTitle>
          <DialogDescription>
            Tệp <code translate="no">{exam.file_name}</code> ({exam.file_type})
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSave} className="flex flex-col gap-3">
          {exam.file_type !== "audio" ? (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={isPending}
              onClick={handleAiResuggest}
              className="min-h-10 w-fit cursor-pointer text-xs"
            >
              <Sparkles data-icon="inline-start" aria-hidden="true" />
              {isPending ? "Đang gọi Gemini…" : "Nhờ Gemini gợi ý lại nhãn"}
            </Button>
          ) : null}

          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`edit-title-${exam.id}`}>Tên đề thi</Label>
            <Input
              id={`edit-title-${exam.id}`}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              className="h-10"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={`edit-type-${exam.id}`}>Kỳ thi</Label>
              <select
                id={`edit-type-${exam.id}`}
                value={examType}
                onChange={(e) => setExamType(e.target.value)}
                className="h-10 rounded-lg border border-input bg-background px-2.5 text-sm"
              >
                {Array.from(new Set([...EXAM_TYPES, examType])).map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={`edit-skill-${exam.id}`}>Kỹ năng</Label>
              <select
                id={`edit-skill-${exam.id}`}
                value={skill}
                onChange={(e) => setSkill(e.target.value)}
                className="h-10 rounded-lg border border-input bg-background px-2.5 text-sm"
              >
                {Array.from(new Set([...EXAM_SKILLS, skill])).map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={`edit-cefr-${exam.id}`}>CEFR</Label>
              <Input
                id={`edit-cefr-${exam.id}`}
                value={cefrLevel}
                onChange={(e) => setCefrLevel(e.target.value)}
                className="h-10"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={`edit-qtype-${exam.id}`}>Dạng bài</Label>
              <Input
                id={`edit-qtype-${exam.id}`}
                value={questionType}
                onChange={(e) => setQuestionType(e.target.value)}
                className="h-10"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={`edit-dur-${exam.id}`}>Độ dài (phút)</Label>
              <Input
                id={`edit-dur-${exam.id}`}
                type="number"
                min={1}
                max={300}
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(e.target.value)}
                className="h-10"
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`edit-topic-${exam.id}`}>Chủ đề</Label>
            <Input
              id={`edit-topic-${exam.id}`}
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              className="h-10"
            />
          </div>

          <label className="flex min-h-10 cursor-pointer items-center gap-2 text-sm">
            <Checkbox
              checked={hasAnswerKey}
              onCheckedChange={(val) => setHasAnswerKey(Boolean(val))}
            />
            <span>Có đáp án / Answer key</span>
          </label>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`edit-notes-${exam.id}`}>Ghi chú</Label>
            <Textarea
              id={`edit-notes-${exam.id}`}
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          {error ? (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          ) : null}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              className="min-h-10 cursor-pointer"
            >
              Hủy
            </Button>
            <Button
              type="submit"
              disabled={isPending}
              className="min-h-10 cursor-pointer"
            >
              {isPending ? "Đang lưu…" : "Duyệt & Lưu nhãn"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
