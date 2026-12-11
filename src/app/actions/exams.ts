"use server";

import crypto from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { suggestExamLabelsFromStorage } from "@/lib/ai/suggest-exam-labels";
import { getTodayIsoDateVN } from "@/lib/date-utils";
import {
  assignExamUsageSchema,
  createExamSchema,
  recordExamResultSchema,
  requestExamUploadUrlSchema,
  updateExamLabelsSchema,
} from "@/lib/schemas/exam";
import { requireOwnerForAction } from "@/lib/supabase/auth";
import type { ExamRow } from "@/lib/types/database";

function sanitizeExamFileName(fileName: string): string {
  const normalized = fileName
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  return normalized.length > 0 ? normalized.slice(0, 120) : "exam-file";
}

export async function requestExamUploadUrlAction(rawInput: unknown): Promise<{
  ok: boolean;
  path?: string;
  token?: string;
  signedUrl?: string;
  error?: string;
}> {
  try {
    const parsed = requestExamUploadUrlSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Tệp đề thi không hợp lệ.",
      };
    }

    const { supabase, userId } = await requireOwnerForAction();
    const safeName = sanitizeExamFileName(parsed.data.fileName);
    const objectPath = `${userId}/exams/${crypto.randomUUID()}-${safeName}`;

    const { data, error } = await supabase.storage
      .from("tutor-files")
      .createSignedUploadUrl(objectPath);

    if (error || !data) {
      return {
        ok: false,
        error: `Không tạo được link upload đề thi: ${error?.message ?? ""}`,
      };
    }

    return {
      ok: true,
      path: data.path,
      token: data.token,
      signedUrl: data.signedUrl,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Lỗi xin quyền upload đề thi.",
    };
  }
}

export async function createExamAction(rawInput: unknown): Promise<{
  ok: boolean;
  exam?: ExamRow;
  aiSuggested?: boolean;
  aiWarning?: string;
  error?: string;
}> {
  try {
    const parsed = createExamSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Thông tin đề thi không hợp lệ.",
      };
    }

    const { supabase, userId } = await requireOwnerForAction();
    const input = parsed.data;

    if (!input.storagePath.startsWith(`${userId}/exams/`)) {
      return { ok: false, error: "Đường dẫn Storage đề thi không hợp lệ." };
    }

    const { data: inserted, error: insertErr } = await supabase
      .from("exams")
      .insert({
        owner_id: userId,
        title: input.title,
        file_type: input.fileType,
        storage_path: input.storagePath,
        file_name: input.fileName,
        mime_type: input.mimeType,
        file_size_bytes: input.fileSizeBytes,
        exam_type: input.examType,
        skill: input.skill,
        question_type: input.questionType || null,
        topic: input.topic || null,
        cefr_level: input.cefrLevel || null,
        duration_minutes: input.durationMinutes ?? null,
        has_answer_key: input.hasAnswerKey,
        notes: input.notes || null,
        label_status: "approved",
      })
      .select(
        "id, owner_id, title, file_type, storage_path, file_name, mime_type, file_size_bytes, exam_type, skill, question_type, topic, cefr_level, duration_minutes, has_answer_key, notes, ai_suggested_labels, label_status, created_at, updated_at"
      )
      .single();

    if (insertErr || !inserted) {
      return {
        ok: false,
        error: `Không lưu được đề thi: ${insertErr?.message ?? ""}`,
      };
    }

    let finalExam = inserted as ExamRow;
    let aiSuggested = false;
    let aiWarning: string | undefined;

    if (input.requestAiLabels && input.fileType !== "audio") {
      try {
        const suggestion = await suggestExamLabelsFromStorage({
          supabase,
          storagePath: input.storagePath,
          mimeType: input.mimeType,
          fileType: input.fileType,
          fileName: input.fileName,
          title: input.title,
        });

        const { data: updated } = await supabase
          .from("exams")
          .update({
            exam_type: suggestion.examType || input.examType,
            skill: suggestion.skill || input.skill,
            question_type: suggestion.questionType || input.questionType || null,
            topic: suggestion.topic || input.topic || null,
            cefr_level: suggestion.cefrLevel || input.cefrLevel || null,
            duration_minutes:
              suggestion.durationMinutes ?? input.durationMinutes ?? null,
            has_answer_key: suggestion.hasAnswerKey,
            notes: input.notes
              ? `${input.notes}\n[AI]: ${suggestion.summary}`
              : suggestion.summary,
            ai_suggested_labels: suggestion,
            label_status: "draft",
          })
          .eq("id", inserted.id)
          .eq("owner_id", userId)
          .select(
            "id, owner_id, title, file_type, storage_path, file_name, mime_type, file_size_bytes, exam_type, skill, question_type, topic, cefr_level, duration_minutes, has_answer_key, notes, ai_suggested_labels, label_status, created_at, updated_at"
          )
          .single();

        if (updated) {
          finalExam = updated as ExamRow;
          aiSuggested = true;
        }
      } catch (aiErr) {
        aiWarning =
          aiErr instanceof Error
            ? `Đề đã lưu, nhưng AI chưa gợi ý được nhãn: ${aiErr.message}`
            : "Đề đã lưu, nhưng AI chưa gợi ý được nhãn.";
      }
    }

    revalidatePath("/exams");
    return { ok: true, exam: finalExam, aiSuggested, aiWarning };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Lỗi lưu đề thi.",
    };
  }
}

