"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, FileText, Pencil, Trash2, X } from "lucide-react";
import { deleteNoteAction, saveSessionNoteAction } from "@/app/actions/sessions";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  FULL_REGULAR_SESSION_NOTE_TEMPLATE,
  FULL_SESSION_1_NOTE_TEMPLATE,
} from "@/lib/session-agenda";
import type { NoteRow } from "@/lib/types/database";

function formatUpdatedVN(iso: string): string {
  return new Intl.DateTimeFormat("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

/**
 * Trình soạn ghi chú chung duy nhất của 1 buổi học (Ôn từ vựng · B1 Preliminary · Writing về nhà).
 * Dùng chung cho trang buổi học, chế độ 120 phút và tab Buổi học trong hồ sơ.
 * Parent nên đặt `key={note?.updated_at ?? "new"}` để đồng bộ lại sau khi lưu.
 */
export function SessionNoteEditor({
  studentId,
  sessionId,
  note,
  isIntakeSession = false,
  defaultEditing,
  rows = 10,
  onDone,
}: {
  studentId: string;
  sessionId: string;
  note: NoteRow | null;
  isIntakeSession?: boolean;
  defaultEditing?: boolean;
  rows?: number;
  onDone?: () => void;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [editing, setEditing] = useState(defaultEditing ?? note === null);
  const [content, setContent] = useState(note?.content ?? "");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function insertSession1Template() {
    setContent((prev) =>
      prev.trim().length > 0
        ? `${prev.trim()}\n\n${FULL_SESSION_1_NOTE_TEMPLATE}`
        : FULL_SESSION_1_NOTE_TEMPLATE
    );
  }

  function insertRegularSessionTemplate() {
    setContent((prev) =>
      prev.trim().length > 0
        ? `${prev.trim()}\n\n${FULL_REGULAR_SESSION_NOTE_TEMPLATE}`
        : FULL_REGULAR_SESSION_NOTE_TEMPLATE
    );
  }

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const res = await saveSessionNoteAction({ studentId, sessionId, content });
      if (!res.ok) {
        setError(res.error ?? "Không lưu được ghi chú.");
        return;
      }
      setEditing(false);
      onDone?.();
      router.refresh();
    });
  }

  function handleDelete() {
    if (!note) return;
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    setError(null);
    startTransition(async () => {
      const res = await deleteNoteAction({ noteId: note.id, studentId, sessionId });
      if (!res.ok) {
        setError(res.error ?? "Không xóa được ghi chú.");
        return;
      }
      setConfirmDelete(false);
      setContent("");
      setEditing(true);
      onDone?.();
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col gap-3">
      {error ? (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      {editing ? (
        <form onSubmit={handleSave} className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Label htmlFor={`session-note-${sessionId}`}>
              Ghi chú chung cả buổi (Ôn từ vựng · B1 Reading/Listening/Speaking ·
              Writing về nhà)
            </Label>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant={isIntakeSession ? "default" : "outline"}
                size="sm"
                onClick={insertSession1Template}
                className="min-h-9 cursor-pointer text-xs"
              >
                <FileText data-icon="inline-start" aria-hidden="true" />
                Chèn mẫu Buổi 1 (Đầu vào)
              </Button>
              <Button
                type="button"
                variant={!isIntakeSession ? "secondary" : "outline"}
                size="sm"
                onClick={insertRegularSessionTemplate}
                className="min-h-9 cursor-pointer text-xs"
              >
                <FileText data-icon="inline-start" aria-hidden="true" />
                Chèn mẫu buổi học B1
              </Button>
            </div>
          </div>
          <Textarea
            id={`session-note-${sessionId}`}
            rows={rows}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Một ghi chú cho cả buổi: ôn từ vựng, B1 Reading/Listening/Speaking, lỗi lặp phát âm & ngữ pháp, Writing giao về nhà…"
            required
          />
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="submit"
              disabled={isPending || content.trim().length === 0}
              className="min-h-11 cursor-pointer"
            >
              <Check data-icon="inline-start" aria-hidden="true" />
              {isPending ? "Đang lưu…" : "Lưu ghi chú"}
            </Button>
            {note ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setContent(note.content);
                  setEditing(false);
                  onDone?.();
                }}
                className="min-h-11 cursor-pointer"
              >
                <X data-icon="inline-start" aria-hidden="true" />
                Hủy
              </Button>
            ) : null}
          </div>
        </form>
      ) : note ? (
        <div className="flex flex-col gap-3">
          <p className="whitespace-pre-wrap rounded-lg border bg-background p-3 text-sm leading-relaxed text-foreground">
            {note.content}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setEditing(true)}
              className="min-h-11 cursor-pointer"
            >
              <Pencil data-icon="inline-start" aria-hidden="true" />
              Sửa ghi chú
            </Button>
            <Button
              type="button"
              variant={confirmDelete ? "destructive" : "outline"}
              disabled={isPending}
              onClick={handleDelete}
              className="min-h-11 cursor-pointer"
            >
              <Trash2 data-icon="inline-start" aria-hidden="true" />
              {confirmDelete ? "Bấm lần nữa để xóa" : "Xóa ghi chú"}
            </Button>
            <span className="text-xs tabular-nums text-muted-foreground">
              Cập nhật {formatUpdatedVN(note.updated_at)}
            </span>
          </div>
        </div>
      ) : null}
    </div>
  );
}
