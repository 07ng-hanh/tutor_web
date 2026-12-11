import { shiftIsoDate } from "@/lib/date-utils";

const VN_WEEKDAY_LABELS = [
  "Thứ 2",
  "Thứ 3",
  "Thứ 4",
  "Thứ 5",
  "Thứ 6",
  "Thứ 7",
  "Chủ nhật",
] as const;

export interface WeekDayInfo {
  iso: string;
  dayLabel: string;
  shortDate: string;
}

export function getWeekStartIso(anchorIso: string): string {
  const baseMs = Date.parse(`${anchorIso}T00:00:00Z`);
  if (Number.isNaN(baseMs)) return anchorIso;
  const date = new Date(baseMs);
  const utcDay = date.getUTCDay(); // 0 = Sun, 1 = Mon, ...
  const diffToMonday = utcDay === 0 ? -6 : 1 - utcDay;
  return shiftIsoDate(anchorIso, diffToMonday);
}

export function getWeekDays(weekStartIso: string): WeekDayInfo[] {
  return Array.from({ length: 7 }, (_, idx) => {
    const iso = shiftIsoDate(weekStartIso, idx);
    const shortDate = `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
    return {
      iso,
      dayLabel: VN_WEEKDAY_LABELS[idx] ?? "Ngày",
      shortDate,
    };
  });
}

export function getSessionStartMsVN(
  sessionDate: string,
  startTime: string | null
): number | null {
  if (!startTime || !/^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(startTime)) {
    return null;
  }
  const ms = Date.parse(`${sessionDate}T${startTime}:00+07:00`);
  return Number.isNaN(ms) ? null : ms;
}

export function getMinutesUntilSessionVN(
  sessionDate: string,
  startTime: string | null,
  nowMs: number = Date.now()
): number | null {
  const startMs = getSessionStartMsVN(sessionDate, startTime);
  if (startMs === null) return null;
  return Math.round((startMs - nowMs) / 60000);
}

export function isWithinOneHourReminder(
  sessionDate: string,
  startTime: string | null,
  nowMs: number = Date.now()
): boolean {
  const minutes = getMinutesUntilSessionVN(sessionDate, startTime, nowMs);
  if (minutes === null) return false;
  return minutes >= -15 && minutes <= 60;
}

function formatIcsUtcStamp(ms: number): string {
  return new Date(ms).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");
}

export function buildSessionIcsContent({
  sessionId,
  sessionDate,
  startTime,
  durationMinutes,
  studentCode,
  studentName,
  subjectCodes,
  deliveryMode,
  meetingUrl,
}: {
  sessionId: string;
  sessionDate: string;
  startTime: string | null;
  durationMinutes: number;
  studentCode: string;
  studentName: string;
  subjectCodes: string[];
  deliveryMode: "offline" | "online";
  meetingUrl: string | null;
}): string {
  const effectiveTime = startTime && startTime.length === 5 ? startTime : "19:00";
  const startMs =
    getSessionStartMsVN(sessionDate, effectiveTime) ??
    Date.parse(`${sessionDate}T19:00:00+07:00`);
  const endMs = startMs + durationMinutes * 60000;
  const nowStamp = formatIcsUtcStamp(Date.now());

  const subjectsText = subjectCodes.join(" + ") || "ESL";
  const summary = `[Dạy 1-1] ${studentName} (${studentCode}) - ${subjectsText}`;
  const location =
    deliveryMode === "online"
      ? meetingUrl || "Online"
      : "Dạy trực tiếp (Offline)";
  const description = [
    `Học sinh: ${studentName} (${studentCode})`,
    `Môn: ${subjectsText}`,
    `Hình thức: ${deliveryMode}`,
    meetingUrl ? `Link họp: ${meetingUrl}` : null,
  ]
    .filter((line): line is string => Boolean(line))
    .join("\n");

  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Hanh Tutor//Schedule 1-1//VI",
    "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    `UID:${sessionId}@hanh-tutor.vercel.app`,
    `DTSTAMP:${nowStamp}`,
    `DTSTART:${formatIcsUtcStamp(startMs)}`,
    `DTEND:${formatIcsUtcStamp(endMs)}`,
    `SUMMARY:${escapeIcsText(summary)}`,
    `LOCATION:${escapeIcsText(location)}`,
    `DESCRIPTION:${escapeIcsText(description)}`,
    "BEGIN:VALARM",
    "TRIGGER:-PT60M",
    "ACTION:DISPLAY",
    `DESCRIPTION:${escapeIcsText(`Nhắc lịch dạy sau 1 giờ: ${summary}`)}`,
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
}
