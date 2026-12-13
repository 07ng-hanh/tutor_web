"use server";

import { revalidatePath } from "next/cache";
import {
  createTuitionPaymentSchema,
  deleteTuitionPaymentSchema,
  updateStudentTuitionSchema,
  updateTuitionPaymentStatusSchema,
} from "@/lib/schemas/stage5";
import { requireOwnerForAction } from "@/lib/supabase/auth";

export async function updateStudentTuitionRateAction(
  rawInput: unknown
): Promise<{ ok: boolean; error?: string }> {
  try {
    const parsed = updateStudentTuitionSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Đơn giá học phí không hợp lệ.",
      };
    }

    const { supabase, userId } = await requireOwnerForAction();
    const { studentId, tuitionRateVnd, tuitionBillingNote } = parsed.data;

    const { error } = await supabase
      .from("students")
      .update({
        tuition_rate_vnd: tuitionRateVnd,
        tuition_billing_note: tuitionBillingNote || null,
      })
      .eq("id", studentId)
      .eq("owner_id", userId);

    if (error) {
      return {
        ok: false,
        error: `Không lưu được đơn giá học phí: ${error.message}`,
      };
    }

    revalidatePath(`/students/${studentId}`);
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Lỗi cập nhật đơn giá học phí.",
    };
  }
}

export async function createTuitionPaymentAction(
  rawInput: unknown
): Promise<{ ok: boolean; error?: string }> {
  try {
    const parsed = createTuitionPaymentSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        ok: false,
        error:
          parsed.error.issues[0]?.message ?? "Thông tin đợt thu học phí không hợp lệ.",
      };
    }

    const { supabase, userId } = await requireOwnerForAction();
    const input = parsed.data;

    const { error } = await supabase.from("tuition_payments").insert({
      owner_id: userId,
      student_id: input.studentId,
      period_label: input.periodLabel,
      sessions_count: input.sessionsCount,
      amount_vnd: input.amountVnd,
      status: input.status,
      paid_date: input.paidDate || null,
      note: input.note || null,
    });

    if (error) {
      return {
        ok: false,
        error: `Không ghi nhận được đợt thu học phí: ${error.message}`,
      };
    }

    revalidatePath(`/students/${input.studentId}`);
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Lỗi tạo bản ghi học phí.",
    };
  }
}

export async function updateTuitionPaymentStatusAction(
  rawInput: unknown
): Promise<{ ok: boolean; error?: string }> {
  try {
    const parsed = updateTuitionPaymentStatusSchema.safeParse(rawInput);
    if (!parsed.success) {
      return { ok: false, error: "Trạng thái học phí không hợp lệ." };
    }

    const { supabase, userId } = await requireOwnerForAction();
    const { paymentId, studentId, status } = parsed.data;

    const { error } = await supabase
      .from("tuition_payments")
      .update({ status })
      .eq("id", paymentId)
      .eq("student_id", studentId)
      .eq("owner_id", userId);

    if (error) {
      return {
        ok: false,
        error: `Không cập nhật được trạng thái học phí: ${error.message}`,
      };
    }

    revalidatePath(`/students/${studentId}`);
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Lỗi đổi trạng thái thu phí.",
    };
  }
}

export async function deleteTuitionPaymentAction(
  rawInput: unknown
): Promise<{ ok: boolean; error?: string }> {
  try {
    const parsed = deleteTuitionPaymentSchema.safeParse(rawInput);
    if (!parsed.success) {
      return { ok: false, error: "Thông tin đợt thu cần xóa không hợp lệ." };
    }

    const { supabase, userId } = await requireOwnerForAction();
    const { paymentId, studentId } = parsed.data;

    const { error } = await supabase
      .from("tuition_payments")
      .delete()
      .eq("id", paymentId)
      .eq("student_id", studentId)
      .eq("owner_id", userId);

    if (error) {
      return { ok: false, error: `Không xóa được đợt thu: ${error.message}` };
    }

    revalidatePath(`/students/${studentId}`);
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Lỗi xóa bản ghi học phí.",
    };
  }
}
