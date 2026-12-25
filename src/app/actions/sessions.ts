"use server";

import crypto from "node:crypto";
import { revalidatePath } from "next/cache";
import {
  buildGrammarPairsFromWritingErrors,
  buildWritingErrorsFromGrammarPairs,
  extractGrammarErrorsFromMultipleWritingGradings,
  generateGrammarPracticeFromWritingErrors,
} from "@/lib/ai/grammar-practice-generator";
import { generateVocabPracticeFromItems } from "@/lib/ai/vocab-practice-generator";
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
  createWritingTaskSchema,
  grammarSectionAnalysisSchema,
  MAX_WRITING_TASKS_PER_SESSION,
  reanalyzeSubmissionSchema,
  regradeWritingSubmissionSchema,
  updateSubmissionFeedbackSchema,
  updateSubmissionPairsSchema,
  vocabSectionAnalysisSchema,
  writingSectionAnalysisSchema,
  type B1WriteGrading,
  type GrammarPair,
  type GrammarPracticeSet,
  type VocabPair,
  type VocabPracticeSet,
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

function cleanSectionPageNumbers(rawPages: number[], totalPages: number): number[] {
  return Array.from(
    new Set(
      rawPages.filter((p) => Number.isInteger(p) && p >= 1 && p <= totalPages)
    )
  ).sort((a, b) => a - b);
}

function mergeGrammarPairs(
  existing: GrammarPair[],
  additions: GrammarPair[]
): GrammarPair[] {
  const seen = new Set<string>();
  const merged: GrammarPair[] = [];

  for (const item of [...existing, ...additions]) {
    const key = item.phrase.trim().toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    merged.push(item);
  }

  return merged;
}

function buildGrammarFeedbackWithPractice(
  items: GrammarPair[],
  summaryVi: string,
  practiceSet: GrammarPracticeSet | null | undefined
): string {
  const base = buildDefaultGrammarComment(items, summaryVi);
  if (practiceSet && practiceSet.questions.length > 0) {
    return `${base} Đã tạo bộ bài tập ngữ pháp (${practiceSet.questions.length} câu · 2 file PDF đề + đáp án).`;
  }
  return base;
}

function buildVocabFeedbackWithPractice(
  items: VocabPair[],
  summaryVi: string,
  practiceSet: VocabPracticeSet | null | undefined
): string {
  const base = buildDefaultVocabComment(items, summaryVi);
  if (practiceSet && practiceSet.questions.length > 0) {
    return `${base} Đã tạo bộ bài tập từ vựng (${practiceSet.questions.length} câu trắc nghiệm đã xáo trộn · 2 file PDF đề + đáp án).`;
  }
  return base;
}

async function tryBuildVocabPractice({
  studentCode,
  studentName,
  items,
  throwOnError = false,
}: {
  studentCode: string;
  studentName: string;
  items: VocabPair[];
  throwOnError?: boolean;
}): Promise<{
  practiceSet: VocabPracticeSet | null;
  modelUsed?: string;
  warning?: string;
}> {
  if (items.length === 0) {
    return { practiceSet: null };
  }
  try {
    const { practiceSet, modelUsed } = await generateVocabPracticeFromItems({
      studentCode,
      studentName,
      items,
    });
    return { practiceSet, modelUsed };
  } catch (err) {
    if (throwOnError) {
      throw err;
    }
    const msg =
      err instanceof Error
        ? err.message
        : "Chưa sinh được bộ câu hỏi Từ vựng.";
    return { practiceSet: null, warning: msg };
  }
}

export async function generateVocabPracticeAction(rawInput: unknown): Promise<{
  ok: boolean;
  questionCount?: number;
  modelUsed?: string;
  error?: string;
}> {
  try {
    const parsed = reanalyzeSubmissionSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        ok: false,
        error:
          parsed.error.issues[0]?.message ??
          "Dữ liệu yêu cầu tạo bài tập Từ vựng không hợp lệ.",
      };
    }

    const { supabase, userId } = await requireOwnerForAction();
    const input = parsed.data;

    const [{ data: student }, { data: submissionRaw }] = await Promise.all([
      supabase
        .from("students")
        .select("id, student_code, full_name")
        .eq("id", input.studentId)
        .eq("owner_id", userId)
        .maybeSingle(),
      supabase
        .from("submissions")
        .select("*")
        .eq("id", input.submissionId)
        .eq("student_id", input.studentId)
        .eq("session_id", input.sessionId)
        .eq("owner_id", userId)
        .maybeSingle(),
    ]);

    if (!student || !submissionRaw) {
      return { ok: false, error: "Không tìm thấy bài làm hoặc học sinh." };
    }

    const submission = submissionRaw as SubmissionRow;
    if (submission.section_kind !== "vocabulary") {
      return {
        ok: false,
        error: "Chỉ hỗ trợ tạo 2 PDF bài tập trắc nghiệm cho mục Từ vựng.",
      };
    }

    const parsedVocab = vocabSectionAnalysisSchema.safeParse(
      submission.ai_analysis
    );
    const items = parsedVocab.success ? parsedVocab.data.items : [];
    if (items.length === 0) {
      return {
        ok: false,
        error:
          "Mục Từ vựng này chưa có danh sách từ nào để tạo bài tập. Hãy phân tích AI tài liệu trước.",
      };
    }

    const { practiceSet, modelUsed } = await generateVocabPracticeFromItems({
      studentCode: student.student_code,
      studentName: student.full_name,
      items,
    });

    const summaryVi = parsedVocab.success ? parsedVocab.data.summaryVi : "";
    const { error: updateErr } = await supabase
      .from("submissions")
      .update({
        ai_analysis: {
          found: true,
          items,
          summaryVi,
          practiceSet,
        },
        teacher_feedback: buildVocabFeedbackWithPractice(
          items,
          summaryVi,
          practiceSet
        ),
      })
      .eq("id", submission.id)
      .eq("owner_id", userId);

    if (updateErr) {
      return {
        ok: false,
        error: `Không lưu được bộ bài tập Từ vựng: ${updateErr.message}`,
      };
    }

    revalidatePath(`/students/${input.studentId}`);
    revalidatePath(`/students/${input.studentId}/sessions/${input.sessionId}`);
    return {
      ok: true,
      questionCount: practiceSet.questions.length,
      modelUsed,
    };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : "Không tạo được 2 file PDF bài tập Từ vựng.",
    };
  }
}

