"use server";

import { revalidatePath } from "next/cache";
import { generateErrorDrillWithAi } from "@/lib/ai/stage5-ai";
import { getTodayIsoDateVN, shiftIsoDate } from "@/lib/date-utils";
import {
  b1PrelimMetricsSchema,
  eslMetricsSchema,
} from "@/lib/schemas/assessment";
import {
  createErrorItemSchema,
  deleteErrorItemSchema,
  generateErrorDrillInputSchema,
  incrementErrorSchema,
  updateErrorItemStatusSchema,
  type ErrorDrillOutput,
} from "@/lib/schemas/stage5";
import { requireOwnerForAction } from "@/lib/supabase/auth";
import type {
  AssessmentRow,
  ErrorItemCategory,
  ErrorItemRow,
} from "@/lib/types/database";

export async function createErrorItemAction(rawInput: unknown): Promise<{
  ok: boolean;
  merged?: boolean;
  error?: string;
}> {
  try {
    const parsed = createErrorItemSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Dữ liệu lỗi lặp không hợp lệ.",
      };
    }

    const { supabase, userId } = await requireOwnerForAction();
    const input = parsed.data;
    const todayIso = getTodayIsoDateVN();

    const { data: existingList } = await supabase
      .from("error_items")
      .select("id, error_pattern, occurrence_count, student_quote, correction, notes")
      .eq("student_id", input.studentId)
      .eq("category", input.category)
      .eq("owner_id", userId);

    const normalized = input.errorPattern.toLowerCase();
    const duplicate = (existingList ?? []).find(
      (row) => row.error_pattern.trim().toLowerCase() === normalized
    );

    if (duplicate) {
      const { error } = await supabase
        .from("error_items")
        .update({
          occurrence_count: duplicate.occurrence_count + 1,
          last_seen_date: todayIso,
          status: "active",
          student_quote: input.studentQuote || duplicate.student_quote,
          correction: input.correction || duplicate.correction,
          notes: input.notes || duplicate.notes,
        })
        .eq("id", duplicate.id)
        .eq("owner_id", userId);

      if (error) {
        return { ok: false, error: `Không cộng dồn được lỗi lặp: ${error.message}` };
      }

      revalidatePath(`/students/${input.studentId}`);
      return { ok: true, merged: true };
    }

    const { error } = await supabase.from("error_items").insert({
      owner_id: userId,
      student_id: input.studentId,
      subject_id: input.subjectId ?? null,
      session_id: input.sessionId ?? null,
      category: input.category,
      error_pattern: input.errorPattern,
      student_quote: input.studentQuote || null,
      correction: input.correction || null,
      occurrence_count: 1,
      status: "active",
      last_seen_date: todayIso,
      notes: input.notes || null,
    });

    if (error) {
      return { ok: false, error: `Không lưu được lỗi lặp: ${error.message}` };
    }

    revalidatePath(`/students/${input.studentId}`);
    return { ok: true, merged: false };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Lỗi thêm mục lỗi lặp.",
    };
  }
}

export async function incrementErrorOccurrenceAction(
  rawInput: unknown
): Promise<{ ok: boolean; error?: string }> {
  try {
    const parsed = incrementErrorSchema.safeParse(rawInput);
    if (!parsed.success) {
      return { ok: false, error: "Thông tin cập nhật số lần lặp không hợp lệ." };
    }

    const { supabase, userId } = await requireOwnerForAction();
    const { errorId, studentId, delta } = parsed.data;

    const { data: item } = await supabase
      .from("error_items")
      .select("id, occurrence_count")
      .eq("id", errorId)
      .eq("student_id", studentId)
      .eq("owner_id", userId)
      .maybeSingle();

    if (!item) {
      return { ok: false, error: "Không tìm thấy mục lỗi." };
    }

    const nextCount = Math.max(1, item.occurrence_count + delta);
    const { error } = await supabase
      .from("error_items")
      .update({
        occurrence_count: nextCount,
        last_seen_date: getTodayIsoDateVN(),
      })
      .eq("id", errorId)
      .eq("owner_id", userId);

    if (error) {
      return { ok: false, error: `Không cập nhật được số lần lặp: ${error.message}` };
    }

    revalidatePath(`/students/${studentId}`);
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Lỗi cập nhật số lần lặp.",
    };
  }
}

