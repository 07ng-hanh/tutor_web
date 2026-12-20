import type { UserModelMessage } from "ai";
import { anonymizeStudentText } from "@/lib/ai/anonymize";
import { runGeminiStructuredOutput } from "@/lib/ai/gemini-client";
import { buildStrictWriteRubricInstructions } from "@/lib/benchmarks/b1-prelim-write";
import {
  b1WriteGradingSchema,
  fullSubmissionExtractionSchema,
  type B1WriteGrading,
  type FullSubmissionExtraction,
} from "@/lib/schemas/submission-analysis";

export async function gradeWritingStrictlyWithRubric({
  studentCode,
  studentName,
  ocrText,
  taskPrompt,
  part,
  taskType,
}: {
  studentCode: string;
  studentName: string;
  ocrText: string;
  taskPrompt: string;
  part: number;
  taskType: "email" | "article" | "story";
}): Promise<{ grading: B1WriteGrading; modelUsed: string }> {
  const safeOcrText = anonymizeStudentText(ocrText, studentName, studentCode);
  const safePrompt = anonymizeStudentText(taskPrompt, studentName, studentCode);
  const instructions = buildStrictWriteRubricInstructions(studentCode);

  const promptInfo =
    safePrompt.trim().length >= 5
      ? safePrompt.trim()
      : "(KHÔNG CÓ ĐỀ BÀI TRONG FILE — theo quy tắc #8 của Write.json, đặt score của content và communicative_achievement = null với band_matched = 'not_assessable_missing_prompt', thêm flag 'not_assessable_missing_prompt', chỉ chấm điểm Organisation và Language, và đặt total_score = null.)";

  const userText = [
    `Mã học sinh: ${studentCode}`,
    `Part: ${part}`,
    `task_type: ${taskType}`,
    "",
    "=== TASK PROMPT (ĐỀ BÀI) ===",
    promptInfo,
    "",
    "=== STUDENT WRITING TEXT (NGUYÊN VĂN BÀI VIẾT CỦA HỌC SINH) ===",
    safeOcrText,
    "",
    "Hãy chấm STRICT theo đúng quy tắc và rubric Write.json đã cung cấp. Mọi trích dẫn trong weaknesses và strengths phải copy nguyên văn từ STUDENT WRITING TEXT ở trên.",
  ].join("\n");

  const { output, modelUsed } = await runGeminiStructuredOutput({
    instructions,
    messages: [{ role: "user", content: [{ type: "text", text: userText }] }],
    schema: b1WriteGradingSchema,
  });

  const cleanTotal = output.criteria.every((c) => typeof c.score === "number")
    ? output.criteria.reduce((sum, c) => sum + (c.score ?? 0), 0)
    : null;
  const numericScores = output.criteria
    .map((c) => c.score)
    .filter((s): s is number => typeof s === "number");
  const cleanAverage =
    numericScores.length > 0
      ? Number(
          (
            numericScores.reduce((sum, s) => sum + s, 0) / numericScores.length
          ).toFixed(2)
        )
      : null;

  return {
    grading: {
      ...output,
      total_score: cleanTotal,
      average_band: cleanAverage,
      indicative_level: anonymizeStudentText(
        output.indicative_level,
        studentName,
        studentCode
      ),
      top_3_priorities_vi: output.top_3_priorities_vi.map((p) =>
        anonymizeStudentText(p, studentName, studentCode)
      ),
    },
    modelUsed,
  };
}

