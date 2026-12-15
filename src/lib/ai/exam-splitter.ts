import type { UserModelMessage } from "ai";
import { z } from "zod";
import { runGeminiStructuredOutput } from "@/lib/ai/gemini-client";
import { EXAM_CEFR_LEVELS, EXAM_FOUR_SKILLS } from "@/lib/schemas/exam";

export const examSkillSectionSchema = z.object({
  skill: z.enum(EXAM_FOUR_SKILLS),
  pageNumbers: z.array(z.number().int().min(1)).min(1),
  cefrLevel: z.enum(EXAM_CEFR_LEVELS),
  summaryVi: z.string().trim().max(250),
});

export const examSkillSplitSchema = z.object({
  overallCefr: z.enum(EXAM_CEFR_LEVELS),
  sections: z.array(examSkillSectionSchema),
});

export type ExamSkillSection = z.infer<typeof examSkillSectionSchema>;
export type ExamSkillSplitResult = z.infer<typeof examSkillSplitSchema>;

/**
 * Gọi Gemini để nhận diện đề thi gồm những kỹ năng nào trong 4 kỹ năng (Reading, Listening, Speaking, Writing),
 * đánh giá mức độ khó CEFR và trả về đúng số trang của từng kỹ năng để pdf-lib tách thành file PDF riêng.
 * Kỹ năng nào không xuất hiện trong file sẽ KHÔNG có trong `sections`.
 */
export async function detectExamSkillSections({
  fileBytes,
  mimeType,
  fileName,
  title,
  totalPages,
}: {
  fileBytes: Uint8Array;
  mimeType: string;
  fileName: string;
  title: string;
  totalPages: number;
}): Promise<ExamSkillSplitResult> {
  const instructions = [
    "Bạn là chuyên gia phân tích cấu trúc đề thi tiếng Anh (Cambridge B1 Preliminary, AEAS, IELTS, ESL).",
    `Tài liệu đầu vào có tổng cộng ${totalPages} trang (đánh số từ 1 đến ${totalPages}).`,
    "Nhiệm vụ: Xác định xem trong tài liệu có những kỹ năng nào trong đúng 4 kỹ năng sau: Reading, Listening, Speaking, Writing.",
    "QUY TẮC BẮT BUỘC:",
    "1. Với MỖI kỹ năng thực sự xuất hiện trong đề, tạo một mục trong `sections` gồm:",
    "   - `skill`: chọn đúng 1 trong 4 giá trị Reading | Listening | Speaking | Writing.",
    `   - \`pageNumbers\`: mảng các số trang (từ 1 đến ${totalPages}) thuộc về kỹ năng đó. Ví dụ trang 1-5 là Reading thì ghi [1,2,3,4,5].`,
    "   - `cefrLevel`: đánh giá độ khó theo khung CEFR (A1, A2, A2-B1, B1, B1+, B2, C1).",
    "   - `summaryVi`: 1 câu ngắn tiếng Việt mô tả phần đó (dạng bài, số phần/câu).",
    "2. TUYỆT ĐỐI KHÔNG thêm kỹ năng vào `sections` nếu kỹ năng đó KHÔNG có trong file.",
    "3. Không gộp 2 kỹ năng khác nhau vào cùng 1 mục nếu chúng nằm ở các phần rõ rệt.",
    "4. `overallCefr`: mức độ khó CEFR tổng thể của toàn đề.",
  ].join("\n");

  const messages: UserModelMessage[] = [
    {
      role: "user",
      content: [
        {
          type: "text",
          text: `Tên đề thi: "${title}"\nTên file: "${fileName}"\nSố trang: ${totalPages}\nHãy phân tách từng kỹ năng Reading / Listening / Speaking / Writing kèm số trang chính xác và mức CEFR.`,
        },
        {
          type: "file",
          mediaType: mimeType,
          data: fileBytes,
        },
      ],
    },
  ];

  const { output } = await runGeminiStructuredOutput({
    instructions,
    messages,
    schema: examSkillSplitSchema,
  });

  // Deduplicate/merge if Gemini accidentally emitted the same skill twice
  const bySkill = new Map<ExamSkillSection["skill"], ExamSkillSection>();
  for (const sec of output.sections) {
    const cleanPages = Array.from(
      new Set(
        sec.pageNumbers.filter((p) => Number.isInteger(p) && p >= 1 && p <= totalPages)
      )
    ).sort((a, b) => a - b);

    if (cleanPages.length === 0) continue;

    const existing = bySkill.get(sec.skill);
    if (existing) {
      const mergedPages = Array.from(
        new Set([...existing.pageNumbers, ...cleanPages])
      ).sort((a, b) => a - b);
      bySkill.set(sec.skill, {
        ...existing,
        pageNumbers: mergedPages,
      });
    } else {
      bySkill.set(sec.skill, {
        ...sec,
        pageNumbers: cleanPages,
      });
    }
  }

  return {
    overallCefr: output.overallCefr,
    sections: Array.from(bySkill.values()),
  };
}
