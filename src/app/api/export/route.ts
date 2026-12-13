import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { buildCsvDocument } from "@/lib/export/csv-utils";
import { getTodayIsoDateVN } from "@/lib/date-utils";
import { requireOwnerForAction } from "@/lib/supabase/auth";

const querySchema = z.object({
  format: z.enum(["json", "csv"]).default("json"),
  scope: z
    .enum(["sessions", "vocab", "errors", "tuition"])
    .default("sessions"),
  studentId: z.string().uuid().optional(),
});

export async function GET(request: NextRequest) {
  let owner;
  try {
    owner = await requireOwnerForAction();
  } catch {
    return NextResponse.json(
      { error: "Chưa đăng nhập hoặc không có quyền xuất dữ liệu." },
      { status: 401, headers: { "Cache-Control": "private, no-store" } }
    );
  }

  const sp = request.nextUrl.searchParams;
  const parsed = querySchema.safeParse({
    format: sp.get("format") ?? undefined,
    scope: sp.get("scope") ?? undefined,
    studentId: sp.get("studentId") ?? undefined,
  });

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Tham số xuất dữ liệu không hợp lệ." },
      { status: 400, headers: { "Cache-Control": "private, no-store" } }
    );
  }

  const { format, scope, studentId } = parsed.data;
  const { supabase, userId } = owner;
  const todayIso = getTodayIsoDateVN();

  const studentFilter = (table: string) => {
    const q = supabase.from(table).select("*").eq("owner_id", userId);
    return studentId ? q.eq("student_id", studentId) : q;
  };

  if (format === "json") {
    const [
      { data: students },
      { data: subjects },
      { data: templates },
      { data: plans },
      { data: planPhases },
      { data: sessions },
      { data: notes },
      { data: submissions },
      { data: assessments },
      { data: assignments },
      { data: vocabCards },
      { data: errorItems },
      { data: textbookBatches },
      { data: tuitionPayments },
      { data: scheduleSlots },
      { data: exams },
      { data: examUsages },
      { data: reports },
    ] = await Promise.all([
      studentId
        ? supabase
            .from("students")
            .select("*")
            .eq("owner_id", userId)
            .eq("id", studentId)
        : supabase.from("students").select("*").eq("owner_id", userId),
      studentFilter("subjects"),
      supabase.from("subject_templates").select("*").eq("owner_id", userId),
      supabase.from("plans").select("*").eq("owner_id", userId),
      supabase.from("plan_phases").select("*").eq("owner_id", userId),
      studentFilter("sessions").order("session_date", { ascending: true }),
      studentFilter("notes"),
      studentFilter("submissions"),
      studentFilter("assessments"),
      studentFilter("assignments"),
      studentFilter("vocab_cards"),
      studentFilter("error_items"),
      studentFilter("textbook_vocab_batches"),
      studentFilter("tuition_payments"),
      studentFilter("weekly_schedule_slots"),
      supabase.from("exams").select("*").eq("owner_id", userId),
      studentFilter("exam_usages"),
      studentFilter("reports"),
    ]);

    const subjectIds = new Set((subjects ?? []).map((s) => s.id as string));
    const filteredPlans = studentId
      ? (plans ?? []).filter((p) => subjectIds.has(p.subject_id as string))
      : (plans ?? []);
    const planIds = new Set(filteredPlans.map((p) => p.id as string));
    const filteredPhases = studentId
      ? (planPhases ?? []).filter((ph) => planIds.has(ph.plan_id as string))
      : (planPhases ?? []);

    const studentCode =
      studentId && students?.[0]?.student_code
        ? String(students[0].student_code)
        : "all";

    const payload = {
      exportedAt: new Date().toISOString(),
      scope: studentId ? `student:${studentCode}` : "full_account",
      data: {
        students: students ?? [],
        subjects: subjects ?? [],
        subjectTemplates: templates ?? [],
        plans: filteredPlans,
        planPhases: filteredPhases,
        sessions: sessions ?? [],
        notes: notes ?? [],
        submissions: submissions ?? [],
        assessments: assessments ?? [],
        assignments: assignments ?? [],
        vocabCards: vocabCards ?? [],
        errorItems: errorItems ?? [],
        textbookVocabBatches: textbookBatches ?? [],
        tuitionPayments: tuitionPayments ?? [],
        weeklyScheduleSlots: scheduleSlots ?? [],
        exams: studentId ? [] : (exams ?? []),
        examUsages: examUsages ?? [],
        reports: reports ?? [],
      },
    };

    return new NextResponse(JSON.stringify(payload, null, 2), {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="tutor-backup-${studentCode}-${todayIso}.json"`,
        "Cache-Control": "private, no-store",
      },
    });
  }

  // CSV export by selected table scope
  const { data: students } = studentId
    ? await supabase
        .from("students")
        .select("id, student_code, full_name")
        .eq("owner_id", userId)
        .eq("id", studentId)
    : await supabase
        .from("students")
        .select("id, student_code, full_name")
        .eq("owner_id", userId);

  const studentMap = new Map(
    (students ?? []).map((s) => [
      s.id as string,
      `${s.student_code} - ${s.full_name}`,
    ])
  );
  const filePrefix =
    studentId && students?.[0]?.student_code
      ? String(students[0].student_code)
      : "all";

  let csv = "";

  if (scope === "sessions") {
    const [{ data: sessions }, { data: notes }] = await Promise.all([
      studentFilter("sessions").order("session_date", { ascending: false }),
      studentFilter("notes"),
    ]);
    const noteBySession = new Map<string, string>();
    for (const n of notes ?? []) {
      noteBySession.set(String(n.session_id), String(n.content ?? ""));
    }
    csv = buildCsvDocument(
      [
        "Học sinh",
        "Buổi số",
        "Loại buổi",
        "Ngày",
        "Giờ",
        "Thời lượng (phút)",
        "Hình thức",
        "Phase",
        "Tuần",
        "Trạng thái",
        "Ghi chú chung",
        "Tóm tắt Zalo",
      ],
      (sessions ?? []).map((s) => [
        studentMap.get(String(s.student_id)) ?? s.student_id,
        s.session_number,
        s.session_type,
        s.session_date,
        s.start_time ?? "",
        s.duration_minutes,
        s.delivery_mode,
        s.phase_number ?? "",
        s.week_number ?? "",
        s.status,
        noteBySession.get(String(s.id)) ?? "",
        s.zalo_summary ?? "",
      ])
    );
  } else if (scope === "vocab") {
    const { data: cards } = await studentFilter("vocab_cards").order("word", {
      ascending: true,
    });
    csv = buildCsvDocument(
      [
        "Học sinh",
        "Từ vựng (EN)",
        "Loại từ",
        "Nghĩa tiếng Việt",
        "CEFR",
        "Chủ đề",
        "Câu ví dụ",
        "Số lần ôn",
        "Ngày ôn tiếp theo",
      ],
      (cards ?? []).map((c) => [
        studentMap.get(String(c.student_id)) ?? c.student_id,
        c.word,
        c.part_of_speech ?? "",
        c.meaning_vi,
        c.cefr_level ?? "",
        c.topic ?? "",
        c.example_sentence ?? "",
        c.fsrs_reps,
        String(c.fsrs_due ?? "").slice(0, 10),
      ])
    );
  } else if (scope === "errors") {
    const { data: errs } = await studentFilter("error_items").order(
      "occurrence_count",
      { ascending: false }
    );
    csv = buildCsvDocument(
      [
        "Học sinh",
        "Nhóm lỗi",
        "Mẫu lỗi lặp",
        "Câu trích của em",
        "Cách sửa đúng",
        "Số lần lặp",
        "Trạng thái",
        "Lần gặp gần nhất",
      ],
      (errs ?? []).map((e) => [
        studentMap.get(String(e.student_id)) ?? e.student_id,
        e.category,
        e.error_pattern,
        e.student_quote ?? "",
        e.correction ?? "",
        e.occurrence_count,
        e.status,
        e.last_seen_date,
      ])
    );
  } else {
    const { data: pays } = await studentFilter("tuition_payments").order(
      "paid_date",
      { ascending: false }
    );
    csv = buildCsvDocument(
      [
        "Học sinh",
        "Kỳ thanh toán",
        "Số buổi",
        "Số tiền (VNĐ)",
        "Trạng thái",
        "Ngày thu",
        "Ghi chú",
      ],
      (pays ?? []).map((p) => [
        studentMap.get(String(p.student_id)) ?? p.student_id,
        p.period_label,
        p.sessions_count,
        p.amount_vnd,
        p.status,
        p.paid_date ?? "",
        p.note ?? "",
      ])
    );
  }

  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="tutor-${scope}-${filePrefix}-${todayIso}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
