"use server";

import crypto from "node:crypto";
import { revalidatePath } from "next/cache";
import {
  analyzeUploadedSubmissionFile,
  gradeWritingStrictlyWithRubric,
} from "@/lib/ai/submission-analyzer";
import { derivePhaseFromDate, deriveWeekNumber } from "@/lib/date-utils";
import { writeLineToSessionNote } from "@/lib/notes/session-note";
import { extractPdfPages, getPdfPageCount } from "@/lib/pdf/split-pdf";
import {
  buildDefaultGrammarComment,
  buildDefaultVocabComment,
  buildDefaultWritingComment,
  regradeWritingSubmissionSchema,
  updateSubmissionFeedbackSchema,
} from "@/lib/schemas/submission-analysis";
import {
  appendSessionNoteSchema,
  createSessionSchema,
  createSubmissionSchema,
  deleteSessionNoteSchema,
  deleteSessionSchema,
  requestUploadUrlSchema,
  saveSessionNoteSchema,
  updateSessionAgendaSchema,
  updateSessionScheduleSchema,
} from "@/lib/schemas/note-submission";
import { requireOwnerForAction } from "@/lib/supabase/auth";
import type { NoteRow, SubmissionRow } from "@/lib/types/database";

function sanitizeStorageFileName(fileName: string): string {
  const normalized = fileName
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");

  return normalized.length > 0 ? normalized.slice(0, 120) : "upload-file";
}

export async function createSessionAction(rawInput: unknown): Promise<{
  ok: boolean;
  sessionId?: string;
  error?: string;
}> {
  try {
    const parsed = createSessionSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Dữ liệu buổi học không hợp lệ.",
      };
    }

    const input = parsed.data;
    const { supabase, userId } = await requireOwnerForAction();

    const [{ data: student }, { data: existingSessions }, { data: subjects }] =
      await Promise.all([
        supabase
          .from("students")
          .select("id, start_date")
          .eq("id", input.studentId)
          .eq("owner_id", userId)
          .maybeSingle(),
        supabase
          .from("sessions")
          .select("session_number")
          .eq("student_id", input.studentId)
          .eq("owner_id", userId)
          .order("session_number", { ascending: false })
          .limit(1),
        supabase
          .from("subjects")
          .select("id")
          .eq("student_id", input.studentId)
          .eq("owner_id", userId)
          .in("id", input.subjectIds),
      ]);

    if (!student) {
      return { ok: false, error: "Không tìm thấy học sinh." };
    }
    if (!subjects || subjects.length === 0) {
      return { ok: false, error: "Môn học được chọn không hợp lệ." };
    }

    const firstSubjectId = subjects[0]?.id;
    let phaseNumber: number | null = null;
    if (firstSubjectId) {
      const { data: plan } = await supabase
        .from("plans")
        .select("id")
        .eq("subject_id", firstSubjectId)
        .eq("owner_id", userId)
        .maybeSingle();

      if (plan) {
        const { data: phases } = await supabase
          .from("plan_phases")
          .select("phase_number, start_date, end_date, name")
          .eq("plan_id", plan.id)
          .eq("owner_id", userId);

        if (phases) {
          phaseNumber = derivePhaseFromDate(input.sessionDate, phases).phaseNumber;
        }
      }
    }

    const nextNumber = (existingSessions?.[0]?.session_number ?? 0) + 1;
    const weekNumber = deriveWeekNumber(input.sessionDate, student.start_date);

    const { data: created, error: insertError } = await supabase
      .from("sessions")
      .insert({
        owner_id: userId,
        student_id: student.id,
        session_number: nextNumber,
        session_type: input.sessionType,
        session_date: input.sessionDate,
        start_time: input.startTime && input.startTime.length > 0 ? input.startTime : null,
        phase_number: phaseNumber,
        week_number: weekNumber,
        duration_minutes: input.durationMinutes,
        delivery_mode: input.deliveryMode,
        meeting_url: input.meetingUrl || null,
        status: input.status,
      })
      .select("id")
      .single();

    if (insertError || !created) {
      return {
        ok: false,
        error: `Không tạo được buổi học: ${insertError?.message ?? ""}`,
      };
    }

    const links = subjects.map((s) => ({
      session_id: created.id,
      subject_id: s.id,
      owner_id: userId,
    }));

    await supabase.from("session_subjects").upsert(links, {
      onConflict: "session_id,subject_id",
    });

    revalidatePath("/");
    revalidatePath("/students");
    revalidatePath(`/students/${student.id}`);
    revalidatePath("/quick-log");
    revalidatePath("/schedule");

    return { ok: true, sessionId: created.id };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Lỗi tạo buổi học mới.",
    };
  }
}

