import type { NextRequest } from "next/server";
import { generateReportPlanAndTipsFromNotes } from "@/lib/ai/report-sections-generator";
import { generateReportSectionsRequestSchema } from "@/lib/schemas/report";
import { requireOwnerForAction } from "@/lib/supabase/auth";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ reportId: string }> }
) {
  let owner: Awaited<ReturnType<typeof requireOwnerForAction>>;
  try {
    owner = await requireOwnerForAction();
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : "Chưa đăng nhập tài khoản hợp lệ.";
    return Response.json({ error: msg }, { status: 401 });
  }

  try {
    const { reportId } = await context.params;
    const { supabase, userId } = owner;

    const rawBody: unknown = await request.json().catch(() => null);
    const parsed = generateReportSectionsRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      return Response.json(
        {
          error:
            parsed.error.issues[0]?.message ??
            "Nội dung Phần 1 & 2 gửi lên chưa hợp lệ.",
        },
        { status: 400 }
      );
    }

    const { data: report, error: reportErr } = await supabase
      .from("reports")
      .select("id, student_id, period_label")
      .eq("id", reportId)
      .eq("owner_id", userId)
      .maybeSingle();

    if (reportErr || !report) {
      return Response.json(
        { error: "Không tìm thấy báo cáo." },
        { status: 404 }
      );
    }

    const { data: student, error: studentErr } = await supabase
      .from("students")
      .select("student_code, full_name")
      .eq("id", report.student_id)
      .eq("owner_id", userId)
      .maybeSingle();

    if (studentErr || !student) {
      return Response.json(
        { error: "Không tìm thấy học sinh của báo cáo này." },
        { status: 404 }
      );
    }

    const result = await generateReportPlanAndTipsFromNotes({
      studentCode: student.student_code,
      studentName: student.full_name,
      periodLabel: parsed.data.periodLabel || report.period_label,
      highlights: parsed.data.highlights,
      areasToPractice: parsed.data.areasToPractice,
    });

    return Response.json({
      ok: true,
      nextTwoWeeksPlan: result.nextTwoWeeksPlan,
      parentHomeTips: result.parentHomeTips,
      modelUsed: result.modelUsed,
    });
  } catch (err) {
    const msg =
      err instanceof Error
        ? err.message
        : "Không thể gọi AI tạo kế hoạch 2 tuần tới và lời nhắc.";
    return Response.json({ error: msg }, { status: 500 });
  }
}