export async function updateErrorItemStatusAction(
  rawInput: unknown
): Promise<{ ok: boolean; error?: string }> {
  try {
    const parsed = updateErrorItemStatusSchema.safeParse(rawInput);
    if (!parsed.success) {
      return { ok: false, error: "Trạng thái lỗi không hợp lệ." };
    }

    const { supabase, userId } = await requireOwnerForAction();
    const { errorId, studentId, status } = parsed.data;

    const { error } = await supabase
      .from("error_items")
      .update({ status })
      .eq("id", errorId)
      .eq("student_id", studentId)
      .eq("owner_id", userId);

    if (error) {
      return { ok: false, error: `Không đổi được trạng thái lỗi: ${error.message}` };
    }

    revalidatePath(`/students/${studentId}`);
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Lỗi đổi trạng thái lỗi.",
    };
  }
}

export async function deleteErrorItemAction(
  rawInput: unknown
): Promise<{ ok: boolean; error?: string }> {
  try {
    const parsed = deleteErrorItemSchema.safeParse(rawInput);
    if (!parsed.success) {
      return { ok: false, error: "Thông tin lỗi cần xóa không hợp lệ." };
    }

    const { supabase, userId } = await requireOwnerForAction();
    const { errorId, studentId } = parsed.data;

    const { error } = await supabase
      .from("error_items")
      .delete()
      .eq("id", errorId)
      .eq("student_id", studentId)
      .eq("owner_id", userId);

    if (error) {
      return { ok: false, error: `Không xóa được lỗi lặp: ${error.message}` };
    }

    revalidatePath(`/students/${studentId}`);
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Lỗi xóa mục lỗi lặp.",
    };
  }
}

/**
 * Quét các Assessment đã duyệt (Approved) để nạp các lỗi lặp (Grammar, Pronunciation,
 * Vocabulary yếu, dạng bài B1 Preliminary yếu) vào Ngân hàng lỗi mà không tạo trùng.
 */
export async function syncErrorsFromApprovedAssessmentsAction(
  studentId: string
): Promise<{ ok: boolean; added?: number; error?: string }> {
  try {
    const { supabase, userId } = await requireOwnerForAction();

    const [{ data: assessments }, { data: existingErrors }] = await Promise.all([
      supabase
        .from("assessments")
        .select("*")
        .eq("student_id", studentId)
        .eq("owner_id", userId)
        .eq("status", "approved")
        .order("created_at", { ascending: false }),
      supabase
        .from("error_items")
        .select("id, category, error_pattern")
        .eq("student_id", studentId)
        .eq("owner_id", userId),
    ]);

    const seenKeys = new Set(
      (existingErrors ?? []).map(
        (e) => `${e.category}::${e.error_pattern.trim().toLowerCase()}`
      )
    );

    const todayIso = getTodayIsoDateVN();
    const toInsert: Array<{
      owner_id: string;
      student_id: string;
      subject_id: string;
      session_id: string;
      assessment_id: string;
      category: ErrorItemCategory;
      error_pattern: string;
      occurrence_count: number;
      status: "active";
      last_seen_date: string;
    }> = [];

    function pushCandidate(
      assessment: AssessmentRow,
      category: ErrorItemCategory,
      rawPattern: string
    ) {
      const pattern = rawPattern.trim();
      if (pattern.length < 2) return;
      const key = `${category}::${pattern.toLowerCase()}`;
      if (seenKeys.has(key)) return;
      seenKeys.add(key);
      toInsert.push({
        owner_id: userId,
        student_id: studentId,
        subject_id: assessment.subject_id,
        session_id: assessment.session_id,
        assessment_id: assessment.id,
        category,
        error_pattern: pattern.slice(0, 300),
        occurrence_count: 1,
        status: "active",
        last_seen_date: todayIso,
      });
    }

    for (const assessment of (assessments ?? []) as AssessmentRow[]) {
      const eslParsed = eslMetricsSchema.safeParse(assessment.metrics);
      if (eslParsed.success) {
        for (const p of eslParsed.data.grammar.repeatedErrors) {
          pushCandidate(assessment, "grammar", p);
        }
        for (const p of eslParsed.data.grammar.wrongStructures) {
          pushCandidate(assessment, "grammar", p);
        }
        if (eslParsed.data.pronunciation.finalSounds.trim().length >= 2) {
          pushCandidate(
            assessment,
            "pronunciation",
            `Âm cuối: ${eslParsed.data.pronunciation.finalSounds.trim()}`
          );
        }
        if (eslParsed.data.pronunciation.wordStress.trim().length >= 2) {
          pushCandidate(
            assessment,
            "pronunciation",
            `Trọng âm: ${eslParsed.data.pronunciation.wordStress.trim()}`
          );
        }
        for (const p of eslParsed.data.pronunciation.difficultSounds) {
          pushCandidate(assessment, "pronunciation", `Âm khó: ${p}`);
        }
        for (const p of eslParsed.data.vocabulary.weakGroups) {
          pushCandidate(assessment, "vocab", `Nhóm từ yếu: ${p}`);
        }
      }

      const b1Parsed = b1PrelimMetricsSchema.safeParse(assessment.metrics);
      if (b1Parsed.success) {
        for (const p of b1Parsed.data.questionTypes.weakTypes) {
          pushCandidate(assessment, "b1_prelim", p);
        }
      }
    }

    if (toInsert.length === 0) {
      return { ok: true, added: 0 };
    }

    const { error } = await supabase.from("error_items").insert(toInsert);
    if (error) {
      return { ok: false, error: `Không đồng bộ được lỗi lặp: ${error.message}` };
    }

    revalidatePath(`/students/${studentId}`);
    return { ok: true, added: toInsert.length };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Lỗi đồng bộ lỗi từ đánh giá.",
    };
  }
}