/** Xóa hoàn toàn 1 buổi học (xóa 1 hàng, kèm xóa file bài làm trong Storage). */
export async function deleteSessionAction(
  rawInput: unknown
): Promise<{ ok: boolean; error?: string }> {
  try {
    const parsed = deleteSessionSchema.safeParse(rawInput);
    if (!parsed.success) {
      return { ok: false, error: "Thông tin buổi học cần xóa không hợp lệ." };
    }

    const { supabase, userId } = await requireOwnerForAction();
    const { sessionId, studentId } = parsed.data;

    const { data: subs } = await supabase
      .from("submissions")
      .select("storage_path")
      .eq("session_id", sessionId)
      .eq("student_id", studentId)
      .eq("owner_id", userId);

    const storagePaths = (subs ?? [])
      .map((row) => row.storage_path)
      .filter((p): p is string => typeof p === "string" && p.length > 0);

    if (storagePaths.length > 0) {
      await supabase.storage.from("tutor-files").remove(storagePaths);
    }

    const { error } = await supabase
      .from("sessions")
      .delete()
      .eq("id", sessionId)
      .eq("student_id", studentId)
      .eq("owner_id", userId);

    if (error) {
      return { ok: false, error: `Không xóa được buổi học: ${error.message}` };
    }

    revalidatePath("/");
    revalidatePath("/students");
    revalidatePath(`/students/${studentId}`);
    revalidatePath("/quick-log");
    revalidatePath("/schedule");
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Lỗi xóa buổi học.",
    };
  }
}

export async function updateSessionScheduleAction(
  rawInput: unknown
): Promise<{ ok: boolean; error?: string }> {
  try {
    const parsed = updateSessionScheduleSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        ok: false,
        error:
          parsed.error.issues[0]?.message ?? "Thông tin lịch buổi học không hợp lệ.",
      };
    }

    const { supabase, userId } = await requireOwnerForAction();
    const input = parsed.data;

    const [{ data: student }, { data: linkedSubjects }] = await Promise.all([
      supabase
        .from("students")
        .select("id, start_date")
        .eq("id", input.studentId)
        .eq("owner_id", userId)
        .maybeSingle(),
      supabase
        .from("session_subjects")
        .select("subject_id")
        .eq("session_id", input.sessionId)
        .eq("owner_id", userId)
        .limit(1),
    ]);

    if (!student) {
      return { ok: false, error: "Không tìm thấy học sinh." };
    }

    let phaseNumber: number | null = null;
    const firstSubjectId = linkedSubjects?.[0]?.subject_id;
    if (firstSubjectId) {
      const { data: plan } = await supabase
        .from("plans")
        .select("id")
        .eq("subject_id", firstSubjectId)
        .eq("owner_id", userId)
        .maybeSingle();

      if (plan) {
        const { data: phases } = await supabase
          .from("plan_phases")
          .select("phase_number, start_date, end_date, name")
          .eq("plan_id", plan.id)
          .eq("owner_id", userId);
        if (phases) {
          phaseNumber = derivePhaseFromDate(input.sessionDate, phases).phaseNumber;
        }
      }
    }

    const weekNumber = deriveWeekNumber(input.sessionDate, student.start_date);

    const { error } = await supabase
      .from("sessions")
      .update({
        session_date: input.sessionDate,
        start_time: input.startTime && input.startTime.length > 0 ? input.startTime : null,
        duration_minutes: input.durationMinutes,
        delivery_mode: input.deliveryMode,
        meeting_url: input.meetingUrl || null,
        status: input.status,
        phase_number: phaseNumber,
        week_number: weekNumber,
      })
      .eq("id", input.sessionId)
      .eq("student_id", input.studentId)
      .eq("owner_id", userId);

    if (error) {
      return { ok: false, error: `Không cập nhật được lịch: ${error.message}` };
    }

    revalidatePath("/");
    revalidatePath("/schedule");
    revalidatePath(`/students/${input.studentId}`);
    revalidatePath(`/students/${input.studentId}/sessions/${input.sessionId}`);
    revalidatePath(`/students/${input.studentId}/sessions/${input.sessionId}/live`);
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Lỗi cập nhật lịch học.",
    };
  }
}

