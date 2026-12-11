"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { deleteNoteAction } from "@/app/actions/sessions";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { NoteRow, SubjectRow } from "@/lib/types/database";

const CATEGORY_LABELS: Record<NoteRow["category"], string> = {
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
  const [error, setError] = useState<string | null>(null);

  const subjectMap = new Map(subjects.map((s) => [s.id, s]));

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

                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label="Xóa ghi chú"
                      disabled={isPending && deletingId === note.id}
                      onClick={() => handleDelete(note.id)}
                      className="cursor-pointer text-muted-foreground hover:text-destructive"
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                  <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground">
                    {note.content}
                  </p>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
