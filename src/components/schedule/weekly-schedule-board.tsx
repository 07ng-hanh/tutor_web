"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BellPlus,
  CalendarCheck,
  ChevronLeft,
  ChevronRight,
  Play,
  Video,
} from "lucide-react";
import { generateWeekSessionsFromSlotsAction } from "@/app/actions/schedule-slots";
import { ScheduleSessionDialog } from "@/components/schedule/schedule-session-dialog";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatIsoDateVN, shiftIsoDate } from "@/lib/date-utils";
import type { ScheduleSessionItem } from "@/lib/queries/phase2-data";
import { buildSessionIcsContent, getWeekDays } from "@/lib/schedule-utils";
import type {
  StudentRow,
  SubjectRow,
  WeeklyScheduleSlotRow,
} from "@/lib/types/database";

const STATUS_BADGE: Record<
  ScheduleSessionItem["status"],
  { label: string; variant: "default" | "secondary" | "destructive" | "outline" }
> = {
  scheduled: { label: "Đã lên lịch", variant: "outline" },
  in_progress: { label: "Đang dạy", variant: "default" },
  completed: { label: "Đã xong", variant: "secondary" },
  cancelled: { label: "Đã hủy", variant: "destructive" },
};

function downloadIcsFile(item: ScheduleSessionItem) {
  const ics = buildSessionIcsContent({
    sessionId: item.id,
    sessionDate: item.session_date,
    startTime: item.start_time,
    durationMinutes: item.duration_minutes,
    studentCode: item.studentCode,
    studentName: item.studentName,
    subjectCodes: item.subjectCodes,
    deliveryMode: item.delivery_mode,
    meetingUrl: item.meeting_url,
  });

  const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `lich-hoc-${item.studentCode}-${item.session_date}.ics`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function WeeklyScheduleBoard({
  weekStartIso,
  todayIso,
  weekSessions,
  scheduleSlots,
  students,
  subjects,
}: {
  weekStartIso: string;
  todayIso: string;
  weekSessions: ScheduleSessionItem[];
  scheduleSlots: WeeklyScheduleSlotRow[];
  students: StudentRow[];
  subjects: SubjectRow[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [slotError, setSlotError] = useState<string | null>(null);

  const weekDays = getWeekDays(weekStartIso);
  const prevWeek = shiftIsoDate(weekStartIso, -7);
  const nextWeek = shiftIsoDate(weekStartIso, 7);
  const weekEndIso = shiftIsoDate(weekStartIso, 6);

  const studentById = new Map(students.map((s) => [s.id, s]));
  const sessionsByDate = new Map<string, ScheduleSessionItem[]>();
  for (const item of weekSessions) {
    const list = sessionsByDate.get(item.session_date) ?? [];
    list.push(item);
    sessionsByDate.set(item.session_date, list);
  }

  function handleQuickCreateFromSlot(slotId: string) {
    setSlotError(null);
    startTransition(async () => {
      const res = await generateWeekSessionsFromSlotsAction({
        weekStartIso,
        slotId,
      });
      if (!res.ok) {
        setSlotError(res.error ?? "Không tạo được buổi từ khung giờ.");
        return;
      }
      router.refresh();
    });
  }

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-1">
          <CardTitle className="text-base">
            Lịch dạy theo tuần ({formatIsoDateVN(weekStartIso)} –{" "}
            {formatIsoDateVN(weekEndIso)})
          </CardTitle>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/schedule?week=${prevWeek}`}
            className="inline-flex min-h-10 items-center gap-1 rounded-lg border border-border bg-card px-3 text-xs font-medium hover:bg-muted"
          >
            <ChevronLeft className="size-4" aria-hidden="true" />
            Tuần trước
          </Link>
          <Link
            href="/schedule"
            className="inline-flex min-h-10 items-center rounded-lg border border-border bg-card px-3 text-xs font-medium hover:bg-muted"
          >
            Tuần này
          </Link>
          <Link
            href={`/schedule?week=${nextWeek}`}
            className="inline-flex min-h-10 items-center gap-1 rounded-lg border border-border bg-card px-3 text-xs font-medium hover:bg-muted"
          >
            Tuần sau
            <ChevronRight className="size-4" aria-hidden="true" />
          </Link>
        </div>
      </CardHeader>

      <CardContent className="flex flex-col gap-3">
        {slotError ? (
          <Alert variant="destructive">
            <AlertDescription>{slotError}</AlertDescription>
          </Alert>
        ) : null}

        <div className="rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-36">Thứ / Ngày</TableHead>
                <TableHead>Các buổi &amp; lịch cố định trong ngày</TableHead>
                <TableHead className="w-36">Thao tác nhanh</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {weekDays.map((day, idx) => {
                const weekdayNum = idx + 1;
                const items = sessionsByDate.get(day.iso) ?? [];
                const daySlots = scheduleSlots.filter(
                  (slot) => slot.is_active && slot.weekday === weekdayNum
                );
                const pendingSlots = daySlots.filter(
                  (slot) =>
                    !items.some(
                      (sess) =>
                        sess.status !== "cancelled" &&
                        sess.start_time === slot.start_time
                    )
                );
                const isToday = day.iso === todayIso;
                return (
                  <TableRow
                    key={day.iso}
                    className={isToday ? "bg-accent/35" : undefined}
                  >
                    <TableCell className="align-top font-medium">
                      <div className="flex flex-col gap-1">
                        <span className={isToday ? "text-primary" : undefined}>
                          {day.dayLabel}
                        </span>
                        <span className="text-xs tabular-nums text-muted-foreground">
                          {day.shortDate}
                        </span>
                        {isToday ? (
                          <Badge variant="default" className="w-fit text-[10px]">
                            Hôm nay
                          </Badge>
                        ) : null}
                      </div>
                    </TableCell>
                    <TableCell className="whitespace-normal">
                      {items.length === 0 && pendingSlots.length === 0 ? (
                        <span className="text-xs text-muted-foreground">
                          Chưa có buổi học
                        </span>
                      ) : (
                        <div className="flex flex-col gap-2">
                          {items.map((item) => {
                            const statusMeta = STATUS_BADGE[item.status];
                            return (
                              <div
                                key={item.id}
                                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-card px-3 py-2"
                              >
                                <div className="flex flex-wrap items-center gap-2 text-xs">
                                  <span className="font-semibold tabular-nums text-foreground">
                                    {item.start_time ?? "Chưa đặt giờ"} ·{" "}
                                    {item.duration_minutes}p
                                  </span>
                                  <Link
                                    href={`/students/${item.student_id}`}
                                    className="font-medium text-primary hover:underline"
                                  >
                                    {item.studentName} ({item.studentCode})
                                  </Link>
                                  <Badge variant="outline" translate="no">
                                    {item.subjectCodes.join(" + ") || "ESL"}
                                  </Badge>
                                  <Badge
                                    variant={
                                      item.delivery_mode === "online"
                                        ? "default"
                                        : "secondary"
                                    }
                                  >
                                    {item.delivery_mode === "online"
                                      ? "Online"
                                      : "Offline"}
                                  </Badge>
                                  <Badge variant={statusMeta.variant}>
                                    {statusMeta.label}
                                  </Badge>
                                </div>

                                <div className="flex flex-wrap items-center gap-1.5">
                                  {item.delivery_mode === "online" &&
                                  item.meeting_url ? (
                                    <a
                                      href={item.meeting_url}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="inline-flex min-h-9 items-center gap-1 rounded-md border px-2 text-xs font-medium hover:bg-muted"
                                    >
                                      <Video
                                        className="size-3.5 text-primary"
                                        aria-hidden="true"
                                      />
                                      Link họp
                                    </a>
                                  ) : null}
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => downloadIcsFile(item)}
                                    title="Tải file lịch nhắc trước 1 giờ (.ics)"
                                    className="min-h-9 cursor-pointer text-xs"
                                  >
                                    <BellPlus
                                      data-icon="inline-start"
                                      aria-hidden="true"
                                    />
                                    .ics (-1h)
                                  </Button>
                                  <ScheduleSessionDialog
                                    mode="edit"
                                    students={students}
                                    subjects={subjects}
                                    existingSession={item}
                                  />
                                  <Link
                                    href={`/students/${item.student_id}/sessions/${item.id}/live`}
                                    className="inline-flex min-h-9 items-center gap-1 rounded-md bg-primary px-2.5 text-xs font-medium text-primary-foreground hover:bg-primary/90"
                                  >
                                    <Play className="size-3" aria-hidden="true" />
                                    120p
                                  </Link>
                                </div>
                              </div>
                            );
                          })}
                          {pendingSlots.map((slot) => {
                            const st = slot.student_id
                              ? studentById.get(slot.student_id)
                              : students[0];
                            return (
                              <div
                                key={slot.id}
                                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-dashed bg-muted/25 px-3 py-2 text-xs"
                              >
                                <div className="flex flex-wrap items-center gap-2">
                                  <Badge variant="outline">Lịch cố định</Badge>
                                  <span className="font-semibold tabular-nums">
                                    {slot.start_time} – {slot.end_time}
                                  </span>
                                  <span>
                                    {st
                                      ? `${st.full_name} (${st.student_code})`
                                      : "Chưa gán học sinh"}
                                  </span>
                                  <Badge variant="secondary">
                                    {slot.delivery_mode === "online"
                                      ? "Online"
                                      : "Offline"}
                                  </Badge>
                                </div>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  disabled={isPending}
                                  onClick={() => handleQuickCreateFromSlot(slot.id)}
                                  className="min-h-8 cursor-pointer text-xs"
                                >
                                  <CalendarCheck
                                    data-icon="inline-start"
                                    aria-hidden="true"
                                  />
                                  Tạo buổi học từ khung này
                                </Button>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </TableCell>
                    <TableCell className="align-top">
                      <ScheduleSessionDialog
                        mode="create"
                        students={students}
                        subjects={subjects}
                        defaultDate={day.iso}
                      />
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}
