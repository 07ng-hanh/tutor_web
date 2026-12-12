"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileText,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Send,
  Video,
} from "lucide-react";
import { createAssignmentAction } from "@/app/actions/assignments";
import {
  createNoteAction,
  updateSessionAgendaStateAction,
} from "@/app/actions/sessions";
import { SessionExamsCard } from "@/components/exams/session-exams-card";
import { PendingHomeworkBanner } from "@/components/homework/pending-homework-banner";
import { NotesList } from "@/components/sessions/notes-list";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { VocabFsrsPanel } from "@/components/vocab/vocab-fsrs-panel";
import {
  formatIsoDateVN,
  getTodayIsoDateVN,
  shiftIsoDate,
} from "@/lib/date-utils";
import {
  INTAKE_ADJUSTMENT_RULES,
  INTAKE_PARAMETERS_GUIDE,
  parseAgendaState,
  SESSION_1_INTAKE_AGENDA_120M,
  SESSION_AGENDA_120M,
  TOTAL_AGENDA_MINUTES,
  type IntakeAgendaSection,
  type SessionAgendaSection,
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

function isIntakeAgendaSection(
  sec: SessionAgendaSection | IntakeAgendaSection
): sec is IntakeAgendaSection {
  return "measureWhat" in sec;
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

  const [agendaMode, setAgendaMode] = useState<"intake" | "regular">(
    session.session_type === "intake" || session.session_number === 1
      ? "intake"
      : "regular"
  );

  const activeAgendaList: ReadonlyArray<
    SessionAgendaSection | IntakeAgendaSection
  > =
    agendaMode === "intake" ? SESSION_1_INTAKE_AGENDA_120M : SESSION_AGENDA_120M;

  const [completedIds, setCompletedIds] = useState<string[]>(
    parsedAgenda.completedSections
  );
  const [activeId, setActiveId] = useState<string>(() => {
    const savedId = parsedAgenda.activeSectionId;
    if (savedId && activeAgendaList.some((item) => item.id === savedId)) {
      return savedId;
    }
    return activeAgendaList[0]?.id ?? "warmup";
  });

  const fallbackSection: SessionAgendaSection = {
    id: "warmup",
    order: 1,
    title: "Khởi động",
    durationMinutes: 15,
    noteCategory: "speaking",
    description:
      "Hỏi đáp ngắn bằng tiếng Anh, kiểm tra bài cũ & tạo đà giao tiếp.",
  };

  const currentSection =
    activeAgendaList.find((s) => s.id === activeId) ??
    activeAgendaList[0] ??
    fallbackSection;

  const [secondsLeft, setSecondsLeft] = useState(
    currentSection.durationMinutes * 60
  );
  const [running, setRunning] = useState(false);

  const [noteContent, setNoteContent] = useState("");
  const [noteSubjectId, setNoteSubjectId] = useState(subjects[0]?.id ?? "");
  const [noteError, setNoteError] = useState<string | null>(null);
  const [noteSavedMsg, setNoteSavedMsg] = useState<string | null>(null);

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

  function switchAgendaMode(nextMode: "intake" | "regular") {
    const nextList =
      nextMode === "intake"
        ? SESSION_1_INTAKE_AGENDA_120M
        : SESSION_AGENDA_120M;
    const first = nextList[0];
    setAgendaMode(nextMode);
    if (first) {
      setActiveId(first.id);
      setSecondsLeft(first.durationMinutes * 60);
    }
    setRunning(false);
    setNoteSavedMsg(null);
  }

  function selectSection(sectionId: string) {
    const sec = activeAgendaList.find((s) => s.id === sectionId);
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
    const updatedCompleted = Array.from(
      new Set([...completedIds, currentSection.id])
    );
    const nextIdx =
      activeAgendaList.findIndex((s) => s.id === currentSection.id) + 1;
    const nextSec = activeAgendaList[nextIdx];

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

  function insertSectionTemplate() {
    if (!isIntakeAgendaSection(currentSection)) return;
    setNoteContent((prev) =>
      prev.trim().length > 0
        ? `${prev.trim()}\n${currentSection.notePrompt}`
        : currentSection.notePrompt
    );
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

      {/* Mode Switch & Master Agenda Bar */}
      <Card className="border-primary/35">
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-col gap-1">
              <div className="flex flex-wrap items-center gap-2">
                <CardTitle className="text-lg">
                  {agendaMode === "intake"
                    ? "Agenda Buổi 1 (120 phút): Đánh giá đầu vào · Không dạy bài mới"
                    : `Chế độ buổi học ${TOTAL_AGENDA_MINUTES} phút`}{" "}
                  — Phần {currentSection.order}: {currentSection.title}
                </CardTitle>
                <Badge variant="outline" className="tabular-nums">
                  {completedIds.filter((id) =>
                    activeAgendaList.some((item) => item.id === id)
                  ).length}
                  /{activeAgendaList.length} phần xong
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground">
                {currentSection.description}
              </p>
              {isIntakeAgendaSection(currentSection) ? (
                <p className="text-xs font-medium text-primary">
                  Đo gì: {currentSection.measureWhat}
                </p>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-lg border bg-muted/40 p-1">
                <button
                  type="button"
                  onClick={() => switchAgendaMode("intake")}
                  className={`min-h-8 cursor-pointer rounded-md px-2.5 text-xs font-medium transition-colors ${
                    agendaMode === "intake"
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  Mẫu Buổi 1 (Đầu vào)
                </button>
                <button
                  type="button"
                  onClick={() => switchAgendaMode("regular")}
                  className={`min-h-8 cursor-pointer rounded-md px-2.5 text-xs font-medium transition-colors ${
                    agendaMode === "regular"
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  Buổi thường (120p)
                </button>
              </div>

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
                <ClipboardCheck
                  className="size-4 text-primary"
                  aria-hidden="true"
                />
                Ghi chú &amp; AI Feedback
              </Link>
            </div>
          </div>
        </CardHeader>

        <CardContent className="flex flex-col gap-4">
          <div
            className={`grid grid-cols-2 gap-2 sm:grid-cols-4 ${
              agendaMode === "intake" ? "lg:grid-cols-4" : "lg:grid-cols-6"
            }`}
          >
            {activeAgendaList.map((sec) => {
              const isActive = sec.id === currentSection.id;
              const isDone = completedIds.includes(sec.id);
              return (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => selectSection(sec.id)}
                  className={`flex min-h-16 cursor-pointer flex-col items-start justify-between rounded-lg border p-2.5 text-left transition-colors ${
                    isActive
                      ? "border-primary bg-accent text-accent-foreground ring-2 ring-primary/25"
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
                  {isIntakeAgendaSection(sec) ? (
                    <span className="line-clamp-1 text-[10px] text-muted-foreground">
                      Đo: {sec.measureWhat}
                    </span>
                  ) : null}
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

      {/* Inline note entry */}
      <Card>
        <CardHeader className="flex flex-wrap items-center justify-between gap-2 pb-2">
          <CardTitle className="text-base">
            Ghi chú nhanh ngay trong phần: {currentSection.title}
          </CardTitle>
          {isIntakeAgendaSection(currentSection) ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={insertSectionTemplate}
              className="min-h-9 cursor-pointer text-xs"
            >
              <FileText data-icon="inline-start" aria-hidden="true" />
              Chèn gợi ý ghi chú phần này
            </Button>
          ) : null}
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
              rows={4}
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
        </CardContent>
      </Card>

      {/* Full editable / deletable notes list in this session */}
      <NotesList
        notes={notes}
        subjects={subjects}
        studentId={student.id}
        sessionId={session.id}
      />

      {/* Section-specific tools & Intake reference */}
      {agendaMode === "intake" ? (
        <div className="grid gap-5 lg:grid-cols-2">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">
                Tham số ghi lại để chỉnh lộ trình sau Buổi 1
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <div className="rounded-lg border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Tham số</TableHead>
                      <TableHead>Cách ghi</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {INTAKE_PARAMETERS_GUIDE.map((row) => (
                      <TableRow key={row.parameter}>
                        <TableCell className="font-medium whitespace-normal text-xs">
                          {row.parameter}
                        </TableCell>
                        <TableCell className="whitespace-normal text-xs text-muted-foreground">
                          {row.howToRecord}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              <div>
                <Link
                  href={`/students/${student.id}/intake`}
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-primary px-3 text-xs font-medium text-primary-foreground hover:bg-primary/90"
                >
                  <ClipboardCheck className="size-4" aria-hidden="true" />
                  Mở form nhập chính thức Buổi 1
                </Link>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">
                Quy tắc chỉnh lộ trình sau Buổi 1
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <div className="rounded-lg border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Tình huống</TableHead>
                      <TableHead>Điều chỉnh</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {INTAKE_ADJUSTMENT_RULES.map((rule) => (
                      <TableRow key={rule.condition}>
                        <TableCell className="font-medium whitespace-normal text-xs">
                          {rule.condition}
                        </TableCell>
                        <TableCell className="whitespace-normal text-xs text-muted-foreground">
                          {rule.action}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              <p className="text-xs leading-relaxed text-muted-foreground">
                • Buổi đầu em dễ ngại, nên xếp test nói ở phần đầu để tạo thoải
                mái, không để cuối.
                <br />• Nếu em còn yếu nền, giai đoạn 1–2 nên giảm luyện đề AEAS
                từ 40 phút xuống 20 phút, dồn thời lượng sang bài mới và nói.
              </p>
            </CardContent>
          </Card>
        </div>
      ) : null}

      {agendaMode === "regular" && currentSection.id === "vocab" ? (
        <VocabFsrsPanel
          studentId={student.id}
          sessionId={session.id}
          subjects={subjects}
          cards={vocabCards}
          compact
        />
      ) : null}

      {agendaMode === "regular" && currentSection.id === "aeas_practice" ? (
        <SessionExamsCard
          studentId={student.id}
          sessionId={session.id}
          subjects={subjects}
          exams={exams}
          sessionExamUsages={sessionExamUsages}
          studentExamUsages={studentExamUsages}
        />
      ) : null}

      {(agendaMode === "regular" && currentSection.id === "wrap_up") ||
      (agendaMode === "intake" && currentSection.id === "intake_wrapup") ? (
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