export async function suggestExamLabelsAction(
  examId: string
): Promise<{ ok: boolean; exam?: ExamRow; error?: string }> {
  try {
    const idCheck = z.string().uuid().safeParse(examId);
    if (!idCheck.success) {
      return { ok: false, error: "Mã đề thi không hợp lệ." };
    }

    const { supabase, userId } = await requireOwnerForAction();
    const { data: exam } = await supabase
      .from("exams")
      .select(
        "id, owner_id, title, file_type, storage_path, file_name, mime_type, file_size_bytes, exam_type, skill, question_type, topic, cefr_level, duration_minutes, has_answer_key, notes"
      )
      .eq("id", examId)
      .eq("owner_id", userId)
      .maybeSingle();

    if (!exam) {
      return { ok: false, error: "Không tìm thấy đề thi." };
    }

    if (exam.file_type === "audio") {
      return {
        ok: false,
        error: "File audio chỉ gắn nhãn thủ công (không dùng AI đọc audio).",
      };
    }

    const suggestion = await suggestExamLabelsFromStorage({
      supabase,
      storagePath: exam.storage_path,
      mimeType: exam.mime_type,
      fileType: exam.file_type as "pdf" | "image",
      fileName: exam.file_name,
      title: exam.title,
    });

    const { data: updated, error } = await supabase
      .from("exams")
      .update({
        exam_type: suggestion.examType || exam.exam_type,
        skill: suggestion.skill || exam.skill,
        question_type: suggestion.questionType || exam.question_type,
        topic: suggestion.topic || exam.topic,
        cefr_level: suggestion.cefrLevel || exam.cefr_level,
        duration_minutes: suggestion.durationMinutes ?? exam.duration_minutes,
        has_answer_key: suggestion.hasAnswerKey,
        notes: suggestion.summary || exam.notes,
        ai_suggested_labels: suggestion,
        label_status: "draft",
      })
      .eq("id", exam.id)
      .eq("owner_id", userId)
      .select(
        "id, owner_id, title, file_type, storage_path, file_name, mime_type, file_size_bytes, exam_type, skill, question_type, topic, cefr_level, duration_minutes, has_answer_key, notes, ai_suggested_labels, label_status, created_at, updated_at"
      )
      .single();

    if (error || !updated) {
      return {
        ok: false,
        error: `Không cập nhật được nhãn AI: ${error?.message ?? ""}`,
      };
    }

    revalidatePath("/exams");
    return { ok: true, exam: updated as ExamRow };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Lỗi AI gợi ý nhãn đề thi.",
    };
  }
}

