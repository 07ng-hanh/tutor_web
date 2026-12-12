"use server";

import { revalidatePath } from "next/cache";
import {
  derivePhaseFromDate,
  deriveWeekNumber,
  shiftIsoDate,
} from "@/lib/date-utils";
import {
  createScheduleSlotSchema,
  deleteScheduleSlotSchema,
  generateWeekFromSlotsSchema,
  updateScheduleSlotSchema,
} from "@/lib/schemas/schedule-slot";
import { requireOwnerForAction } from "@/lib/supabase/auth";
import type {
  PlanPhaseRow,
  PlanRow,
  SessionRow,
  StudentRow,
  SubjectRow,
  WeeklyScheduleSlotRow,
} from "@/lib/types/database";

function computeDurationMinutes(
  startTime: string,
  endTime: string,
  fallback: number
): number {
  const [sh, sm] = startTime.split(":").map((v) => Number.parseInt(v, 10));
  const [eh, em] = endTime.split(":").map((v) => Number.parseInt(v, 10));
  if (
    sh === undefined ||
    sm === undefined ||
    eh === undefined ||
    em === undefined ||
    Number.isNaN(sh) ||
    Number.isNaN(sm) ||
    Number.isNaN(eh) ||
    Number.isNaN(em)
  ) {
    return fallback;
  }
  const diff = eh * 60 + em - (sh * 60 + sm);
  return diff >= 15 && diff <= 300 ? diff : fallback;
}

export async function createScheduleSlotAction(
  rawInput: unknown
): Promise<{ ok: boolean; error?: string }> {
  try {
    const parsed = createScheduleSlotSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Khung lịch cố định không hợp lệ.",
      };
    }

    const { supabase, userId } = await requireOwnerForAction();
    const input = parsed.data;
    const duration = computeDurationMinutes(
      input.startTime,
      input.endTime,
      input.durationMinutes
    );

    const { error } = await supabase.from("weekly_schedule_slots").insert({
      owner_id: userId,
      student_id: input.studentId,
      weekday: input.weekday,
      start_time: input.startTime,
      end_time: input.endTime,
      duration_minutes: duration,
      delivery_mode: input.deliveryMode,
      is_active: input.isActive,
      notes: input.notes || null,
    });

    if (error) {
      return { ok: false, error: `Không tạo được khung lịch: ${error.message}` };
    }

    revalidatePath("/schedule");
    revalidatePath("/students");
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Lỗi tạo khung lịch tuần.",
    };
  }
}

export async function updateScheduleSlotAction(
  rawInput: unknown
): Promise<{ ok: boolean; error?: string }> {
  try {
    const parsed = updateScheduleSlotSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Dữ liệu cập nhật khung lịch không hợp lệ.",
      };
    }

    const { supabase, userId } = await requireOwnerForAction();
    const input = parsed.data;
    const duration = computeDurationMinutes(
      input.startTime,
      input.endTime,
      input.durationMinutes
    );

    const { error } = await supabase
      .from("weekly_schedule_slots")
      .update({
        student_id: input.studentId,
        weekday: input.weekday,
        start_time: input.startTime,
        end_time: input.endTime,
        duration_minutes: duration,
        delivery_mode: input.deliveryMode,
        is_active: input.isActive,
        notes: input.notes || null,
      })
      .eq("id", input.slotId)
      .eq("owner_id", userId);

    if (error) {
      return {
        ok: false,
        error: `Không cập nhật được khung lịch: ${error.message}`,
      };
    }

    revalidatePath("/schedule");
    revalidatePath("/students");
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Lỗi cập nhật khung lịch.",
    };
  }
}

export async function deleteScheduleSlotAction(
  rawInput: unknown
): Promise<{ ok: boolean; error?: string }> {
  try {
    const parsed = deleteScheduleSlotSchema.safeParse(rawInput);
    if (!parsed.success) {
      return { ok: false, error: "Mã khung lịch không hợp lệ." };
    }

    const { supabase, userId } = await requireOwnerForAction();
    const { error } = await supabase
      .from("weekly_schedule_slots")
      .delete()
      .eq("id", parsed.data.slotId)
      .eq("owner_id", userId);

    if (error) {
      return { ok: false, error: `Không xóa được khung lịch: ${error.message}` };
    }

    revalidatePath("/schedule");
    revalidatePath("/students");
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Lỗi xóa khung lịch.",
    };
  }
}

export async function seedDefaultScheduleSlotsAction(
  studentId: string | null
): Promise<{ ok: boolean; error?: string }> {
  try {
    const { supabase, userId } = await requireOwnerForAction();
    const defaults = [
      { weekday: 1, start_time: "13:00", end_time: "15:00", notes: "Lịch cố định thứ 2 (4 buổi/tuần)" },
      { weekday: 2, start_time: "13:00", end_time: "15:00", notes: "Lịch cố định thứ 3 (4 buổi/tuần)" },
      { weekday: 3, start_time: "13:00", end_time: "15:00", notes: "Lịch cố định thứ 4 (4 buổi/tuần)" },
      { weekday: 5, start_time: "15:00", end_time: "17:00", notes: "Lịch cố định thứ 6 (4 buổi/tuần)" },
    ];

    const { error } = await supabase.from("weekly_schedule_slots").insert(
      defaults.map((item) => ({
        owner_id: userId,
        student_id: studentId,
        weekday: item.weekday,
        start_time: item.start_time,
        end_time: item.end_time,
        duration_minutes: 120,
        delivery_mode: "offline" as const,
        is_active: true,
        notes: item.notes,
      }))
    );

    if (error) {
      return { ok: false, error: `Không khôi phục được lịch mẫu: ${error.message}` };
    }

    revalidatePath("/schedule");
    revalidatePath("/students");
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Lỗi tạo lịch 4 buổi mặc định.",
    };
  }
}

