"use server";

import { revalidatePath } from "next/cache";
import type { SupabaseClient } from "@supabase/supabase-js";
import { buildShiftedPhasesFromTemplate } from "@/lib/date-utils";
import { deleteStudentConfirmSchema } from "@/lib/schemas/note-submission";
import {
  addSubjectToStudentSchema,
  createStudentSchema,
} from "@/lib/schemas/student-subject";
import {
  DEFAULT_B1_PRELIM_TEMPLATE,
  DEFAULT_ESL_TEMPLATE,
  type PlanPhaseTemplate,
} from "@/lib/schemas/template";
import { requireOwnerForAction } from "@/lib/supabase/auth";
import type { SubjectTemplateRow } from "@/lib/types/database";

export interface DeleteStudentResult {
  ok: boolean;
  error?: string;
}

async function listFolderFilesRecursive(
  supabase: SupabaseClient,
  bucket: string,
  prefix: string
): Promise<string[]> {
  const { data: items, error } = await supabase.storage
    .from(bucket)
    .list(prefix, { limit: 1000 });

  if (error || !items) return [];

  const paths: string[] = [];
  for (const item of items) {
    const fullPath = `${prefix}/${item.name}`;
    if (item.id === null) {
      const nested = await listFolderFilesRecursive(supabase, bucket, fullPath);
      paths.push(...nested);
    } else {
      paths.push(fullPath);
    }
  }
  return paths;
}

export async function deleteStudentAllDataAction(
  rawInput: unknown
): Promise<DeleteStudentResult> {
  try {
    const parsed = deleteStudentConfirmSchema.safeParse(rawInput);
    if (!parsed.success) {
      return { ok: false, error: "Dữ liệu xác nhận không hợp lệ." };
    }

    const { supabase, userId } = await requireOwnerForAction();
    const { studentId, confirmCode } = parsed.data;

    const [{ data: student, error: studentError }, { data: submissions }] =
      await Promise.all([
        supabase
          .from("students")
          .select("id, student_code")
          .eq("id", studentId)
          .eq("owner_id", userId)
          .maybeSingle(),
        supabase
          .from("submissions")
          .select("storage_path")
          .eq("student_id", studentId)
          .eq("owner_id", userId)
          .not("storage_path", "is", null),
      ]);

    if (studentError || !student) {
      return { ok: false, error: "Không tìm thấy học sinh cần xóa." };
    }

    if (confirmCode.trim().toLowerCase() !== student.student_code.toLowerCase()) {
      return {
        ok: false,
        error: `Mã xác nhận chưa khớp. Vui lòng nhập đúng "${student.student_code}".`,
      };
    }

    // Collect all storage objects from both folder listing and DB rows
    const folderPaths = await listFolderFilesRecursive(
      supabase,
      "tutor-files",
      `${userId}/${student.id}`
    );

    const dbPaths = (submissions ?? [])
      .map((s) => s.storage_path)
      .filter((p): p is string => Boolean(p));

    const uniquePaths = Array.from(new Set([...folderPaths, ...dbPaths]));
    if (uniquePaths.length > 0) {
      await supabase.storage.from("tutor-files").remove(uniquePaths);
    }

    const { error: deleteError } = await supabase
      .from("students")
      .delete()
      .eq("id", student.id)
      .eq("owner_id", userId);

    if (deleteError) {
      return {
        ok: false,
        error: `Không xóa được dữ liệu học sinh: ${deleteError.message}`,
      };
    }

    revalidatePath("/");
    revalidatePath(`/students/${student.id}`);
    revalidatePath("/schedule");
    revalidatePath("/exams");
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : "Đã xảy ra lỗi khi xóa toàn bộ dữ liệu học sinh.",
    };
  }
}

