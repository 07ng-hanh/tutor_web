"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2 } from "lucide-react";
import {
  createAssignmentAction,
  deleteAssignmentAction,
  updateAssignmentAction,
} from "@/app/actions/assignments";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { formatIsoDateVN, getTodayIsoDateVN, shiftIsoDate } from "@/lib/date-utils";
import type {
  AssignmentRow,
  AssignmentStatus,
  SubjectRow,
} from "@/lib/types/database";

const STATUS_BADGE: Record<
  AssignmentStatus,
  { label: string; variant: "default" | "secondary" | "destructive" | "outline" }
> = {
  assigned: { label: "Chưa nộp", variant: "secondary" },
  submitted: { label: "Đã nộp", variant: "outline" },
  graded: { label: "Đã chấm", variant: "default" },
  missed: { label: "Quá hạn", variant: "destructive" },
};

export function AssignmentsPanel({
  studentId,
  subjects,
  assignments,
}: {
  studentId: string;
  subjects: SubjectRow[];
  assignments: AssignmentRow[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const todayIso = getTodayIsoDateVN();
  const [subjectId, setSubjectId] = useState(subjects[0]?.id ?? "");
  const [title, setTitle] = useState("");
  const [dueDate, setDueDate] = useState(() => shiftIsoDate(todayIso, 3));
  const [description, setDescription] = useState("");

  const [gradingId, setGradingId] = useState<string | null>(null);
  const [scoreVal, setScoreVal] = useState("");
  const [maxScoreVal, setMaxScoreVal] = useState("100");
  const [feedbackNote, setFeedbackNote] = useState("");

  const subjectById = new Map(subjects.map((s) => [s.id, s]));

  function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const res = await createAssignmentAction({
        studentId,
        subjectId: subjectId || null,
        sessionId: null,
        title,
        dueDate,
        description,
      });
      if (!res.ok) {
        setError(res.error ?? "Không giao được bài về nhà.");
        return;
      }
      setTitle("");
      setDescription("");
      router.refresh();
    });
  }

  function handleQuickStatus(assignmentId: string, status: AssignmentStatus) {
    setError(null);
    startTransition(async () => {
      const res = await updateAssignmentAction({
        assignmentId,
        studentId,
        status,
      });
      if (!res.ok) {
        setError(res.error ?? "Không cập nhật được trạng thái.");
        return;
      }
      router.refresh();
    });
  }

  function startGrade(item: AssignmentRow) {
    setGradingId(item.id);
    setScoreVal(item.score !== null ? String(item.score) : "");
    setMaxScoreVal(item.max_score !== null ? String(item.max_score) : "100");
    setFeedbackNote(item.feedback_note ?? "");
  }

  function handleSaveGrade(e: React.FormEvent, assignmentId: string) {
    e.preventDefault();
    setError(null);
    const s = scoreVal.trim() ? Number.parseFloat(scoreVal) : null;
    const m = maxScoreVal.trim() ? Number.parseFloat(maxScoreVal) : null;

    startTransition(async () => {
      const res = await updateAssignmentAction({
        assignmentId,
        studentId,
        status: "graded",
        score: s !== null && !Number.isNaN(s) ? s : null,
        maxScore: m !== null && !Number.isNaN(m) ? m : null,
        feedbackNote: feedbackNote || null,
      });
      if (!res.ok) {
        setError(res.error ?? "Không lưu được điểm bài về nhà.");
        return;
      }
      setGradingId(null);
      router.refresh();
    });
  }

  function handleDelete(assignmentId: string) {
    setError(null);
    startTransition(async () => {
      const res = await deleteAssignmentAction({ assignmentId, studentId });
      if (!res.ok) {
        setError(res.error ?? "Không xóa được bài về nhà.");
        return;
      }
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col gap-5">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Giao bài về nhà mới</CardTitle>
          <CardDescription>
            Bài chưa nộp sẽ tự động hiện ngay đầu buổi học tiếp theo.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreate} className="flex flex-col gap-3">
            <div className="grid gap-3 sm:grid-cols-[160px_1fr_160px]">
              <div className="flex flex-col gap-1">
                <Label htmlFor="hw-sub">Môn</Label>
                <select
                  id="hw-sub"
                  value={subjectId}
                  onChange={(e) => setSubjectId(e.target.value)}
                  className="h-10 rounded-lg border border-input bg-background px-2.5 text-sm"
                >
                  <option value="">Chung</option>
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.code}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex flex-col gap-1">
                <Label htmlFor="hw-title">Tên bài về nhà</Label>
                <Input
                  id="hw-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                  placeholder="Viết đoạn 120 từ + ôn 15 thẻ từ vựng"
                  className="h-10"
                />
              </div>
              <div className="flex flex-col gap-1">
                <Label htmlFor="hw-due">Hạn nộp</Label>
                <Input
                  id="hw-due"
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="h-10"
                />
              </div>
            </div>

            <div className="flex flex-col gap-1">
              <Label htmlFor="hw-desc">Hướng dẫn chi tiết (tùy chọn)</Label>
              <Textarea
                id="hw-desc"
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>

            {error ? (
              <Alert variant="destructive">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            ) : null}

            <div>
              <Button
                type="submit"
                disabled={isPending}
                className="min-h-10 cursor-pointer"
              >
                <Plus data-icon="inline-start" aria-hidden="true" />
                {isPending ? "Đang giao…" : "Giao bài về nhà"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Danh sách bài về nhà ({assignments.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <div className="rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Bài tập</TableHead>
                  <TableHead>Hạn nộp</TableHead>
                  <TableHead>Trạng thái / Điểm</TableHead>
                  <TableHead>Thao tác</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {assignments.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={4}
                      className="py-6 text-center text-muted-foreground"
                    >
                      Chưa có bài về nhà nào.
                    </TableCell>
                  </TableRow>
                ) : (
                  assignments.map((item) => {
                    const sub = item.subject_id
                      ? subjectById.get(item.subject_id)
                      : undefined;
                    const badge = STATUS_BADGE[item.status];
                    return (
                      <TableRow key={item.id}>
                        <TableCell className="whitespace-normal">
                          <div className="flex flex-col gap-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              {sub ? (
                                <Badge variant="outline" translate="no">
                                  {sub.code}
                                </Badge>
                              ) : null}
                              <span className="font-medium">{item.title}</span>
                            </div>
                            {item.description ? (
                              <span className="text-xs text-muted-foreground">
                                {item.description}
                              </span>
                            ) : null}
                            {item.feedback_note ? (
                              <span className="text-xs text-primary">
                                Nhận xét: {item.feedback_note}
                              </span>
                            ) : null}
                          </div>
                        </TableCell>
                        <TableCell className="tabular-nums text-xs">
                          {item.due_date ? formatIsoDateVN(item.due_date) : "—"}
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-col gap-1">
                            <Badge variant={badge.variant} className="w-fit">
                              {badge.label}
                            </Badge>
                            {item.score !== null ? (
                              <span className="text-xs font-semibold tabular-nums">
                                {item.score}
                                {item.max_score ? `/${item.max_score}` : ""}
                              </span>
                            ) : null}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-wrap items-center gap-1.5">
                            {item.status === "assigned" ||
                            item.status === "missed" ? (
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                disabled={isPending}
                                onClick={() =>
                                  handleQuickStatus(item.id, "submitted")
                                }
                                className="min-h-8 cursor-pointer text-xs"
                              >
                                Đã nộp
                              </Button>
                            ) : null}
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() =>
                                gradingId === item.id
                                  ? setGradingId(null)
                                  : startGrade(item)
                              }
                              className="min-h-8 cursor-pointer text-xs"
                            >
                              {gradingId === item.id ? "Đóng" : "Chấm điểm"}
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              disabled={isPending}
                              onClick={() => handleDelete(item.id)}
                              aria-label="Xóa bài về nhà"
                              className="size-8 cursor-pointer text-destructive"
                            >
                              <Trash2 className="size-4" aria-hidden="true" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>

          {gradingId ? (
            <form
              onSubmit={(e) => handleSaveGrade(e, gradingId)}
              className="grid gap-2 rounded-lg border bg-muted/25 p-3 sm:grid-cols-[120px_120px_1fr_auto]"
            >
              <Input
                type="number"
                step="0.5"
                placeholder="Điểm"
                aria-label="Điểm đạt được"
                value={scoreVal}
                onChange={(e) => setScoreVal(e.target.value)}
                className="h-9"
              />
              <Input
                type="number"
                step="0.5"
                placeholder="Thang điểm"
                aria-label="Thang điểm tối đa"
                value={maxScoreVal}
                onChange={(e) => setMaxScoreVal(e.target.value)}
                className="h-9"
              />
              <Input
                placeholder="Nhận xét bài làm…"
                aria-label="Nhận xét bài về nhà"
                value={feedbackNote}
                onChange={(e) => setFeedbackNote(e.target.value)}
                className="h-9"
              />
              <Button
                type="submit"
                disabled={isPending}
                className="h-9 cursor-pointer text-xs"
              >
                Lưu điểm
              </Button>
            </form>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
