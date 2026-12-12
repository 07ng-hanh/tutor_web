"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { FileText, PlusCircle } from "lucide-react";
import { createNoteAction } from "@/app/actions/sessions";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { FULL_SESSION_1_NOTE_TEMPLATE } from "@/lib/session-agenda";
import type { NoteCategory, SubjectRow } from "@/lib/types/database";

const CATEGORY_OPTIONS: Array<{ value: NoteCategory; label: string }> = [
  { value: "general", label: "Chung" },
  { value: "speaking", label: "Speaking" },
  { value: "listening", label: "Listening" },
  { value: "reading", label: "Reading" },
  { value: "writing", label: "Writing" },
  { value: "vocab", label: "Vocabulary" },
  { value: "grammar", label: "Grammar" },
  { value: "aeas", label: "AEAS" },
  { value: "homework", label: "Bài về nhà" },
];

export function RawNoteForm({
  studentId,
  sessionId,
  subjects,
  isIntakeSession = false,
}: {
  studentId: string;
  sessionId: string;
  subjects: SubjectRow[];
  isIntakeSession?: boolean;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [category, setCategory] = useState<NoteCategory>("general");
  const [subjectId, setSubjectId] = useState<string>(subjects[0]?.id ?? "");
  const [content, setContent] = useState("");
  const [error, setError] = useState<string | null>(null);

  function insertSession1Template() {
    setContent((prev) =>
      prev.trim().length > 0
        ? `${prev.trim()}\n\n${FULL_SESSION_1_NOTE_TEMPLATE}`
        : FULL_SESSION_1_NOTE_TEMPLATE
    );
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    startTransition(async () => {
      const res = await createNoteAction({
        sessionId,
        studentId,
        subjectId: subjectId || null,
        category,
        content,
      });

      if (!res.ok) {
        setError(res.error ?? "Không lưu được ghi chú.");
        return;
      }

      setContent("");
      router.refresh();
    });
  }

  return (
    <Card>
      <CardHeader className="flex flex-wrap items-center justify-between gap-2">
        <CardTitle className="text-base">
          Ghi chú thô sau buổi dạy (Text)
        </CardTitle>
        <Button
          type="button"
          variant={isIntakeSession ? "default" : "outline"}
          size="sm"
          onClick={insertSession1Template}
          className="min-h-9 cursor-pointer text-xs"
        >
          <FileText data-icon="inline-start" aria-hidden="true" />
          Chèn mẫu ghi chú Buổi 1 (Đầu vào)
        </Button>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <span className="text-xs font-medium text-muted-foreground">
              Nhóm kỹ năng / nội dung
            </span>
            <div className="flex flex-wrap gap-1.5">
              {CATEGORY_OPTIONS.map((opt) => {
                const active = category === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setCategory(opt.value)}
                    className={`min-h-9 cursor-pointer rounded-lg border px-2.5 text-xs font-medium transition-colors ${
                      active
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-input bg-card text-foreground hover:bg-muted"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col gap-1.5 sm:max-w-xs">
            <Label htmlFor="note-subject">Gắn với môn</Label>
            <select
              id="note-subject"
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

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="raw-note-content">Nội dung ghi chú</Label>
            <Textarea
              id="raw-note-content"
              rows={4}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Gõ nhanh nhận xét nghe/nói, câu em nói nguyên văn, lỗi lặp, từ vựng mới…"
              required
            />
          </div>

          {error ? (
            <Alert variant="destructive">
              <AlertTitle>Chưa lưu được</AlertTitle>
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          ) : null}

          <Button
            type="submit"
            disabled={isPending || content.trim().length === 0}
            className="min-h-11 w-full cursor-pointer sm:w-fit"
          >
            <PlusCircle data-icon="inline-start" aria-hidden="true" />
            {isPending ? "Đang lưu ghi chú…" : "Lưu ghi chú"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
