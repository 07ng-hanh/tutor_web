"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Send,
  Video,
} from "lucide-react";
import { createAssignmentAction } from "@/app/actions/assignments";
import { createNoteAction, updateSessionAgendaStateAction } from "@/app/actions/sessions";
import { SessionExamsCard } from "@/components/exams/session-exams-card";
import { PendingHomeworkBanner } from "@/components/homework/pending-homework-banner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { VocabFsrsPanel } from "@/components/vocab/vocab-fsrs-panel";
import { formatIsoDateVN, getTodayIsoDateVN, shiftIsoDate } from "@/lib/date-utils";
import {
  parseAgendaState,
  SESSION_AGENDA_120M,
  TOTAL_AGENDA_MINUTES,
} from "@/lib/session-agenda";
import type {
  AssignmentRow,
  ExamRow,
  ExamUsageRow,
  NoteRow,
  SessionRow,
  StudentRow,
  SubjectRow,
  VocabCardRow,
} from "@/lib/types/database";

function formatClock(sec: number): string {
  const safe = Math.max(0, sec);
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function SessionLiveMode({
  student,
  session,
  subjects,
  notes,
  pendingAssignments,
  exams,
  sessionExamUsages,
  studentExamUsages,
  vocabCards,
}: {
  student: StudentRow;
  session: SessionRow;
  subjects: SubjectRow[];
  notes: NoteRow[];
  pendingAssignments: AssignmentRow[];
  exams: ExamRow[];
  sessionExamUsages: ExamUsageRow[];
  studentExamUsages: ExamUsageRow[];
  vocabCards: VocabCardRow[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const parsedAgenda = parseAgendaState(session.agenda_state);

  const [completedIds, setCompletedIds] = useState<string[]>(
    parsedAgenda.completedSections
  );
  const [activeId, setActiveId] = useState<string>(
    parsedAgenda.activeSectionId ?? SESSION_AGENDA_120M[0]?.id ?? "warmup"
  );

  const fallbackSection = {
    id: "warmup",
    order: 1,
    title: "Khởi động",
    durationMinutes: 15,
    noteCategory: "speaking" as const,
    description: "Hỏi đáp ngắn bằng tiếng Anh, kiểm tra bài cũ & tạo đà giao tiếp.",
  };

  const currentSection =
    SESSION_AGENDA_120M.find((s) => s.id === activeId) ??
    SESSION_AGENDA_120M[0] ??
    fallbackSection;

  const [secondsLeft, setSecondsLeft] = useState(
    currentSection.durationMinutes * 60
  );
  const [running, setRunning] = useState(false);

  const [noteContent, setNoteContent] = useState("");
  const [noteSubjectId, setNoteSubjectId] = useState(subjects[0]?.id ?? "");
  const [noteError, setNoteError] = useState<string | null>(null);
  const [noteSavedMsg, setNoteSavedMsg] = useState<string | null>(null);

  // Quick homework assignment form in Section 6
  const todayIso = getTodayIsoDateVN();
  const [hwTitle, setHwTitle] = useState("");
  const [hwDueDate, setHwDueDate] = useState(() => shiftIsoDate(todayIso, 3));
  const [hwSubjectId, setHwSubjectId] = useState(subjects[0]?.id ?? "");
  const [hwSavedMsg, setHwSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running]);

  function selectSection(sectionId: string) {
    const sec = SESSION_AGENDA_120M.find((s) => s.id === sectionId);
    if (!sec) return;
    setActiveId(sec.id);
    setSecondsLeft(sec.durationMinutes * 60);
    setRunning(false);
    setNoteSavedMsg(null);
    startTransition(async () => {
      await updateSessionAgendaStateAction({
        sessionId: session.id,
        studentId: student.id,
        completedSections: completedIds,
        activeSectionId: sec.id,
      });
    });
  }

  function handleMarkSectionDone() {
    const updatedCompleted = Array.from(new Set([...completedIds, currentSection.id]));
    const nextIdx =
      SESSION_AGENDA_120M.findIndex((s) => s.id === currentSection.id) + 1;
    const nextSec = SESSION_AGENDA_120M[nextIdx];

    setCompletedIds(updatedCompleted);
    if (nextSec) {
      setActiveId(nextSec.id);
      setSecondsLeft(nextSec.durationMinutes * 60);
      setRunning(false);
    }

    startTransition(async () => {
      await updateSessionAgendaStateAction({
        sessionId: session.id,
        studentId: student.id,
        completedSections: updatedCompleted,
        activeSectionId: nextSec?.id ?? currentSection.id,
      });
      router.refresh();
    });
  }

  function handleSaveSectionNote(e: React.FormEvent) {
    e.preventDefault();
    setNoteError(null);
    setNoteSavedMsg(null);
    startTransition(async () => {
      const res = await createNoteAction({
        sessionId: session.id,
        studentId: student.id,
        subjectId: noteSubjectId || null,
        category: currentSection.noteCategory,
        content: `[${currentSection.title}]: ${noteContent.trim()}`,
      });
      if (!res.ok) {
        setNoteError(res.error ?? "Không lưu được ghi chú.");
        return;
      }
      setNoteContent("");
      setNoteSavedMsg("Đã lưu ghi chú cho phần này.");
      router.refresh();
    });
  }

  function handleAssignHomework(e: React.FormEvent) {
    e.preventDefault();
    setHwSavedMsg(null);
    startTransition(async () => {
      const res = await createAssignmentAction({
        studentId: student.id,
        subjectId: hwSubjectId || null,
        sessionId: session.id,
        title: hwTitle,
        dueDate: hwDueDate,
      });
      if (res.ok) {
        setHwTitle("");
        setHwSavedMsg("Đã giao bài về nhà mới.");
        router.refresh();
      }
    });
  }

  return (
    <div className="flex flex-col gap-5">
      <PendingHomeworkBanner
        studentId={student.id}
        assignments={pendingAssignments}
        subjects={subjects}
      />

      {/* Top 120-min progress & countdown */}
      <Card className="border-primary/35">
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-col gap-1">
              <div className="flex flex-wrap items-center gap-2">
                <CardTitle className="text-lg">
                  Chế độ buổi học {TOTAL_AGENDA_MINUTES} phút — Phần{" "}
                  {currentSection.order}: {currentSection.title}
                </CardTitle>
                <Badge variant="outline" className="tabular-nums">
                  {completedIds.length}/{SESSION_AGENDA_120M.length} phần xong
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground">
                {currentSection.description}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {session.delivery_mode === "online" && session.meeting_url ? (
                <a
                  href={session.meeting_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-medium hover:bg-muted"
                >
                  <Video className="size-4 text-primary" aria-hidden="true" />
                  Mở link họp
                </a>
              ) : null}
              <Link
                href={`/students/${student.id}/sessions/${session.id}`}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-medium hover:bg-muted"
              >
                <ClipboardCheck className="size-4 text-primary" aria-hidden="true" />
                Ghi chú &amp; AI Feedback
              </Link>
            </div>
          </div>
        </CardHeader>

        <CardContent className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
            {SESSION_AGENDA_120M.map((sec) => {
              const isActive = sec.id === currentSection.id;
              const isDone = completedIds.includes(sec.id);
              return (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => selectSection(sec.id)}
                  className={`flex min-h-14 cursor-pointer flex-col items-start justify-between rounded-lg border p-2.5 text-left transition-colors ${
                    isActive
                      ? "border-primary bg-accent text-foreground ring-2 ring-primary/25"
                      : isDone
                        ? "border-primary/40 bg-muted/40 text-foreground"
                        : "bg-card text-muted-foreground hover:bg-muted/50"
                  }`}
                >
                  <div className="flex w-full items-center justify-between text-[11px] font-medium">
                    <span>{sec.durationMinutes} phút</span>
                    {isDone ? (
                      <CheckCircle2
                        className="size-3.5 text-primary"
                        aria-hidden="true"
                      />
                    ) : null}
                  </div>
                  <span className="text-xs font-semibold text-foreground">
                    {sec.order}. {sec.title}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Timer bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-muted/30 p-3">
            <div className="flex items-center gap-3">
              <Clock className="size-5 text-primary" aria-hidden="true" />
              <span
                className={`text-2xl font-bold tabular-nums ${
                  secondsLeft === 0 ? "text-destructive" : "text-foreground"
                }`}
              >
                {formatClock(secondsLeft)}
              </span>
              <span className="text-xs text-muted-foreground">
                / {currentSection.durationMinutes} phút
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant={running ? "secondary" : "default"}
                onClick={() => setRunning((r) => !r)}
                className="min-h-10 cursor-pointer text-xs"
              >
                {running ? (
                  <>
                    <Pause data-icon="inline-start" aria-hidden="true" />
                    Tạm dừng
                  </>
                ) : (
                  <>
                    <Play data-icon="inline-start" aria-hidden="true" />
                    Bắt đầu đếm
                  </>
                )}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setRunning(false);
                  setSecondsLeft(currentSection.durationMinutes * 60);
                }}
                className="min-h-10 cursor-pointer text-xs"
              >
                <RotateCcw data-icon="inline-start" aria-hidden="true" />
                Đặt lại
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={isPending}
                onClick={handleMarkSectionDone}
                className="min-h-10 cursor-pointer border-primary text-xs text-primary hover:bg-accent"
              >
                <CheckCircle2 data-icon="inline-start" aria-hidden="true" />
                Xong phần này
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Inline note entry for current section */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">
            Ghi chú nhanh ngay trong phần: {currentSection.title}
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <form onSubmit={handleSaveSectionNote} className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <Label htmlFor="live-note-subject" className="text-xs">
                Môn:
              </Label>
              <select
                id="live-note-subject"
                value={noteSubjectId}
                onChange={(e) => setNoteSubjectId(e.target.value)}
                className="h-9 rounded-lg border border-input bg-background px-2.5 text-xs"
              >
                <option value="">Chung</option>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.code}
                  </option>
                ))}
              </select>
              <Badge variant="outline" className="text-[11px]" translate="no">
                category: {currentSection.noteCategory}
              </Badge>
            </div>

            <Textarea
              rows={3}
              value={noteContent}
              onChange={(e) => setNoteContent(e.target.value)}
              required
              placeholder={`Ghi nhanh trong lúc dạy phần "${currentSection.title}"…`}
            />

            {noteError ? (
              <Alert variant="destructive">
                <AlertDescription>{noteError}</AlertDescription>
              </Alert>
            ) : null}
            {noteSavedMsg ? (
              <Alert>
                <AlertDescription>{noteSavedMsg}</AlertDescription>
              </Alert>
            ) : null}

            <div>
              <Button
                type="submit"
                disabled={isPending}
                className="min-h-10 cursor-pointer text-xs"
              >
                <Send data-icon="inline-start" aria-hidden="true" />
                Lưu ghi chú phần này
              </Button>
            </div>
          </form>

          {notes.length > 0 ? (
            <div className="flex flex-col gap-1.5 border-t pt-3">
              <span className="text-xs font-medium text-muted-foreground">
                Ghi chú đã lưu trong buổi ({notes.length})
              </span>
              {notes.slice(0, 5).map((n) => (
                <div
                  key={n.id}
                  className="rounded-md bg-muted/40 px-2.5 py-1.5 text-xs"
                >
                  <Badge variant="outline" className="mr-2 text-[10px]" translate="no">
                    {n.category}
                  </Badge>
                  <span>{n.content}</span>
                </div>
              ))}
            </div>
          ) : null}
        </CardContent>
      </Card>

      {/* Section-specific helpers */}
      {currentSection.id === "vocab" ? (
        <VocabFsrsPanel
          studentId={student.id}
          sessionId={session.id}
          subjects={subjects}
          cards={vocabCards}
          compact
        />
      ) : null}

      {currentSection.id === "aeas_practice" ? (
        <SessionExamsCard
          studentId={student.id}
          sessionId={session.id}
          subjects={subjects}
          exams={exams}
          sessionExamUsages={sessionExamUsages}
          studentExamUsages={studentExamUsages}
        />
      ) : null}

      {currentSection.id === "wrap_up" ? (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">
              Giao nhanh bài về nhà cuối buổi
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={handleAssignHomework}
              className="grid gap-2 sm:grid-cols-[120px_1fr_150px_auto]"
            >
              <select
                aria-label="Môn bài về nhà"
                value={hwSubjectId}
                onChange={(e) => setHwSubjectId(e.target.value)}
                className="h-10 rounded-lg border border-input bg-background px-2 text-xs"
              >
                <option value="">Chung</option>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.code}
                  </option>
                ))}
              </select>
              <Input
                value={hwTitle}
                onChange={(e) => setHwTitle(e.target.value)}
                required
                placeholder="Bài về nhà giao cho học sinh…"
                className="h-10"
              />
              <Input
                type="date"
                value={hwDueDate}
                onChange={(e) => setHwDueDate(e.target.value)}
                className="h-10"
              />
              <Button
                type="submit"
                disabled={isPending}
                className="h-10 cursor-pointer text-xs"
              >
                <Plus data-icon="inline-start" aria-hidden="true" />
                Giao bài
              </Button>
            </form>
            {hwSavedMsg ? (
              <p className="mt-2 text-xs text-primary">{hwSavedMsg}</p>
            ) : null}
            <p className="mt-2 text-xs text-muted-foreground">
              Ngày buổi học: {formatIsoDateVN(session.session_date)}
            </p>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
