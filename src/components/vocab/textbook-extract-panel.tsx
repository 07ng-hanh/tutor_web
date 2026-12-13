"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { BookImage, Sparkles } from "lucide-react";
import {
  extractTextbookVocabDraftAction,
  requestTextbookImageUploadUrlAction,
} from "@/app/actions/textbook-vocab";
import { TextbookBatchReview } from "@/components/vocab/textbook-batch-review";
import { Alert, AlertDescription } from "@/components/ui/alert";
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
import { Textarea } from "@/components/ui/textarea";
import { createClient } from "@/lib/supabase/client";
import type {
  SubjectRow,
  TextbookVocabBatchRow,
} from "@/lib/types/database";

export function TextbookExtractPanel({
  studentId,
  subjects,
  batches,
  geminiConfigured,
}: {
  studentId: string;
  subjects: SubjectRow[];
  batches: TextbookVocabBatchRow[];
  geminiConfigured: boolean;
}) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [isPending, startTransition] = useTransition();

  const [sourceTitle, setSourceTitle] = useState("");
  const [subjectId, setSubjectId] = useState(
    subjects.find((s) => s.code === "ESL")?.id ?? ""
  );
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [rawExcerpt, setRawExcerpt] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  function handleExtract(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);

    if (!selectedFile && rawExcerpt.trim().length < 10) {
      setError("Chọn ảnh/PDF trang sách trường hoặc dán ít nhất 10 ký tự nội dung.");
      return;
    }

    startTransition(async () => {
      let storagePath: string | null = null;
      let mimeType: string | null = null;

      if (selectedFile) {
        const signed = await requestTextbookImageUploadUrlAction({
          studentId,
          fileName: selectedFile.name,
          mimeType: selectedFile.type,
          fileSizeBytes: selectedFile.size,
        });
        if (!signed.ok || !signed.path || !signed.token) {
          setError(signed.error ?? "Không tải được ảnh trang sách lên Storage.");
          return;
        }

        const supabase = createClient();
        const { error: uploadErr } = await supabase.storage
          .from("tutor-files")
          .uploadToSignedUrl(signed.path, signed.token, selectedFile, {
            contentType: selectedFile.type,
          });
        if (uploadErr) {
          setError(`Lỗi tải ảnh sách: ${uploadErr.message}`);
          return;
        }

        storagePath = signed.path;
        mimeType = selectedFile.type;
      }

      const res = await extractTextbookVocabDraftAction({
        studentId,
        subjectId: subjectId || null,
        sourceTitle,
        rawExcerpt: rawExcerpt.trim() || undefined,
        storagePath,
        mimeType,
      });

      if (!res.ok) {
        setError(res.error ?? "Không trích xuất được từ vựng từ sách.");
        return;
      }

      setSourceTitle("");
      setRawExcerpt("");
      setSelectedFile(null);
      if (fileRef.current) fileRef.current.value = "";
      setNotice(
        `Gemini đã trích ${res.count ?? 0} từ (Bản nháp). Hãy rà soát mức CEFR và bấm "Duyệt & nạp vào FSRS" bên dưới.`
      );
      router.refresh();
    });
  }

  return (
    <Card className="border-primary/30">
      <CardHeader>
        <div className="flex items-center gap-2">
          <BookImage className="size-5 text-primary" aria-hidden="true" />
          <CardTitle className="text-base">
            Trích từ vựng từ ảnh sách trường kèm mức CEFR
          </CardTitle>
        </div>
        <CardDescription>
          Chụp ảnh / tải PDF trang sách giáo khoa ở trường (hoặc dán đoạn văn),
          Gemini sẽ trích từ trọng tâm + mức CEFR thành{" "}
          <strong>Bản nháp</strong> để bạn sửa rồi nạp thẳng vào thẻ ôn FSRS.
        </CardDescription>
      </CardHeader>

      <CardContent className="flex flex-col gap-4">
        <form onSubmit={handleExtract} className="flex flex-col gap-3">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="flex flex-col gap-1.5 sm:col-span-2">
              <Label htmlFor="tb-title">Tên bài / Trang sách trường</Label>
              <Input
                id="tb-title"
                value={sourceTitle}
                onChange={(e) => setSourceTitle(e.target.value)}
                required
                placeholder="Ví dụ: Unit 5 — Our Customs and Traditions (SGK Lớp 8)"
                className="h-11"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="tb-subject">Gắn môn</Label>
              <select
                id="tb-subject"
                value={subjectId}
                onChange={(e) => setSubjectId(e.target.value)}
                className="h-11 rounded-lg border border-input bg-card px-3 text-sm text-foreground"
              >
                <option value="">Chung</option>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.code}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="tb-file">Ảnh chụp / PDF trang sách (tối đa 12 MB)</Label>
              <Input
                ref={fileRef}
                id="tb-file"
                type="file"
                accept="image/jpeg,image/png,image/webp,image/heic,application/pdf"
                onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
                className="h-11 pt-2"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="tb-excerpt">Hoặc dán đoạn văn tiếng Anh</Label>
              <Textarea
                id="tb-excerpt"
                rows={2}
                value={rawExcerpt}
                onChange={(e) => setRawExcerpt(e.target.value)}
                placeholder="Dán đoạn đọc hiểu / danh sách từ trong sách trường…"
              />
            </div>
          </div>

          {error ? (
            <Alert variant="destructive">
              <AlertDescription className="whitespace-pre-wrap">
                {error}
              </AlertDescription>
            </Alert>
          ) : null}
          {notice ? (
            <Alert>
              <AlertDescription>{notice}</AlertDescription>
            </Alert>
          ) : null}

          <div>
            <Button
              type="submit"
              disabled={isPending || !geminiConfigured || sourceTitle.trim().length < 2}
              className="min-h-11 cursor-pointer"
            >
              <Sparkles data-icon="inline-start" aria-hidden="true" />
              {isPending
                ? "Đang đọc ảnh & gắn mức CEFR…"
                : "Trích từ vựng + CEFR (Bản nháp AI)"}
            </Button>
          </div>
        </form>

        {batches.length > 0 ? (
          <div className="flex flex-col gap-3 pt-2">
            {batches.map((batch) => (
              <TextbookBatchReview
                key={`${batch.id}-${batch.status}-${batch.updated_at}`}
                studentId={studentId}
                batch={batch}
              />
            ))}
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