export async function updateSessionAgendaStateAction(
  rawInput: unknown
): Promise<{ ok: boolean; error?: string }> {
  try {
    const parsed = updateSessionAgendaSchema.safeParse(rawInput);
    if (!parsed.success) {
      return { ok: false, error: "Trạng thái agenda không hợp lệ." };
    }

    const { supabase, userId } = await requireOwnerForAction();
    const input = parsed.data;

    const { error } = await supabase
      .from("sessions")
      .update({
        agenda_state: {
          completedSections: input.completedSections,
          activeSectionId: input.activeSectionId ?? null,
        },
      })
      .eq("id", input.sessionId)
      .eq("student_id", input.studentId)
      .eq("owner_id", userId);

    if (error) {
      return { ok: false, error: `Không lưu được tiến độ buổi học: ${error.message}` };
    }

    revalidatePath(`/students/${input.studentId}/sessions/${input.sessionId}/live`);
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Lỗi lưu tiến độ agenda.",
    };
  }
}

function revalidateSessionNotePaths(studentId: string, sessionId: string) {
  revalidatePath("/quick-log");
  revalidatePath(`/students/${studentId}`);
  revalidatePath(`/students/${studentId}/sessions/${sessionId}`);
  revalidatePath(`/students/${studentId}/sessions/${sessionId}/live`);
}

/** Lưu (tạo hoặc ghi đè) ghi chú chung duy nhất của buổi học. */
export async function saveSessionNoteAction(rawInput: unknown): Promise<{
  ok: boolean;
  note?: NoteRow;
  error?: string;
}> {
  try {
    const parsed = saveSessionNoteSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Ghi chú không hợp lệ.",
      };
    }

    const { supabase, userId } = await requireOwnerForAction();
    const input = parsed.data;

    const { data: session } = await supabase
      .from("sessions")
      .select("id")
      .eq("id", input.sessionId)
      .eq("student_id", input.studentId)
      .eq("owner_id", userId)
      .maybeSingle();
    if (!session) {
      return { ok: false, error: "Buổi học không hợp lệ." };
    }

    const { data: note, error } = await supabase
      .from("notes")
      .upsert(
        {
          owner_id: userId,
          session_id: input.sessionId,
          student_id: input.studentId,
          subject_id: null,
          category: "general",
          content: input.content,
        },
        { onConflict: "session_id" }
      )
      .select("*")
      .single();

    if (error || !note) {
      return {
        ok: false,
        error: `Không lưu được ghi chú: ${error?.message ?? ""}`,
      };
    }

    revalidateSessionNotePaths(input.studentId, input.sessionId);
    return { ok: true, note: note as NoteRow };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Lỗi lưu ghi chú.",
    };
  }
}

