"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { FileText, Sparkles, Upload } from "lucide-react";
import {
  createAndAnalyzeSubmissionAction,
  createSubmissionAction,
  requestSubmissionUploadUrlAction,
} from "@/app/actions/sessions";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import {
  ALLOWED_UPLOAD_MIME_TYPES,
  MAX_UPLOAD_BYTES,
} from "@/lib/schemas/note-submission";
import { createClient } from "@/lib/supabase/client";
import type { SubjectRow, SubmissionType } from "@/lib/types/database";

function inferSubmissionType(mimeType: string): SubmissionType {
  if (mimeType.startsWith("image/")) return "image";
  if (mimeType === "application/pdf") return "pdf";
  if (mimeType.startsWith("audio/")) return "audio";
  return "text";
}

export function SubmissionUploadPanel({
  studentId,
  sessionId,
  subjects,
}: {
  studentId: string;
  sessionId: string;
  subjects: SubjectRow[];
}) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isPending, startTransition] = useTransition();

  const [subjectId, setSubjectId] = useState<string>("");
  const [fileTitle, setFileTitle] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [autoSplitAndAnalyze, setAutoSplitAndAnalyze] = useState(true);

  const [textTitle, setTextTitle] = useState("");
  const [textContent, setTextContent] = useState("");

  const [error, setError] = useState<string | null>(null);
  const [warning, setWarning] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  function handleFileUpload(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setWarning(null);
    setSuccessMsg(null);

    if (!selectedFile) {
      setError("Vui lòng chọn tệp ảnh, PDF hoặc audio trước khi tải lên.");
      return;
    }

    if (selectedFile.size > MAX_UPLOAD_BYTES) {
      setError("Dung lượng file vượt quá giới hạn 25 MB.");
      return;
    }

    const isAllowed = (ALLOWED_UPLOAD_MIME_TYPES as readonly string[]).includes(
      selectedFile.type
    );
    if (!isAllowed) {
      setError(
        `Định dạng "${selectedFile.type || "không rõ"}" chưa được hỗ trợ. Hỗ trợ: JPG, PNG, WEBP, HEIC, PDF, TXT, MP3, M4A, WAV, OGG.`
      );
      return;
    }

    const title = fileTitle.trim() || selectedFile.name;

    startTransition(async () => {
      const signed = await requestSubmissionUploadUrlAction({
        studentId,
        sessionId,
        fileName: selectedFile.name,
        mimeType: selectedFile.type,
        fileSizeBytes: selectedFile.size,
      });

      if (!signed.ok || !signed.path || !signed.token) {
        setError(signed.error ?? "Không xin được quyền tải file lên Storage.");
        return;
      }

      const supabase = createClient();
      const { error: uploadErr } = await supabase.storage
        .from("tutor-files")
        .uploadToSignedUrl(signed.path, signed.token, selectedFile, {
          contentType: selectedFile.type,
        });

      if (uploadErr) {
        setError(`Lỗi tải file lên Supabase Storage: ${uploadErr.message}`);
        return;
      }

      const subType = inferSubmissionType(selectedFile.type);
      const saved = await createAndAnalyzeSubmissionAction({
        sessionId,
        studentId,
        subjectId: subjectId || null,
        title,
        submissionType: subType,
        storagePath: signed.path,
        fileName: selectedFile.name,
        mimeType: selectedFile.type,
        fileSizeBytes: selectedFile.size,
        autoSplitAndAnalyze:
          autoSplitAndAnalyze && (subType === "pdf" || subType === "image"),
      });

      if (!saved.ok) {
        setError(saved.error ?? "Đã tải file nhưng chưa lưu được bản ghi.");
        return;
      }

      setFileTitle("");
      setSelectedFile(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
      if (saved.aiWarning) {
        setWarning(saved.aiWarning);
      } else if ((saved.createdCount ?? 0) === 3) {
        setSuccessMsg(
          "Đã tách bài làm thành 3 phần (Từ vựng, Ngữ pháp, Writing) và chấm bài AI!"
        );
      } else {
        setSuccessMsg("Đã tải bài làm lên kho lưu trữ riêng tư.");
      }
      router.refresh();
    });
  }

  function handleTextSave(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    startTransition(async () => {
      const saved = await createSubmissionAction({
        sessionId,
        studentId,
        subjectId: subjectId || null,
        title: textTitle.trim() || "Bài viết dạng text",
        submissionType: "text",
        textContent,
      });

      if (!saved.ok) {
        setError(saved.error ?? "Không lưu được bài làm dạng text.");
        return;
      }

      setTextTitle("");
      setTextContent("");
      setSuccessMsg("Đã lưu bài làm dạng text.");
      router.refresh();
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">
          Upload bài làm học sinh (Ảnh / PDF / Text)
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5 sm:max-w-xs">
          <Label htmlFor="sub-subject">Môn học</Label>
          <select
            id="sub-subject"
            value={subjectId}
            onChange={(e) => setSubjectId(e.target.value)}
            className="h-11 rounded-lg border border-input bg-card px-3 text-sm text-foreground"
          >
            <option value="">Chung cả buổi</option>
            {subjects.map((subj) => (
              <option key={subj.id} value={subj.id}>
                {subj.name} ({subj.code})
              </option>
            ))}
          </select>
        </div>

        <Tabs defaultValue="file">
          <TabsList className="w-full sm:w-fit">
            <TabsTrigger value="file" className="min-h-9 cursor-pointer px-3">
              Upload tệp (Ảnh / PDF)
            </TabsTrigger>
            <TabsTrigger value="text" className="min-h-9 cursor-pointer px-3">
              Dán bài làm text
            </TabsTrigger>
          </TabsList>

          <TabsContent value="file" className="mt-4">
            <form onSubmit={handleFileUpload} className="flex flex-col gap-3">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="sub-file-title">Tiêu đề bài làm</Label>
                <Input
                  id="sub-file-title"
                  value={fileTitle}
                  onChange={(e) => setFileTitle(e.target.value)}
                  placeholder="Ảnh bài viết tay B1 Writing / Đề B1 Preliminary Reading…"
                  className="h-11"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="sub-file-input">
                  Chọn ảnh chụp bài viết, PDF hoặc audio đề (tối đa 25&nbsp;MB)
                </Label>
                <Input
                  ref={fileInputRef}
                  id="sub-file-input"
                  type="file"
                  accept="image/*,application/pdf,text/plain,audio/*"
                  onChange={(e) => {
                    const file = e.target.files?.[0] ?? null;
                    setSelectedFile(file);
                    if (file && !fileTitle) {
                      setFileTitle(file.name.replace(/\.[^.]+$/, ""));
                    }
                  }}
                  className="h-11 pt-2"
                />
              </div>

              <label className="flex min-h-10 cursor-pointer items-center gap-2.5 rounded-lg border bg-accent/35 px-3 py-2 text-xs">
                <Checkbox
                  checked={autoSplitAndAnalyze}
                  onCheckedChange={(v) => setAutoSplitAndAnalyze(Boolean(v))}
                />
                <span className="flex items-center gap-1.5 text-foreground">
                  <Sparkles className="size-3.5 text-primary" aria-hidden="true" />
                  Tự động AI tách 3 phần (Từ vựng · Ngữ pháp · Writing) &amp; chấm
                  Writing theo <code>Write.json</code>
                </span>
              </label>

              <Button
                type="submit"
                disabled={isPending || !selectedFile}
                className="min-h-11 w-full cursor-pointer sm:w-fit"
              >
                <Upload data-icon="inline-start" aria-hidden="true" />
                {isPending
                  ? "Đang tải lên & tách 3 phần AI…"
                  : "Tải lên & phân tích AI"}
              </Button>
            </form>
          </TabsContent>

          <TabsContent value="text" className="mt-4">
            <form onSubmit={handleTextSave} className="flex flex-col gap-3">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="sub-text-title">Tiêu đề bài làm</Label>
                <Input
                  id="sub-text-title"
                  value={textTitle}
                  onChange={(e) => setTextTitle(e.target.value)}
                  placeholder="Bài viết Essay / Câu trả lời của học sinh…"
                  required
                  className="h-11"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="sub-text-content">Nội dung bài làm</Label>
                <Textarea
                  id="sub-text-content"
                  rows={5}
                  value={textContent}
                  onChange={(e) => setTextContent(e.target.value)}
                  placeholder="Dán nguyên văn bài viết tiếng Anh của học sinh…"
                  required
                />
              </div>
              <Button
                type="submit"
                disabled={isPending || textContent.trim().length === 0}
                className="min-h-11 w-full cursor-pointer sm:w-fit"
              >
                <FileText data-icon="inline-start" aria-hidden="true" />
                {isPending ? "Đang lưu…" : "Lưu bài làm text"}
              </Button>
            </form>
          </TabsContent>
        </Tabs>

        {error ? (
          <Alert variant="destructive">
            <AlertTitle>Chưa lưu được bài làm</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : null}

        {warning ? (
          <Alert>
            <AlertDescription>{warning}</AlertDescription>
          </Alert>
        ) : null}

        {successMsg ? (
          <Alert>
            <AlertDescription>{successMsg}</AlertDescription>
          </Alert>
        ) : null}
      </CardContent>
    </Card>
  );
}
