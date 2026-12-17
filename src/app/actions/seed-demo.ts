"use server";

import { revalidatePath } from "next/cache";
import {
  DEFAULT_B1_PRELIM_TEMPLATE,
  DEFAULT_ESL_TEMPLATE,
} from "@/lib/schemas/template";
import { requireOwnerForAction } from "@/lib/supabase/auth";

export interface SeedDemoResult {
  ok: boolean;
  studentId?: string;
  error?: string;
}

export async function seedDemoStudentAction(): Promise<SeedDemoResult> {
  try {
    const { supabase, userId } = await requireOwnerForAction();

    // 1. Upsert ESL & B1_PRELIM subject templates
    const templatesPayload = [DEFAULT_ESL_TEMPLATE, DEFAULT_B1_PRELIM_TEMPLATE].map(
      (tpl) => ({
        owner_id: userId,
        code: tpl.code,
        name: tpl.name,
        description: tpl.description,
        parameters: tpl.parameters,
        default_phases: tpl.defaultPhases,
      })
    );

    const { data: templates, error: tplError } = await supabase
      .from("subject_templates")
      .upsert(templatesPayload, { onConflict: "owner_id,code" })
      .select("id, code");

    if (tplError || !templates) {
      return {
        ok: false,
        error: `Không khởi tạo được template môn học: ${tplError?.message ?? "Lỗi không xác định"}`,
      };
    }

    const eslTpl = templates.find((t) => t.code === "ESL");
    const b1Tpl = templates.find((t) => t.code === "B1_PRELIM");

    // 2. Upsert demo student HS-001
    const { data: student, error: studentError } = await supabase
      .from("students")
      .upsert(
        {
          owner_id: userId,
          student_code: "HS-001",
          full_name: "Minh Anh (Demo)",
          target_level: "A2–B1",
          start_date: "2026-12-12",
          end_date: "2027-03-01",
          notes:
            "Học sinh mẫu học 2 môn ESL + luyện đề B1 Preliminary (Reading, Listening, Speaking trên lớp + Writing về nhà), 4 buổi/tuần.",
          is_demo: true,
        },
        { onConflict: "owner_id,student_code" }
      )
      .select("id")
      .single();

    if (studentError || !student) {
      return {
        ok: false,
        error: `Không tạo được học sinh mẫu: ${studentError?.message ?? "Lỗi không xác định"}`,
      };
    }

    // 3. Upsert 2 separate subjects: ESL & B1_PRELIM
    const { data: subjects, error: subjectError } = await supabase
      .from("subjects")
      .upsert(
        [
          {
            owner_id: userId,
            student_id: student.id,
            template_id: eslTpl?.id ?? null,
            code: "ESL",
            name: "ESL",
            current_phase_index: 1,
            status: "active",
          },
          {
            owner_id: userId,
            student_id: student.id,
            template_id: b1Tpl?.id ?? null,
            code: "B1_PRELIM",
            name: "B1 Preliminary (PET)",
            current_phase_index: 1,
            status: "active",
          },
        ],
        { onConflict: "student_id,code" }
      )
      .select("id, code");

    if (subjectError || !subjects) {
      return {
        ok: false,
        error: `Không tạo được 2 môn ESL/B1 Preliminary: ${subjectError?.message ?? "Lỗi không xác định"}`,
      };
    }

    const eslSubject = subjects.find((s) => s.code === "ESL");
    const b1Subject = subjects.find((s) => s.code === "B1_PRELIM");

    // 4. Upsert Plans + 5 phases for each subject
    const planTargets = [
      {
        subject: eslSubject,
        title: "Lộ trình ESL (12/12/2026 – 01/03/2027)",
        phases: DEFAULT_ESL_TEMPLATE.defaultPhases,
      },
      {
        subject: b1Subject,
        title: "Lộ trình B1 Preliminary (12/12/2026 – 01/03/2027)",
        phases: DEFAULT_B1_PRELIM_TEMPLATE.defaultPhases,
      },
    ];

    for (const target of planTargets) {
      if (!target.subject) continue;
      const { data: plan, error: planError } = await supabase
        .from("plans")
        .upsert(
          {
            owner_id: userId,
            subject_id: target.subject.id,
            title: target.title,
            start_date: "2026-12-12",
            end_date: "2027-03-01",
          },
          { onConflict: "subject_id" }
        )
        .select("id")
        .single();

      if (planError || !plan) {
        return {
          ok: false,
          error: `Không tạo được Plan cho ${target.subject.code}: ${planError?.message ?? ""}`,
        };
      }

      const phasesPayload = target.phases.map((p) => ({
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
      }));

      const { error: phasesError } = await supabase
        .from("plan_phases")
        .upsert(phasesPayload, { onConflict: "plan_id,phase_number" });

      if (phasesError) {
        return {
          ok: false,
          error: `Không khởi tạo được các phase: ${phasesError.message}`,
        };
      }
    }

    // 5. Create Buổi 1 (intake) if missing
    const { data: existingIntake } = await supabase
      .from("sessions")
      .select("id")
      .eq("student_id", student.id)
      .eq("session_type", "intake")
      .maybeSingle();

    if (!existingIntake) {
      const { data: session1, error: sessionError } = await supabase
        .from("sessions")
        .insert({
          owner_id: userId,
          student_id: student.id,
          session_number: 1,
          session_type: "intake",
          session_date: "2026-12-12",
          phase_number: 1,
          week_number: 1,
          duration_minutes: 120,
          delivery_mode: "offline",
          status: "in_progress",
        })
        .select("id")
        .single();

      if (sessionError || !session1) {
        return {
          ok: false,
          error: `Không tạo được Buổi 1: ${sessionError?.message ?? ""}`,
        };
      }

      const subjectLinks = subjects.map((s) => ({
        session_id: session1.id,
        subject_id: s.id,
        owner_id: userId,
      }));

      await supabase.from("session_subjects").upsert(subjectLinks, {
        onConflict: "session_id,subject_id",
      });

      await supabase.from("notes").insert({
        owner_id: userId,
        session_id: session1.id,
        student_id: student.id,
        subject_id: null,
        category: "general",
        content:
          "Buổi 1 ghi chú mẫu: Em hiểu ý hỏi nhanh nhưng câu trả lời còn ngắn (10–14 từ/lượt), hay rơi âm cuối /s/ và /ed/. Cần kiểm tra thêm vốn từ học thuật.",
      });
    }

    revalidatePath("/");
    revalidatePath(`/students/${student.id}`);
    return { ok: true, studentId: student.id };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error ? err.message : "Lỗi khởi tạo dữ liệu mẫu.",
    };
  }
}
