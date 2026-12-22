"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CalendarPlus, Plus } from "lucide-react";
import { createSessionAction } from "@/app/actions/sessions";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getTodayIsoDateVN } from "@/lib/date-utils";

export function CreateSessionButton({
  studentId,
  subjectIds,
  label = "+ Tạo buổi học",
  variant = "default",
}: {
  studentId: string;
  subjectIds: string[];
  label?: string;
  variant?: "default" | "outline";
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [sessionDate, setSessionDate] = useState(() => getTodayIsoDateVN());
  const [sessionType, setSessionType] = useState<"regular" | "intake" | "review">(
    "regular"
  );
  const [deliveryMode, setDeliveryMode] = useState<"offline" | "online">(
    "offline"
  );
  const [startTime, setStartTime] = useState("13:00");
  const [durationMinutes, setDurationMinutes] = useState(120);
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    startTransition(async () => {
      const result = await createSessionAction({
        studentId,
        sessionType,
        sessionDate,
        startTime: startTime.trim() || undefined,
        durationMinutes,
        deliveryMode,
        subjectIds,
      });

      if (!result.ok || !result.sessionId) {
        setError(result.error ?? "Không tạo được buổi học.");
        return;
      }

      setOpen(false);
      router.push(`/students/${studentId}/sessions/${result.sessionId}`);
      router.refresh();
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button
            type="button"
            variant={variant}
            disabled={subjectIds.length === 0}
            className="min-h-11 cursor-pointer"
          />
        }
      >
        <Plus data-icon="inline-start" aria-hidden="true" />
        {label}
      </DialogTrigger>

      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CalendarPlus className="size-4 text-primary" aria-hidden="true" />
            Tạo buổi học &amp; ghi chú mới
          </DialogTitle>
          <DialogDescription>
            Chọn ngày bất kỳ (quá khứ, hôm nay hoặc sắp tới). Hệ thống tự suy ra
            số buổi, Phase và Tuần, sau đó mở thẳng trang ghi chú chung 4 kỹ
            năng (Nghe · Nói · Đọc · Viết).
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={`create-session-date-${studentId}`}>
                Ngày buổi học
              </Label>
              <Input
                id={`create-session-date-${studentId}`}
                type="date"
                value={sessionDate}
                onChange={(e) => setSessionDate(e.target.value)}
                required
                className="h-11"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor={`create-session-time-${studentId}`}>
                Giờ bắt đầu (tùy chọn)
              </Label>
              <Input
                id={`create-session-time-${studentId}`}
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="h-11"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={`create-session-type-${studentId}`}>Loại buổi</Label>
              <select
                id={`create-session-type-${studentId}`}
                value={sessionType}
                onChange={(e) =>
                  setSessionType(
                    e.target.value as "regular" | "intake" | "review"
                  )
                }
                className="h-11 rounded-lg border border-input bg-card px-2.5 text-sm text-foreground"
              >
                <option value="regular">Buổi thường</option>
                <option value="intake">Buổi 1 (Đầu vào)</option>
                <option value="review">Ôn tập / Kiểm tra</option>
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor={`create-session-mode-${studentId}`}>
                Hình thức
              </Label>
              <select
                id={`create-session-mode-${studentId}`}
                value={deliveryMode}
                onChange={(e) =>
                  setDeliveryMode(e.target.value as "offline" | "online")
                }
                className="h-11 rounded-lg border border-input bg-card px-2.5 text-sm text-foreground"
              >
                <option value="offline">Offline</option>
                <option value="online">Online</option>
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor={`create-session-duration-${studentId}`}>
                Thời lượng (phút)
              </Label>
              <Input
                id={`create-session-duration-${studentId}`}
                type="number"
                inputMode="numeric"
                min={15}
                max={300}
                step={15}
                value={durationMinutes}
                onChange={(e) =>
                  setDurationMinutes(Math.max(15, Number(e.target.value) || 120))
                }
                className="h-11 tabular-nums"
              />
            </div>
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
              disabled={isPending || !sessionDate}
              className="min-h-11 cursor-pointer"
            >
              <Plus data-icon="inline-start" aria-hidden="true" />
              {isPending ? "Đang tạo buổi…" : "Tạo & mở ghi chú"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
