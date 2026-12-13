"use server";

import { revalidatePath } from "next/cache";
import { writeLineToSessionNote } from "@/lib/notes/session-note";
import {
  bulkVocabCardsSchema,
  createVocabCardSchema,
  reviewVocabCardSchema,
  saveVocabQuizNoteSchema,
} from "@/lib/schemas/vocab";
import { requireOwnerForAction } from "@/lib/supabase/auth";
import type { VocabCardRow } from "@/lib/types/database";
import { reviewVocabCardWithFsrs } from "@/lib/vocab/fsrs-engine";

export async function createVocabCardAction(rawInput: unknown): Promise<{
  ok: boolean;
  card?: VocabCardRow;
  error?: string;
}> {
  try {
    const parsed = createVocabCardSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Dữ liệu thẻ từ vựng không hợp lệ.",
      };
    }

    const { supabase, userId } = await requireOwnerForAction();
    const input = parsed.data;

    const { data, error } = await supabase
      .from("vocab_cards")
      .insert({
        owner_id: userId,
        student_id: input.studentId,
        subject_id: input.subjectId ?? null,
        session_id: input.sessionId ?? null,
        word: input.word,
        meaning_vi: input.meaningVi,
        part_of_speech: input.partOfSpeech || null,
        example_sentence: input.exampleSentence || null,
        topic: input.topic || null,
        cefr_level: input.cefrLevel || null,
      })
      .select("*")
      .single();

    if (error) {
      if (error.code === "23505") {
        return {
          ok: false,
          error: `Từ "${input.word}" đã tồn tại trong bộ thẻ của học sinh này.`,
        };
      }
      return { ok: false, error: `Không lưu được thẻ từ: ${error.message}` };
    }

    revalidatePath(`/students/${input.studentId}`);
    if (input.sessionId) {
      revalidatePath(`/students/${input.studentId}/sessions/${input.sessionId}/live`);
    }
    return { ok: true, card: data as VocabCardRow };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Lỗi thêm thẻ từ vựng.",
    };
  }
}

export async function bulkAddVocabCardsAction(rawInput: unknown): Promise<{
  ok: boolean;
  insertedCount?: number;
  skippedCount?: number;
  error?: string;
}> {
  try {
    const parsed = bulkVocabCardsSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Danh sách từ vựng không hợp lệ.",
      };
    }

    const { supabase, userId } = await requireOwnerForAction();
    const input = parsed.data;

    const { data: existingRows } = await supabase
      .from("vocab_cards")
      .select("word")
      .eq("student_id", input.studentId)
      .eq("owner_id", userId);

    const existingWords = new Set(
      (existingRows ?? []).map((r) => String(r.word).trim().toLowerCase())
    );

    const uniqueNewItems = [];
    let skippedCount = 0;

    for (const item of input.items) {
      const normalized = item.word.trim().toLowerCase();
      if (existingWords.has(normalized)) {
        skippedCount += 1;
        continue;
      }
      existingWords.add(normalized);
      uniqueNewItems.push({
        owner_id: userId,
        student_id: input.studentId,
        subject_id: input.subjectId ?? null,
        session_id: input.sessionId ?? null,
        word: item.word,
        meaning_vi: item.meaningVi,
        example_sentence: item.exampleSentence || null,
        cefr_level: item.cefrLevel || null,
      });
    }

    if (uniqueNewItems.length > 0) {
      const { error } = await supabase.from("vocab_cards").insert(uniqueNewItems);
      if (error) {
        return {
          ok: false,
          error: `Không lưu được danh sách từ mới: ${error.message}`,
        };
      }
    }

    revalidatePath(`/students/${input.studentId}`);
    if (input.sessionId) {
      revalidatePath(`/students/${input.studentId}/sessions/${input.sessionId}/live`);
    }
    return {
      ok: true,
      insertedCount: uniqueNewItems.length,
      skippedCount,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Lỗi thêm nhiều thẻ từ vựng.",
    };
  }
}

export async function reviewVocabCardAction(rawInput: unknown): Promise<{
  ok: boolean;
  nextIntervalLabel?: string;
  updatedCard?: VocabCardRow;
  error?: string;
}> {
  try {
    const parsed = reviewVocabCardSchema.safeParse(rawInput);
    if (!parsed.success) {
      return { ok: false, error: "Đánh giá thẻ FSRS không hợp lệ." };
    }

    const { supabase, userId } = await requireOwnerForAction();
    const { cardId, studentId, rating } = parsed.data;

    const { data: existing } = await supabase
      .from("vocab_cards")
      .select("*")
      .eq("id", cardId)
      .eq("student_id", studentId)
      .eq("owner_id", userId)
      .maybeSingle();

    if (!existing) {
      return { ok: false, error: "Không tìm thấy thẻ từ vựng." };
    }

    const { update, nextIntervalLabel } = reviewVocabCardWithFsrs(
      existing as VocabCardRow,
      rating,
      new Date()
    );

    const { data: updated, error } = await supabase
      .from("vocab_cards")
      .update(update)
      .eq("id", existing.id)
      .eq("owner_id", userId)
      .select("*")
      .single();

    if (error || !updated) {
      return {
        ok: false,
        error: `Không cập nhật được lịch ôn FSRS: ${error?.message ?? ""}`,
      };
    }

    revalidatePath(`/students/${studentId}`);
    return {
      ok: true,
      nextIntervalLabel,
      updatedCard: updated as VocabCardRow,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Lỗi cập nhật thẻ FSRS.",
    };
  }
}

export async function saveVocabQuizNoteAction(rawInput: unknown): Promise<{
  ok: boolean;
  error?: string;
}> {
  try {
    const parsed = saveVocabQuizNoteSchema.safeParse(rawInput);
    if (!parsed.success) {
      return { ok: false, error: "Kết quả quiz không hợp lệ." };
    }

    const { supabase, userId } = await requireOwnerForAction();
    const input = parsed.data;
    if (!input.sessionId) {
      return { ok: true };
    }

    const percent = Math.round((input.correctCount / input.totalQuestions) * 100);
    const weakText =
      input.weakWords.length > 0
        ? ` Từ cần ôn lại: ${input.weakWords.join(", ")}.`
        : " Nhớ tốt toàn bộ từ kiểm tra.";

    const quizTag = "[Quiz từ vựng FSRS 15 phút]";
    const written = await writeLineToSessionNote(supabase, {
      userId,
      sessionId: input.sessionId,
      studentId: input.studentId,
      line: `${quizTag}: Đạt ${input.correctCount}/${input.totalQuestions} câu (${percent}%).${weakText}`,
      replaceTag: quizTag,
    });

    if (!written.ok) {
      return { ok: false, error: written.error ?? "Không lưu được ghi chú quiz." };
    }

    revalidatePath(`/students/${input.studentId}/sessions/${input.sessionId}`);
    revalidatePath(
      `/students/${input.studentId}/sessions/${input.sessionId}/live`
    );
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Lỗi lưu kết quả quiz từ vựng.",
    };
  }
}

export async function deleteVocabCardAction(input: {
  cardId: string;
  studentId: string;
}): Promise<{ ok: boolean; error?: string }> {
  try {
    const { supabase, userId } = await requireOwnerForAction();
    const { error } = await supabase
      .from("vocab_cards")
      .delete()
      .eq("id", input.cardId)
      .eq("student_id", input.studentId)
      .eq("owner_id", userId);

    if (error) {
      return { ok: false, error: `Không xóa được thẻ từ: ${error.message}` };
    }

    revalidatePath(`/students/${input.studentId}`);
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Lỗi xóa thẻ từ vựng.",
    };
  }
}
