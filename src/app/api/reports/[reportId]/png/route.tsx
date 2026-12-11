import { ImageResponse } from "next/og";
import type { NextRequest } from "next/server";
import { A4SatoriTemplate } from "@/lib/reports/a4-satori-template";
import { loadBeVietnamProBuffers } from "@/lib/reports/fonts";
import { parentReportContentSchema } from "@/lib/schemas/report";
import { requireOwnerForAction } from "@/lib/supabase/auth";

export async function GET(
  _request: NextRequest,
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

    const { data: report, error } = await supabase
      .from("reports")
      .select("id, student_id, phase_number, content")
      .eq("id", reportId)
      .eq("owner_id", userId)
      .maybeSingle();

    if (error || !report) {
      return Response.json(
        { error: "Không tìm thấy báo cáo." },
        { status: 404 }
      );
    }

    const parsed = parentReportContentSchema.safeParse(report.content);
    if (!parsed.success) {
      return Response.json(
        { error: "Nội dung báo cáo không hợp lệ." },
        { status: 400 }
      );
    }

    const { data: student } = await supabase
      .from("students")
      .select("student_code")
      .eq("id", report.student_id)
      .eq("owner_id", userId)
      .maybeSingle();

    const fonts = await loadBeVietnamProBuffers();
    const safeCode = (student?.student_code ?? "HS").replace(
      /[^a-zA-Z0-9_-]/g,
      "-"
    );
    const filename = `bao-cao-${safeCode}-phase-${report.phase_number}.png`;

    return new ImageResponse(<A4SatoriTemplate content={parsed.data} />, {
      width: 1240,
      height: 1754,
      fonts: [
        {
          name: "Be Vietnam Pro",
          data: fonts.regular,
          weight: 400,
          style: "normal",
        },
        {
          name: "Be Vietnam Pro",
          data: fonts.bold,
          weight: 700,
          style: "normal",
        },
      ],
      headers: {
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : "Không thể xuất ảnh PNG báo cáo.";
    return Response.json({ error: msg }, { status: 500 });
  }
}