export async function updateExamLabelsAction(rawInput: unknown): Promise<{
  ok: boolean;
  error?: string;
}> {
  try {
    const parsed = updateExamLabelsSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Nhãn đề thi không hợp lệ.",
      };
    }

    const { supabase, userId } = await requireOwnerForAction();
    const input = parsed.data;

    const { error } = await supabase
      .from("exams")
      .update({
        title: input.title,
        exam_type: input.examType,
        skill: input.skill,
        question_type: input.questionType || null,
        topic: input.topic || null,
        cefr_level: input.cefrLevel || null,
        duration_minutes: input.durationMinutes ?? null,
        has_answer_key: input.hasAnswerKey,
        notes: input.notes || null,
        label_status: input.labelStatus,
      })
      .eq("id", input.examId)
      .eq("owner_id", userId);

    if (error) {
      return { ok: false, error: `Không lưu được nhãn đề: ${error.message}` };
    }

    revalidatePath("/exams");
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Lỗi cập nhật nhãn đề.",
    };
  }
}

export async function getExamSignedUrlAction(
  examId: string
): Promise<{ ok: boolean; url?: string; error?: string }> {
  try {
    const { supabase, userId } = await requireOwnerForAction();
    const { data: exam } = await supabase
      .from("exams")
      .select("storage_path")
      .eq("id", examId)
      .eq("owner_id", userId)
      .maybeSingle();

    if (!exam?.storage_path) {
      return { ok: false, error: "Không tìm thấy tệp đề thi." };
    }

    const { data, error } = await supabase.storage
      .from("tutor-files")
      .createSignedUrl(exam.storage_path, 300);

    if (error || !data?.signedUrl) {
      return {
        ok: false,
        error: `Không tạo được link xem đề thi: ${error?.message ?? ""}`,
      };
    }

    return { ok: true, url: data.signedUrl };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Lỗi mở tệp đề thi.",
    };
  }
}

export async function deleteExamAction(
  examId: string
): Promise<{ ok: boolean; error?: string }> {
  try {
    const { supabase, userId } = await requireOwnerForAction();
    const { data: exam } = await supabase
      .from("exams")
      .select("id, storage_path")
      .eq("id", examId)
      .eq("owner_id", userId)
      .maybeSingle();

    if (!exam) {
      return { ok: false, error: "Không tìm thấy đề thi." };
    }

    await supabase.storage.from("tutor-files").remove([exam.storage_path]);
    const { error } = await supabase
      .from("exams")
      .delete()
      .eq("id", exam.id)
      .eq("owner_id", userId);

    if (error) {
      return { ok: false, error: `Không xóa được đề thi: ${error.message}` };
    }

    revalidatePath("/exams");
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Lỗi xóa đề thi.",
    };
  }
}

export async function assignExamToStudentAction(rawInput: unknown): Promise<{
  ok: boolean;
  usageId?: string;
  wasDuplicate?: boolean;
  error?: string;
}> {
  try {
    const parsed = assignExamUsageSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Dữ liệu giao đề không hợp lệ.",
      };
    }

    const { supabase, userId } = await requireOwnerForAction();
    const input = parsed.data;

    const { data: prevUsages } = await supabase
      .from("exam_usages")
      .select("id")
      .eq("exam_id", input.examId)
      .eq("student_id", input.studentId)
      .eq("owner_id", userId)
      .limit(1);

    const wasDuplicate = (prevUsages?.length ?? 0) > 0;

    const { data: usage, error } = await supabase
      .from("exam_usages")
      .insert({
        owner_id: userId,
        exam_id: input.examId,
        student_id: input.studentId,
        session_id: input.sessionId ?? null,
        subject_id: input.subjectId ?? null,
        assigned_date: input.assignedDate || getTodayIsoDateVN(),
        status: "assigned",
      })
      .select("id")
      .single();

    if (error || !usage) {
      return {
        ok: false,
        error: `Không giao được đề thi: ${error?.message ?? ""}`,
      };
    }

    revalidatePath("/exams");
    revalidatePath(`/students/${input.studentId}`);
    if (input.sessionId) {
      revalidatePath(`/students/${input.studentId}/sessions/${input.sessionId}`);
      revalidatePath(
        `/students/${input.studentId}/sessions/${input.sessionId}/live`
      );
    }

    return { ok: true, usageId: usage.id, wasDuplicate };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Lỗi giao đề cho học sinh.",
    };
  }
}