/** Tạo thêm 1 đề Writing riêng (tối đa 3 đề mỗi buổi học). */
export async function createWritingTaskSubmissionAction(rawInput: unknown): Promise<{
  ok: boolean;
  submission?: SubmissionRow;
  error?: string;
}> {
  try {
    const parsed = createWritingTaskSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        ok: false,
        error:
          parsed.error.issues[0]?.message ?? "Dữ liệu tạo đề Writing không hợp lệ.",
      };
    }

    const { supabase, userId } = await requireOwnerForAction();
    const input = parsed.data;

    const { count, error: countErr } = await supabase
      .from("submissions")
      .select("id", { count: "exact", head: true })
      .eq("session_id", input.sessionId)
      .eq("student_id", input.studentId)
      .eq("owner_id", userId)
      .eq("section_kind", "writing");

    if (countErr) {
      return {
        ok: false,
        error: `Không kiểm tra được số lượng đề Writing: ${countErr.message}`,
      };
    }

    const existingCount = count ?? 0;
    if (existingCount >= MAX_WRITING_TASKS_PER_SESSION) {
      return {
        ok: false,
        error: `Mỗi buổi học chỉ hỗ trợ tối đa ${MAX_WRITING_TASKS_PER_SESSION} đề Writing.`,
      };
    }

    const nextIndex = existingCount + 1;
    const title = input.title?.trim() || `Writing — Đề ${nextIndex}`;

    const { data: created, error: insertErr } = await supabase
      .from("submissions")
      .insert({
        owner_id: userId,
        session_id: input.sessionId,
        student_id: input.studentId,
        subject_id: null,
        section_kind: "writing",
        title,
        submission_type: "text",
        text_content: "",
        ocr_text: "",
        ai_analysis: {
          found: true,
          taskPrompt: "",
          part: input.part,
          taskType: input.taskType,
          grading: null,
        },
        teacher_feedback: null,
      })
      .select("*")
      .single();

    if (insertErr || !created) {
      return {
        ok: false,
        error: `Không tạo được đề Writing mới: ${insertErr?.message ?? ""}`,
      };
    }

    revalidatePath(`/students/${input.studentId}`);
    revalidatePath(`/students/${input.studentId}/sessions/${input.sessionId}`);
    return { ok: true, submission: created as SubmissionRow };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Lỗi tạo đề Writing mới.",
    };
  }
}

async function tryBuildPracticeFromMultipleWritings({
  studentCode,
  studentName,
  writingGradings,
  sourceWritingSubmissionId,
  throwOnPracticeError = false,
}: {
  studentCode: string;
  studentName: string;
  writingGradings: B1WriteGrading[];
  sourceWritingSubmissionId?: string;
  throwOnPracticeError?: boolean;
}): Promise<{
  writingGrammarItems: GrammarPair[];
  practiceSet: GrammarPracticeSet | null;
  warning?: string;
}> {
  const grammarErrors =
    extractGrammarErrorsFromMultipleWritingGradings(writingGradings);
  if (grammarErrors.length === 0) {
    return { writingGrammarItems: [], practiceSet: null };
  }

  const writingGrammarItems = buildGrammarPairsFromWritingErrors(grammarErrors);
  const representativeLevel = writingGradings[0]?.indicative_level ?? "B1";
  try {
    const { practiceSet } = await generateGrammarPracticeFromWritingErrors({
      studentCode,
      studentName,
      indicativeLevel: representativeLevel,
      grammarErrors,
    });
    return {
      writingGrammarItems,
      practiceSet: {
        ...practiceSet,
        ...(sourceWritingSubmissionId ? { sourceWritingSubmissionId } : {}),
      },
    };
  } catch (err) {
    if (throwOnPracticeError) {
      throw err;
    }
    const msg =
      err instanceof Error ? err.message : "Chưa sinh được bộ câu hỏi bài tập.";
    return { writingGrammarItems, practiceSet: null, warning: msg };
  }
}

