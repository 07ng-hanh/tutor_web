"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Bell, BellRing, Clock, Play, Video } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatIsoDateVN } from "@/lib/date-utils";
import type { UpcomingSessionItem } from "@/lib/queries/tutor-data";
import {
  getMinutesUntilSessionVN,
  isWithinOneHourReminder,
} from "@/lib/schedule-utils";

export function UpcomingSessionReminder({
  sessions,
}: {
  sessions: UpcomingSessionItem[];
}) {
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [notifPermission, setNotifPermission] = useState<string>(() =>
    typeof Notification !== "undefined" ? Notification.permission : "unsupported"
  );
  const notifiedIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 30000);
    return () => window.clearInterval(id);
  }, []);

  const urgentSessions = sessions.filter((s) =>
    isWithinOneHourReminder(s.sessionDate, s.startTime, nowMs)
  );

  useEffect(() => {
    if (notifPermission !== "granted" || typeof Notification === "undefined") {
      return;
    }
    for (const s of urgentSessions) {
      if (notifiedIdsRef.current.has(s.sessionId)) continue;
      notifiedIdsRef.current.add(s.sessionId);
      const mins = getMinutesUntilSessionVN(s.sessionDate, s.startTime, nowMs);
      new Notification(`Sắp tới giờ dạy: ${s.studentName} (${s.studentCode})`, {
        body: `${s.startTime ?? ""} · ${
          mins !== null && mins > 0 ? `Còn ${mins} phút` : "Đang tới giờ học"
        } · ${s.deliveryMode === "online" ? "Online" : "Offline"}`,
      });
    }
  }, [urgentSessions, notifPermission, nowMs]);

  async function handleEnableNotif() {
    if (typeof Notification === "undefined") return;
    const perm = await Notification.requestPermission();
    setNotifPermission(perm);
  }

  if (sessions.length === 0) return null;

  const displayList =
    urgentSessions.length > 0 ? urgentSessions : sessions.slice(0, 2);

  return (
    <Alert
      className={
        urgentSessions.length > 0
          ? "border-amber-500/60 bg-amber-50/70 dark:bg-amber-950/20"
          : "border-primary/30 bg-card"
      }
    >
      {urgentSessions.length > 0 ? (
        <BellRing className="text-amber-600" aria-hidden="true" />
      ) : (
        <Clock className="text-primary" aria-hidden="true" />
      )}
      <AlertTitle className="flex flex-wrap items-center justify-between gap-2">
        <span>
          {urgentSessions.length > 0
            ? `Nhắc lịch trước 1 giờ: có ${urgentSessions.length} buổi sắp diễn ra`
            : `Buổi học sắp tới (${sessions.length})`}
        </span>
        {notifPermission === "default" ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleEnableNotif}
            className="min-h-8 cursor-pointer text-xs"
          >
            <Bell data-icon="inline-start" aria-hidden="true" />
            Bật thông báo trước 1 giờ
          </Button>
        ) : null}
      </AlertTitle>
      <AlertDescription className="mt-1.5 flex flex-col gap-2">
        {displayList.map((item) => {
          const mins = getMinutesUntilSessionVN(
            item.sessionDate,
            item.startTime,
            nowMs
          );
          const timeBadge =
            mins !== null && mins >= -15 && mins <= 60
              ? mins <= 0
                ? "Đang tới giờ học"
                : `Còn ${mins} phút`
              : `${formatIsoDateVN(item.sessionDate)}${item.startTime ? ` · ${item.startTime}` : ""}`;

          return (
            <div
              key={item.sessionId}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-background/80 px-3 py-2"
            >
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="font-semibold text-foreground">
                  {item.studentName} ({item.studentCode})
                </span>
                <Badge variant="outline" translate="no">
                  {item.subjectCodes.join(" + ") || "ESL"}
                </Badge>
                <Badge
                  variant={
                    item.deliveryMode === "online" ? "default" : "secondary"
                  }
                >
                  {item.deliveryMode === "online" ? "Online" : "Offline"}
                </Badge>
                <span className="tabular-nums font-medium text-primary">
                  {timeBadge}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {item.deliveryMode === "online" && item.meetingUrl ? (
                  <a
                    href={item.meetingUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 text-xs font-medium text-foreground hover:bg-muted"
                  >
                    <Video className="size-3.5 text-primary" aria-hidden="true" />
                    Mở link họp
                  </a>
                ) : null}
                <Link
                  href={`/students/${item.studentId}/sessions/${item.sessionId}/live`}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-primary px-2.5 text-xs font-medium text-primary-foreground hover:bg-primary/90"
                >
                  <Play className="size-3.5" aria-hidden="true" />
                  Chế độ buổi 120p
                </Link>
              </div>
            </div>
          );
        })}
      </AlertDescription>
    </Alert>
  );
}
