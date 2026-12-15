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
import {
  EXAM_CEFR_LEVELS,
  EXAM_FOUR_SKILLS,
  EXAM_SKILL_SHORT_CODES,
} from "@/lib/schemas/exam";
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
  const [skill, setSkill] = useState<string>("Listening");
  const [cefrLevel, setCefrLevel] = useState<string>("B1");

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
    setWarning(null);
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

      const res = await createExamAction({
        title: title.trim() || selectedFile.name,
        fileType,
        storagePath: signed.path,
        fileName: selectedFile.name,
        mimeType,
        fileSizeBytes: selectedFile.size,
        examType: "Cambridge",
        skill: isAudio ? skill : "Reading",
        cefrLevel,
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

      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Thêm đề thi vào kho (tự động tách R / L / S / W)</DialogTitle>
          <DialogDescription>
            Khi tải PDF, AI sẽ tự động nhận diện từng kỹ năng có trong đề, tách
            thành các file PDF riêng biệt và phân vào 4 nhóm Reading (R),
            Listening (L), Speaking (S), Writing (W). Kỹ năng không có trong file
            sẽ không tạo thêm.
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
            <Label htmlFor="exam-title">Tên gốc bộ đề</Label>
            <Input
              id="exam-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              placeholder="Cambridge B1 Preliminary Test 1"
              className="h-11"
            />
          </div>

          {isAudio ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="exam-audio-skill">Kỹ năng (Audio)</Label>
                <select
                  id="exam-audio-skill"
                  value={skill}
                  onChange={(e) => setSkill(e.target.value)}
                  className="h-11 rounded-lg border border-input bg-card px-3 text-sm text-foreground"
                >
                  {EXAM_FOUR_SKILLS.map((s) => (
                    <option key={s} value={s}>
                      {EXAM_SKILL_SHORT_CODES[s]} — {s}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="exam-audio-cefr">Độ khó CEFR</Label>
                <select
                  id="exam-audio-cefr"
                  value={cefrLevel}
                  onChange={(e) => setCefrLevel(e.target.value)}
                  className="h-11 rounded-lg border border-input bg-card px-3 text-sm text-foreground"
                >
                  {EXAM_CEFR_LEVELS.map((lv) => (
                    <option key={lv} value={lv}>
                      {lv}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          ) : (
            <div className="flex items-start gap-2 rounded-lg border bg-accent/35 px-3 py-2.5 text-xs text-foreground">
              <Sparkles className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
              <span>
                PDF / ảnh sẽ tự động gửi AI nhận diện độ khó CEFR và tách thành
                tối đa 4 file riêng cho{" "}
                <strong>Reading (R), Listening (L), Speaking (S), Writing (W)</strong>.
              </span>
            </div>
          )}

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
              {isPending
                ? isAudio
                  ? "Đang tải audio…"
                  : "Đang tải & AI tách R/L/S/W…"
                : "Tải lên & tách kỹ năng"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