export async function generateErrorDrillAction(rawInput: unknown): Promise<{
  ok: boolean;
  drill?: ErrorDrillOutput;
  modelUsed?: string;
  error?: string;
}> {
  try {
    const parsed = generateErrorDrillInputSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Yêu cầu tạo bài luyện không hợp lệ.",
      };
    }

    const { supabase, userId } = await requireOwnerForAction();
    const { studentId, errorIds, exerciseCount } = parsed.data;

    const [{ data: student }, { data: errorRows }] = await Promise.all([
      supabase
        .from("students")
        .select("id, student_code, full_name, target_level")
        .eq("id", studentId)
        .eq("owner_id", userId)
        .maybeSingle(),
      supabase
        .from("error_items")
        .select("*")
        .eq("student_id", studentId)
        .eq("owner_id", userId)
        .in("id", errorIds),
    ]);

    if (!student || !errorRows || errorRows.length === 0) {
      return { ok: false, error: "Không tìm thấy học sinh hoặc lỗi lặp đã chọn." };
    }

    const { drill, modelUsed } = await generateErrorDrillWithAi({
      studentCode: student.student_code,
      studentName: student.full_name,
      targetLevel: student.target_level,
      errors: errorRows as ErrorItemRow[],
      exerciseCount,
    });

    return { ok: true, drill, modelUsed };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Lỗi gọi Gemini sinh bài luyện.",
    };
  }
}

export async function assignErrorDrillAsHomeworkAction(input: {
  studentId: string;
  title: string;
  description: string;
}): Promise<{ ok: boolean; error?: string }> {
  try {
    const { supabase, userId } = await requireOwnerForAction();
    const title = input.title.trim();
    if (title.length < 2) {
      return { ok: false, error: "Tiêu đề bài về nhà quá ngắn." };
    }

    const dueDate = shiftIsoDate(getTodayIsoDateVN(), 3);
    const { error } = await supabase.from("assignments").insert({
      owner_id: userId,
      student_id: input.studentId,
      subject_id: null,
      session_id: null,
      title: title.slice(0, 200),
      description: input.description.trim().slice(0, 2000) || null,
      due_date: dueDate,
      status: "assigned",
    });

    if (error) {
      return { ok: false, error: `Không giao được bài về nhà: ${error.message}` };
    }

    revalidatePath("/");
    revalidatePath(`/students/${input.studentId}`);
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Lỗi giao bài luyện làm BTVN.",
    };
  }
}