/** Nối thêm một đoạn (theo phần agenda) vào ghi chú chung của buổi học. */
export async function appendSessionNoteAction(
  rawInput: unknown
): Promise<{ ok: boolean; error?: string }> {
  try {
    const parsed = appendSessionNoteSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Ghi chú không hợp lệ.",
      };
    }

    const { supabase, userId } = await requireOwnerForAction();
    const input = parsed.data;

    const { data: session } = await supabase
      .from("sessions")
      .select("id")
      .eq("id", input.sessionId)
      .eq("student_id", input.studentId)
      .eq("owner_id", userId)
      .maybeSingle();
    if (!session) {
      return { ok: false, error: "Buổi học không hợp lệ." };
    }

    const res = await writeLineToSessionNote(supabase, {
      userId,
      sessionId: input.sessionId,
      studentId: input.studentId,
      line: `[${input.heading}]: ${input.content}`,
    });
    if (!res.ok) {
      return { ok: false, error: res.error };
    }

    revalidateSessionNotePaths(input.studentId, input.sessionId);
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Lỗi thêm ghi chú.",
    };
  }
}

export async function deleteNoteAction(
  rawInput: unknown
): Promise<{ ok: boolean; error?: string }> {
  try {
    const parsed = deleteSessionNoteSchema.safeParse(rawInput);
    if (!parsed.success) {
      return { ok: false, error: "Thông tin ghi chú không hợp lệ." };
    }

    const { supabase, userId } = await requireOwnerForAction();
    const input = parsed.data;
    const { error } = await supabase
      .from("notes")
      .delete()
      .eq("id", input.noteId)
      .eq("session_id", input.sessionId)
      .eq("owner_id", userId);

    if (error) {
      return { ok: false, error: `Không xóa được ghi chú: ${error.message}` };
    }

    revalidateSessionNotePaths(input.studentId, input.sessionId);
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Lỗi xóa ghi chú.",
    };
  }
}

export async function requestSubmissionUploadUrlAction(
  rawInput: unknown
): Promise<{
  ok: boolean;
  path?: string;
  token?: string;
  signedUrl?: string;
  error?: string;
}> {
  try {
    const parsed = requestUploadUrlSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Tệp không hợp lệ.",
      };
    }

    const { supabase, userId } = await requireOwnerForAction();
    const { studentId, sessionId, fileName } = parsed.data;

    // Verify student & session belong to owner
    const { data: session } = await supabase
      .from("sessions")
      .select("id")
      .eq("id", sessionId)
      .eq("student_id", studentId)
      .eq("owner_id", userId)
      .maybeSingle();

    if (!session) {
      return { ok: false, error: "Buổi học không hợp lệ." };
    }

    const safeName = sanitizeStorageFileName(fileName);
    const objectPath = `${userId}/${studentId}/${sessionId}/${crypto.randomUUID()}-${safeName}`;

    const { data, error } = await supabase.storage
      .from("tutor-files")
      .createSignedUploadUrl(objectPath);

    if (error || !data) {
      return {
        ok: false,
        error: `Không tạo được link upload Storage: ${error?.message ?? ""}`,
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
      error: err instanceof Error ? err.message : "Lỗi tạo link tải lên.",
    };
  }
}

export async function createSubmissionAction(rawInput: unknown): Promise<{
  ok: boolean;
  submission?: SubmissionRow;
  error?: string;
}> {
  try {
    const parsed = createSubmissionSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Dữ liệu bài làm không hợp lệ.",
      };
    }

    const { supabase, userId } = await requireOwnerForAction();
    const input = parsed.data;

    if (input.storagePath) {
      const expectedPrefix = `${userId}/${input.studentId}/`;
      if (!input.storagePath.startsWith(expectedPrefix)) {
        return {
          ok: false,
          error: "Đường dẫn file Storage không thuộc học sinh này.",
        };
      }
    }

    const { data: submission, error } = await supabase
      .from("submissions")
      .insert({
        owner_id: userId,
        session_id: input.sessionId,
        student_id: input.studentId,
        subject_id: input.subjectId,
        section_kind: input.sectionKind ?? (input.submissionType === "text" ? "writing" : "original"),
        title: input.title,
        submission_type: input.submissionType,
        text_content: input.textContent ?? null,
        ocr_text: input.submissionType === "text" ? (input.textContent ?? null) : null,
        storage_path: input.storagePath ?? null,
        file_name: input.fileName ?? null,
        mime_type: input.mimeType ?? null,
        file_size_bytes: input.fileSizeBytes ?? null,
      })
      .select("*")
      .single();

    if (error || !submission) {
      return {
        ok: false,
        error: `Không lưu được bài làm: ${error?.message ?? ""}`,
      };
    }

    revalidatePath(`/students/${input.studentId}`);
    revalidatePath(`/students/${input.studentId}/sessions/${input.sessionId}`);
    return { ok: true, submission: submission as SubmissionRow };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Lỗi lưu bài làm.",
    };
  }
}