export async function recordExamUsageResultAction(rawInput: unknown): Promise<{
  ok: boolean;
  error?: string;
}> {
  try {
    const parsed = recordExamResultSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Kết quả làm đề không hợp lệ.",
      };
    }

    const { supabase, userId } = await requireOwnerForAction();
    const input = parsed.data;

    const { data: usage } = await supabase
      .from("exam_usages")
      .select("id, exam_id, student_id, subject_id, session_id, synced_note_id")
      .eq("id", input.usageId)
      .eq("student_id", input.studentId)
      .eq("owner_id", userId)
      .maybeSingle();

    if (!usage) {
      return { ok: false, error: "Không tìm thấy lượt giao đề." };
    }

    const { data: exam } = await supabase
      .from("exams")
      .select("title, exam_type, skill")
      .eq("id", usage.exam_id)
      .eq("owner_id", userId)
      .maybeSingle();

    const targetSessionId = input.sessionId ?? usage.session_id;
    let syncedNoteId = usage.synced_note_id;

    if (targetSessionId && exam) {
      const scoreText =
        input.scoreCorrect !== null && input.scoreTotal !== null
          ? `${input.scoreCorrect}/${input.scoreTotal} câu`
          : "Đã hoàn thành";
      const timeText = input.durationMinutes ? ` · ${input.durationMinutes} phút` : "";
      const noteText = input.resultNote ? ` — ${input.resultNote}` : "";
      const summaryContent = `[Kết quả đề: ${exam.title} (${exam.exam_type} · ${exam.skill})]: ${scoreText}${timeText}${noteText}`;
      const noteCategory =
        exam.exam_type.toUpperCase() === "AEAS" ? "aeas" : "general";

      if (syncedNoteId) {
        await supabase
          .from("notes")
          .update({
            category: noteCategory,
            content: summaryContent,
            subject_id: usage.subject_id,
          })
          .eq("id", syncedNoteId)
          .eq("owner_id", userId);
      } else {
        const { data: createdNote } = await supabase
          .from("notes")
          .insert({
            owner_id: userId,
            session_id: targetSessionId,
            student_id: usage.student_id,
            subject_id: usage.subject_id,
            category: noteCategory,
            content: summaryContent,
          })
          .select("id")
          .single();
        if (createdNote) {
          syncedNoteId = createdNote.id;
        }
      }
    }

    const { error } = await supabase
      .from("exam_usages")
      .update({
        session_id: targetSessionId ?? null,
        status: "completed",
        score_correct: input.scoreCorrect,
        score_total: input.scoreTotal,
        duration_minutes: input.durationMinutes,
        result_note: input.resultNote || null,
        synced_note_id: syncedNoteId ?? null,
      })
      .eq("id", usage.id)
      .eq("owner_id", userId);

    if (error) {
      return { ok: false, error: `Không lưu được kết quả đề: ${error.message}` };
    }

    revalidatePath("/exams");
    revalidatePath(`/students/${usage.student_id}`);
    if (targetSessionId) {
      revalidatePath(`/students/${usage.student_id}/sessions/${targetSessionId}`);
      revalidatePath(
        `/students/${usage.student_id}/sessions/${targetSessionId}/live`
      );
    }

    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Lỗi lưu kết quả làm đề.",
    };
  }
}

export async function deleteExamUsageAction(input: {
  usageId: string;
  studentId: string;
  sessionId?: string | null;
}): Promise<{ ok: boolean; error?: string }> {
  try {
    const { supabase, userId } = await requireOwnerForAction();
    const { error } = await supabase
      .from("exam_usages")
      .delete()
      .eq("id", input.usageId)
      .eq("student_id", input.studentId)
      .eq("owner_id", userId);

    if (error) {
      return { ok: false, error: `Không gỡ được đề thi: ${error.message}` };
    }

    revalidatePath("/exams");
    revalidatePath(`/students/${input.studentId}`);
    if (input.sessionId) {
      revalidatePath(`/students/${input.studentId}/sessions/${input.sessionId}`);
      revalidatePath(
        `/students/${input.studentId}/sessions/${input.sessionId}/live`
      );
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Lỗi gỡ đề thi khỏi học sinh.",
    };
  }
}