export async function generateWeekSessionsFromSlotsAction(
  rawInput: unknown
): Promise<{
  ok: boolean;
  createdCount?: number;
  skippedCount?: number;
  error?: string;
}> {
  try {
    const parsed = generateWeekFromSlotsSchema.safeParse(rawInput);
    if (!parsed.success) {
      return { ok: false, error: "Tuần cần tạo buổi không hợp lệ." };
    }

    const { supabase, userId } = await requireOwnerForAction();
    const { weekStartIso, slotId } = parsed.data;
    const weekEndIso = shiftIsoDate(weekStartIso, 6);

    const [
      { data: slotsData },
      { data: studentsData },
      { data: subjectsData },
      { data: plansData },
      { data: phasesData },
      { data: existingSessionsData },
    ] = await Promise.all([
      supabase
        .from("weekly_schedule_slots")
        .select("*")
        .eq("owner_id", userId)
        .eq("is_active", true)
        .order("weekday", { ascending: true })
        .order("start_time", { ascending: true }),
      supabase.from("students").select("*").eq("owner_id", userId),
      supabase.from("subjects").select("*").eq("owner_id", userId),
      supabase.from("plans").select("*").eq("owner_id", userId),
      supabase.from("plan_phases").select("*").eq("owner_id", userId),
      supabase
        .from("sessions")
        .select("id, student_id, session_number, session_date, start_time, status")
        .eq("owner_id", userId),
    ]);

    const allSlots = (slotsData ?? []) as WeeklyScheduleSlotRow[];
    const targetSlots = slotId
      ? allSlots.filter((s) => s.id === slotId)
      : allSlots;

    if (targetSlots.length === 0) {
      return {
        ok: false,
        error: "Không có khung lịch cố định nào đang bật để tạo buổi.",
      };
    }

    const studentRows = (studentsData ?? []) as StudentRow[];
    const subjectRows = (subjectsData ?? []) as SubjectRow[];
    const planRows = (plansData ?? []) as PlanRow[];
    const phaseRows = (phasesData ?? []) as PlanPhaseRow[];
    const sessionRows = (existingSessionsData ?? []) as Array<
      Pick<
        SessionRow,
        "id" | "student_id" | "session_number" | "session_date" | "start_time" | "status"
      >
    >;

    const studentMap = new Map(studentRows.map((s) => [s.id, s]));
    const fallbackStudent = studentRows[0];

    const maxNumberByStudent = new Map<string, number>();
    for (const sess of sessionRows) {
      const prev = maxNumberByStudent.get(sess.student_id) ?? 0;
      if (sess.session_number > prev) {
        maxNumberByStudent.set(sess.student_id, sess.session_number);
      }
    }

    let createdCount = 0;
    let skippedCount = 0;

    for (const slot of targetSlots) {
      const targetStudent =
        (slot.student_id ? studentMap.get(slot.student_id) : undefined) ??
        fallbackStudent;
      if (!targetStudent) {
        skippedCount += 1;
        continue;
      }

      const targetDate = shiftIsoDate(weekStartIso, slot.weekday - 1);
      if (targetDate < weekStartIso || targetDate > weekEndIso) {
        skippedCount += 1;
        continue;
      }

      const alreadyExists = sessionRows.some(
        (s) =>
          s.student_id === targetStudent.id &&
          s.session_date === targetDate &&
          s.status !== "cancelled" &&
          (s.start_time === slot.start_time || s.start_time === null)
      );
      if (alreadyExists) {
        skippedCount += 1;
        continue;
      }

      const studentSubjects = subjectRows.filter(
        (sub) => sub.student_id === targetStudent.id && sub.status === "active"
      );
      const firstSub = studentSubjects[0];
      const plan = firstSub
        ? planRows.find((p) => p.subject_id === firstSub.id)
        : undefined;
      const phases = plan
        ? phaseRows.filter((ph) => ph.plan_id === plan.id)
        : [];
      const phaseNumber =
        phases.length > 0
          ? derivePhaseFromDate(targetDate, phases).phaseNumber
          : null;
      const weekNumber = deriveWeekNumber(targetDate, targetStudent.start_date);
      const nextNum = (maxNumberByStudent.get(targetStudent.id) ?? 0) + 1;
      maxNumberByStudent.set(targetStudent.id, nextNum);

      const { data: createdSession, error: insertErr } = await supabase
        .from("sessions")
        .insert({
          owner_id: userId,
          student_id: targetStudent.id,
          session_number: nextNum,
          session_type: "regular",
          session_date: targetDate,
          start_time: slot.start_time,
          phase_number: phaseNumber,
          week_number: weekNumber,
          duration_minutes: slot.duration_minutes,
          delivery_mode: slot.delivery_mode,
          status: "scheduled",
        })
        .select("id")
        .single();

      if (insertErr || !createdSession) {
        return {
          ok: false,
          error: `Lỗi khi tạo buổi ngày ${targetDate}: ${insertErr?.message ?? ""}`,
        };
      }

      if (studentSubjects.length > 0) {
        await supabase.from("session_subjects").insert(
          studentSubjects.map((sub) => ({
            session_id: createdSession.id,
            subject_id: sub.id,
            owner_id: userId,
          }))
        );
      }

      sessionRows.push({
        id: createdSession.id,
        student_id: targetStudent.id,
        session_number: nextNum,
        session_date: targetDate,
        start_time: slot.start_time,
        status: "scheduled",
      });
      createdCount += 1;
    }

    revalidatePath("/");
    revalidatePath("/schedule");
    revalidatePath("/students");
    return { ok: true, createdCount, skippedCount };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error ? err.message : "Lỗi tạo buổi học từ lịch cố định.",
    };
  }
}