/**
 * Tải lên file bài làm scan (PDF/ảnh), tự động gửi AI tách làm 3 phần:
 * 1) Từ vựng, 2) Ngữ pháp, 3) Writing (kèm OCR text + chấm điểm STRICT theo Write.json).
 * Nếu là PDF nhiều trang và có danh sách trang riêng cho phần nào, dùng pdf-lib tách file PDF riêng cho phần đó.
 */
export async function createAndAnalyzeSubmissionAction(rawInput: unknown): Promise<{
  ok: boolean;
  createdCount?: number;
  aiWarning?: string;
  error?: string;
}> {
  try {
    const parsed = createSubmissionSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Dữ liệu bài làm không hợp lệ.",
      };
    }

    const { supabase, userId } = await requireOwnerForAction();
    const input = parsed.data;

    if (input.storagePath) {
      const expectedPrefix = `${userId}/${input.studentId}/`;
      if (!input.storagePath.startsWith(expectedPrefix)) {
        return {
          ok: false,
          error: "Đường dẫn file Storage không thuộc học sinh này.",
        };
      }
    }

    const shouldSplitAnalyze =
      input.autoSplitAndAnalyze !== false &&
      (input.submissionType === "image" || input.submissionType === "pdf") &&
      Boolean(input.storagePath) &&
      Boolean(input.mimeType);

    if (!shouldSplitAnalyze || !input.storagePath || !input.mimeType) {
      const single = await createSubmissionAction(rawInput);
      return single.ok
        ? { ok: true, createdCount: 1 }
        : { ok: false, error: single.error };
    }

    const [{ data: student }, { data: blob, error: dlErr }] = await Promise.all([
      supabase
        .from("students")
        .select("id, student_code, full_name")
        .eq("id", input.studentId)
        .eq("owner_id", userId)
        .maybeSingle(),
      supabase.storage.from("tutor-files").download(input.storagePath),
    ]);

    if (!student) {
      return { ok: false, error: "Không tìm thấy học sinh." };
    }

    if (dlErr || !blob) {
      return {
        ok: false,
        error: `Không đọc được tệp vừa tải lên: ${dlErr?.message ?? ""}`,
      };
    }

    const fileBytes = new Uint8Array(await blob.arrayBuffer());
    let totalPages = 1;
    if (input.submissionType === "pdf") {
      try {
        totalPages = Math.max(1, await getPdfPageCount(fileBytes));
      } catch {
        totalPages = 1;
      }
    }

    try {
      const { extraction, writingGrading } = await analyzeUploadedSubmissionFile({
        fileBytes,
        mimeType: input.mimeType,
        fileName: input.fileName ?? input.title,
        totalPages,
        studentCode: student.student_code,
        studentName: student.full_name,
      });

      const safeBase = sanitizeStorageFileName(input.title);

      async function resolveSectionFile(
        sectionKind: "vocabulary" | "grammar" | "writing",
        rawPages: number[]
      ): Promise<{
        storagePath: string;
        fileName: string;
        mimeType: string;
        fileSizeBytes: number;
        pageNumbers: number[];
        isSplitFile: boolean;
      }> {
        const cleanPages = Array.from(
          new Set(rawPages.filter((p) => Number.isInteger(p) && p >= 1 && p <= totalPages))
        ).sort((a, b) => a - b);

        if (
          input.submissionType === "pdf" &&
          totalPages > 1 &&
          cleanPages.length > 0 &&
          cleanPages.length < totalPages
        ) {
          try {
            const splitBytes = await extractPdfPages(fileBytes, cleanPages);
            if (splitBytes && splitBytes.byteLength > 0) {
              const splitName = `${safeBase}-${sectionKind}.pdf`;
              const splitPath = `${userId}/${input.studentId}/${input.sessionId}/${crypto.randomUUID()}-${splitName}`;
              const { error: upErr } = await supabase.storage
                .from("tutor-files")
                .upload(splitPath, splitBytes, {
                  contentType: "application/pdf",
                  upsert: false,
                });

              if (!upErr) {
                return {
                  storagePath: splitPath,
                  fileName: splitName,
                  mimeType: "application/pdf",
                  fileSizeBytes: splitBytes.byteLength,
                  pageNumbers: cleanPages,
                  isSplitFile: true,
                };
              }
            }
          } catch {
            // Fall through to sharing source file
          }
        }

        return {
          storagePath: input.storagePath ?? "",
          fileName: input.fileName ?? `${safeBase}.pdf`,
          mimeType: input.mimeType ?? "application/pdf",
          fileSizeBytes: input.fileSizeBytes ?? fileBytes.byteLength,
          pageNumbers: cleanPages.length > 0 ? cleanPages : [1],
          isSplitFile: false,
        };
      }

      const [vocabFile, grammarFile, writingFile] = await Promise.all([
        resolveSectionFile("vocabulary", extraction.vocabulary.pageNumbers),
        resolveSectionFile("grammar", extraction.grammar.pageNumbers),
        resolveSectionFile("writing", extraction.writing.pageNumbers),
      ]);

      const writingComment = writingGrading
        ? buildDefaultWritingComment(writingGrading)
        : extraction.writing.found
          ? "Đã OCR bài viết Writing. Bấm để xem văn bản OCR và chấm điểm AI."
          : "Không phát hiện bài viết Writing trong tệp.";

      const rowsToInsert = [
        {
          owner_id: userId,
          session_id: input.sessionId,
          student_id: input.studentId,
          subject_id: input.subjectId,
          section_kind: "vocabulary" as const,
          title: `${input.title} — Từ vựng`,
          submission_type: input.submissionType,
          storage_path: vocabFile.storagePath,
          file_name: vocabFile.fileName,
          mime_type: vocabFile.mimeType,
          file_size_bytes: vocabFile.fileSizeBytes,
          page_numbers: vocabFile.pageNumbers,
          ai_analysis: {
            found: extraction.vocabulary.found,
            items: extraction.vocabulary.items,
            summaryVi: extraction.vocabulary.summaryVi,
          },
          teacher_feedback: buildDefaultVocabComment(
            extraction.vocabulary.items,
            extraction.vocabulary.summaryVi
          ),
        },
        {
          owner_id: userId,
          session_id: input.sessionId,
          student_id: input.studentId,
          subject_id: input.subjectId,
          section_kind: "grammar" as const,
          title: `${input.title} — Ngữ pháp`,
          submission_type: input.submissionType,
          storage_path: grammarFile.storagePath,
          file_name: grammarFile.fileName,
          mime_type: grammarFile.mimeType,
          file_size_bytes: grammarFile.fileSizeBytes,
          page_numbers: grammarFile.pageNumbers,
          ai_analysis: {
            found: extraction.grammar.found,
            items: extraction.grammar.items,
            summaryVi: extraction.grammar.summaryVi,
          },
          teacher_feedback: buildDefaultGrammarComment(
            extraction.grammar.items,
            extraction.grammar.summaryVi
          ),
        },
        {
          owner_id: userId,
          session_id: input.sessionId,
          student_id: input.studentId,
          subject_id: input.subjectId,
          section_kind: "writing" as const,
          title: `${input.title} — Writing`,
          submission_type: input.submissionType,
          storage_path: writingFile.storagePath,
          file_name: writingFile.fileName,
          mime_type: writingFile.mimeType,
          file_size_bytes: writingFile.fileSizeBytes,
          page_numbers: writingFile.pageNumbers,
          ocr_text: extraction.writing.ocrText || null,
          ai_analysis: {
            found: extraction.writing.found,
            taskPrompt: extraction.writing.taskPrompt,
            part: extraction.writing.part,
            taskType: extraction.writing.taskType,
            grading: writingGrading,
          },
          teacher_feedback: writingComment,
        },
      ];

      const { error: insertErr } = await supabase
        .from("submissions")
        .insert(rowsToInsert);

      if (insertErr) {
        return {
          ok: false,
          error: `Không lưu được 3 phần bài làm: ${insertErr.message}`,
        };
      }

      // Remove unsplit original PDF only if every inserted section has its own split PDF
      if (vocabFile.isSplitFile && grammarFile.isSplitFile && writingFile.isSplitFile) {
        await supabase.storage.from("tutor-files").remove([input.storagePath]);
      }

      revalidatePath(`/students/${input.studentId}`);
      revalidatePath(`/students/${input.studentId}/sessions/${input.sessionId}`);
      return { ok: true, createdCount: 3 };
    } catch (aiErr) {
      const msg = aiErr instanceof Error ? aiErr.message : "Lỗi gọi Gemini AI.";
      await supabase.from("submissions").insert({
        owner_id: userId,
        session_id: input.sessionId,
        student_id: input.studentId,
        subject_id: input.subjectId,
        section_kind: "original",
        title: input.title,
        submission_type: input.submissionType,
        storage_path: input.storagePath,
        file_name: input.fileName ?? null,
        mime_type: input.mimeType,
        file_size_bytes: input.fileSizeBytes ?? null,
        teacher_feedback: `Đã lưu tệp gốc nhưng chưa phân tích AI: ${msg}`,
      });

      revalidatePath(`/students/${input.studentId}`);
      revalidatePath(`/students/${input.studentId}/sessions/${input.sessionId}`);
      return {
        ok: true,
        createdCount: 1,
        aiWarning: `Tệp đã lưu vào buổi học, nhưng AI chưa tách & chấm tự động được: ${msg}`,
      };
    }
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Lỗi tải lên & phân tích bài làm.",
    };
  }
}

