"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Send } from "lucide-react";
import { assignExamToStudentAction } from "@/app/actions/exams";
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
import { Label } from "@/components/ui/label";
import type {
  ExamRow,
  ExamUsageRow,
  SessionRow,
  StudentRow,
  SubjectRow,
} from "@/lib/types/database";

export function AssignExamDialog({
  exam,
  students,
  subjects,
  sessions,
  usages,
}: {
  exam: ExamRow;
  students: StudentRow[];
  subjects: SubjectRow[];
  sessions: SessionRow[];
  usages: ExamUsageRow[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const [studentId, setStudentId] = useState(students[0]?.id ?? "");
  const studentSubjects = subjects.filter((s) => s.student_id === studentId);
  const studentSessions = sessions.filter((s) => s.student_id === studentId);

  const [subjectId, setSubjectId] = useState(
    studentSubjects.find((s) => s.code === exam.exam_type)?.id ??
      studentSubjects[0]?.id ??
      ""
  );
  const [sessionId, setSessionId] = useState(studentSessions[0]?.id ?? "");

  const alreadyUsed = usages.some(
    (u) => u.exam_id === exam.id && u.student_id === studentId
  );

  function handleStudentChange(nextId: string) {
    setStudentId(nextId);
    const nextSubs = subjects.filter((s) => s.student_id === nextId);
    const nextSess = sessions.filter((s) => s.student_id === nextId);
    setSubjectId(
      nextSubs.find((s) => s.code === exam.exam_type)?.id ??
        nextSubs[0]?.id ??
        ""
    );
    setSessionId(nextSess[0]?.id ?? "");
  }

  function handleAssign(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const res = await assignExamToStudentAction({
        examId: exam.id,
        studentId,
        subjectId: subjectId || null,
        sessionId: sessionId || null,
      });

      if (!res.ok) {
        setError(res.error ?? "Không giao được đề.");
        return;
      }

      setOpen(false);
      router.refresh();
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button
            type="button"
            variant="default"
            size="sm"
            disabled={students.length === 0}
            className="min-h-9 cursor-pointer text-xs"
          />
        }
      >
        <Send data-icon="inline-start" aria-hidden="true" />
        Giao đề
      </DialogTrigger>

      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Giao đề thi cho học sinh</DialogTitle>
          <DialogDescription>
            Đề: <strong>{exam.title}</strong> ({exam.exam_type} · {exam.skill})
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleAssign} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`assign-st-${exam.id}`}>Học sinh</Label>
            <select
              id={`assign-st-${exam.id}`}
              value={studentId}
              onChange={(e) => handleStudentChange(e.target.value)}
              className="h-11 rounded-lg border border-input bg-background px-3 text-sm"
            >
              {students.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.full_name} ({st.student_code})
                </option>
              ))}
            </select>
          </div>

          {alreadyUsed ? (
            <Alert variant="destructive">
              <AlertTriangle aria-hidden="true" />
              <AlertDescription>
                Cảnh báo tránh giao trùng: học sinh này đã từng được giao đề{" "}
                <strong>{exam.title}</strong> trước đó!
              </AlertDescription>
            </Alert>
          ) : null}

          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`assign-sub-${exam.id}`}>Môn học</Label>
            <select
              id={`assign-sub-${exam.id}`}
              value={subjectId}
              onChange={(e) => setSubjectId(e.target.value)}
              className="h-11 rounded-lg border border-input bg-background px-3 text-sm"
            >
              <option value="">Không gắn môn cụ thể</option>
              {studentSubjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.code} — {s.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`assign-sess-${exam.id}`}>
              Gắn vào buổi học (để trả kết quả về feedback)
            </Label>
            <select
              id={`assign-sess-${exam.id}`}
              value={sessionId}
              onChange={(e) => setSessionId(e.target.value)}
              className="h-11 rounded-lg border border-input bg-background px-3 text-sm"
            >
              <option value="">Chưa gắn buổi cụ thể</option>
              {studentSessions.map((sess) => (
                <option key={sess.id} value={sess.id}>
                  Buổi {sess.session_number} ({sess.session_date})
                </option>
              ))}
            </select>
          </div>

          {error ? (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          ) : null}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              className="min-h-10 cursor-pointer"
            >
              Hủy
            </Button>
            <Button
              type="submit"
              disabled={isPending}
              className="min-h-10 cursor-pointer"
            >
              {isPending ? "Đang giao…" : "Xác nhận giao đề"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
