import { anonymizeStudentText } from "@/lib/ai/anonymize";
import { runGeminiStructuredOutput } from "@/lib/ai/gemini-client";
import { generatedReportSectionsAiOutputSchema } from "@/lib/schemas/report";

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function replaceStudentCodeWithPronoun(
  text: string,
  studentCode: string
): string {
  const code = studentCode.trim();
  if (code.length < 2) return text.trim();
  const pattern = new RegExp(
    `(?<![\\p{L}\\p{N}])${escapeRegExp(code)}(?![\\p{L}\\p{N}])`,
    "giu"
  );
  return text.replace(pattern, "con").replace(/[ \t]{2,}/g, " ").trim();
}

export async function generateReportPlanAndTipsFromNotes({
  studentCode,
  studentName,
  periodLabel,
  highlights,
  areasToPractice,
}: {
  studentCode: string;
  studentName: string;
  periodLabel: string;
  highlights: string;
  areasToPractice: string;
}): Promise<{
  nextTwoWeeksPlan: string;
  parentHomeTips: string;
  modelUsed: string;
}> {
  const safeHighlights = anonymizeStudentText(
    highlights,
    studentName,
    studentCode
  );
  const safeAreas = anonymizeStudentText(
    areasToPractice,
    studentName,
    studentCode
  );
  const safePeriod = anonymizeStudentText(
    periodLabel,
    studentName,
    studentCode
  );

  const instructions = [
    `Bạn là trợ lý sư phạm tiếng Anh soạn báo cáo định kỳ gửi phụ huynh (mã học sinh nội bộ: ${studentCode}).`,
    "Nhiệm vụ: đọc kỹ Phần 1 (Điểm nổi bật) và Phần 2 (Cần tập trung cải thiện) do giáo viên đã nhập thủ công, sau đó tự tạo:",
    "",
    "1) `nextTwoWeeksPlan` (Phần 3 — Kế hoạch 2 tuần tới):",
    "   - Trình bày gọn gàng theo đúng 4 kỹ năng, mỗi kỹ năng đặt 1 dòng tiêu đề:",
    "     Nghe (Listening):",
    "     • ...",
    "     Nói (Speaking):",
    "     • ...",
    "     Đọc (Reading):",
    "     • ...",
    "     Viết (Writing):",
    "     • ...",
    "   - Mỗi kỹ năng viết 1–2 gạch đầu dòng ngắn gọn, cụ thể, dễ đo lường (bám sát các điểm yếu cần khắc phục ở Phần 2 và phát huy thế mạnh ở Phần 1).",
    "   - Ngắn gọn để vừa vặn trên báo cáo khổ A4.",
    "",
    "2) `parentHomeTips` (Phần 4 — Lời nhắc & gợi ý đồng hành cho phụ huynh và học sinh):",
    "   - Viết 3–4 gạch đầu dòng (`• ...`), mỗi ý 1 dòng rõ ràng, giọng văn ấm áp, tích cực và thực tế.",
    "   - Bao gồm cả gợi ý phụ huynh đồng hành ở nhà lẫn lời nhắc trực tiếp cho học sinh tự rèn luyện.",
    "",
    "QUY TẮC BẮT BUỘC:",
    "- Viết tiếng Việt có dấu đầy đủ chuẩn Unicode UTF-8 (giữ tiếng Anh cho thuật ngữ Listening, Speaking, Reading, Writing, Vocabulary, Grammar và cụm bài tập nếu cần).",
    "- Tuyệt đối không nêu mã học sinh, không chấm điểm số, không ghi mức CEFR, không dùng nhãn trong ngoặc vuông `[...]`, không cắt bằng dấu `...` hoặc `…`.",
    "- Không dùng các từ 'Checklist', 'B1 Prelim', 'B1 Preliminary'.",
    "- Gọi học sinh là 'con' cho tự nhiên trên báo cáo gửi phụ huynh.",
  ].join("\n");

  const userText = [
    safePeriod ? `Giai đoạn báo cáo: ${safePeriod}` : "",
    "",
    "=== PHẦN 1: ĐIỂM NỔI BẬT ===",
    safeHighlights || "(Giáo viên chưa ghi riêng phần này)",
    "",
    "=== PHẦN 2: CẦN TẬP TRUNG CẢI THIỆN ===",
    safeAreas || "(Giáo viên chưa ghi riêng phần này)",
    "",
    "Hãy đọc kỹ 2 phần trên và sinh `nextTwoWeeksPlan` (Phần 3) và `parentHomeTips` (Phần 4).",
  ]
    .filter((line, idx) => idx > 0 || line.length > 0)
    .join("\n");

  const { output, modelUsed } = await runGeminiStructuredOutput({
    instructions,
    messages: [{ role: "user", content: [{ type: "text", text: userText }] }],
    schema: generatedReportSectionsAiOutputSchema,
  });

  return {
    nextTwoWeeksPlan: replaceStudentCodeWithPronoun(
      output.nextTwoWeeksPlan,
      studentCode
    ),
    parentHomeTips: replaceStudentCodeWithPronoun(
      output.parentHomeTips,
      studentCode
    ),
    modelUsed,
  };
}
