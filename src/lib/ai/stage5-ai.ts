import type { UserModelMessage } from "ai";
import type { SupabaseClient } from "@supabase/supabase-js";
import { anonymizeStudentText } from "@/lib/ai/anonymize";
import { runGeminiStructuredOutput } from "@/lib/ai/gemini-client";
import {
  errorDrillOutputSchema,
  textbookVocabOutputSchema,
  type ErrorDrillOutput,
  type TextbookVocabItem,
} from "@/lib/schemas/stage5";
import type { ErrorItemRow } from "@/lib/types/database";

const MAX_TEXTBOOK_FILE_BYTES = 12 * 1024 * 1024;

export async function generateErrorDrillWithAi({
  studentCode,
  studentName,
  targetLevel,
  errors,
  exerciseCount,
}: {
  studentCode: string;
  studentName: string;
  targetLevel: string | null;
  errors: ErrorItemRow[];
  exerciseCount: number;
}): Promise<{ drill: ErrorDrillOutput; modelUsed: string }> {
  const errorLines = errors
    .map((err, idx) => {
      const quote = err.student_quote
        ? anonymizeStudentText(err.student_quote, studentName, studentCode)
        : "—";
      const fix = err.correction
        ? anonymizeStudentText(err.correction, studentName, studentCode)
        : "—";
      return `${idx + 1}. [${err.category}] ${err.error_pattern} (lặp ${err.occurrence_count} lần) | Câu học sinh: "${quote}" | Cách sửa đúng: "${fix}"`;
    })
    .join("\n");

  const instructions = [
    "Bạn là chuyên gia thiết kế bài luyện tập ESL & Cambridge B1 Preliminary cho giáo viên dạy kèm 1-1.",
    "Nhiệm vụ: từ danh sách lỗi lặp lại của học sinh, tạo một phiếu bài tập ngắn gọn, tập trung sửa đúng các lỗi đó.",
    "QUY TẮC BẮT BUỘC:",
    `1. Tuyệt đối chỉ gọi học sinh là ${studentCode}, không nhắc tên thật.`,
    "2. Giải thích và hướng dẫn viết bằng tiếng Việt rõ ràng; toàn bộ câu hỏi bài tập (promptEn) và đáp án (answerKey) viết bằng tiếng Anh chuẩn trình độ.",
    "3. Kết hợp đa dạng dạng bài phù hợp (Error Correction, Fill-in-the-blank, Sentence Transformation, Pronunciation Minimal Pair / Stress, B1 Open Cloze).",
    `4. Tạo đúng ${exerciseCount} câu hỏi, mỗi câu gắn rõ targetErrorPattern tương ứng.`,
  ].join("\n");

  const messages: UserModelMessage[] = [
    {
      role: "user",
      content: [
        {
          type: "text",
          text: [
            `Mã học sinh: ${studentCode}`,
            `Trình độ mục tiêu: ${targetLevel ?? "A2–B1"}`,
            `Số câu cần sinh: ${exerciseCount}`,
            "",
            "=== DANH SÁCH LỖI LẶP CẦN LUYỆN ===",
            errorLines,
          ].join("\n"),
        },
      ],
    },
  ];

  const { output, modelUsed } = await runGeminiStructuredOutput({
    instructions,
    messages,
    schema: errorDrillOutputSchema,
  });

  return {
    drill: {
      ...output,
      title: anonymizeStudentText(output.title, studentName, studentCode),
      instructionsVi: anonymizeStudentText(
        output.instructionsVi,
        studentName,
        studentCode
      ),
      teacherTipVi: anonymizeStudentText(
        output.teacherTipVi,
        studentName,
        studentCode
      ),
    },
    modelUsed,
  };
}

export async function extractTextbookVocabWithAi({
  supabase,
  studentCode,
  studentName,
  targetLevel,
  sourceTitle,
  rawExcerpt,
  storagePath,
  mimeType,
}: {
  supabase: SupabaseClient;
  studentCode: string;
  studentName: string;
  targetLevel: string | null;
  sourceTitle: string;
  rawExcerpt?: string;
  storagePath?: string | null;
  mimeType?: string | null;
}): Promise<{
  detectedTopic: string;
  items: TextbookVocabItem[];
  modelUsed: string;
}> {
  const userContent: UserModelMessage["content"] = [];
  const cleanExcerpt = rawExcerpt
    ? anonymizeStudentText(rawExcerpt, studentName, studentCode)
    : "";

  userContent.push({
    type: "text",
    text: [
      `Mã học sinh: ${studentCode} (mục tiêu ${targetLevel ?? "A2–B1"})`,
      `Nguồn sách trường: ${anonymizeStudentText(sourceTitle, studentName, studentCode)}`,
      cleanExcerpt
        ? `\n=== ĐOẠN VĂN / NỘI DUNG TRANG SÁCH ===\n${cleanExcerpt}`
        : "\nHãy đọc ảnh / PDF trang sách đính kèm để trích xuất từ vựng quan trọng.",
    ].join("\n"),
  });

  if (storagePath && mimeType) {
    if (mimeType.startsWith("audio/")) {
      throw new Error("Không trích từ vựng từ file audio. Vui lòng chọn ảnh hoặc PDF.");
    }
    const { data: blob, error } = await supabase.storage
      .from("tutor-files")
      .download(storagePath);

    if (error || !blob) {
      throw new Error(`Không tải được ảnh/PDF sách từ Storage: ${error?.message ?? ""}`);
    }
    if (blob.size > MAX_TEXTBOOK_FILE_BYTES) {
      throw new Error("Tệp lớn hơn 12 MB. Hãy nén ảnh nhỏ hơn trước khi trích xuất.");
    }

    const bytes = new Uint8Array(await blob.arrayBuffer());
    userContent.push({
      type: "file",
      mediaType: mimeType,
      data: bytes,
    });
  }

  const instructions = [
    "Bạn là trợ lý chuyên môn ESL & B1 Preliminary giúp giáo viên trích xuất từ vựng tiếng Anh từ ảnh chụp hoặc đoạn văn sách giáo khoa ở trường.",
    "Nhiệm vụ: chọn 8–20 từ hoặc cụm từ tiếng Anh quan trọng nhất (ưu tiên từ học thuật, động từ/cụm động từ, tính từ, collocation từ A2 đến B1+ phù hợp luyện ESL/B1 Preliminary), gắn mức CEFR chính xác.",
    "QUY TẮC BẮT BUỘC:",
    "- `word`: giữ nguyên tiếng Anh chuẩn (dạng nguyên thể hoặc cụm từ chuẩn).",
    "- `partOfSpeech`: ghi gọn bằng tiếng Anh (noun, verb, adj, adv, phrase).",
    "- `meaningVi`: nghĩa tiếng Việt ngắn gọn, tự nhiên, sát ngữ cảnh bài học.",
    "- `cefrLevel`: chọn đúng một trong A1, A2, B1, B2, C1.",
    "- `exampleSentence`: 1 câu ví dụ tiếng Anh ngắn gọn, dễ hiểu cho học sinh A2–B1.",
    "- `topic`: chủ đề ngắn gọn (ví dụ: Environment, School Life, Technology).",
    "- Không trùng lặp từ trong cùng danh sách.",
  ].join("\n");

  const { output, modelUsed } = await runGeminiStructuredOutput({
    instructions,
    messages: [{ role: "user", content: userContent }],
    schema: textbookVocabOutputSchema,
  });

  return {
    detectedTopic: output.detectedTopic,
    items: output.items,
    modelUsed,
  };
}
