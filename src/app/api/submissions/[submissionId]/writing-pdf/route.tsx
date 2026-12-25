import { renderToBuffer } from "@react-pdf/renderer";
import type { NextRequest } from "next/server";
import { WritingFeedbackPdfDocument } from "@/lib/reports/writing-feedback-pdf-document";
import { writingSectionAnalysisSchema } from "@/lib/schemas/submission-analysis";
import { requireOwnerForAction } from "@/lib/supabase/auth";

export async function GET(
  _request: NextRequest,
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

    const { data: submission, error } = await supabase
      .from("submissions")
      .select(
        "id, student_id, session_id, section_kind, title, ocr_text, text_content, ai_analysis, teacher_feedback"
      )
      .eq("id", submissionId)
      .eq("owner_id", userId)
      .maybeSingle();

    if (error || !submission) {
      return Response.json(
        { error: "Không tìm thấy bài làm." },
        { status: 404 }
      );
    }

    if (submission.section_kind !== "writing") {
      return Response.json(
        { error: "Chỉ hỗ trợ xuất phiếu PDF cho phần bài làm Writing." },
        { status: 400 }
      );
    }

    const parsed = writingSectionAnalysisSchema.safeParse(submission.ai_analysis);
    if (!parsed.success || !parsed.data.grading) {
      return Response.json(
        {
          error:
            "Bài Writing này chưa có kết quả chấm phân tích AI để xuất PDF.",
        },
        { status: 400 }
      );
    }

    const [{ data: student }, { data: session }, { data: siblingWritings }] =
      await Promise.all([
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
        supabase
          .from("submissions")
          .select("id")
          .eq("session_id", submission.session_id)
          .eq("student_id", submission.student_id)
          .eq("owner_id", userId)
          .eq("section_kind", "writing")
          .order("created_at", { ascending: true }),
      ]);

    const studentCode = student?.student_code ?? "HS";
    const studentName = student?.full_name ?? studentCode;
    const siblingList = siblingWritings ?? [];
    const foundIdx = siblingList.findIndex((row) => row.id === submission.id);
    const taskIndex = foundIdx >= 0 ? foundIdx + 1 : 1;
    const taskLabel =
      siblingList.length > 1 ? `Đề ${taskIndex}` : undefined;

    const studentText = (
      submission.ocr_text ??
      submission.text_content ??
      ""
    ).trim();

    const pdfBuffer = await renderToBuffer(
      <WritingFeedbackPdfDocument
        studentName={studentName}
        studentCode={studentCode}
        sessionNumber={session?.session_number ?? null}
        sessionDate={session?.session_date ?? null}
        taskLabel={taskLabel}
        taskPrompt={parsed.data.taskPrompt}
        studentText={studentText}
        grading={parsed.data.grading}
        teacherFeedback={submission.teacher_feedback}
      />
    );

    const safeCode = studentCode.replace(/[^a-zA-Z0-9_-]/g, "-");
    const sessionTag =
      session?.session_number != null ? `buoi-${session.session_number}` : "writing";
    const filename = `writing-feedback-${safeCode}-${sessionTag}-de-${taskIndex}.pdf`;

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
        : "Không thể xuất file PDF feedback Writing.";
    return Response.json({ error: msg }, { status: 500 });
  }
}
