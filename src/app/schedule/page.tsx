import { Suspense } from "react";
import { AppShell } from "@/components/app-shell";
import { RecurringSlotsCard } from "@/components/schedule/recurring-slots-card";
import { ScheduleSessionDialog } from "@/components/schedule/schedule-session-dialog";
import { UpcomingSessionReminder } from "@/components/schedule/upcoming-session-reminder";
import { WeeklyScheduleBoard } from "@/components/schedule/weekly-schedule-board";
import { Card, CardContent } from "@/components/ui/card";
import { getTodayIsoDateVN } from "@/lib/date-utils";
import { fetchWeeklyScheduleData } from "@/lib/queries/phase2-data";
import { getWeekStartIso } from "@/lib/schedule-utils";
import { requireOwner } from "@/lib/supabase/auth";

async function ScheduleContent({
  searchParams,
}: {
  searchParams: Promise<{ week?: string }>;
}) {
  const { week } = await searchParams;
  const { supabase, userId, email } = await requireOwner();
  const todayIso = getTodayIsoDateVN();
  const anchorIso =
    week && /^\d{4}-\d{2}-\d{2}$/.test(week) ? week : todayIso;
  const weekStartIso = getWeekStartIso(anchorIso);

  const {
    weekSessions,
    upcomingSessions,
    scheduleSlots,
    students,
    subjects,
  } = await fetchWeeklyScheduleData(supabase, userId, weekStartIso);

  return (
    <AppShell
      ownerEmail={email}
      activeNav="schedule"
      primaryStudentId={students[0]?.id}
    >
      <div className="flex flex-col gap-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-col gap-1">
            <h1 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
              Lịch học theo tuần
            </h1>
            <p className="text-sm text-muted-foreground">
              Theo dõi buổi Online / Offline, gắn link họp, xuất lịch nhắc trước
              1 giờ và mở nhanh chế độ dạy 120 phút.
            </p>
          </div>

          {students.length > 0 ? (
            <ScheduleSessionDialog
              mode="create"
              students={students}
              subjects={subjects}
            />
          ) : null}
        </div>

        <UpcomingSessionReminder sessions={upcomingSessions} />

        {students.length === 0 ? (
          <Card>
            <CardContent className="py-8 text-center text-sm text-muted-foreground">
              Hãy thêm học sinh ở Trang chủ trước khi lên lịch buổi học.
            </CardContent>
          </Card>
        ) : (
          <>
            <WeeklyScheduleBoard
              weekStartIso={weekStartIso}
              todayIso={todayIso}
              weekSessions={weekSessions}
              scheduleSlots={scheduleSlots}
              students={students}
              subjects={subjects}
            />
            <RecurringSlotsCard
              weekStartIso={weekStartIso}
              slots={scheduleSlots}
              students={students}
            />
          </>
        )}
      </div>
    </AppShell>
  );
}

export default function SchedulePage({
  searchParams,
}: {
  searchParams: Promise<{ week?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto w-full max-w-6xl px-4 py-8 text-sm text-muted-foreground">
          Đang tải lịch học theo tuần…
        </div>
      }
    >
      <ScheduleContent searchParams={searchParams} />
    </Suspense>
  );
}
