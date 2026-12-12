"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  CalendarCheck,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
} from "lucide-react";
import {
  createScheduleSlotAction,
  deleteScheduleSlotAction,
  generateWeekSessionsFromSlotsAction,
  seedDefaultScheduleSlotsAction,
  updateScheduleSlotAction,
} from "@/app/actions/schedule-slots";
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
import type { StudentRow, WeeklyScheduleSlotRow } from "@/lib/types/database";

const WEEKDAY_LABELS: Record<number, string> = {
  1: "Thứ 2",
  2: "Thứ 3",
  3: "Thứ 4",
  4: "Thứ 5",
  5: "Thứ 6",
  6: "Thứ 7",
  7: "Chủ nhật",
};

export function RecurringSlotsCard({
  weekStartIso,
  slots,
  students,
}: {
  weekStartIso: string;
  slots: WeeklyScheduleSlotRow[];
  students: StudentRow[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [showAddForm, setShowAddForm] = useState(false);
  const [editingSlotId, setEditingSlotId] = useState<string | null>(null);

  const defaultStudentId =
    students.find((s) => !s.is_demo)?.id ?? students[0]?.id ?? "";

  const [weekday, setWeekday] = useState<number>(1);
  const [startTime, setStartTime] = useState("13:00");
  const [endTime, setEndTime] = useState("15:00");
  const [deliveryMode, setDeliveryMode] = useState<"offline" | "online">("offline");
  const [studentId, setStudentId] = useState<string>(defaultStudentId);
  const [notes, setNotes] = useState("");

  const studentMap = new Map(students.map((s) => [s.id, s]));

  function resetForm() {
    setWeekday(1);
    setStartTime("13:00");
    setEndTime("15:00");
    setDeliveryMode("offline");
    setStudentId(defaultStudentId);
    setNotes("");
    setEditingSlotId(null);
    setShowAddForm(false);
  }

  function startEditSlot(slot: WeeklyScheduleSlotRow) {
    setError(null);
    setFeedback(null);
    setShowAddForm(false);
    setEditingSlotId(slot.id);
    setWeekday(slot.weekday);
    setStartTime(slot.start_time);
    setEndTime(slot.end_time);
    setDeliveryMode(slot.delivery_mode);
    setStudentId(slot.student_id ?? defaultStudentId);
    setNotes(slot.notes ?? "");
  }

  function handleSaveSlot(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    startTransition(async () => {
      if (editingSlotId) {
        const res = await updateScheduleSlotAction({
          slotId: editingSlotId,
          studentId: studentId || null,
          weekday,
          startTime,
          endTime,
          durationMinutes: 120,
          deliveryMode,
          isActive: true,
          notes,
        });
        if (!res.ok) {
          setError(res.error ?? "Không cập nhật được khung giờ.");
          return;
        }
        setFeedback("Đã cập nhật khung lịch cố định.");
      } else {
        const res = await createScheduleSlotAction({
          studentId: studentId || null,
          weekday,
          startTime,
          endTime,
          durationMinutes: 120,
          deliveryMode,
          isActive: true,
          notes,
        });
        if (!res.ok) {
          setError(res.error ?? "Không thêm được khung giờ.");
          return;
        }
        setFeedback("Đã thêm khung lịch cố định mới.");
      }
      resetForm();
      router.refresh();
    });
  }

  function handleDeleteSlot(slotId: string) {
    setError(null);
    setFeedback(null);
    startTransition(async () => {
      const res = await deleteScheduleSlotAction({ slotId });
      if (!res.ok) {
        setError(res.error ?? "Không xóa được khung giờ.");
        return;
      }
      router.refresh();
    });
  }

  function handleGenerateWeek() {
    setError(null);
    setFeedback(null);
    startTransition(async () => {
      const res = await generateWeekSessionsFromSlotsAction({ weekStartIso });
      if (!res.ok) {
        setError(res.error ?? "Không tạo được buổi học cho tuần này.");
        return;
      }
      setFeedback(
        `Đã tạo ${res.createdCount ?? 0} buổi mới từ lịch cố định (bỏ qua ${
          res.skippedCount ?? 0
        } khung đã có buổi).`
      );
      router.refresh();
    });
  }

  function handleSeedDefaults() {
    setError(null);
    setFeedback(null);
    startTransition(async () => {
      const res = await seedDefaultScheduleSlotsAction(defaultStudentId || null);
      if (!res.ok) {
        setError(res.error ?? "Không thêm được 4 buổi mặc định.");
        return;
      }
      setFeedback("Đã thêm sẵn lịch 4 buổi/tuần (Thứ 2, 3, 4 13–15h & Thứ 6 15–17h).");
      router.refresh();
    });
  }

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-1">
          <CardTitle className="text-base">
            Lịch học cố định hằng tuần ({slots.length} khung giờ / tuần)
          </CardTitle>
          <CardDescription>
            Mặc định 4 buổi/tuần: Thứ 2, 3, 4 (13:00–15:00) và Thứ 6
            (15:00–17:00). Bạn có thể sửa/thêm/xóa bất cứ lúc nào.
          </CardDescription>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {slots.length === 0 ? (
            <Button
              type="button"
              variant="outline"
              disabled={isPending}
              onClick={handleSeedDefaults}
              className="min-h-10 cursor-pointer text-xs"
            >
              <RotateCcw data-icon="inline-start" aria-hidden="true" />
              Nạp sẵn 4 khung mặc định
            </Button>
          ) : (
            <Button
              type="button"
              disabled={isPending}
              onClick={handleGenerateWeek}
              className="min-h-10 cursor-pointer text-xs"
            >
              <CalendarCheck data-icon="inline-start" aria-hidden="true" />
              Tạo buổi tuần này từ lịch cố định
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setEditingSlotId(null);
              setShowAddForm((prev) => !prev);
            }}
            className="min-h-10 cursor-pointer text-xs"
          >
            <Plus data-icon="inline-start" aria-hidden="true" />
            {showAddForm ? "Đóng form" : "Thêm khung giờ"}
          </Button>
        </div>
      </CardHeader>

      <CardContent className="flex flex-col gap-4">
        {error ? (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : null}
        {feedback ? (
          <Alert>
            <AlertDescription>{feedback}</AlertDescription>
          </Alert>
        ) : null}

        {showAddForm || editingSlotId ? (
          <form
            onSubmit={handleSaveSlot}
            className="grid gap-3 rounded-xl border bg-muted/25 p-3 sm:grid-cols-3 lg:grid-cols-6"
          >
            <div className="flex flex-col gap-1">
              <Label htmlFor="slot-weekday" className="text-xs">
                Thứ
              </Label>
              <select
                id="slot-weekday"
                value={weekday}
                onChange={(e) => setWeekday(Number(e.target.value))}
                className="h-10 rounded-lg border border-input bg-card px-2.5 text-sm"
              >
                {Object.entries(WEEKDAY_LABELS).map(([num, label]) => (
                  <option key={num} value={num}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-col gap-1">
              <Label htmlFor="slot-start" className="text-xs">
                Từ giờ
              </Label>
              <Input
                id="slot-start"
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                required
                className="h-10"
              />
            </div>
            <div className="flex flex-col gap-1">
              <Label htmlFor="slot-end" className="text-xs">
                Đến giờ
              </Label>
              <Input
                id="slot-end"
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                required
                className="h-10"
              />
            </div>
            <div className="flex flex-col gap-1">
              <Label htmlFor="slot-student" className="text-xs">
                Học sinh
              </Label>
              <select
                id="slot-student"
                value={studentId}
                onChange={(e) => setStudentId(e.target.value)}
                className="h-10 rounded-lg border border-input bg-card px-2.5 text-sm"
              >
                <option value="">Mặc định</option>
                {students.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.full_name} ({st.student_code})
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-col gap-1">
              <Label htmlFor="slot-mode" className="text-xs">
                Hình thức
              </Label>
              <select
                id="slot-mode"
                value={deliveryMode}
                onChange={(e) =>
                  setDeliveryMode(
                    e.target.value === "online" ? "online" : "offline"
                  )
                }
                className="h-10 rounded-lg border border-input bg-card px-2.5 text-sm"
              >
                <option value="offline">Offline</option>
                <option value="online">Online</option>
              </select>
            </div>
            <div className="flex flex-col gap-1">
              <Label htmlFor="slot-notes" className="text-xs">
                Ghi chú
              </Label>
              <Input
                id="slot-notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Ghi chú ngắn…"
                className="h-10"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 sm:col-span-3 lg:col-span-6">
              <Button
                type="submit"
                disabled={isPending}
                className="min-h-10 cursor-pointer text-xs"
              >
                {editingSlotId ? "Lưu thay đổi" : "Lưu khung lịch"}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={resetForm}
                className="min-h-10 cursor-pointer text-xs"
              >
                Hủy
              </Button>
            </div>
          </form>
        ) : null}

        <div className="rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Thứ</TableHead>
                <TableHead>Khung giờ</TableHead>
                <TableHead>Học sinh</TableHead>
                <TableHead>Hình thức</TableHead>
                <TableHead>Ghi chú</TableHead>
                <TableHead className="w-28">Sửa / Xóa</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {slots.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={6}
                    className="py-6 text-center text-sm text-muted-foreground"
                  >
                    Chưa có khung lịch cố định nào.
                  </TableCell>
                </TableRow>
              ) : (
                slots.map((slot) => {
                  const st = slot.student_id
                    ? studentMap.get(slot.student_id)
                    : undefined;
                  return (
                    <TableRow key={slot.id}>
                      <TableCell className="font-medium">
                        {WEEKDAY_LABELS[slot.weekday] ?? `Thứ ${slot.weekday}`}
                      </TableCell>
                      <TableCell className="tabular-nums font-medium">
                        {slot.start_time} – {slot.end_time} ({slot.duration_minutes}p)
                      </TableCell>
                      <TableCell>
                        {st ? `${st.full_name} (${st.student_code})` : "Chung"}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            slot.delivery_mode === "online"
                              ? "default"
                              : "secondary"
                          }
                        >
                          {slot.delivery_mode === "online"
                            ? "Online"
                            : "Offline"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {slot.notes ?? "—"}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            aria-label="Sửa khung lịch"
                            onClick={() => startEditSlot(slot)}
                            className="cursor-pointer text-muted-foreground hover:text-primary"
                          >
                            <Pencil className="size-4" aria-hidden="true" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            aria-label="Xóa khung lịch"
                            disabled={isPending}
                            onClick={() => handleDeleteSlot(slot.id)}
                            className="cursor-pointer text-muted-foreground hover:text-destructive"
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
      </CardContent>
    </Card>
  );
}
