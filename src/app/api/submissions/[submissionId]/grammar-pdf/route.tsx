import { renderToBuffer } from "@react-pdf/renderer";
import type { NextRequest } from "next/server";
import {
  GrammarAnswerKeyPdfDocument,
  GrammarExercisePdfDocument,
} from "@/lib/reports/grammar-practice-pdf-document";
import { grammarSectionAnalysisSchema } from "@/lib/schemas/submission-analysis";
import { requireOwnerForAction } from "@/lib/supabase/auth";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ submissionId: string }> }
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
    const { submissionId } = await context.params;
    const { supabase, userId } = owner;
    const pdfType =
      request.nextUrl.searchParams.get("type") === "answers"
        ? "answers"
        : "exercises";

    const { data: submission, error } = await supabase
      .from("submissions")
      .select("id, student_id, session_id, section_kind, ai_analysis")
      .eq("id", submissionId)
      .eq("owner_id", userId)
      .maybeSingle();

    if (error || !submission) {
      return Response.json(
        { error: "Không tìm thấy bài làm ngữ pháp." },
        { status: 404 }
      );
    }

    if (submission.section_kind !== "grammar") {
      return Response.json(
        { error: "Chỉ hỗ trợ xuất phiếu PDF bài tập cho mục Ngữ pháp." },
        { status: 400 }
      );
    }

    const parsed = grammarSectionAnalysisSchema.safeParse(submission.ai_analysis);
    if (
      !parsed.success ||
      !parsed.data.practiceSet ||
      parsed.data.practiceSet.questions.length === 0
    ) {
      return Response.json(
        {
          error:
            "Mục Ngữ pháp này chưa có bộ bài tập AI từ lỗi Writing. Hãy bấm Phân tích lại AI để tạo.",
        },
        { status: 400 }
      );
    }

    const [{ data: student }, { data: session }] = await Promise.all([
      supabase
        .from("students")
        .select("student_code, full_name")
        .eq("id", submission.student_id)
        .eq("owner_id", userId)
        .maybeSingle(),
      supabase
        .from("sessions")
        .select("session_number, session_date")
        .eq("id", submission.session_id)
        .eq("owner_id", userId)
        .maybeSingle(),
    ]);

    const studentCode = student?.student_code ?? "HS";
    const studentName = student?.full_name ?? studentCode;
    const sessionNumber = session?.session_number ?? null;
    const sessionDate = session?.session_date ?? null;

    const pdfBuffer = await renderToBuffer(
      pdfType === "answers" ? (
        <GrammarAnswerKeyPdfDocument
          studentName={studentName}
          sessionNumber={sessionNumber}
          sessionDate={sessionDate}
          practiceSet={parsed.data.practiceSet}
        />
      ) : (
        <GrammarExercisePdfDocument
          studentName={studentName}
          sessionNumber={sessionNumber}
          sessionDate={sessionDate}
          practiceSet={parsed.data.practiceSet}
        />
      )
    );

    const safeCode = studentCode.replace(/[^a-zA-Z0-9_-]/g, "-");
    const sessionTag =
      session?.session_number != null ? `buoi-${session.session_number}` : "grammar";
    const filePrefix =
      pdfType === "answers" ? "grammar-answers" : "grammar-exercises";
    const filename = `${filePrefix}-${safeCode}-${sessionTag}.pdf`;

    return new Response(new Uint8Array(pdfBuffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (err) {
    const msg =
      err instanceof Error
        ? err.message
        : "Không thể xuất file PDF bài tập ngữ pháp.";
    return Response.json({ error: msg }, { status: 500 });
  }
}
