import type { UserModelMessage } from "ai";
import type { SupabaseClient } from "@supabase/supabase-js";
import { anonymizeStudentText } from "@/lib/ai/anonymize";
import { runGeminiStructuredOutput } from "@/lib/ai/gemini-client";
import { buildB1SessionRubricsSummary } from "@/lib/benchmarks/b1-prelim-rubrics";
import {
  b1AiFeedbackSchema,
  combinedSessionAiFeedbackSchema,
  eslAiFeedbackSchema,
  type B1Evidence,
  type CombinedEvidence,
  type EslEvidence,
  type OcrExtract,
} from "@/lib/schemas/ai-feedback";
import type { B1PrelimMetrics, EslMetrics } from "@/lib/schemas/assessment";
import {
  grammarSectionAnalysisSchema,
  vocabSectionAnalysisSchema,
  writingSectionAnalysisSchema,
} from "@/lib/schemas/submission-analysis";
import type {
  NoteRow,
  SessionRow,
  StudentRow,
  SubjectRow,
  SubmissionRow,
} from "@/lib/types/database";

const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;
const MAX_ATTACHMENTS = 5;

export interface UnifiedSessionFeedbackResult {
  eslMetrics: EslMetrics | null;
  b1Metrics: B1PrelimMetrics | null;
  eslEvidence: {
    fields: EslEvidence | CombinedEvidence;
    ocrTranscripts: OcrExtract[];
  } | null;
  b1Evidence: {
    fields: B1Evidence | CombinedEvidence;
    ocrTranscripts: OcrExtract[];
  } | null;
  summary: string;
  modelUsed: string;
}

export function isB1PrelimSubjectCode(code: string): boolean {
  const upper = code.toUpperCase();
  return upper === "B1_PRELIM" || upper === "AEAS";
}

