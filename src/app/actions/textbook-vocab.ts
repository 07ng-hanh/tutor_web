"use server";

import crypto from "node:crypto";
import { revalidatePath } from "next/cache";
import { extractTextbookVocabWithAi } from "@/lib/ai/stage5-ai";
import {
  approveTextbookBatchSchema,
  deleteTextbookBatchSchema,
  extractTextbookVocabInputSchema,
  requestTextbookUploadSchema,
} from "@/lib/schemas/stage5";
import { requireOwnerForAction } from "@/lib/supabase/auth";

function sanitizeName(fileName: string): string {
  const cleaned = fileName
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  return cleaned.length > 0 ? cleaned.slice(0, 100) : "textbook-page";
}

export async function requestTextbookImageUploadUrlAction(
  rawInput: unknown
): Promise<{
  ok: boolean;
  path?: string;
  token?: string;
  error?: string;
}> {
  try {
    const parsed = requestTextbookUploadSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        ok: false,
        error:
          parsed.error.issues[0]?.message ??
          "Chỉ hỗ trợ ảnh (JPG/PNG/WEBP/HEIC) hoặc PDF tối đa 12 MB.",
      };
    }

    const { supabase, userId } = await requireOwnerForAction();
    const { studentId, fileName } = parsed.data;

    const { data: student } = await supabase
      .from("students")
      .select("id")
      .eq("id", studentId)
      .eq("owner_id", userId)
      .maybeSingle();
    if (!student) {
      return { ok: false, error: "Không tìm thấy học sinh." };
    }

    const safeName = sanitizeName(fileName);
    const objectPath = `${userId}/${studentId}/textbook/${crypto.randomUUID()}-${safeName}`;
    const { data, error } = await supabase.storage
      .from("tutor-files")
      .createSignedUploadUrl(objectPath);

    if (error || !data) {
      return {
        ok: false,
        error: `Không tạo được link upload ảnh sách: ${error?.message ?? ""}`,
      };
    }

    return { ok: true, path: data.path, token: data.token };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Lỗi xin quyền upload ảnh sách.",
    };
  }
}

export async function extractTextbookVocabDraftAction(
  rawInput: unknown
): Promise<{ ok: boolean; batchId?: string; count?: number; error?: string }> {
  try {
    const parsed = extractTextbookVocabInputSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        ok: false,
        error:
          parsed.error.issues[0]?.message ?? "Dữ liệu trích từ vựng không hợp lệ.",
      };
    }

    const { supabase, userId } = await requireOwnerForAction();
    const input = parsed.data;

    if (input.storagePath) {
      const expectedPrefix = `${userId}/${input.studentId}/textbook/`;
      if (!input.storagePath.startsWith(expectedPrefix)) {
        return { ok: false, error: "Đường dẫn tệp sách không hợp lệ." };
      }
    }

    const { data: student } = await supabase
      .from("students")
      .select("id, student_code, full_name, target_level")
      .eq("id", input.studentId)
      .eq("owner_id", userId)
      .maybeSingle();

    if (!student) {
      return { ok: false, error: "Không tìm thấy học sinh." };
    }

    const { items } = await extractTextbookVocabWithAi({
      supabase,
      studentCode: student.student_code,
      studentName: student.full_name,
      targetLevel: student.target_level,
      sourceTitle: input.sourceTitle,
      rawExcerpt: input.rawExcerpt,
      storagePath: input.storagePath,
      mimeType: input.mimeType,
    });

    // Strict human-in-the-loop: always save extracted vocab as draft first
    const { data: created, error } = await supabase
      .from("textbook_vocab_batches")
      .insert({
        owner_id: userId,
        student_id: student.id,
        subject_id: input.subjectId ?? null,
        source_title: input.sourceTitle,
        raw_excerpt: input.rawExcerpt || null,
        storage_path: input.storagePath || null,
        status: "draft",
        items,
        approved_at: null,
      })
      .select("id")
      .single();

    if (error || !created) {
      return {
        ok: false,
        error: `Không lưu được bản nháp từ vựng: ${error?.message ?? ""}`,
      };
    }

    revalidatePath(`/students/${student.id}`);
    return { ok: true, batchId: created.id, count: items.length };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : "Lỗi trích từ vựng từ sách trường bằng Gemini.",
    };
  }
}

export async function approveTextbookVocabBatchAction(
  rawInput: unknown
): Promise<{
  ok: boolean;
  insertedCount?: number;
  skippedCount?: number;
  error?: string;
}> {
  try {
    const parsed = approveTextbookBatchSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        ok: false,
        error:
          parsed.error.issues[0]?.message ?? "Danh sách từ vựng duyệt không hợp lệ.",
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

    const toInsert = [];
    let skippedCount = 0;

    for (const item of input.items) {
      const key = item.word.trim().toLowerCase();
      if (existingWords.has(key)) {
        skippedCount += 1;
        continue;
      }
      existingWords.add(key);
      toInsert.push({
        owner_id: userId,
        student_id: input.studentId,
        subject_id: input.subjectId ?? null,
        session_id: null,
        word: item.word,
        meaning_vi: item.meaningVi,
        part_of_speech: item.partOfSpeech || null,
        example_sentence: item.exampleSentence || null,
        topic: item.topic || null,
        cefr_level: item.cefrLevel,
      });
    }

    if (toInsert.length > 0) {
      const { error: insertErr } = await supabase
        .from("vocab_cards")
        .insert(toInsert);
      if (insertErr) {
        return {
          ok: false,
          error: `Không nạp được từ vào bộ thẻ FSRS: ${insertErr.message}`,
        };
      }
    }

    const { error: batchErr } = await supabase
      .from("textbook_vocab_batches")
      .update({
        status: "approved",
        items: input.items,
        approved_at: new Date().toISOString(),
      })
      .eq("id", input.batchId)
      .eq("student_id", input.studentId)
      .eq("owner_id", userId);

    if (batchErr) {
      return {
        ok: false,
        error: `Đã thêm thẻ nhưng chưa cập nhật trạng thái đợt trích: ${batchErr.message}`,
      };
    }

    revalidatePath(`/students/${input.studentId}`);
    return {
      ok: true,
      insertedCount: toInsert.length,
      skippedCount,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Lỗi duyệt đợt từ vựng sách.",
    };
  }
}

export async function deleteTextbookVocabBatchAction(
  rawInput: unknown
): Promise<{ ok: boolean; error?: string }> {
  try {
    const parsed = deleteTextbookBatchSchema.safeParse(rawInput);
    if (!parsed.success) {
      return { ok: false, error: "Thông tin bản nháp không hợp lệ." };
    }

    const { supabase, userId } = await requireOwnerForAction();
    const { batchId, studentId } = parsed.data;

    const { data: batch } = await supabase
      .from("textbook_vocab_batches")
      .select("id, storage_path")
      .eq("id", batchId)
      .eq("student_id", studentId)
      .eq("owner_id", userId)
      .maybeSingle();

    if (batch?.storage_path) {
      await supabase.storage.from("tutor-files").remove([batch.storage_path]);
    }

    const { error } = await supabase
      .from("textbook_vocab_batches")
      .delete()
      .eq("id", batchId)
      .eq("student_id", studentId)
      .eq("owner_id", userId);

    if (error) {
      return { ok: false, error: `Không xóa được đợt trích từ: ${error.message}` };
    }

    revalidatePath(`/students/${studentId}`);
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Lỗi xóa đợt trích từ.",
    };
  }
}