export async function updateSubmissionFeedbackAction(
  rawInput: unknown
): Promise<{ ok: boolean; error?: string }> {
  try {
    const parsed = updateSubmissionFeedbackSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Dữ liệu nhận xét không hợp lệ.",
      };
    }

    const { supabase, userId } = await requireOwnerForAction();
    const input = parsed.data;

    const patch: { teacher_feedback: string | null; ocr_text?: string } = {
      teacher_feedback: input.teacherFeedback || null,
    };
    if (input.ocrText !== undefined) {
      patch.ocr_text = input.ocrText;
    }

    const { error } = await supabase
      .from("submissions")
      .update(patch)
      .eq("id", input.submissionId)
      .eq("student_id", input.studentId)
      .eq("session_id", input.sessionId)
      .eq("owner_id", userId);

    if (error) {
      return { ok: false, error: `Không lưu được nhận xét: ${error.message}` };
    }

    revalidatePath(`/students/${input.studentId}/sessions/${input.sessionId}`);
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Lỗi cập nhật nhận xét.",
    };
  }
}

export async function regradeWritingSubmissionAction(rawInput: unknown): Promise<{
  ok: boolean;
  teacherFeedback?: string;
  error?: string;
}> {
  try {
    const parsed = regradeWritingSubmissionSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Dữ liệu chấm Writing không hợp lệ.",
      };
    }

    const { supabase, userId } = await requireOwnerForAction();
    const input = parsed.data;

    const [{ data: student }, { data: existingSub }] = await Promise.all([
      supabase
        .from("students")
        .select("id, student_code, full_name")
        .eq("id", input.studentId)
        .eq("owner_id", userId)
        .maybeSingle(),
      supabase
        .from("submissions")
        .select("id")
        .eq("id", input.submissionId)
        .eq("student_id", input.studentId)
        .eq("session_id", input.sessionId)
        .eq("owner_id", userId)
        .maybeSingle(),
    ]);

    if (!student || !existingSub) {
      return { ok: false, error: "Không tìm thấy bài Writing hoặc học sinh." };
    }

    const { grading } = await gradeWritingStrictlyWithRubric({
      studentCode: student.student_code,
      studentName: student.full_name,
      ocrText: input.ocrText,
      taskPrompt: input.taskPrompt,
      part: input.part,
      taskType: input.taskType,
    });

    const teacherFeedback = buildDefaultWritingComment(grading);

    const { error } = await supabase
      .from("submissions")
      .update({
        section_kind: "writing",
        ocr_text: input.ocrText,
        ai_analysis: {
          found: true,
          taskPrompt: input.taskPrompt,
          part: input.part,
          taskType: input.taskType,
          grading,
        },
        teacher_feedback: teacherFeedback,
      })
      .eq("id", existingSub.id)
      .eq("owner_id", userId);

    if (error) {
      return { ok: false, error: `Không lưu được kết quả chấm Writing: ${error.message}` };
    }

    revalidatePath(`/students/${input.studentId}/sessions/${input.sessionId}`);
    return { ok: true, teacherFeedback };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Lỗi chấm Writing theo Write.json.",
    };
  }
}