async function syncSessionWritingGrammarPractice({
  supabase,
  userId,
  studentId,
  sessionId,
  subjectId,
  studentCode,
  studentName,
  targetGrammarSubmissionId,
  throwOnPracticeError = false,
}: {
  supabase: Awaited<ReturnType<typeof requireOwnerForAction>>["supabase"];
  userId: string;
  studentId: string;
  sessionId: string;
  subjectId: string | null;
  studentCode: string;
  studentName: string;
  targetGrammarSubmissionId?: string;
  throwOnPracticeError?: boolean;
}): Promise<{
  practiceSet: GrammarPracticeSet | null;
  warning?: string;
}> {
  const { data: writingRows } = await supabase
    .from("submissions")
    .select("id, ai_analysis")
    .eq("student_id", studentId)
    .eq("session_id", sessionId)
    .eq("owner_id", userId)
    .eq("section_kind", "writing")
    .order("created_at", { ascending: true });

  const allGradings: B1WriteGrading[] = [];
  let firstWritingId: string | undefined;

  for (const row of writingRows ?? []) {
    const parsedWriting = writingSectionAnalysisSchema.safeParse(
      row.ai_analysis
    );
    if (parsedWriting.success && parsedWriting.data.grading) {
      allGradings.push(parsedWriting.data.grading);
      if (!firstWritingId) {
        firstWritingId = row.id;
      }
    }
  }

  if (allGradings.length === 0) {
    return { practiceSet: null };
  }

  const { writingGrammarItems, practiceSet, warning } =
    await tryBuildPracticeFromMultipleWritings({
      studentCode,
      studentName,
      writingGradings: allGradings,
      sourceWritingSubmissionId: firstWritingId,
      throwOnPracticeError,
    });

  if (writingGrammarItems.length === 0) {
    return { practiceSet: null };
  }

  const baseQuery = supabase
    .from("submissions")
    .select("id, ai_analysis")
    .eq("student_id", studentId)
    .eq("session_id", sessionId)
    .eq("owner_id", userId);

  const { data: targetGrammar } = targetGrammarSubmissionId
    ? await baseQuery.eq("id", targetGrammarSubmissionId).maybeSingle()
    : await baseQuery
        .eq("section_kind", "grammar")
        .order("created_at", { ascending: true })
        .limit(1)
        .maybeSingle();

  const defaultSummary =
    allGradings.length > 1
      ? `Lỗi ngữ pháp gộp chung từ ${allGradings.length} đề Writing trong buổi kèm bộ bài tập luyện tập theo từng lỗi.`
      : "Lỗi ngữ pháp trích từ bài Writing kèm bộ bài tập luyện tập theo từng lỗi.";

  if (targetGrammar) {
    const existingParsed = grammarSectionAnalysisSchema.safeParse(
      targetGrammar.ai_analysis
    );
    const existingItems = existingParsed.success ? existingParsed.data.items : [];
    const existingSummary = existingParsed.success
      ? existingParsed.data.summaryVi
      : "";
    const existingPractice = existingParsed.success
      ? existingParsed.data.practiceSet ?? null
      : null;

    const mergedItems = mergeGrammarPairs(existingItems, writingGrammarItems);
    const nextSummary =
      allGradings.length > 1
        ? defaultSummary
        : existingSummary || defaultSummary;
    const nextPractice = practiceSet ?? existingPractice;

    await supabase
      .from("submissions")
      .update({
        ai_analysis: {
          found: true,
          items: mergedItems,
          summaryVi: nextSummary,
          practiceSet: nextPractice,
        },
        teacher_feedback: buildGrammarFeedbackWithPractice(
          mergedItems,
          nextSummary,
          nextPractice
        ),
      })
      .eq("id", targetGrammar.id)
      .eq("owner_id", userId);
    return { practiceSet: nextPractice, warning };
  }

  await supabase.from("submissions").insert({
    owner_id: userId,
    session_id: sessionId,
    student_id: studentId,
    subject_id: subjectId,
    section_kind: "grammar",
    title: "Bài tập Ngữ pháp từ Writing",
    submission_type: "text",
    ai_analysis: {
      found: true,
      items: writingGrammarItems,
      summaryVi: defaultSummary,
      practiceSet,
    },
    teacher_feedback: buildGrammarFeedbackWithPractice(
      writingGrammarItems,
      defaultSummary,
      practiceSet
    ),
  });
  return { practiceSet, warning };
}