export async function createStudentAction(rawInput: unknown): Promise<{
  ok: boolean;
  studentId?: string;
  error?: string;
}> {
  try {
    const parsed = createStudentSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        ok: false,
        error:
          parsed.error.issues[0]?.message ?? "Thông tin học sinh không hợp lệ.",
      };
    }

    const { supabase, userId } = await requireOwnerForAction();
    const input = parsed.data;
    const normalizedCode = input.studentCode.toUpperCase();

    const { data: existing } = await supabase
      .from("students")
      .select("id")
      .eq("owner_id", userId)
      .eq("student_code", normalizedCode)
      .maybeSingle();

    if (existing) {
      return {
        ok: false,
        error: `Mã học sinh "${normalizedCode}" đã tồn tại. Vui lòng dùng mã khác.`,
      };
    }

    let templates: SubjectTemplateRow[] | null = null;
    if (input.templateIds.length > 0) {
      const fetched = await supabase
        .from("subject_templates")
        .select("*")
        .eq("owner_id", userId)
        .in("id", input.templateIds);
      templates = (fetched.data ?? null) as SubjectTemplateRow[] | null;
    }

    if (!templates || templates.length === 0) {
      // Auto-ensure default 4-skills backing templates exist (DB schema compatibility)
      await supabase.from("subject_templates").upsert(
        [DEFAULT_ESL_TEMPLATE, DEFAULT_B1_PRELIM_TEMPLATE].map((tpl) => ({
          owner_id: userId,
          code: tpl.code,
          name: tpl.name,
          description: tpl.description,
          parameters: tpl.parameters,
          default_phases: tpl.defaultPhases,
        })),
        { onConflict: "owner_id,code" }
      );
      const refetch = await supabase
        .from("subject_templates")
        .select("*")
        .eq("owner_id", userId)
        .in("code", ["ESL", "B1_PRELIM"]);
      templates = (refetch.data ?? null) as SubjectTemplateRow[] | null;
    }

    const selectedTemplates = templates ?? [];
    if (selectedTemplates.length === 0) {
      return {
        ok: false,
        error: "Không tìm thấy template môn học hợp lệ.",
      };
    }

    const { data: student, error: studentError } = await supabase
      .from("students")
      .insert({
        owner_id: userId,
        student_code: normalizedCode,
        full_name: input.fullName,
        target_level: input.targetLevel || null,
        start_date: input.startDate,
        end_date: input.endDate || null,
        notes: input.notes || null,
        is_demo: false,
      })
      .select("id")
      .single();

    if (studentError || !student) {
      return {
        ok: false,
        error: `Không tạo được học sinh: ${studentError?.message ?? ""}`,
      };
    }

    const createdSubjectIds: string[] = [];

    for (const tpl of selectedTemplates) {
      const { data: subject, error: subjectErr } = await supabase
        .from("subjects")
        .insert({
          owner_id: userId,
          student_id: student.id,
          template_id: tpl.id,
          code: tpl.code,
          name: tpl.name,
          custom_parameters: [],
          current_phase_index: 1,
          status: "active",
        })
        .select("id")
        .single();

      if (subjectErr || !subject) {
        return {
          ok: false,
          error: `Không tạo được môn ${tpl.code}: ${subjectErr?.message ?? ""}`,
        };
      }
      createdSubjectIds.push(subject.id);

      const shiftedPhases = buildShiftedPhasesFromTemplate(
        (tpl.default_phases ?? []) as PlanPhaseTemplate[],
        input.startDate
      );
      const lastPhaseEnd =
        shiftedPhases[shiftedPhases.length - 1]?.endDate ?? null;

      const { data: plan, error: planErr } = await supabase
        .from("plans")
        .insert({
          owner_id: userId,
          subject_id: subject.id,
          title: `Lộ trình ${tpl.code}`,
          start_date: input.startDate,
          end_date: input.endDate || lastPhaseEnd,
        })
        .select("id")
        .single();

      if (planErr || !plan) {
        return {
          ok: false,
          error: `Không tạo được Plan cho ${tpl.code}: ${planErr?.message ?? ""}`,
        };
      }

      const { error: phasesErr } = await supabase.from("plan_phases").insert(
        shiftedPhases.map((p) => ({
          owner_id: userId,
          plan_id: plan.id,
          phase_number: p.phaseNumber,
          name: p.name,
          start_date: p.startDate,
          end_date: p.endDate,
          sessions_per_week: p.sessionsPerWeek,
          delivery_mode: p.deliveryMode,
          expected_vocab: p.expectedVocab,
          expected_grammar: p.expectedGrammar,
          expected_skills: p.expectedSkills,
          expected_assessment: p.expectedAssessment,
          status: "on_track" as const,
        }))
      );

      if (phasesErr) {
        return {
          ok: false,
          error: `Không tạo được các phase cho ${tpl.code}: ${phasesErr.message}`,
        };
      }
    }

    if (input.createIntakeSession && createdSubjectIds.length > 0) {
      const { data: session1 } = await supabase
        .from("sessions")
        .insert({
          owner_id: userId,
          student_id: student.id,
          session_number: 1,
          session_type: "intake",
          session_date: input.startDate,
          phase_number: 1,
          week_number: 1,
          duration_minutes: 120,
          delivery_mode: "offline",
          status: "in_progress",
        })
        .select("id")
        .single();

      if (session1) {
        await supabase.from("session_subjects").insert(
          createdSubjectIds.map((subjectId) => ({
            session_id: session1.id,
            subject_id: subjectId,
            owner_id: userId,
          }))
        );
      }
    }

    revalidatePath("/");
    revalidatePath("/quick-log");
    revalidatePath("/schedule");
    revalidatePath(`/students/${student.id}`);
    return { ok: true, studentId: student.id };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Lỗi tạo học sinh mới.",
    };
  }
}