export async function generateUnifiedSessionFeedback({
  supabase,
  student,
  subjects,
  session,
  notes,
  submissions,
}: {
  supabase: SupabaseClient;
  student: StudentRow;
  subjects: SubjectRow[];
  session: SessionRow;
  notes: NoteRow[];
  submissions: SubmissionRow[];
}): Promise<UnifiedSessionFeedbackResult> {
  const hasB1Prelim = subjects.some((s) => isB1PrelimSubjectCode(s.code));
  const hasEslOrOther = subjects.some((s) => !isB1PrelimSubjectCode(s.code));
  const subjectListText =
    subjects.map((s) => `${s.code} (${s.name})`).join(" + ") ||
    "ESL + B1 Preliminary";

  // 1. Anonymize shared session note(s) and text submissions (replace full_name with student_code)
  const anonymizedNotes = notes.map((n, index) => ({
    label: notes.length === 1 ? "Ghi chú chung buổi học" : `Ghi chú #${index + 1}`,
    text: anonymizeStudentText(n.content, student.full_name, student.student_code),
  }));

  const textSubmissions = submissions
    .filter((sub) => sub.submission_type === "text" && sub.text_content)
    .map((sub, index) => ({
      label: `Bài làm text #${index + 1}: ${anonymizeStudentText(sub.title, student.full_name, student.student_code)}`,
      text: anonymizeStudentText(
        sub.text_content ?? "",
        student.full_name,
        student.student_code
      ),
    }));

  // 2. Summarize structured 3-part AI analyses & teacher feedback from saved submissions
  const analyzedSections = submissions
    .filter(
      (sub) =>
        Boolean(sub.ai_analysis) ||
        Boolean(sub.teacher_feedback) ||
        Boolean(sub.ocr_text)
    )
    .map((sub) => {
      const safeTitle = anonymizeStudentText(
        sub.title,
        student.full_name,
        student.student_code
      );
      const safeTeacherFeedback = sub.teacher_feedback
        ? anonymizeStudentText(
            sub.teacher_feedback,
            student.full_name,
            student.student_code
          )
        : "";
      const parts: string[] = [`[${sub.section_kind ?? "file"}] ${safeTitle}`];

      if (sub.section_kind === "vocabulary" && sub.ai_analysis) {
        const parsed = vocabSectionAnalysisSchema.safeParse(sub.ai_analysis);
        if (parsed.success && parsed.data.items.length > 0) {
          parts.push(
            `Từ vựng (${parsed.data.items.length} từ): ` +
              parsed.data.items
                .map((i) => `${i.word} (${i.meaningVi})`)
                .join("; ")
          );
        }
      } else if (sub.section_kind === "grammar" && sub.ai_analysis) {
        const parsed = grammarSectionAnalysisSchema.safeParse(sub.ai_analysis);
        if (parsed.success && parsed.data.items.length > 0) {
          parts.push(
            `Ngữ pháp/Lỗi gạch chân (${parsed.data.items.length} mục): ` +
              parsed.data.items
                .map((i) => `${i.phrase} (${i.meaningVi})`)
                .join("; ")
          );
        }
      } else if (sub.section_kind === "writing") {
        if (sub.ocr_text) {
          parts.push(
            `Bài viết Writing OCR:\n${anonymizeStudentText(
              sub.ocr_text,
              student.full_name,
              student.student_code
            )}`
          );
        }
        if (sub.ai_analysis) {
          const parsed = writingSectionAnalysisSchema.safeParse(sub.ai_analysis);
          if (parsed.success && parsed.data.grading) {
            const g = parsed.data.grading;
            const scores = g.criteria
              .map((c) => `${c.id}=${c.score ?? "N/A"}/5 (${c.reason_vi})`)
              .join("; ");
            const weaknesses = g.criteria
              .flatMap((c) => c.weaknesses)
              .slice(0, 8)
              .map(
                (w) =>
                  `"${w.quote}" [${w.issue_type}] -> "${w.suggested_fix_en}"`
              )
              .join("; ");
            parts.push(
              `Kết quả chấm Write.json: Tổng ${g.total_score ?? "N/A"}/20 (${g.indicative_level}), ${g.word_count} từ. Điểm từng tiêu chí: ${scores}` +
                (weaknesses ? `. Lỗi trích dẫn: ${weaknesses}` : "")
            );
          }
        }
      }

      if (safeTeacherFeedback) {
        parts.push(`Nhận xét của phần này: ${safeTeacherFeedback}`);
      }

      return parts.join("\n");
    });

  // 3. Download up to MAX_ATTACHMENTS unanalyzed images or PDFs (deduplicated by storage_path, strictly skip audio)
  const seenStoragePaths = new Set<string>();
  const ocrCandidates = submissions
    .filter((sub) => {
      if (sub.submission_type !== "image" && sub.submission_type !== "pdf") {
        return false;
      }
      if (!sub.storage_path || (sub.file_size_bytes ?? 0) > MAX_ATTACHMENT_BYTES) {
        return false;
      }
      // Skip binary re-upload if this section already has structured AI analysis/OCR saved
      if (sub.ai_analysis && (sub.section_kind === "vocabulary" || sub.section_kind === "grammar" || sub.section_kind === "writing")) {
        return false;
      }
      if (seenStoragePaths.has(sub.storage_path)) {
        return false;
      }
      seenStoragePaths.add(sub.storage_path);
      return true;
    })
    .slice(0, MAX_ATTACHMENTS);

  const downloadedFiles = await Promise.all(
    ocrCandidates.map(async (sub) => {
      if (!sub.storage_path || !sub.mime_type) return null;
      const { data, error } = await supabase.storage
        .from("tutor-files")
        .download(sub.storage_path);
      if (error || !data) return null;
      const arrayBuffer = await data.arrayBuffer();
      return {
        title: anonymizeStudentText(
          sub.title,
          student.full_name,
          student.student_code
        ),
        mediaType: sub.mime_type,
        data: new Uint8Array(arrayBuffer),
      };
    })
  );

  const fileParts = downloadedFiles.filter(
    (item): item is NonNullable<typeof item> => item !== null
  );

  const contextLines = [
    `Mã học sinh: ${student.student_code}`,
    `Các môn dạy chung trong buổi này: ${subjectListText}`,
    `Buổi học số: ${session.session_number} (${session.session_type}), Ngày: ${session.session_date}, Phase: ${session.phase_number ?? "—"}, Tuần: ${session.week_number ?? "—"}`,
    "",
    "=== GHI CHÚ CHUNG CỦA GIÁO VIÊN ===",
    anonymizedNotes.length > 0
      ? anonymizedNotes.map((n) => `${n.label}:\n${n.text}`).join("\n\n")
      : "(Chưa có ghi chú text nào trong buổi này)",
    "",
    "=== KẾT QUẢ PHÂN TÍCH & CHẤM BÀI ĐÃ LƯU (TỪ VỰNG · NGỮ PHÁP · WRITING) ===",
    analyzedSections.length > 0
      ? analyzedSections.join("\n\n")
      : "(Chưa có phần bài làm nào đã phân tích/nhận xét)",
    "",
    "=== BÀI LÀM DẠNG TEXT ===",
    textSubmissions.length > 0
      ? textSubmissions.map((t) => `- ${t.label}:\n${t.text}`).join("\n\n")
      : "(Không có bài làm dạng text)",
    "",
    `=== TỆP ĐÍNH KÈM CẦN OCR THÊM (${fileParts.length} ảnh/PDF) ===`,
    fileParts.length > 0
      ? fileParts.map((f, idx) => `- Tệp #${idx + 1}: ${f.title} (${f.mediaType})`).join("\n")
      : "(Không có ảnh/PDF chưa phân tích)",
  ].join("\n");

  const instructions = [
    "Bạn là trợ lý chuyên môn giảng dạy 4 kỹ năng tiếng Anh (Nghe · Nói · Đọc · Viết) với bài tập luyện đề B1 Preliminary (PET) cho một giáo viên dạy 1-1.",
    "Không tách riêng ESL, AEAS hay B1. Buổi học chỉ tập trung 4 kỹ năng: Nghe (Listening), Nói (Speaking), Đọc (Reading), Viết (Writing) dựa trên bài tập B1 Preliminary.",
    "Nhiệm vụ: ĐỌC KỸ cả ghi chú chung buổi học LẪN toàn bộ kết quả chấm bài / nhận xét từng phần, bài làm text và ảnh/PDF đính kèm (nếu có) để điền JSON đánh giá theo đúng tham số trong `benchmark/parameter/B1 Prelim/*.json` dưới đây.",
    "",
    buildB1SessionRubricsSummary(),
    "",
    "QUY TẮC BẮT BUỘC:",
    "1. Ngôn ngữ giải thích/tóm tắt PHẢI bằng tiếng Việt có dấu đầy đủ chuẩn Unicode UTF-8 (cấm tuyệt đối viết không dấu); giữ nguyên tiếng Anh cho thuật ngữ chuyên môn, từ vựng, cấu trúc ngữ pháp, câu ví dụ và trích dẫn gốc từ bài làm/câu nói của học sinh.",
    `2. Tuyệt đối chỉ gọi học sinh bằng mã ${student.student_code}, không suy đoán hay dùng tên thật.`,
    "3. Mọi field trong `evidence` PHẢI kèm trích dẫn nguyên văn (`quote`) và nguồn (`source`, ví dụ: 'Ghi chú buổi học' hoặc 'OCR bài viết #1'). Nếu ghi chú và bài làm không đề cập field nào, đặt quote là 'Chưa có dữ liệu trực tiếp trong buổi này' và không tự bịa điểm.",
    "4. Với `ocrTranscripts`, chép trung thực chữ viết tay/text đọc được từ từng ảnh/PDF đính kèm.",
    "5. Viết `summary` tiếng Việt ngắn gọn, súc tích bằng bullet point theo đúng 4 kỹ năng (Nghe · Nói · Đọc · Viết), chỉ tập trung vào: Điểm làm tốt và Điểm cần tập trung cải thiện. Không nhắc đến ESL, AEAS hay so sánh tiến độ.",
  ].join("\n");

  const userContent: UserModelMessage["content"] = [
    { type: "text", text: contextLines },
    ...fileParts.map((part) => ({
      type: "file" as const,
      mediaType: part.mediaType,
      data: part.data,
    })),
  ];

  const messages: UserModelMessage[] = [
    {
      role: "user",
      content: userContent,
    },
  ];

  // Combined ESL + B1 Preliminary session in ONE single AI call
  if (hasEslOrOther && hasB1Prelim) {
    const { output, modelUsed } = await runGeminiStructuredOutput({
      instructions,
      messages,
      schema: combinedSessionAiFeedbackSchema,
    });

    const syncedB1Metrics: B1PrelimMetrics = {
      ...output.b1Metrics,
      learningStyle: output.eslMetrics.learningStyle,
    };

    const sharedSummary = anonymizeStudentText(
      output.summary,
      student.full_name,
      student.student_code
    );

    const eslEvidenceFields: EslEvidence = {
      levels: output.evidence.levels,
      vocabulary: output.evidence.vocabulary,
      grammar: output.evidence.grammar,
      pronunciation: output.evidence.pronunciation,
      fluency: output.evidence.fluency,
      confidence: output.evidence.confidence,
      schoolTextbook: output.evidence.schoolTextbook,
      learningStyle: output.evidence.learningStyle,
    };

    const b1EvidenceFields: B1Evidence = {
      learningStyle: output.evidence.learningStyle,
      questionTypes: output.evidence.questionTypes,
      scoreBySection: output.evidence.scoreBySection,
    };

    return {
      eslMetrics: output.eslMetrics,
      b1Metrics: syncedB1Metrics,
      eslEvidence: {
        fields: eslEvidenceFields,
        ocrTranscripts: output.ocrTranscripts,
      },
      b1Evidence: {
        fields: b1EvidenceFields,
        ocrTranscripts: output.ocrTranscripts,
      },
      summary: sharedSummary,
      modelUsed,
    };
  }

  // B1 Preliminary-only student/session
  if (hasB1Prelim) {
    const { output, modelUsed } = await runGeminiStructuredOutput({
      instructions,
      messages,
      schema: b1AiFeedbackSchema,
    });

    return {
      eslMetrics: null,
      b1Metrics: output.metrics,
      eslEvidence: null,
      b1Evidence: {
        fields: output.evidence,
        ocrTranscripts: output.ocrTranscripts,
      },
      summary: anonymizeStudentText(
        output.summary,
        student.full_name,
        student.student_code
      ),
      modelUsed,
    };
  }

  // ESL / general-only student/session
  const { output, modelUsed } = await runGeminiStructuredOutput({
    instructions,
    messages,
    schema: eslAiFeedbackSchema,
  });

  return {
    eslMetrics: output.metrics,
    b1Metrics: null,
    eslEvidence: {
      fields: output.evidence,
      ocrTranscripts: output.ocrTranscripts,
    },
    b1Evidence: null,
    summary: anonymizeStudentText(
      output.summary,
      student.full_name,
      student.student_code
    ),
    modelUsed,
  };
}