async function buildSplitSectionRows({
  supabase,
  userId,
  studentId,
  sessionId,
  subjectId,
  title,
  submissionType,
  storagePath,
  fileName,
  mimeType,
  fileSizeBytes,
  fileBytes,
  totalPages,
  studentCode,
  studentName,
  existingWritingCount = 0,
}: {
  supabase: Awaited<ReturnType<typeof requireOwnerForAction>>["supabase"];
  userId: string;
  studentId: string;
  sessionId: string;
  subjectId: string | null;
  title: string;
  submissionType: "image" | "pdf";
  storagePath: string;
  fileName: string | null;
  mimeType: string;
  fileSizeBytes: number | null;
  fileBytes: Uint8Array;
  totalPages: number;
  studentCode: string;
  studentName: string;
  existingWritingCount?: number;
}) {
  const { extraction, writingGradings, modelUsed } =
    await analyzeUploadedSubmissionFile({
      fileBytes,
      mimeType,
      fileName: fileName ?? title,
      totalPages,
      studentCode,
      studentName,
    });

  const safeBase = sanitizeStorageFileName(title);

  async function resolveSectionFile(
    sectionSlug: string,
    rawPages: number[]
  ): Promise<{
    storagePath: string;
    fileName: string;
    mimeType: string;
    fileSizeBytes: number;
    pageNumbers: number[];
    isSplitFile: boolean;
  }> {
    const cleanPages = cleanSectionPageNumbers(rawPages, totalPages);

    if (
      submissionType === "pdf" &&
      totalPages > 1 &&
      cleanPages.length > 0 &&
      cleanPages.length < totalPages
    ) {
      try {
        const splitBytes = await extractPdfPages(fileBytes, cleanPages);
        if (splitBytes && splitBytes.byteLength > 0) {
          const splitName = `${safeBase}-${sectionSlug}.pdf`;
          const splitPath = `${userId}/${studentId}/${sessionId}/${crypto.randomUUID()}-${splitName}`;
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
      storagePath,
      fileName: fileName ?? `${safeBase}.pdf`,
      mimeType,
      fileSizeBytes: fileSizeBytes ?? fileBytes.byteLength,
      pageNumbers: cleanPages.length > 0 ? cleanPages : [1],
      isSplitFile: false,
    };
  }

  const remainingSlots = Math.max(
    0,
    MAX_WRITING_TASKS_PER_SESSION - existingWritingCount
  );
  const extractedTasks = extraction.writingTasks.slice(0, remainingSlots);
  const extractedGradings = writingGradings.slice(0, extractedTasks.length);

  const [vocabFile, grammarFile, writingFiles] = await Promise.all([
    resolveSectionFile("vocabulary", extraction.vocabulary.pageNumbers),
    resolveSectionFile("grammar", extraction.grammar.pageNumbers),
    Promise.all(
      extractedTasks.map((task, idx) =>
        resolveSectionFile(`writing-de-${idx + 1}`, task.pageNumbers)
      )
    ),
  ]);

  const validGradings = extractedGradings.filter(
    (g): g is B1WriteGrading => g !== null
  );

  const [writingPractice, vocabPractice] = await Promise.all([
    validGradings.length > 0
      ? tryBuildPracticeFromMultipleWritings({
          studentCode,
          studentName,
          writingGradings: validGradings,
        })
      : Promise.resolve({ writingGrammarItems: [], practiceSet: null }),
    extraction.vocabulary.items.length > 0
      ? tryBuildVocabPractice({
          studentCode,
          studentName,
          items: extraction.vocabulary.items,
        })
      : Promise.resolve({ practiceSet: null }),
  ]);

  const mergedGrammarItems = mergeGrammarPairs(
    extraction.grammar.items,
    writingPractice.writingGrammarItems
  );
  const grammarFound =
    extraction.grammar.found || writingPractice.writingGrammarItems.length > 0;
  const grammarSummaryVi =
    validGradings.length > 1
      ? `Đã gộp các lỗi ngữ pháp từ ${validGradings.length} đề Writing trong buổi thành 1 file kèm bộ bài tập theo từng lỗi.`
      : extraction.grammar.summaryVi ||
        (writingPractice.writingGrammarItems.length > 0
          ? "Đã tự động tổng hợp các lỗi ngữ pháp từ bài Writing và sinh bộ bài tập theo từng lỗi."
          : "");

  const rowsToInsert = [
    {
      owner_id: userId,
      session_id: sessionId,
      student_id: studentId,
      subject_id: subjectId,
      section_kind: "vocabulary" as const,
      title: `${title} — Từ vựng`,
      submission_type: submissionType,
      storage_path: vocabFile.storagePath,
      file_name: vocabFile.fileName,
      mime_type: vocabFile.mimeType,
      file_size_bytes: vocabFile.fileSizeBytes,
      page_numbers: vocabFile.pageNumbers,
      ai_analysis: {
        found: extraction.vocabulary.found,
        items: extraction.vocabulary.items,
        summaryVi: extraction.vocabulary.summaryVi,
        practiceSet: vocabPractice.practiceSet,
      },
      teacher_feedback: buildVocabFeedbackWithPractice(
        extraction.vocabulary.items,
        extraction.vocabulary.summaryVi,
        vocabPractice.practiceSet
      ),
    },
    {
      owner_id: userId,
      session_id: sessionId,
      student_id: studentId,
      subject_id: subjectId,
      section_kind: "grammar" as const,
      title: `${title} — Ngữ pháp`,
      submission_type: submissionType,
      storage_path: grammarFile.storagePath,
      file_name: grammarFile.fileName,
      mime_type: grammarFile.mimeType,
      file_size_bytes: grammarFile.fileSizeBytes,
      page_numbers: grammarFile.pageNumbers,
      ai_analysis: {
        found: grammarFound,
        items: mergedGrammarItems,
        summaryVi: grammarSummaryVi,
        practiceSet: writingPractice.practiceSet,
      },
      teacher_feedback: buildGrammarFeedbackWithPractice(
        mergedGrammarItems,
        grammarSummaryVi,
        writingPractice.practiceSet
      ),
    },
  ];

  const writingRows: Array<{
    owner_id: string;
    session_id: string;
    student_id: string;
    subject_id: string | null;
    section_kind: "writing";
    title: string;
    submission_type: "image" | "pdf";
    storage_path: string;
    file_name: string;
    mime_type: string;
    file_size_bytes: number;
    page_numbers: number[];
    ocr_text: string | null;
    ai_analysis: Record<string, unknown>;
    teacher_feedback: string | null;
  }> = [];

  if (extractedTasks.length > 0) {
    extractedTasks.forEach((task, idx) => {
      const wFile = writingFiles[idx];
      const grading = extractedGradings[idx] ?? null;
      const taskNumber = existingWritingCount + idx + 1;
      const writingComment = grading
        ? buildDefaultWritingComment(grading)
        : task.ocrText.trim().length > 0
          ? "Đã OCR bài viết Writing. Bấm để kiểm tra đề bài, bài làm và chấm AI."
          : null;

      writingRows.push({
        owner_id: userId,
        session_id: sessionId,
        student_id: studentId,
        subject_id: subjectId,
        section_kind: "writing",
        title: `${title} — Writing — Đề ${taskNumber}`,
        submission_type: submissionType,
        storage_path: wFile?.storagePath ?? storagePath,
        file_name: wFile?.fileName ?? fileName ?? `${safeBase}.pdf`,
        mime_type: wFile?.mimeType ?? mimeType,
        file_size_bytes: wFile?.fileSizeBytes ?? fileSizeBytes ?? fileBytes.byteLength,
        page_numbers: wFile?.pageNumbers ?? [1],
        ocr_text: task.ocrText || null,
        ai_analysis: {
          found: true,
          taskPrompt: task.taskPrompt,
          part: task.part,
          taskType: task.taskType,
          grading,
        },
        teacher_feedback: writingComment,
      });
    });
  } else if (existingWritingCount === 0) {
    writingRows.push({
      owner_id: userId,
      session_id: sessionId,
      student_id: studentId,
      subject_id: subjectId,
      section_kind: "writing",
      title: `${title} — Writing — Đề 1`,
      submission_type: submissionType,
      storage_path: storagePath,
      file_name: fileName ?? `${safeBase}.pdf`,
      mime_type: mimeType,
      file_size_bytes: fileSizeBytes ?? fileBytes.byteLength,
      page_numbers: [1],
      ocr_text: null,
      ai_analysis: {
        found: false,
        taskPrompt: "",
        part: 1,
        taskType: "email",
        grading: null,
      },
      teacher_feedback: null,
    });
  }

  const allSplitFiles =
    vocabFile.isSplitFile &&
    grammarFile.isSplitFile &&
    writingRows.every((row) => row.storage_path !== storagePath);

  return {
    rowsToInsert: [...rowsToInsert, ...writingRows],
    allSplitFiles,
    modelUsed,
  };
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

    const [{ data: student }, { data: blob, error: dlErr }, { count: writingCountRaw }] =
      await Promise.all([
        supabase
          .from("students")
          .select("id, student_code, full_name")
          .eq("id", input.studentId)
          .eq("owner_id", userId)
          .maybeSingle(),
        supabase.storage.from("tutor-files").download(input.storagePath),
        supabase
          .from("submissions")
          .select("id", { count: "exact", head: true })
          .eq("session_id", input.sessionId)
          .eq("student_id", input.studentId)
          .eq("owner_id", userId)
          .eq("section_kind", "writing"),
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
      const { rowsToInsert, allSplitFiles } = await buildSplitSectionRows({
        supabase,
        userId,
        studentId: input.studentId,
        sessionId: input.sessionId,
        subjectId: input.subjectId,
        title: input.title,
        submissionType: input.submissionType === "pdf" ? "pdf" : "image",
        storagePath: input.storagePath,
        fileName: input.fileName ?? null,
        mimeType: input.mimeType,
        fileSizeBytes: input.fileSizeBytes ?? null,
        fileBytes,
        totalPages,
        studentCode: student.student_code,
        studentName: student.full_name,
        existingWritingCount: writingCountRaw ?? 0,
      });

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
      if (allSplitFiles) {
        await supabase.storage.from("tutor-files").remove([input.storagePath]);
      }

      revalidatePath(`/students/${input.studentId}`);
      revalidatePath(`/students/${input.studentId}/sessions/${input.sessionId}`);
      return { ok: true, createdCount: rowsToInsert.length };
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

/** Chạy lại AI phân tích cho bài làm đã lưu (PDF/ảnh tách hoặc cập nhật phần, text chấm lại Writing / sinh 2 PDF Ngữ pháp). */
export async function reanalyzeSubmissionAction(rawInput: unknown): Promise<{
  ok: boolean;
  mode?: "updated" | "split";
  createdCount?: number;
  modelUsed?: string;
  warning?: string;
  error?: string;
}> {
  try {
    const parsed = reanalyzeSubmissionSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Dữ liệu yêu cầu phân tích lại không hợp lệ.",
      };
    }

    const { supabase, userId } = await requireOwnerForAction();
    const input = parsed.data;

    const [{ data: student }, { data: submissionRaw }] = await Promise.all([
      supabase
        .from("students")
        .select("id, student_code, full_name")
        .eq("id", input.studentId)
        .eq("owner_id", userId)
        .maybeSingle(),
      supabase
        .from("submissions")
        .select("*")
        .eq("id", input.submissionId)
        .eq("student_id", input.studentId)
        .eq("session_id", input.sessionId)
        .eq("owner_id", userId)
        .maybeSingle(),
    ]);

    if (!student || !submissionRaw) {
      return { ok: false, error: "Không tìm thấy bài làm hoặc học sinh." };
    }

    const submission = submissionRaw as SubmissionRow;

    if (submission.submission_type === "audio") {
      return { ok: false, error: "Không hỗ trợ phân tích AI cho tệp âm thanh." };
    }

    if (submission.section_kind === "vocabulary" && !submission.storage_path) {
      const existingVocab = vocabSectionAnalysisSchema.safeParse(
        submission.ai_analysis
      );
      const savedItems = existingVocab.success ? existingVocab.data.items : [];
      if (savedItems.length === 0) {
        return {
          ok: false,
          error:
            "Mục Từ vựng này chưa có danh sách từ nào để tạo 2 file PDF bài tập.",
        };
      }

      const { practiceSet, modelUsed } = await generateVocabPracticeFromItems({
        studentCode: student.student_code,
        studentName: student.full_name,
        items: savedItems,
      });

      const nextSummary = existingVocab.success
        ? existingVocab.data.summaryVi
        : "";
      const { error: updateErr } = await supabase
        .from("submissions")
        .update({
          ai_analysis: {
            found: true,
            items: savedItems,
            summaryVi: nextSummary,
            practiceSet,
          },
          teacher_feedback: buildVocabFeedbackWithPractice(
            savedItems,
            nextSummary,
            practiceSet
          ),
        })
        .eq("id", submission.id)
        .eq("owner_id", userId);

      if (updateErr) {
        return {
          ok: false,
          error: `Không lưu được bộ bài tập Từ vựng: ${updateErr.message}`,
        };
      }

      revalidatePath(`/students/${input.studentId}`);
      revalidatePath(`/students/${input.studentId}/sessions/${input.sessionId}`);
      return { ok: true, mode: "updated", modelUsed };
    }

    if (submission.section_kind === "grammar" && !submission.storage_path) {
      const synced = await syncSessionWritingGrammarPractice({
        supabase,
        userId,
        studentId: input.studentId,
        sessionId: input.sessionId,
        subjectId: submission.subject_id,
        studentCode: student.student_code,
        studentName: student.full_name,
        targetGrammarSubmissionId: submission.id,
        throwOnPracticeError: true,
      });

      if (synced.practiceSet || synced.warning) {
        revalidatePath(`/students/${input.studentId}`);
        revalidatePath(`/students/${input.studentId}/sessions/${input.sessionId}`);
        return {
          ok: true,
          mode: "updated",
          warning: synced.warning,
        };
      }

      const existingGrammar = grammarSectionAnalysisSchema.safeParse(
        submission.ai_analysis
      );
      const savedItems = existingGrammar.success ? existingGrammar.data.items : [];
      const errorsFromPairs = buildWritingErrorsFromGrammarPairs(savedItems);

      if (errorsFromPairs.length === 0) {
        return {
          ok: false,
          error:
            "Chưa phát hiện lỗi ngữ pháp từ bài Writing trong buổi này để tạo bộ bài tập.",
        };
      }

      const { practiceSet, modelUsed } =
        await generateGrammarPracticeFromWritingErrors({
          studentCode: student.student_code,
          studentName: student.full_name,
          indicativeLevel: "B1",
          grammarErrors: errorsFromPairs,
        });

      const nextSummary =
        (existingGrammar.success ? existingGrammar.data.summaryVi : "") ||
        "Lỗi ngữ pháp trích từ bài Writing kèm bộ bài tập luyện tập theo từng lỗi.";

      const { error: updateErr } = await supabase
        .from("submissions")
        .update({
          ai_analysis: {
            found: true,
            items: savedItems,
            summaryVi: nextSummary,
            practiceSet,
          },
          teacher_feedback: buildGrammarFeedbackWithPractice(
            savedItems,
            nextSummary,
            practiceSet
          ),
        })
        .eq("id", submission.id)
        .eq("owner_id", userId);

      if (updateErr) {
        return {
          ok: false,
          error: `Không lưu được bộ bài tập Ngữ pháp: ${updateErr.message}`,
        };
      }

      revalidatePath(`/students/${input.studentId}`);
      revalidatePath(`/students/${input.studentId}/sessions/${input.sessionId}`);
      return { ok: true, mode: "updated", modelUsed };
    }

    if (submission.submission_type === "text" && !submission.storage_path) {
      const textToGrade = (
        submission.ocr_text ??
        submission.text_content ??
        ""
      ).trim();
      if (textToGrade.length < 5) {
        return {
          ok: false,
          error: "Bài làm text cần ít nhất 5 ký tự để AI phân tích lại.",
        };
      }

      const existingWriting = submission.ai_analysis
        ? writingSectionAnalysisSchema.safeParse(submission.ai_analysis)
        : null;
      const taskPrompt = existingWriting?.success
        ? existingWriting.data.taskPrompt
        : "";
      const part = existingWriting?.success ? existingWriting.data.part : 1;
      const taskType = existingWriting?.success
        ? existingWriting.data.taskType
        : "email";

      const { grading, modelUsed } = await gradeWritingStrictlyWithRubric({
        studentCode: student.student_code,
        studentName: student.full_name,
        ocrText: textToGrade,
        taskPrompt,
        part,
        taskType,
      });

      const teacherFeedback = buildDefaultWritingComment(grading);
      const { error: updateErr } = await supabase
        .from("submissions")
        .update({
          section_kind: "writing",
          ocr_text: textToGrade,
          ai_analysis: {
            found: true,
            taskPrompt,
            part,
            taskType,
            grading,
          },
          teacher_feedback: teacherFeedback,
        })
        .eq("id", submission.id)
        .eq("owner_id", userId);

      if (updateErr) {
        return {
          ok: false,
          error: `Không lưu được kết quả phân tích lại: ${updateErr.message}`,
        };
      }

      const synced = await syncSessionWritingGrammarPractice({
        supabase,
        userId,
        studentId: input.studentId,
        sessionId: input.sessionId,
        subjectId: submission.subject_id,
        studentCode: student.student_code,
        studentName: student.full_name,
      });

      revalidatePath(`/students/${input.studentId}`);
      revalidatePath(`/students/${input.studentId}/sessions/${input.sessionId}`);
      return { ok: true, mode: "updated", modelUsed, warning: synced.warning };
    }

    if (!submission.storage_path) {
      return { ok: false, error: "Bài làm này không có tệp đính kèm để phân tích lại." };
    }

    const { data: blob, error: dlErr } = await supabase.storage
      .from("tutor-files")
      .download(submission.storage_path);

    if (dlErr || !blob) {
      return {
        ok: false,
        error: `Không tải được tệp bài làm từ Storage: ${dlErr?.message ?? ""}`,
      };
    }

    const fileBytes = new Uint8Array(await blob.arrayBuffer());
    const submissionType: "image" | "pdf" =
      submission.submission_type === "pdf" ? "pdf" : "image";
    const resolvedMimeType =
      submission.mime_type ||
      (submissionType === "pdf" ? "application/pdf" : "image/jpeg");

    let totalPages = 1;
    if (submissionType === "pdf") {
      try {
        totalPages = Math.max(1, await getPdfPageCount(fileBytes));
      } catch {
        totalPages = 1;
      }
    }

    if (
      submission.section_kind === "vocabulary" ||
      submission.section_kind === "grammar" ||
      submission.section_kind === "writing"
    ) {
      const { extraction, writingGradings, modelUsed } =
        await analyzeUploadedSubmissionFile({
          fileBytes,
          mimeType: resolvedMimeType,
          fileName: submission.file_name ?? submission.title,
          totalPages,
          studentCode: student.student_code,
          studentName: student.full_name,
        });

      let secondaryWarning: string | undefined;

      if (submission.section_kind === "vocabulary") {
        const cleanPages = cleanSectionPageNumbers(
          extraction.vocabulary.pageNumbers,
          totalPages
        );
        const existingVocabParsed = vocabSectionAnalysisSchema.safeParse(
          submission.ai_analysis
        );
        const preservedPracticeSet = existingVocabParsed.success
          ? existingVocabParsed.data.practiceSet ?? null
          : null;

        const vocabPractice =
          extraction.vocabulary.items.length > 0
            ? await tryBuildVocabPractice({
                studentCode: student.student_code,
                studentName: student.full_name,
                items: extraction.vocabulary.items,
              })
            : { practiceSet: null, warning: undefined };

        const nextPracticeSet =
          vocabPractice.practiceSet ?? preservedPracticeSet;
        secondaryWarning = vocabPractice.warning;

        const { error: updateErr } = await supabase
          .from("submissions")
          .update({
            ...(cleanPages.length > 0 ? { page_numbers: cleanPages } : {}),
            ai_analysis: {
              found: extraction.vocabulary.found,
              items: extraction.vocabulary.items,
              summaryVi: extraction.vocabulary.summaryVi,
              practiceSet: nextPracticeSet,
            },
            teacher_feedback: buildVocabFeedbackWithPractice(
              extraction.vocabulary.items,
              extraction.vocabulary.summaryVi,
              nextPracticeSet
            ),
          })
          .eq("id", submission.id)
          .eq("owner_id", userId);

        if (updateErr) {
          return {
            ok: false,
            error: `Không lưu được kết quả Từ vựng mới: ${updateErr.message}`,
          };
        }
      } else if (submission.section_kind === "grammar") {
        const cleanPages = cleanSectionPageNumbers(
          extraction.grammar.pageNumbers,
          totalPages
        );
        const existingGrammarParsed = grammarSectionAnalysisSchema.safeParse(
          submission.ai_analysis
        );
        const preservedPracticeSet = existingGrammarParsed.success
          ? existingGrammarParsed.data.practiceSet ?? null
          : null;

        const { error: updateErr } = await supabase
          .from("submissions")
          .update({
            ...(cleanPages.length > 0 ? { page_numbers: cleanPages } : {}),
            ai_analysis: {
              found: extraction.grammar.found,
              items: extraction.grammar.items,
              summaryVi: extraction.grammar.summaryVi,
              practiceSet: preservedPracticeSet,
            },
            teacher_feedback: buildGrammarFeedbackWithPractice(
              extraction.grammar.items,
              extraction.grammar.summaryVi,
              preservedPracticeSet
            ),
          })
          .eq("id", submission.id)
          .eq("owner_id", userId);

        if (updateErr) {
          return {
            ok: false,
            error: `Không lưu được kết quả Ngữ pháp mới: ${updateErr.message}`,
          };
        }

        const synced = await syncSessionWritingGrammarPractice({
          supabase,
          userId,
          studentId: input.studentId,
          sessionId: input.sessionId,
          subjectId: submission.subject_id,
          studentCode: student.student_code,
          studentName: student.full_name,
          targetGrammarSubmissionId: submission.id,
        });
        if (synced.practiceSet || synced.warning) {
          secondaryWarning = synced.warning;
        } else if (extraction.grammar.items.length > 0) {
          const fallbackErrors = buildWritingErrorsFromGrammarPairs(
            extraction.grammar.items
          );
          if (fallbackErrors.length > 0) {
            const { practiceSet } =
              await generateGrammarPracticeFromWritingErrors({
                studentCode: student.student_code,
                studentName: student.full_name,
                indicativeLevel: "B1",
                grammarErrors: fallbackErrors,
              });
            await supabase
              .from("submissions")
              .update({
                ai_analysis: {
                  found: true,
                  items: extraction.grammar.items,
                  summaryVi: extraction.grammar.summaryVi,
                  practiceSet,
                },
                teacher_feedback: buildGrammarFeedbackWithPractice(
                  extraction.grammar.items,
                  extraction.grammar.summaryVi,
                  practiceSet
                ),
              })
              .eq("id", submission.id)
              .eq("owner_id", userId);
          }
        }
      } else {
        const primaryTask = extraction.writingTasks[0] ?? null;
        const primaryGrading = writingGradings[0] ?? null;
        const cleanPages = primaryTask
          ? cleanSectionPageNumbers(primaryTask.pageNumbers, totalPages)
          : [];
        const writingComment = primaryGrading
          ? buildDefaultWritingComment(primaryGrading)
          : primaryTask && primaryTask.ocrText.trim().length > 0
            ? "Đã OCR bài viết Writing. Bấm để xem văn bản OCR và chấm điểm AI."
            : "Không phát hiện bài viết Writing trong tệp.";

        const { error: updateErr } = await supabase
          .from("submissions")
          .update({
            ...(cleanPages.length > 0 ? { page_numbers: cleanPages } : {}),
            ocr_text: primaryTask?.ocrText || submission.ocr_text,
            ai_analysis: {
              found: Boolean(primaryTask),
              taskPrompt: primaryTask?.taskPrompt ?? "",
              part: primaryTask?.part ?? 1,
              taskType: primaryTask?.taskType ?? "email",
              grading: primaryGrading,
            },
            teacher_feedback: writingComment,
          })
          .eq("id", submission.id)
          .eq("owner_id", userId);

        if (updateErr) {
          return {
            ok: false,
            error: `Không lưu được kết quả Writing mới: ${updateErr.message}`,
          };
        }

        if (primaryGrading) {
          const synced = await syncSessionWritingGrammarPractice({
            supabase,
            userId,
            studentId: input.studentId,
            sessionId: input.sessionId,
            subjectId: submission.subject_id,
            studentCode: student.student_code,
            studentName: student.full_name,
          });
          secondaryWarning = synced.warning;
        }
      }

      revalidatePath(`/students/${input.studentId}`);
      revalidatePath(`/students/${input.studentId}/sessions/${input.sessionId}`);
      return {
        ok: true,
        mode: "updated",
        modelUsed,
        warning: secondaryWarning,
      };
    }

    const { count: existingWritingCountRaw } = await supabase
      .from("submissions")
      .select("id", { count: "exact", head: true })
      .eq("session_id", input.sessionId)
      .eq("student_id", input.studentId)
      .eq("owner_id", userId)
      .eq("section_kind", "writing");

    const { rowsToInsert, allSplitFiles, modelUsed } =
      await buildSplitSectionRows({
        supabase,
        userId,
        studentId: input.studentId,
        sessionId: input.sessionId,
        subjectId: submission.subject_id,
        title: submission.title,
        submissionType,
        storagePath: submission.storage_path,
        fileName: submission.file_name,
        mimeType: resolvedMimeType,
        fileSizeBytes: submission.file_size_bytes,
        fileBytes,
        totalPages,
        studentCode: student.student_code,
        studentName: student.full_name,
        existingWritingCount: existingWritingCountRaw ?? 0,
      });

    const { error: insertErr } = await supabase
      .from("submissions")
      .insert(rowsToInsert);

    if (insertErr) {
      return {
        ok: false,
        error: `Không lưu được 3 phần bài làm: ${insertErr.message}`,
      };
    }

    const { error: deleteErr } = await supabase
      .from("submissions")
      .delete()
      .eq("id", submission.id)
      .eq("owner_id", userId);

    if (!deleteErr && allSplitFiles) {
      const { count } = await supabase
        .from("submissions")
        .select("id", { count: "exact", head: true })
        .eq("owner_id", userId)
        .eq("storage_path", submission.storage_path);

      if ((count ?? 0) === 0) {
        await supabase.storage.from("tutor-files").remove([submission.storage_path]);
      }
    }

    revalidatePath(`/students/${input.studentId}`);
    revalidatePath(`/students/${input.studentId}/sessions/${input.sessionId}`);
    return {
      ok: true,
      mode: "split",
      createdCount: rowsToInsert.length,
      modelUsed,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Lỗi phân tích lại bài làm bằng AI.",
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

    const patch: {
      teacher_feedback: string | null;
      ocr_text?: string;
      ai_analysis?: Record<string, unknown>;
    } = {
      teacher_feedback: input.teacherFeedback || null,
    };
    if (input.ocrText !== undefined) {
      patch.ocr_text = input.ocrText;
    }

    if (
      input.taskPrompt !== undefined ||
      input.part !== undefined ||
      input.taskType !== undefined
    ) {
      const { data: existingSub } = await supabase
        .from("submissions")
        .select("ai_analysis")
        .eq("id", input.submissionId)
        .eq("student_id", input.studentId)
        .eq("session_id", input.sessionId)
        .eq("owner_id", userId)
        .maybeSingle();

      const parsedExisting = existingSub?.ai_analysis
        ? writingSectionAnalysisSchema.safeParse(existingSub.ai_analysis)
        : null;

      patch.ai_analysis = parsedExisting?.success
        ? {
            ...parsedExisting.data,
            taskPrompt:
              input.taskPrompt !== undefined
                ? input.taskPrompt
                : parsedExisting.data.taskPrompt,
            part:
              input.part !== undefined ? input.part : parsedExisting.data.part,
            taskType:
              input.taskType !== undefined
                ? input.taskType
                : parsedExisting.data.taskType,
          }
        : {
            found: true,
            taskPrompt: input.taskPrompt ?? "",
            part: input.part ?? 1,
            taskType: input.taskType ?? "email",
            grading: null,
          };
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
  warning?: string;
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
        .select("id, subject_id")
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

    const synced = await syncSessionWritingGrammarPractice({
      supabase,
      userId,
      studentId: input.studentId,
      sessionId: input.sessionId,
      subjectId: existingSub.subject_id,
      studentCode: student.student_code,
      studentName: student.full_name,
    });

    revalidatePath(`/students/${input.studentId}`);
    revalidatePath(`/students/${input.studentId}/sessions/${input.sessionId}`);
    return { ok: true, teacherFeedback, warning: synced.warning };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Lỗi chấm Writing theo Write.json.",
    };
  }
}

export async function updateSubmissionPairsAction(rawInput: unknown): Promise<{
  ok: boolean;
  count?: number;
  teacherFeedback?: string;
  error?: string;
}> {
  try {
    const parsed = updateSubmissionPairsSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        ok: false,
        error:
          parsed.error.issues[0]?.message ??
          "Dữ liệu bảng Từ vựng / Ngữ pháp không hợp lệ.",
      };
    }

    const { supabase, userId } = await requireOwnerForAction();
    const input = parsed.data;

    const { data: sub, error: fetchErr } = await supabase
      .from("submissions")
      .select("id, section_kind, ai_analysis")
      .eq("id", input.submissionId)
      .eq("student_id", input.studentId)
      .eq("session_id", input.sessionId)
      .eq("owner_id", userId)
      .maybeSingle();

    if (fetchErr || !sub) {
      return { ok: false, error: "Không tìm thấy phần bài làm cần cập nhật." };
    }

    if (sub.section_kind !== "vocabulary" && sub.section_kind !== "grammar") {
      return {
        ok: false,
        error: "Chỉ hỗ trợ sửa thủ công danh sách cho mục Từ vựng và Ngữ pháp.",
      };
    }

    let nextAnalysis: Record<string, unknown>;
    let nextTeacherFeedback: string;

    if (sub.section_kind === "vocabulary") {
      const existing = vocabSectionAnalysisSchema.safeParse(sub.ai_analysis);
      const summaryVi = existing.success ? existing.data.summaryVi : "";
      const practiceSet = existing.success
        ? existing.data.practiceSet ?? null
        : null;
      const items: VocabPair[] = input.items.map((row) => ({
        word: row.term,
        meaningVi: row.meaningVi,
      }));
      nextAnalysis = {
        found: items.length > 0,
        items,
        summaryVi,
        practiceSet,
      };
      nextTeacherFeedback = buildVocabFeedbackWithPractice(
        items,
        summaryVi,
        practiceSet
      );
    } else {
      const existing = grammarSectionAnalysisSchema.safeParse(sub.ai_analysis);
      const summaryVi = existing.success ? existing.data.summaryVi : "";
      const practiceSet = existing.success
        ? existing.data.practiceSet ?? null
        : null;
      const items: GrammarPair[] = input.items.map((row) => ({
        phrase: row.term,
        meaningVi: row.meaningVi,
      }));
      nextAnalysis = {
        found: items.length > 0,
        items,
        summaryVi,
        practiceSet,
      };
      nextTeacherFeedback = buildGrammarFeedbackWithPractice(
        items,
        summaryVi,
        practiceSet
      );
    }

    const { error: updateErr } = await supabase
      .from("submissions")
      .update({
        ai_analysis: nextAnalysis,
        teacher_feedback: nextTeacherFeedback,
      })
      .eq("id", sub.id)
      .eq("owner_id", userId);

    if (updateErr) {
      return {
        ok: false,
        error: `Không lưu được danh sách: ${updateErr.message}`,
      };
    }

    revalidatePath(`/students/${input.studentId}`);
    revalidatePath(`/students/${input.studentId}/sessions/${input.sessionId}`);
    return {
      ok: true,
      count: input.items.length,
      teacherFeedback: nextTeacherFeedback,
    };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : "Lỗi cập nhật bảng Từ vựng / Ngữ pháp.",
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
