import type { UserModelMessage } from "ai";
import { anonymizeStudentText } from "@/lib/ai/anonymize";
import { runGeminiStructuredOutput } from "@/lib/ai/gemini-client";
import { buildStrictWriteRubricInstructions } from "@/lib/benchmarks/b1-prelim-write";
import {
  b1WriteGradingAiOutputSchema,
  fullSubmissionExtractionSchema,
  MAX_WRITING_TASKS_PER_SESSION,
  writingPromptOcrSchema,
  writingWorkOcrSchema,
  type B1WriteGrading,
  type FullSubmissionExtraction,
  type WritingPromptOcr,
  type WritingWorkOcr,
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
    "Hãy chấm STRICT theo đúng quy tắc và rubric Write.json đã cung cấp. ĐỒNG THỜI chấm chi tiết như giáo viên chữa trực tiếp trên giấy: bắt ĐẦY ĐỦ lỗi thực tế ở cả cấp độ từ, cụm từ, câu và đoạn trên toàn bộ bài vào `annotations` (mỗi `quote` phải copy nguyên văn 100% từ STUDENT WRITING TEXT, nếu từ ngắn 1–4 ký tự thì kèm 1–3 từ ngữ cảnh liền kề, sắp xếp theo đúng thứ tự xuất hiện từ đầu đến cuối bài), và tổng hợp 3–4 điểm cần cải thiện cốt lõi nhất vào `main_improvements_vi` để học sinh đọc xong hiểu ngay lỗi mình ở đâu và cách sửa cho lần sau. Mọi trích dẫn trong weaknesses, strengths và annotations phải copy nguyên văn từ STUDENT WRITING TEXT ở trên.",
  ].join("\n");

  const { output, modelUsed } = await runGeminiStructuredOutput({
    instructions,
    messages: [{ role: "user", content: [{ type: "text", text: userText }] }],
    schema: b1WriteGradingAiOutputSchema,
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
      annotations: output.annotations.map((ann) => ({
        ...ann,
        short_label_vi: anonymizeStudentText(
          ann.short_label_vi,
          studentName,
          studentCode
        ),
        explanation_vi: anonymizeStudentText(
          ann.explanation_vi,
          studentName,
          studentCode
        ),
      })),
      main_improvements_vi: output.main_improvements_vi.map((item) => ({
        title_vi: anonymizeStudentText(
          item.title_vi,
          studentName,
          studentCode
        ),
        detail_vi: anonymizeStudentText(
          item.detail_vi,
          studentName,
          studentCode
        ),
        action_tip_vi: anonymizeStudentText(
          item.action_tip_vi,
          studentName,
          studentCode
        ),
      })),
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
  writingGradings: Array<B1WriteGrading | null>;
  modelUsed: string;
}> {
  const instructions = [
    `Bạn là trợ lý OCR và phân tích bài làm tiếng Anh cho giáo viên dạy 1-1 (mã học sinh: ${studentCode}).`,
    "Nhiệm vụ: đọc toàn bộ file ảnh/PDF bài làm học sinh (có thể gồm Từ vựng, Ngữ pháp, Reading, Writing) và tách CHÍNH XÁC thành 3 phần sau:",
    "",
    "1) TỪ VỰNG (`vocabulary`):",
    "   - BẮT BUỘC kiểm tra TẤT CẢ các trang từ trang 1 đến trang " + totalPages + " (không bỏ sót bất kỳ trang nào: Reading, Listening, Ngữ pháp, Writing, phiếu bài tập...).",
    "   - Trên tất cả các trang đó, CHỈ trích xuất những từ hoặc cụm từ tiếng Anh được **khoanh tròn (circled)** hoặc được **gạch chân (underlined)**.",
    "   - Bỏ qua chữ cái đáp án đứng một mình (`A`, `B`, `C`, `D`...) và số thứ tự câu hỏi (`1`, `2`, `21`...).",
    "   - Tuyệt đối không lấy các từ in sẵn không được khoanh tròn và không được gạch chân.",
    "   - Chỉ trả về `found: false`, `items: []`, `pageNumbers: []` khi thực sự không có từ hoặc cụm từ tiếng Anh nào được khoanh tròn hoặc gạch chân trên toàn bộ " + totalPages + " trang.",
    "   - Mỗi mục trả về `{ word, meaningVi }`: `word` giữ nguyên tiếng Anh chuẩn, `meaningVi` là nghĩa tiếng Việt ngắn gọn, rõ ràng (không dùng dấu `;` hoặc `,` trong từng trường).",
    "   - `pageNumbers`: danh sách số trang (từ 1 đến " + totalPages + ") có chứa từ được khoanh tròn hoặc gạch chân.",
    "",
    "2) NGỮ PHÁP (`grammar`):",
    "   - BẮT BUỘC kiểm tra TẤT CẢ các trang từ trang 1 đến trang " + totalPages + " (không bỏ sót bất kỳ trang nào: bài tập Ngữ pháp, Reading, Listening, Writing, phiếu bài tập...).",
    "   - Lấy toàn bộ điểm ngữ pháp / câu ngữ pháp trong các bài tập Ngữ pháp (nếu có trên bất kỳ trang nào).",
    "   - ĐỒNG THỜI trên TẤT CẢ các trang đó, lấy hết mọi lỗi ngữ pháp hoặc cụm ngữ pháp được giáo viên GẠCH CHÂN (underlined) / sửa lỗi.",
    "   - Mỗi mục trả về `{ phrase, meaningVi }`: `phrase` giữ nguyên cụm/cấu trúc tiếng Anh (hoặc `câu/cụm sai -> dạng đúng`), `meaningVi` là giải thích/nghĩa tiếng Việt súc tích (không dùng dấu `;` hoặc `,` trong từng trường).",
    "   - `pageNumbers`: danh sách số trang (từ 1 đến " + totalPages + ") chứa bài tập ngữ pháp hoặc lỗi ngữ pháp gạch chân.",
    "",
    `3) WRITING (\`writingTasks\` — tối đa ${MAX_WRITING_TASKS_PER_SESSION} đề riêng biệt):`,
    "   - CHỈ OCR ở đúng những trang thực sự có đề bài hoặc bài viết Writing (email / article / story / essay / paragraph) của học sinh.",
    "   - Nếu trong file có nhiều đề Writing riêng biệt (ví dụ Part 1 email và Part 2 article/story, tối đa 3 đề), tách MỖI đề thành 1 phần tử riêng trong mảng `writingTasks` theo đúng thứ tự xuất hiện.",
    "   - Tuyệt đối KHÔNG gom văn bản từ các trang không phải Writing (Reading, Listening, Từ vựng, Ngữ pháp) vào `ocrText`.",
    "   - Với mỗi đề Writing: chép đầy đủ đề bài vào `taskPrompt` (nếu có); OCR NGUYÊN VĂN bài viết của học sinh vào `ocrText`, giữ nguyên 100% lỗi chính tả, ngữ pháp, thiếu chữ, dấu câu của học sinh; TUYỆT ĐỐI KHÔNG tự sửa bài giúp học sinh. Bảo toàn xuống dòng giữa các đoạn văn bằng `\\n\\n` (và giữ riêng dòng lời chào / lời kết email nếu học sinh viết tách dòng).",
    "   - `pageNumbers`: CHỈ ghi đúng số trang (từ 1 đến " + totalPages + ") thuộc về đề Writing đó.",
    "   - Nếu không có trang nào chứa bài viết Writing, trả về mảng rỗng `writingTasks: []`.",
    "",
    "QUY TẮC NGÔN NGỮ: Mọi trường tiếng Việt (`meaningVi`, `summaryVi`) PHẢI viết tiếng Việt có dấu đầy đủ chuẩn Unicode UTF-8, tuyệt đối không viết không dấu.",
  ].join("\n");

  const messages: UserModelMessage[] = [
    {
      role: "user",
      content: [
        {
          type: "text",
          text: `Tên tệp: "${fileName}" · Tổng số trang: ${totalPages}. QUY TẮC QUÉT TRANG BẮT BUỘC: kiểm tra TỪ VỰNG và NGỮ PHÁP trên TẤT CẢ các trang (1..${totalPages}); riêng WRITING tách thành từng đề riêng trong writingTasks (tối đa ${MAX_WRITING_TASKS_PER_SESSION} đề) và chỉ OCR ở đúng những trang có bài viết Writing. Đối với mục Từ vựng: CHỈ trích xuất các từ hoặc cụm từ tiếng Anh được khoanh tròn hoặc được gạch chân (bỏ qua chữ cái đáp án A/B/C/D đứng một mình và số thứ tự câu hỏi). Chỉ trả items: [] và found: false khi hoàn toàn không có từ nào được khoanh tròn hoặc gạch chân.`,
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

  const tasks = extraction.writingTasks.slice(0, MAX_WRITING_TASKS_PER_SESSION);
  const writingGradings = await Promise.all(
    tasks.map(async (task): Promise<B1WriteGrading | null> => {
      if (task.ocrText.trim().length < 5) {
        return null;
      }
      const graded = await gradeWritingStrictlyWithRubric({
        studentCode,
        studentName,
        ocrText: task.ocrText,
        taskPrompt: task.taskPrompt,
        part: task.part,
        taskType: task.taskType,
      });
      return graded.grading;
    })
  );

  return {
    extraction: {
      ...extraction,
      writingTasks: tasks,
    },
    writingGradings,
    modelUsed,
  };
}

export async function extractWritingWorkFromFile({
  fileBytes,
  mimeType,
  fileName,
}: {
  fileBytes: Uint8Array;
  mimeType: string;
  fileName: string;
}): Promise<{ result: WritingWorkOcr; modelUsed: string }> {
  const instructions = [
    "Bạn là trợ lý OCR bài làm viết tay / đánh máy tiếng Anh (Writing) của học sinh.",
    "Nhiệm vụ: đọc toàn bộ nội dung BÀI LÀM của học sinh trong ảnh hoặc PDF đính kèm và chép lại NGUYÊN VĂN vào `ocrText`.",
    "- Giữ nguyên 100% lỗi chính tả, lỗi ngữ pháp, thiếu chữ, lặp từ và dấu câu của học sinh.",
    "- TUYỆT ĐỐI KHÔNG tự sửa lỗi giúp học sinh, KHÔNG tóm tắt, KHÔNG rút gọn, KHÔNG cắt bằng `...` hay `…`.",
    "- Bảo toàn xuống dòng giữa các đoạn văn bằng `\\n\\n` (và giữ riêng dòng lời chào / lời kết email nếu học sinh viết tách dòng).",
    "- Bỏ qua phần đề bài in sẵn nếu cùng xuất hiện trên trang đó; chỉ chép phần bài viết của học sinh.",
  ].join("\n");

  const messages: UserModelMessage[] = [
    {
      role: "user",
      content: [
        {
          type: "text",
          text: `Tên tệp bài làm: "${fileName}". Hãy chép NGUYÊN VĂN toàn bộ bài viết của học sinh (giữ nguyên mọi lỗi sai và xuống dòng) vào trường ocrText.`,
        },
        {
          type: "file",
          mediaType: mimeType,
          data: fileBytes,
        },
      ],
    },
  ];

  const { output, modelUsed } = await runGeminiStructuredOutput({
    instructions,
    messages,
    schema: writingWorkOcrSchema,
  });

  return { result: output, modelUsed };
}

export async function extractWritingPromptFromFile({
  fileBytes,
  mimeType,
  fileName,
}: {
  fileBytes: Uint8Array;
  mimeType: string;
  fileName: string;
}): Promise<{ result: WritingPromptOcr; modelUsed: string }> {
  const instructions = [
    "Bạn là trợ lý OCR đề bài tiếng Anh (Writing).",
    "Nhiệm vụ: đọc toàn bộ nội dung ĐỀ BÀI Writing trong ảnh hoặc PDF đính kèm và chép lại NGUYÊN VĂN vào `taskPrompt`.",
    "- Giữ đầy đủ lời dẫn, email gốc, câu hỏi, ghi chú (notes/gạch đầu dòng), câu mở đầu bắt buộc (nếu là story) và yêu cầu số từ.",
    "- Bảo toàn xuống dòng hợp lý bằng `\\n` (và tách đoạn bằng `\\n\\n`) để giáo viên và học sinh dễ đọc.",
    "- Tuyệt đối KHÔNG tóm tắt, KHÔNG rút gọn, KHÔNG cắt bằng `...` hay `…`.",
    "- Nếu đề có ghi chú tay hoặc mũi tên nối ghi chú với email, vẫn chép đầy đủ ý các ghi chú đó.",
    "- Nếu nhận diện rõ đây là Part 1 hay Part 2 thì trả về `part: 1` hoặc `2`, ngược lại trả về `null`.",
    "- Nếu nhận diện rõ thể loại bài cần viết là `email`, `article` hoặc `story` thì trả về đúng giá trị đó, ngược lại trả về `null`.",
  ].join("\n");

  const messages: UserModelMessage[] = [
    {
      role: "user",
      content: [
        {
          type: "text",
          text: `Tên tệp đề bài: "${fileName}". Hãy trích xuất NGUYÊN VĂN toàn bộ đề bài Writing (không bỏ sót, không rút gọn) vào trường taskPrompt.`,
        },
        {
          type: "file",
          mediaType: mimeType,
          data: fileBytes,
        },
      ],
    },
  ];

  const { output, modelUsed } = await runGeminiStructuredOutput({
    instructions,
    messages,
    schema: writingPromptOcrSchema,
  });

  return { result: output, modelUsed };
}