export async function getSubmissionSignedUrlAction(
  submissionId: string
): Promise<{ ok: boolean; url?: string; error?: string }> {
  try {
    const { supabase, userId } = await requireOwnerForAction();

    const { data: sub, error: fetchErr } = await supabase
      .from("submissions")
      .select("storage_path")
      .eq("id", submissionId)
      .eq("owner_id", userId)
      .maybeSingle();

    if (fetchErr || !sub?.storage_path) {
      return { ok: false, error: "Không tìm thấy tệp bài làm." };
    }

    const { data, error } = await supabase.storage
      .from("tutor-files")
      .createSignedUrl(sub.storage_path, 300);

    if (error || !data?.signedUrl) {
      return {
        ok: false,
        error: `Không tạo được link xem file: ${error?.message ?? ""}`,
      };
    }

    return { ok: true, url: data.signedUrl };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Lỗi mở file bài làm.",
    };
  }
}

export async function deleteSubmissionAction(input: {
  submissionId: string;
  studentId: string;
  sessionId: string;
}): Promise<{ ok: boolean; error?: string }> {
  try {
    const { supabase, userId } = await requireOwnerForAction();

    const { data: sub } = await supabase
      .from("submissions")
      .select("id, storage_path")
      .eq("id", input.submissionId)
      .eq("owner_id", userId)
      .maybeSingle();

    if (!sub) {
      return { ok: false, error: "Không tìm thấy bài làm cần xóa." };
    }

    if (sub.storage_path) {
      // Only remove storage object when no other split submission row references it
      const { count } = await supabase
        .from("submissions")
        .select("id", { count: "exact", head: true })
        .eq("owner_id", userId)
        .eq("storage_path", sub.storage_path)
        .neq("id", sub.id);

      if ((count ?? 0) === 0) {
        await supabase.storage.from("tutor-files").remove([sub.storage_path]);
      }
    }

    const { error } = await supabase
      .from("submissions")
      .delete()
      .eq("id", sub.id)
      .eq("owner_id", userId);

    if (error) {
      return { ok: false, error: `Không xóa được bài làm: ${error.message}` };
    }

    revalidatePath(`/students/${input.studentId}`);
    revalidatePath(`/students/${input.studentId}/sessions/${input.sessionId}`);
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Lỗi xóa bài làm.",
    };
  }
}
