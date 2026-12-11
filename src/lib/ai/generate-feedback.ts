import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { generateText, Output, type UserModelMessage } from "ai";
import { anonymizeStudentText } from "@/lib/ai/anonymize";
import { getGeminiApiKey, getGeminiModel } from "@/lib/env";
import {
  aeasAiFeedbackSchema,
  eslAiFeedbackSchema,
  type AeasAiFeedback,
  type EslAiFeedback,
} from "@/lib/schemas/ai-feedback";
import type {
  NoteRow,
  SessionRow,
  StudentRow,
  SubjectRow,
  SubmissionRow,
} from "@/lib/types/database";
import type { SupabaseClient } from "@supabase/supabase-js";

const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;
const MAX_ATTACHMENTS = 5;

export interface GeneratedFeedbackResult {
  subjectCode: "ESL" | "AEAS";
  metrics: EslAiFeedback["metrics"] | AeasAiFeedback["metrics"];
  evidence: {
    fields: EslAiFeedback["evidence"] | AeasAiFeedback["evidence"];
    ocrTranscripts: EslAiFeedback["ocrTranscripts"];
  };
  summary: string;
}

export async function generateStructuredSessionFeedback({
  supabase,
  student,
  subject,
  session,
  notes,
  submissions,
}: {
  supabase: SupabaseClient;
  student: StudentRow;
  subject: SubjectRow;
  session: SessionRow;
  notes: NoteRow[];
  submissions: SubmissionRow[];
}): Promise<GeneratedFeedbackResult> {
  const apiKey = getGeminiApiKey();
  const modelId = getGeminiModel();

  if (!apiKey || !modelId) {
    throw new Error(
      "Thiếu biến môi trường GOOGLE_GENERATIVE_AI_API_KEY hoặc GEMINI_MODEL."
    );
  }

  const google = createGoogleGenerativeAI({ apiKey });
  const isAeas = subject.code.toUpperCase() === "AEAS";

  // 1. Anonymize all text notes and text submissions (replace full_name with student_code)
  const anonymizedNotes = notes.map((n, index) => ({
    label: `Ghi chú #${index + 1} [${n.category}]`,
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

  // 2. Download up to MAX_ATTACHMENTS images or PDFs (strictly skip audio)
  const ocrCandidates = submissions
    .filter(
      (sub) =>
        (sub.submission_type === "image" || sub.submission_type === "pdf") &&
        Boolean(sub.storage_path) &&
        (sub.file_size_bytes ?? 0) <= MAX_ATTACHMENT_BYTES
    )
    .slice(0, MAX_ATTACHMENTS);

  const fileParts: Array<{
    title: string;
    mediaType: string;
    data: Uint8Array;
  }> = [];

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

  for (const item of downloadedFiles) {
    if (item) fileParts.push(item);
  }

  const contextLines = [
    `Mã học sinh: ${student.student_code}`,
    `Môn học cần đánh giá: ${subject.code} (${subject.name})`,
    `Buổi học số: ${session.session_number} (${session.session_type}), Ngày: ${session.session_date}, Phase: ${session.phase_number ?? "—"}, Tuần: ${session.week_number ?? "—"}`,
    "",
    "=== GHI CHÚ THÔ CỦA GIÁO VIÊN ===",
    anonymizedNotes.length > 0
      ? anonymizedNotes.map((n) => `- ${n.label}: ${n.text}`).join("\n")
      : "(Chưa có ghi chú text nào trong buổi này)",
    "",
    "=== BÀI LÀM DẠNG TEXT ===",
    textSubmissions.length > 0
      ? textSubmissions.map((t) => `- ${t.label}:\n${t.text}`).join("\n\n")
      : "(Không có bài làm dạng text)",
    "",
    `=== TỆP ĐÍNH KÈM CẦN OCR (${fileParts.length} ảnh/PDF) ===`,
    fileParts.length > 0
      ? fileParts.map((f, idx) => `- Tệp #${idx + 1}: ${f.title} (${f.mediaType})`).join("\n")
      : "(Không có ảnh/PDF đính kèm)",
  ].join("\n");

  const instructions = [
    "Bạn là trợ lý chuyên môn ESL/AEAS cho một giáo viên dạy 1-1.",
    "Nhiệm vụ: đọc ghi chú thô, bài làm text, và OCR nội dung ảnh viết tay/PDF đính kèm để điền JSON đánh giá buổi học.",
    "QUY TẮC BẮT BUỘC:",
    "1. Ngôn ngữ giải thích/tóm tắt bằng tiếng Việt rõ ràng; giữ nguyên tiếng Anh cho thuật ngữ chuyên môn, từ vựng, cấu trúc ngữ pháp, câu ví dụ và trích dẫn gốc từ bài viết của học sinh.",
    `2. Tuyệt đối chỉ gọi học sinh bằng mã ${student.student_code}, không suy đoán hay dùng tên thật.`,
    "3. Mọi field đánh giá trong `evidence` PHẢI kèm trích dẫn nguyên văn (`quote`) và nguồn (`source`, ví dụ: 'Ghi chú #1 [speaking]' hoặc 'OCR ảnh bài viết #1'). Nếu ghi chú và bài làm không đề cập field nào, đặt quote là 'Chưa có dữ liệu trực tiếp trong buổi này' và không bịa số liệu.",
    "4. Với `ocrTranscripts`, chép trung thực chữ viết tay/text đọc được từ từng ảnh/PDF đính kèm.",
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

  if (isAeas) {
    const { output } = await generateText({
      model: google(modelId),
      instructions,
      messages,
      output: Output.object({
        schema: aeasAiFeedbackSchema,
      }),
    });

    return {
      subjectCode: "AEAS",
      metrics: output.metrics,
      evidence: {
        fields: output.evidence,
        ocrTranscripts: output.ocrTranscripts,
      },
      summary: anonymizeStudentText(
        output.summary,
        student.full_name,
        student.student_code
      ),
    };
  }

  const { output } = await generateText({
    model: google(modelId),
    instructions,
    messages,
    output: Output.object({
      schema: eslAiFeedbackSchema,
    }),
  });

  return {
    subjectCode: "ESL",
    metrics: output.metrics,
    evidence: {
      fields: output.evidence,
      ocrTranscripts: output.ocrTranscripts,
    },
    summary: anonymizeStudentText(
      output.summary,
      student.full_name,
      student.student_code
    ),
  };
}