export async function analyzeUploadedSubmissionFile({
  fileBytes,
  mimeType,
  fileName,
  totalPages,
  studentCode,
  studentName,
}: {
  fileBytes: Uint8Array;
  mimeType: string;
  fileName: string;
  totalPages: number;
  studentCode: string;
  studentName: string;
}): Promise<{
  extraction: FullSubmissionExtraction;
  writingGrading: B1WriteGrading | null;
  modelUsed: string;
}> {
  const instructions = [
    `Bạn là trợ lý OCR và phân tích bài làm tiếng Anh cho giáo viên dạy 1-1 (mã học sinh: ${studentCode}).`,
    "Nhiệm vụ: đọc toàn bộ file ảnh/PDF bài làm học sinh (có thể gồm Từ vựng, Ngữ pháp, Reading, Writing) và tách CHÍNH XÁC thành 3 phần sau:",
    "",
    "1) TỪ VỰNG (`vocabulary`) — QUY TẮC LỌC NGHIÊM NGẶT (KHÔNG CÓ NGOẠI LỆ):",
    "   - BẮT BUỘC kiểm tra TẤT CẢ các trang từ trang 1 đến trang " + totalPages + " (không bỏ sót bất kỳ trang nào: Reading, Listening, Ngữ pháp, Writing, phiếu bài tập...).",
    "   - Trên tất cả các trang đó, CHỈ trích xuất những từ hoặc cụm từ tiếng Anh được **KHOANH TRÒN (circled)** HOẶC được **GẠCH CHÂN BẰNG MỰC ĐỎ (underlined in red ink)**.",
    "   - KHÔNG CÓ NGOẠI LỆ: tuyệt đối BỎ QUA mọi từ in sẵn trong bài tập từ vựng, từ trong bài đọc/ngữ pháp/writing nếu từ đó KHÔNG được khoanh tròn hoặc KHÔNG được gạch chân bằng mực đỏ; tuyệt đối BỎ QUA các nét gạch chân bằng bút chì, mực đen hoặc mực xanh (chỉ chấp nhận nét khoanh tròn hoặc gạch chân mực đỏ).",
    "   - Nếu trong toàn bộ " + totalPages + " trang không có từ nào thỏa điều kiện khoanh tròn hoặc gạch chân bằng mực đỏ, BẮT BUỘC trả về `found: false`, `items: []`, `pageNumbers: []`.",
    "   - Mỗi mục trả về `{ word, meaningVi }`: `word` giữ nguyên tiếng Anh chuẩn, `meaningVi` là nghĩa tiếng Việt ngắn gọn, rõ ràng (không dùng dấu `;` hoặc `,` trong từng trường).",
    "   - `pageNumbers`: danh sách số trang (từ 1 đến " + totalPages + ") có chứa từ được khoanh tròn hoặc gạch chân bằng mực đỏ.",
    "",
    "2) NGỮ PHÁP (`grammar`):",
    "   - BẮT BUỘC kiểm tra TẤT CẢ các trang từ trang 1 đến trang " + totalPages + " (không bỏ sót bất kỳ trang nào: bài tập Ngữ pháp, Reading, Listening, Writing, phiếu bài tập...).",
    "   - Lấy toàn bộ điểm ngữ pháp / câu ngữ pháp trong các bài tập Ngữ pháp (nếu có trên bất kỳ trang nào).",
    "   - ĐỒNG THỜI trên TẤT CẢ các trang đó, lấy hết mọi lỗi ngữ pháp hoặc cụm ngữ pháp được giáo viên GẠCH CHÂN (underlined) / sửa lỗi.",
    "   - Mỗi mục trả về `{ phrase, meaningVi }`: `phrase` giữ nguyên cụm/cấu trúc tiếng Anh (hoặc `câu/cụm sai -> dạng đúng`), `meaningVi` là giải thích/nghĩa tiếng Việt súc tích (không dùng dấu `;` hoặc `,` trong từng trường).",
    "   - `pageNumbers`: danh sách số trang (từ 1 đến " + totalPages + ") chứa bài tập ngữ pháp hoặc lỗi ngữ pháp gạch chân.",
    "",
    "3) WRITING (`writing`):",
    "   - CHỈ OCR và chấm ở đúng những trang thực sự có bài viết Writing (email / article / story / essay / paragraph) của học sinh.",
    "   - Tuyệt đối KHÔNG gom văn bản từ các trang không phải Writing (Reading, Listening, Từ vựng, Ngữ pháp) vào `ocrText`.",
    "   - Nếu có đề bài Writing trên trang Writing đó, chép lại vào `taskPrompt`.",
    "   - OCR NGUYÊN VĂN toàn bộ bài viết của học sinh ở đúng những trang có bài Writing vào `ocrText`: giữ nguyên 100% lỗi chính tả, lỗi ngữ pháp, thiếu chữ, dấu câu của học sinh; TUYỆT ĐỐI KHÔNG tự sửa bài giúp học sinh.",
    "   - Nếu không có trang nào chứa bài viết Writing, đặt `found: false`, `ocrText: ''`, `pageNumbers: []`.",
    "   - `pageNumbers`: CHỈ ghi đúng số trang (từ 1 đến " + totalPages + ") có bài viết Writing.",
  ].join("\n");

  const messages: UserModelMessage[] = [
    {
      role: "user",
      content: [
        {
          type: "text",
          text: `Tên tệp: "${fileName}" · Tổng số trang: ${totalPages}. QUY TẮC QUÉT TRANG BẮT BUỘC: kiểm tra TỪ VỰNG và NGỮ PHÁP trên TẤT CẢ các trang (1..${totalPages}); riêng WRITING chỉ OCR và chấm ở đúng những trang có bài viết Writing. Lưu ý nghiêm ngặt cho mục Từ vựng: CHỈ lấy những từ được khoanh tròn hoặc gạch chân bằng mực đỏ (không có ngoại lệ; nếu không có thì trả items: [] và found: false).`,
        },
        {
          type: "file",
          mediaType: mimeType,
          data: fileBytes,
        },
      ],
    },
  ];

  const { output: extraction, modelUsed } = await runGeminiStructuredOutput({
    instructions,
    messages,
    schema: fullSubmissionExtractionSchema,
  });

  let writingGrading: B1WriteGrading | null = null;
  if (extraction.writing.found && extraction.writing.ocrText.trim().length >= 5) {
    const graded = await gradeWritingStrictlyWithRubric({
      studentCode,
      studentName,
      ocrText: extraction.writing.ocrText,
      taskPrompt: extraction.writing.taskPrompt,
      part: extraction.writing.part,
      taskType: extraction.writing.taskType,
    });
    writingGrading = graded.grading;
  }

  return {
    extraction,
    writingGrading,
    modelUsed,
  };
}
