"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CalendarPlus, Pencil } from "lucide-react";
import {
  createSessionAction,
  updateSessionScheduleAction,
} from "@/app/actions/sessions";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getTodayIsoDateVN } from "@/lib/date-utils";
import type { ScheduleSessionItem } from "@/lib/queries/phase2-data";
import type { StudentRow, SubjectRow } from "@/lib/types/database";

export function ScheduleSessionDialog({
  mode,
  students,
  subjects,
  existingSession,
  defaultDate,
}: {
  mode: "create" | "edit";
  students: StudentRow[];
  subjects: SubjectRow[];
  existingSession?: ScheduleSessionItem;
  defaultDate?: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const initialStudentId =
    existingSession?.student_id ?? students[0]?.id ?? "";
  const [studentId, setStudentId] = useState(initialStudentId);

  const studentSubjects = subjects.filter((s) => s.student_id === studentId);
  const [selectedSubjectIds, setSelectedSubjectIds] = useState<string[]>(() =>
    studentSubjects.map((s) => s.id)
  );

  const [sessionDate, setSessionDate] = useState(
    existingSession?.session_date ?? defaultDate ?? getTodayIsoDateVN()
  );
  const [startTime, setStartTime] = useState(
    existingSession?.start_time ?? "19:00"
  );
  const [durationMinutes, setDurationMinutes] = useState(
    existingSession?.duration_minutes ?? 120
  );
  const [deliveryMode, setDeliveryMode] = useState<"offline" | "online">(
    existingSession?.delivery_mode ?? "offline"
  );
  const [meetingUrl, setMeetingUrl] = useState(
    existingSession?.meeting_url ?? ""
  );
  const [status, setStatus] = useState<
    "scheduled" | "in_progress" | "completed" | "cancelled"
  >(existingSession?.status ?? "scheduled");

  function handleStudentChange(nextId: string) {
    setStudentId(nextId);
    setSelectedSubjectIds(
      subjects.filter((s) => s.student_id === nextId).map((s) => s.id)
    );
  }

  function toggleSubject(id: string) {
    setSelectedSubjectIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    startTransition(async () => {
      if (mode === "edit" && existingSession) {
        const res = await updateSessionScheduleAction({
          sessionId: existingSession.id,
          studentId: existingSession.student_id,
          sessionDate,
          startTime,
          durationMinutes,
          deliveryMode,
          meetingUrl,
          status,
        });
        if (!res.ok) {
          setError(res.error ?? "Không cập nhật được lịch học.");
          return;
        }
      } else {
        const res = await createSessionAction({
          studentId,
          sessionType: "regular",
          sessionDate,
          startTime,
          durationMinutes,
          deliveryMode,
          meetingUrl,
          status,
          subjectIds: selectedSubjectIds,
        });
        if (!res.ok) {
          setError(res.error ?? "Không tạo được lịch buổi học.");
          return;
        }
      }

      setOpen(false);
      router.refresh();
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          mode === "edit" ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="min-h-9 cursor-pointer text-xs"
            />
          ) : (
            <Button type="button" className="min-h-11 cursor-pointer" />
          )
        }
      >
        {mode === "edit" ? (
          <>
            <Pencil data-icon="inline-start" aria-hidden="true" />
            Sửa lịch
          </>
        ) : (
          <>
            <CalendarPlus data-icon="inline-start" aria-hidden="true" />
            Đặt lịch buổi học
          </>
        )}
      </DialogTrigger>

      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {mode === "edit"
              ? `Sửa lịch Buổi ${existingSession?.session_number ?? ""}`
              : "Lên lịch buổi học mới"}
          </DialogTitle>
          <DialogDescription>
            Đánh dấu hình thức Online/Offline, gắn link họp và nhận nhắc trước 1
            giờ.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          {mode === "create" ? (
            <>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="sched-student">Học sinh</Label>
                <select
                  id="sched-student"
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

              <div className="flex flex-col gap-1.5">
                <Label>Môn học trong buổi</Label>
                <div className="flex flex-wrap gap-2">
                  {studentSubjects.map((sub) => (
                    <label
                      key={sub.id}
                      className="flex min-h-10 cursor-pointer items-center gap-2 rounded-lg border px-3 text-sm"
                    >
                      <Checkbox
                        checked={selectedSubjectIds.includes(sub.id)}
                        onCheckedChange={() => toggleSubject(sub.id)}
                      />
                      <span translate="no">{sub.code}</span>
                    </label>
                  ))}
                </div>
              </div>
            </>
          ) : null}

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="sched-date">Ngày học</Label>
              <Input
                id="sched-date"
                type="date"
                value={sessionDate}
                onChange={(e) => setSessionDate(e.target.value)}
                required
                className="h-11"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="sched-time">Giờ bắt đầu</Label>
              <Input
                id="sched-time"
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="h-11"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="sched-duration">Thời lượng (phút)</Label>
              <Input
                id="sched-duration"
                type="number"
                min={15}
                max={300}
                value={durationMinutes}
                onChange={(e) =>
                  setDurationMinutes(Number(e.target.value) || 120)
                }
                className="h-11"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="sched-mode">Hình thức</Label>
              <select
                id="sched-mode"
                value={deliveryMode}
                onChange={(e) =>
                  setDeliveryMode(
                    e.target.value === "online" ? "online" : "offline"
                  )
                }
                className="h-11 rounded-lg border border-input bg-background px-3 text-sm"
              >
                <option value="offline">Offline (trực tiếp)</option>
                <option value="online">Online (học trực tuyến)</option>
              </select>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="sched-status">Trạng thái</Label>
              <select
                id="sched-status"
                value={status}
                onChange={(e) => {
                  const val = e.target.value;
                  if (
                    val === "scheduled" ||
                    val === "in_progress" ||
                    val === "completed" ||
                    val === "cancelled"
                  ) {
                    setStatus(val);
                  }
                }}
                className="h-11 rounded-lg border border-input bg-background px-3 text-sm"
              >
                <option value="scheduled">Đã lên lịch</option>
                <option value="in_progress">Đang dạy</option>
                <option value="completed">Đã xong</option>
                <option value="cancelled">Hủy buổi</option>
              </select>
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="sched-url">
              Link họp Zoom / Google Meet (khi dạy Online)
            </Label>
            <Input
              id="sched-url"
              type="url"
              value={meetingUrl}
              onChange={(e) => setMeetingUrl(e.target.value)}
              placeholder="https://meet.google.com/..."
              className="h-11"
            />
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
              className="min-h-11 cursor-pointer"
            >
              Hủy
            </Button>
            <Button
              type="submit"
              disabled={isPending}
              className="min-h-11 cursor-pointer"
            >
              {isPending ? "Đang lưu…" : "Lưu lịch học"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
