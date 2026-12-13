"use client";

import { Fragment, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckSquare, FileEdit, Pencil, Trash2 } from "lucide-react";
import { deleteNoteAction } from "@/app/actions/sessions";
import { SessionNoteEditor } from "@/components/sessions/session-note-editor";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatIsoDateVN } from "@/lib/date-utils";
import type { AssessmentRow, NoteRow, SessionRow } from "@/lib/types/database";

export function StudentSessionsTable({
  studentId,
  sessions,
  notes,
  submissionCountsBySession,
  assessments,
}: {
  studentId: string;
  sessions: SessionRow[];
  notes: NoteRow[];
  submissionCountsBySession: Array<{ id: string; session_id: string }>;
  assessments: AssessmentRow[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [editingSessionId, setEditingSessionId] = useState<string | null>(null);
  const [confirmDeleteNoteId, setConfirmDeleteNoteId] = useState<string | null>(
    null
  );
  const [error, setError] = useState<string | null>(null);

  const noteBySession = new Map<string, NoteRow>();
  for (const note of notes) {
    if (!noteBySession.has(note.session_id)) {
      noteBySession.set(note.session_id, note);
    }
  }

  function handleDeleteNote(note: NoteRow) {
    if (confirmDeleteNoteId !== note.id) {
      setConfirmDeleteNoteId(note.id);
      return;
    }
    setError(null);
    startTransition(async () => {
      const res = await deleteNoteAction({
        noteId: note.id,
        studentId,
        sessionId: note.session_id,
      });
      if (!res.ok) {
        setError(res.error ?? "Không xóa được ghi chú.");
        return;
      }
      setConfirmDeleteNoteId(null);
      if (editingSessionId === note.session_id) {
        setEditingSessionId(null);
      }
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

      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Buổi</TableHead>
              <TableHead>Ngày / Phase</TableHead>
              <TableHead>Ghi chú chung &amp; Bài làm</TableHead>
              <TableHead>Thao tác</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {sessions.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={4}
                  className="py-6 text-center text-muted-foreground"
                >
                  Chưa có buổi học nào. Bấm &ldquo;+ Tạo buổi hôm nay&rdquo; ở
                  trên.
                </TableCell>
              </TableRow>
            ) : (
              sessions.map((session) => {
                const sessionNote = noteBySession.get(session.id) ?? null;
                const subsCount = submissionCountsBySession.filter(
                  (sub) => sub.session_id === session.id
                ).length;
                const sessionAssessments = assessments.filter(
                  (a) => a.session_id === session.id
                );
                const hasDraft = sessionAssessments.some(
                  (a) => a.status === "draft"
                );
                const hasApproved = sessionAssessments.some(
                  (a) => a.status === "approved"
                );
                const isEditingNote = editingSessionId === session.id;

                return (
                  <Fragment key={session.id}>
                    <TableRow>
                      <TableCell className="font-medium align-top">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span>
                            {session.session_type === "intake"
                              ? `Buổi ${session.session_number} (Đầu vào)`
                              : `Buổi ${session.session_number}`}
                          </span>
                          {hasDraft ? (
                            <Badge variant="outline">Có nháp AI</Badge>
                          ) : hasApproved ? (
                            <Badge variant="secondary">Đã duyệt</Badge>
                          ) : null}
                        </div>
                      </TableCell>
                      <TableCell className="align-top tabular-nums text-xs text-muted-foreground">
                        <div className="font-medium text-foreground">
                          {formatIsoDateVN(session.session_date)}
                        </div>
                        <div>
                          Phase {session.phase_number ?? "—"} · Tuần{" "}
                          {session.week_number ?? "—"}
                        </div>
                      </TableCell>
                      <TableCell className="max-w-sm align-top whitespace-normal text-xs">
                        {sessionNote ? (
                          <p className="line-clamp-3 whitespace-pre-wrap text-foreground">
                            {sessionNote.content}
                          </p>
                        ) : (
                          <p className="italic text-muted-foreground">
                            Chưa có ghi chú cho buổi này
                          </p>
                        )}
                        <p className="mt-1 tabular-nums text-muted-foreground">
                          {subsCount} bài làm đính kèm
                        </p>
                      </TableCell>
                      <TableCell className="align-top">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Button
                            type="button"
                            variant={isEditingNote ? "secondary" : "outline"}
                            size="sm"
                            onClick={() => {
                              setConfirmDeleteNoteId(null);
                              setEditingSessionId(
                                isEditingNote ? null : session.id
                              );
                            }}
                            className="min-h-9 cursor-pointer text-xs"
                          >
                            <Pencil
                              data-icon="inline-start"
                              aria-hidden="true"
                            />
                            {isEditingNote
                              ? "Đóng sửa"
                              : sessionNote
                                ? "Sửa ghi chú"
                                : "Viết ghi chú"}
                          </Button>
                          {sessionNote ? (
                            <Button
                              type="button"
                              variant={
                                confirmDeleteNoteId === sessionNote.id
                                  ? "destructive"
                                  : "outline"
                              }
                              size="sm"
                              disabled={isPending}
                              onClick={() => handleDeleteNote(sessionNote)}
                              className="min-h-9 cursor-pointer text-xs"
                            >
                              <Trash2
                                data-icon="inline-start"
                                aria-hidden="true"
                              />
                              {confirmDeleteNoteId === sessionNote.id
                                ? "Xác nhận xóa"
                                : "Xóa"}
                            </Button>
                          ) : null}
                          <Link
                            href={`/students/${studentId}/sessions/${session.id}`}
                            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-primary px-2.5 text-xs font-medium text-primary-foreground hover:bg-primary/90"
                          >
                            <FileEdit
                              className="size-3.5"
                              aria-hidden="true"
                            />
                            Mở buổi &amp; AI
                          </Link>
                          <Link
                            href={`/students/${studentId}/sessions/${session.id}/live`}
                            className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-border bg-background px-2.5 text-xs font-medium text-foreground hover:bg-muted"
                          >
                            120p
                          </Link>
                          {sessionAssessments.length > 0 ? (
                            <Link
                              href={`/students/${studentId}/sessions/${session.id}/review`}
                              className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-border bg-background px-2.5 text-xs font-medium text-foreground hover:bg-muted"
                            >
                              <CheckSquare
                                className="size-3.5 text-primary"
                                aria-hidden="true"
                              />
                              Duyệt
                            </Link>
                          ) : null}
                        </div>
                      </TableCell>
                    </TableRow>
                    {isEditingNote ? (
                      <TableRow className="bg-muted/25 hover:bg-muted/25">
                        <TableCell colSpan={4} className="p-4 whitespace-normal">
                          <SessionNoteEditor
                            key={`${session.id}-${sessionNote?.updated_at ?? "new"}`}
                            studentId={studentId}
                            sessionId={session.id}
                            note={sessionNote}
                            isIntakeSession={session.session_type === "intake"}
                            defaultEditing
                            rows={7}
                            onDone={() => setEditingSessionId(null)}
                          />
                        </TableCell>
                      </TableRow>
                    ) : null}
                  </Fragment>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