export async function addSubjectToStudentAction(rawInput: unknown): Promise<{
  ok: boolean;
  subjectId?: string;
  error?: string;
}> {
  try {
    const parsed = addSubjectToStudentSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        ok: false,
        error:
          parsed.error.issues[0]?.message ?? "Dữ liệu môn học không hợp lệ.",
      };
    }

    const { supabase, userId } = await requireOwnerForAction();
    const input = parsed.data;

    const { data: student } = await supabase
      .from("students")
      .select("id, start_date, end_date")
      .eq("id", input.studentId)
      .eq("owner_id", userId)
      .maybeSingle();

    if (!student) {
      return { ok: false, error: "Không tìm thấy học sinh." };
    }

    let templateRow: SubjectTemplateRow | null = null;

    if (input.mode === "existing_template") {
      const { data: tpl } = await supabase
        .from("subject_templates")
        .select("*")
        .eq("id", input.templateId)
        .eq("owner_id", userId)
        .maybeSingle();
      if (!tpl) {
        return { ok: false, error: "Template môn học không tồn tại." };
      }
      templateRow = tpl as SubjectTemplateRow;
    } else {
      const normalizedCode = input.code.toUpperCase();
      const { data: existingTpl } = await supabase
        .from("subject_templates")
        .select("*")
        .eq("owner_id", userId)
        .eq("code", normalizedCode)
        .maybeSingle();

      if (existingTpl) {
        return {
          ok: false,
          error: `Mã template "${normalizedCode}" đã tồn tại. Hãy chọn từ danh sách hoặc nhập mã khác.`,
        };
      }

      const defaultPhases = buildShiftedPhasesFromTemplate([], student.start_date);
      const { data: insertedTpl, error: tplErr } = await supabase
        .from("subject_templates")
        .insert({
          owner_id: userId,
          code: normalizedCode,
          name: input.name,
          description: input.description || null,
          parameters: input.parameters,
          default_phases: defaultPhases,
        })
        .select("*")
        .single();

      if (tplErr || !insertedTpl) {
        return {
          ok: false,
          error: `Không tạo được template môn mới: ${tplErr?.message ?? ""}`,
        };
      }
      templateRow = insertedTpl as SubjectTemplateRow;
    }

    const { data: duplicateSubject } = await supabase
      .from("subjects")
      .select("id")
      .eq("student_id", student.id)
      .eq("code", templateRow.code)
      .maybeSingle();

    if (duplicateSubject) {
      return {
        ok: false,
        error: `Học sinh này đã có môn ${templateRow.code}.`,
      };
    }

    const { data: subject, error: subjectErr } = await supabase
      .from("subjects")
      .insert({
        owner_id: userId,
        student_id: student.id,
        template_id: templateRow.id,
        code: templateRow.code,
        name: templateRow.name,
        custom_parameters: [],
        current_phase_index: 1,
        status: "active",
      })
      .select("id")
      .single();

    if (subjectErr || !subject) {
      return {
        ok: false,
        error: `Không thêm được môn học: ${subjectErr?.message ?? ""}`,
      };
    }

    const shiftedPhases = buildShiftedPhasesFromTemplate(
      (templateRow.default_phases ?? []) as PlanPhaseTemplate[],
      student.start_date
    );
    const lastPhaseEnd = shiftedPhases[shiftedPhases.length - 1]?.endDate ?? null;

    const { data: plan, error: planErr } = await supabase
      .from("plans")
      .insert({
        owner_id: userId,
        subject_id: subject.id,
        title: `Lộ trình ${templateRow.code}`,
        start_date: student.start_date,
        end_date: student.end_date || lastPhaseEnd,
      })
      .select("id")
      .single();

    if (planErr || !plan) {
      return {
        ok: false,
        error: `Không tạo được Plan cho môn ${templateRow.code}: ${planErr?.message ?? ""}`,
      };
    }

    const { error: phasesErr } = await supabase.from("plan_phases").insert(
      shiftedPhases.map((p) => ({
        owner_id: userId,
        plan_id: plan.id,
        phase_number: p.phaseNumber,
        name: p.name,
        start_date: p.startDate,
        end_date: p.endDate,
        sessions_per_week: p.sessionsPerWeek,
        delivery_mode: p.deliveryMode,
        expected_vocab: p.expectedVocab,
        expected_grammar: p.expectedGrammar,
        expected_skills: p.expectedSkills,
        expected_assessment: p.expectedAssessment,
        status: "on_track" as const,
      }))
    );

    if (phasesErr) {
      return {
        ok: false,
        error: `Không khởi tạo được phase cho môn ${templateRow.code}: ${phasesErr.message}`,
      };
    }

    revalidatePath("/");
    revalidatePath(`/students/${student.id}`);
    revalidatePath("/quick-log");
    return { ok: true, subjectId: subject.id };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Lỗi thêm môn học cho học sinh.",
    };
  }
}
