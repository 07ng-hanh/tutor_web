"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { FileUp, Sparkles } from "lucide-react";
import {
  createExamAction,
  requestExamUploadUrlAction,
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
import { MAX_UPLOAD_BYTES } from "@/lib/schemas/note-submission";
import { createClient } from "@/lib/supabase/client";
import type { ExamFileType } from "@/lib/types/database";

function normalizeMimeType(file: File): string {
  if (file.type === "audio/x-m4a" || file.type === "audio/m4a") {
    return "audio/mp4";
  }
  return file.type;
}

function inferExamFileType(mimeType: string): ExamFileType | null {
  if (mimeType === "application/pdf") return "pdf";
  if (mimeType.startsWith("image/")) return "image";
  if (mimeType.startsWith("audio/")) return "audio";
  return null;
}

export function ExamUploadDialog() {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [examType, setExamType] = useState<string>("AEAS");
  const [skill, setSkill] = useState<string>("Mixed");
  const [questionType, setQuestionType] = useState("");
  const [topic, setTopic] = useState("");
  const [cefrLevel, setCefrLevel] = useState("A2–B1");
  const [durationMinutes, setDurationMinutes] = useState("40");
  const [hasAnswerKey, setHasAnswerKey] = useState(false);
  const [notes, setNotes] = useState("");
  const [requestAiLabels, setRequestAiLabels] = useState(true);

  const [error, setError] = useState<string | null>(null);
  const [warning, setWarning] = useState<string | null>(null);

  const inferredType = selectedFile
    ? inferExamFileType(normalizeMimeType(selectedFile))
    : null;
  const isAudio = inferredType === "audio";

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0] ?? null;
    setSelectedFile(file);
    if (file && !title.trim()) {
      setTitle(file.name.replace(/\.[^.]+$/, ""));
    }
    setError(null);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setWarning(null);

    if (!selectedFile) {
      setError("Vui lòng chọn tệp PDF, ảnh hoặc audio đề thi.");
      return;
    }

    if (selectedFile.size > MAX_UPLOAD_BYTES) {
      setError("Dung lượng tệp vượt quá giới hạn 25 MB.");
      return;
    }

    const mimeType = normalizeMimeType(selectedFile);
    const fileType = inferExamFileType(mimeType);
    if (!fileType) {
      setError(
        `Định dạng "${selectedFile.type || "không rõ"}" chưa hỗ trợ. Chỉ nhận PDF, JPG, PNG, WEBP, HEIC, MP3, M4A, WAV, OGG.`
      );
      return;
    }

    startTransition(async () => {
      const signed = await requestExamUploadUrlAction({
        fileName: selectedFile.name,
        mimeType,
        fileSizeBytes: selectedFile.size,
      });

      if (!signed.ok || !signed.path || !signed.token) {
        setError(signed.error ?? "Không xin được link tải file lên Storage.");
        return;
      }

      const supabase = createClient();
      const { error: uploadErr } = await supabase.storage
        .from("tutor-files")
        .uploadToSignedUrl(signed.path, signed.token, selectedFile, {
          contentType: mimeType,
        });

      if (uploadErr) {
        setError(`Lỗi tải tệp lên Storage: ${uploadErr.message}`);
        return;
      }

      const parsedDur = Number.parseInt(durationMinutes, 10);
      const res = await createExamAction({
        title: title.trim() || selectedFile.name,
        fileType,
        storagePath: signed.path,
        fileName: selectedFile.name,
        mimeType,
        fileSizeBytes: selectedFile.size,
        examType,
        skill,
        questionType,
        topic,
        cefrLevel,
        durationMinutes:
          !Number.isNaN(parsedDur) && parsedDur > 0 ? parsedDur : null,
        hasAnswerKey,
        notes,
        requestAiLabels: fileType !== "audio" && requestAiLabels,
      });

      if (!res.ok) {
        setError(res.error ?? "Không lưu được đề thi vào kho.");
        return;
      }

      if (res.aiWarning) {
        setWarning(res.aiWarning);
        router.refresh();
        return;
      }

      setOpen(false);
      setSelectedFile(null);
      setTitle("");
      setQuestionType("");
      setTopic("");
      setNotes("");
      if (fileRef.current) fileRef.current.value = "";
      router.refresh();
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button type="button" className="min-h-11 cursor-pointer" />
        }
      >
        <FileUp data-icon="inline-start" aria-hidden="true" />
        Tải đề lên kho
      </DialogTrigger>

      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Thêm đề thi vào kho nội bộ</DialogTitle>
          <DialogDescription>
            Lưu riêng tư trong Storage. Với PDF/ảnh, Gemini có thể đọc và đề xuất
            nhãn; file audio chỉ gắn nhãn thủ công.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="exam-file-input">Chọn tệp đề (PDF, ảnh, audio)</Label>
            <Input
              ref={fileRef}
              id="exam-file-input"
              type="file"
              accept=".pdf,image/*,audio/*"
              onChange={handleFileChange}
              className="h-11 py-2"
              required
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="exam-title">Tên đề thi</Label>
            <Input
              id="exam-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              placeholder="AEAS Year 7–9 Practice Test 01"
              className="h-11"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="exam-type">Kỳ thi</Label>
              <select
                id="exam-type"
                value={examType}
                onChange={(e) => setExamType(e.target.value)}
                className="h-11 rounded-lg border border-input bg-background px-3 text-sm"
              >
                {EXAM_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="exam-skill">Kỹ năng</Label>
              <select
                id="exam-skill"
                value={skill}
                onChange={(e) => setSkill(e.target.value)}
                className="h-11 rounded-lg border border-input bg-background px-3 text-sm"
              >
                {EXAM_SKILLS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="exam-cefr">Mức CEFR</Label>
              <Input
                id="exam-cefr"
                value={cefrLevel}
                onChange={(e) => setCefrLevel(e.target.value)}
                placeholder="A2–B1"
                className="h-11"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="flex flex-col gap-1.5 sm:col-span-2">
              <Label htmlFor="exam-qtype">Dạng bài (tùy chọn)</Label>
              <Input
                id="exam-qtype"
                value={questionType}
                onChange={(e) => setQuestionType(e.target.value)}
                placeholder="MCQ, Cloze, Essay…"
                className="h-11"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="exam-duration">Độ dài (phút)</Label>
              <Input
                id="exam-duration"
                type="number"
                min={1}
                max={300}
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(e.target.value)}
                className="h-11"
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="exam-topic">Chủ đề</Label>
            <Input
              id="exam-topic"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="Environment, School life…"
              className="h-11"
            />
          </div>

          <div className="flex flex-col gap-2">
            <label className="flex min-h-10 cursor-pointer items-center gap-2.5 text-sm">
              <Checkbox
                checked={hasAnswerKey}
                onCheckedChange={(val) => setHasAnswerKey(Boolean(val))}
              />
              <span>Có đáp án / Answer key kèm theo</span>
            </label>

            {isAudio ? (
              <p className="rounded-lg border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
                Tệp audio chỉ lưu và gắn nhãn thủ công (không dùng AI chuyển âm
                thanh).
              </p>
            ) : (
              <label className="flex min-h-10 cursor-pointer items-center gap-2.5 rounded-lg border bg-accent/35 px-3 py-2 text-sm">
                <Checkbox
                  checked={requestAiLabels}
                  onCheckedChange={(val) => setRequestAiLabels(Boolean(val))}
                />
                <span className="flex items-center gap-1.5">
                  <Sparkles className="size-4 text-primary" aria-hidden="true" />
                  Nhờ Gemini đọc PDF/ảnh và đề xuất nhãn (lưu nháp để bạn chỉnh)
                </span>
              </label>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="exam-notes">Ghi chú thêm</Label>
            <Textarea
              id="exam-notes"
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

          {warning ? (
            <Alert>
              <AlertDescription>{warning}</AlertDescription>
            </Alert>
          ) : null}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              className="min-h-11 cursor-pointer"
            >
              Đóng
            </Button>
            <Button
              type="submit"
              disabled={isPending}
              className="min-h-11 cursor-pointer"
            >
              {isPending ? "Đang tải lên…" : "Lưu vào kho đề"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
