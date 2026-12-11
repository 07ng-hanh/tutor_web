import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { generateText, Output, type UserModelMessage } from "ai";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getGeminiApiKey, getGeminiModel } from "@/lib/env";
import {
  examLabelSuggestionSchema,
  type ExamLabelSuggestion,
} from "@/lib/schemas/exam";
import type { ExamFileType } from "@/lib/types/database";

const MAX_AI_EXAM_BYTES = 12 * 1024 * 1024;

export async function suggestExamLabelsFromStorage({
  supabase,
  storagePath,
  mimeType,
  fileType,
  fileName,
  title,
}: {
  supabase: SupabaseClient;
  storagePath: string;
  mimeType: string;
  fileType: ExamFileType;
  fileName: string;
  title: string;
}): Promise<ExamLabelSuggestion> {
  if (fileType === "audio") {
    throw new Error(
      "File audio chỉ lưu và gắn nhãn thủ công; không chuyển audio bằng AI."
    );
  }

  const apiKey = getGeminiApiKey();
  const modelId = getGeminiModel();
  if (!apiKey || !modelId) {
    throw new Error(
      "Thiếu biến môi trường GOOGLE_GENERATIVE_AI_API_KEY hoặc GEMINI_MODEL."
    );
  }

  const { data: blob, error } = await supabase.storage
    .from("tutor-files")
    .download(storagePath);

  if (error || !blob) {
    throw new Error(`Không tải được tệp đề thi từ Storage: ${error?.message ?? ""}`);
  }

  if (blob.size > MAX_AI_EXAM_BYTES) {
    throw new Error("Tệp lớn hơn 12 MB; vui lòng gắn nhãn đề thi thủ công.");
  }

  const bytes = new Uint8Array(await blob.arrayBuffer());
  const google = createGoogleGenerativeAI({ apiKey });

  const instructions = [
    "Bạn là trợ lý phân loại kho đề thi tiếng Anh (AEAS, IELTS, ESL, Cambridge, School Test).",
    "Hãy đọc tệp PDF/ảnh đề thi đính kèm và đề xuất bộ nhãn chuẩn để gia sư dễ lọc và tránh giao trùng.",
    "Quy tắc:",
    "- examType: chọn rõ kỳ thi (AEAS, IELTS, ESL, Cambridge, School Test hoặc Khác).",
    "- skill: chọn 1 kỹ năng chính (Mixed, Listening, Speaking, Reading, Writing, Vocabulary, Grammar, Reasoning).",
    "- questionType: liệt kê dạng câu hỏi tiếng Anh (ví dụ: MCQ, Cloze, True/False/NG, Short Essay).",
    "- cefrLevel: ước lượng trình độ CEFR (ví dụ A2, A2–B1, B1, B1+).",
    "- hasAnswerKey: true nếu trong file có đáp án/answer key.",
    "- summary: 1–2 câu tiếng Việt mô tả ngắn nội dung đề.",
  ].join("\n");

  const messages: UserModelMessage[] = [
    {
      role: "user",
      content: [
        {
          type: "text",
          text: `Tên đề thi giáo viên nhập: "${title}"\nTên tệp: "${fileName}"\nHãy đọc tài liệu đính kèm và xuất nhãn JSON.`,
        },
        {
          type: "file",
          mediaType: mimeType,
          data: bytes,
        },
      ],
    },
  ];

  const { output } = await generateText({
    model: google(modelId),
    instructions,
    messages,
    output: Output.object({
      schema: examLabelSuggestionSchema,
    }),
  });

  return output;
}
