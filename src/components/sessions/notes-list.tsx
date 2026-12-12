"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Pencil, Trash2, X } from "lucide-react";
import { deleteNoteAction, updateNoteAction } from "@/app/actions/sessions";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import type { NoteCategory, NoteRow, SubjectRow } from "@/lib/types/database";

const CATEGORY_LABELS: Record<NoteCategory, string> = {
  general: "Chung",
  speaking: "Speaking",
  listening: "Listening",
  reading: "Reading",
  writing: "Writing",
  vocab: "Vocabulary",
  grammar: "Grammar",
  aeas: "AEAS",
  homework: "Bài về nhà",
};

const CATEGORY_ENTRIES = Object.entries(CATEGORY_LABELS) as Array<
  [NoteCategory, string]
>;

function formatTimestampVN(iso: string): string {
  return new Intl.DateTimeFormat("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

export function NotesList({
  notes,
  subjects,
  studentId,
  sessionId,
}: {
  notes: NoteRow[];
  subjects: SubjectRow[];
  studentId: string;
  sessionId: string;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editCategory, setEditCategory] = useState<NoteCategory>("general");
  const [editSubjectId, setEditSubjectId] = useState<string>("");
  const [editContent, setEditContent] = useState("");
  const [error, setError] = useState<string | null>(null);

  const subjectMap = new Map(subjects.map((s) => [s.id, s]));

  function startEdit(note: NoteRow) {
    setError(null);
    setEditingId(note.id);
    setEditCategory(note.category);
    setEditSubjectId(note.subject_id ?? "");
    setEditContent(note.content);
  }

  function cancelEdit() {
    setEditingId(null);
    setError(null);
  }

  function handleSaveEdit(e: React.FormEvent, noteId: string) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const res = await updateNoteAction({
        noteId,
        studentId,
        sessionId,
        subjectId: editSubjectId || null,
        category: editCategory,
        content: editContent,
      });
      if (!res.ok) {
        setError(res.error ?? "Không cập nhật được ghi chú.");
        return;
      }
      setEditingId(null);
      router.refresh();
    });
  }

  function handleDelete(noteId: string) {
    setError(null);
    setDeletingId(noteId);
    startTransition(async () => {
      const res = await deleteNoteAction({ noteId, studentId, sessionId });
      setDeletingId(null);
      if (!res.ok) {
        setError(res.error ?? "Không xóa được ghi chú.");
        return;
      }
      if (editingId === noteId) {
        setEditingId(null);
      }
      router.refresh();
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">
          Danh sách ghi chú ({notes.length})
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {error ? (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : null}

        {notes.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Chưa có ghi chú nào trong buổi này.
          </p>
        ) : (
          <div className="flex flex-col gap-3">
            {notes.map((note) => {
              const subj = note.subject_id
                ? subjectMap.get(note.subject_id)
                : undefined;
              const isEditing = editingId === note.id;

              return (
                <div
                  key={note.id}
                  className="flex flex-col gap-2 rounded-lg border bg-background p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant="secondary">
                        {CATEGORY_LABELS[note.category]}
                      </Badge>
                      {subj ? (
                        <Badge variant="outline" translate="no">
                          {subj.code}
                        </Badge>
                      ) : null}
                      <span className="text-xs tabular-nums text-muted-foreground">
                        {formatTimestampVN(note.created_at)}
                      </span>
                    </div>

                    <div className="flex items-center gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        aria-label="Sửa ghi chú"
                        disabled={isPending}
                        onClick={() =>
                          isEditing ? cancelEdit() : startEdit(note)
                        }
                        className="cursor-pointer text-muted-foreground hover:text-primary"
                      >
                        <Pencil className="size-4" aria-hidden="true" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        aria-label="Xóa ghi chú"
                        disabled={isPending && deletingId === note.id}
                        onClick={() => handleDelete(note.id)}
                        className="cursor-pointer text-muted-foreground hover:text-destructive"
                      >
                        <Trash2 className="size-4" aria-hidden="true" />
                      </Button>
                    </div>
                  </div>

                  {isEditing ? (
                    <form
                      onSubmit={(e) => handleSaveEdit(e, note.id)}
                      className="flex flex-col gap-2 border-t pt-2"
                    >
                      <div className="grid gap-2 sm:grid-cols-2">
                        <select
                          aria-label="Nhóm kỹ năng ghi chú"
                          value={editCategory}
                          onChange={(e) =>
                            setEditCategory(e.target.value as NoteCategory)
                          }
                          className="h-9 rounded-lg border border-input bg-card px-2.5 text-xs text-foreground"
                        >
                          {CATEGORY_ENTRIES.map(([val, label]) => (
                            <option key={val} value={val}>
                              {label}
                            </option>
                          ))}
                        </select>
                        <select
                          aria-label="Môn gắn với ghi chú"
                          value={editSubjectId}
                          onChange={(e) => setEditSubjectId(e.target.value)}
                          className="h-9 rounded-lg border border-input bg-card px-2.5 text-xs text-foreground"
                        >
                          <option value="">Chung cả buổi</option>
                          {subjects.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.code}
                            </option>
                          ))}
                        </select>
                      </div>
                      <Textarea
                        rows={4}
                        value={editContent}
                        onChange={(e) => setEditContent(e.target.value)}
                        required
                      />
                      <div className="flex flex-wrap items-center gap-2">
                        <Button
                          type="submit"
                          size="sm"
                          disabled={isPending || editContent.trim().length === 0}
                          className="min-h-9 cursor-pointer text-xs"
                        >
                          <Check data-icon="inline-start" aria-hidden="true" />
                          Lưu thay đổi
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={cancelEdit}
                          className="min-h-9 cursor-pointer text-xs"
                        >
                          <X data-icon="inline-start" aria-hidden="true" />
                          Hủy
                        </Button>
                      </div>
                    </form>
                  ) : (
                    <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground">
                      {note.content}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
