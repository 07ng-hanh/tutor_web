import { z } from "zod";

const TIME_HH_MM_REGEX = /^([01][0-9]|2[0-3]):[0-5][0-9]$/;

export const createScheduleSlotSchema = z.object({
  studentId: z.string().uuid().nullable(),
  weekday: z.number().int().min(1).max(7),
  startTime: z.string().trim().regex(TIME_HH_MM_REGEX, "Giờ bắt đầu phải là HH:MM."),
  endTime: z.string().trim().regex(TIME_HH_MM_REGEX, "Giờ kết thúc phải là HH:MM."),
  durationMinutes: z.number().int().min(15).max(300).default(120),
  deliveryMode: z.enum(["offline", "online"]).default("offline"),
  isActive: z.boolean().default(true),
  notes: z.string().trim().max(300).optional(),
});

export const updateScheduleSlotSchema = createScheduleSlotSchema.extend({
  slotId: z.string().uuid(),
});

export const deleteScheduleSlotSchema = z.object({
  slotId: z.string().uuid(),
});

export const generateWeekFromSlotsSchema = z.object({
  weekStartIso: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  slotId: z.string().uuid().optional(),
});
