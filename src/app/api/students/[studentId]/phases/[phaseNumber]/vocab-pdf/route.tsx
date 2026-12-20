import { renderToBuffer } from "@react-pdf/renderer";
import type { NextRequest } from "next/server";
import { buildPhaseMetaLabel } from "@/lib/phase-study-pack";
import { fetchStudentPhaseStudyPack } from "@/lib/queries/phase-study-pack-query";
import {
  VocabAnswerKeyPdfDocument,
  VocabExercisePdfDocument,
} from "@/lib/reports/vocab-practice-pdf-document";
import { requireOwnerForAction } from "@/lib/supabase/auth";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ studentId: string; phaseNumber: string }> }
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
    const { studentId, phaseNumber: rawPhase } = await context.params;
    const phaseNumber = Number.parseInt(rawPhase, 10);
    if (!Number.isInteger(phaseNumber) || phaseNumber < 1) {
      return Response.json(
        { error: "Số thứ tự Phase không hợp lệ." },
        { status: 400 }
      );
    }

    const pdfType =
      request.nextUrl.searchParams.get("type") === "answers"
        ? "answers"
        : "exercises";

    const result = await fetchStudentPhaseStudyPack(
      owner.supabase,
      owner.userId,
      studentId,
      phaseNumber
    );
    if (!result) {
      return Response.json(
        { error: "Không tìm thấy học sinh hoặc Phase." },
        { status: 404 }
      );
    }

    const { student, pack } = result;
    const practiceSet = pack.vocab.practiceSet;
    if (!practiceSet || practiceSet.questions.length === 0) {
      return Response.json(
        {
          error: `${pack.phaseName} chưa có bài tập Từ vựng MCQs PDF nào từ các buổi học.`,
        },
        { status: 400 }
      );
    }

    const metaLabel = buildPhaseMetaLabel(pack, pack.vocab.practiceWeeks);
    const pdfBuffer = await renderToBuffer(
      pdfType === "answers" ? (
        <VocabAnswerKeyPdfDocument
          studentName={student.full_name}
          sessionNumber={null}
          sessionDate={null}
          metaLabel={metaLabel}
          practiceSet={practiceSet}
        />
      ) : (
        <VocabExercisePdfDocument
          studentName={student.full_name}
          sessionNumber={null}
          sessionDate={null}
          metaLabel={metaLabel}
          practiceSet={practiceSet}
        />
      )
    );

    const safeCode = student.student_code.replace(/[^a-zA-Z0-9_-]/g, "-");
    const filePrefix =
      pdfType === "answers" ? "vocab-phase" : "vocab-phase";
    const suffix = pdfType === "answers" ? "answers" : "exercises";
    const filename = `${filePrefix}-${phaseNumber}-${suffix}-${safeCode}.pdf`;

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
        : "Không thể xuất file PDF tổng hợp Từ vựng theo Phase.";
    return Response.json({ error: msg }, { status: 500 });
  }
}
