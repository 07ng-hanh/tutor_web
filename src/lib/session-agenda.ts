import type { NoteCategory } from "@/lib/types/database";

export interface SessionAgendaSection {
  id: string;
  order: number;
  title: string;
  durationMinutes: number;
  noteCategory: NoteCategory;
  description: string;
}

export interface IntakeAgendaSection extends SessionAgendaSection {
  measureWhat: string;
  notePrompt: string;
}

export const SESSION_AGENDA_120M: readonly SessionAgendaSection[] = [
  {
    id: "vocab",
    order: 1,
    title: "Ôn từ vựng buổi trước",
    durationMinutes: 15,
    noteCategory: "vocab",
    description:
      "Ôn thẻ FSRS đến hạn, kiểm tra nhanh từ mới & collocations đã học ở buổi trước.",
  },
  {
    id: "b1_reading",
    order: 2,
    title: "B1 Preliminary: Reading",
    durationMinutes: 35,
    noteCategory: "reading",
    description:
      "Làm đề Reading (Parts 1–6 · tối đa 32 câu), phân tích bẫy nhiễu (distractor), paraphrase & lỗi từ chức năng Part 6.",
  },
  {
    id: "b1_listening",
    order: 3,
    title: "B1 Preliminary: Listening",
    durationMinutes: 30,
    noteCategory: "listening",
    description:
      "Làm đề Listening (Parts 1–4 · tối đa 25 câu, mỗi đoạn nghe 2 lần), soi lỗi self-correction & chính tả Part 3.",
  },
  {
    id: "b1_speaking",
    order: 4,
    title: "B1 Preliminary: Speaking",
    durationMinutes: 25,
    noteCategory: "speaking",
    description:
      "Luyện Speaking (Parts 1–4): ghi lại câu trích nguyên văn, sửa âm cuối (/s/, /ed/), trọng âm, độ trôi chảy & phản xạ tương tác.",
  },
  {
    id: "writing_homework",
    order: 5,
    title: "Chữa Writing & Giao bài về nhà",
    durationMinutes: 15,
    noteCategory: "writing",
    description:
      "Chữa nhanh bài Writing về nhà buổi trước, chốt lỗi ngữ pháp cần luyện và giao đề Writing (Part 1 Email / Part 2 Article-Story) về nhà.",
  },
] as const;

export const SESSION_1_INTAKE_AGENDA_120M: readonly IntakeAgendaSection[] = [
  {
    id: "intake_icebreak",
    order: 1,
    title: "Làm quen, sở thích & mục tiêu",
    durationMinutes: 10,
    noteCategory: "general",
    description:
      "Trò chuyện tự nhiên, hỏi sở thích, mục tiêu học tập để giảm căng thẳng.",
    measureWhat: "Độ ngại, phản ứng đầu",
    notePrompt:
      "Độ ngại (1-5): \nSở thích / mục tiêu em chia sẻ: \nCách học em thích (nói/đọc/trò chơi), khả năng tập trung: ",
  },
  {
    id: "intake_speaking",
    order: 2,
    title: "Phỏng vấn nói chuẩn B1 Speaking (3 mức)",
    durationMinutes: 20,
    noteCategory: "speaking",
    description:
      "Part 1 bản thân → Part 2 miêu tả ảnh 1 phút → nêu ý kiến. Xếp nói trước để em thoải mái; ghi chú theo 4 tiêu chí + Global Achievement.",
    measureWhat: "Trôi chảy, phát âm, ngữ pháp khi nói, tương tác",
    notePrompt:
      "Trình độ Speaking (A1/A2/B1/B2): \nĐộ dài câu (từ/câu): \nSố lần ngập ngừng & khả năng tự sửa: \nPhát âm (âm cuối /s/, /ed/, trọng âm, âm khó): \nNgữ pháp khi nói & câu trích nguyên văn: ",
  },
  {
    id: "intake_vocab_grammar",
    order: 3,
    title: "Test từ vựng + ngữ pháp (30 câu)",
    durationMinutes: 15,
    noteCategory: "grammar",
    description:
      "Làm 30 câu tăng dần độ khó để rà nền từ vựng và các thì/cấu trúc bị hổng.",
    measureWhat: "Vốn từ, thì nào hổng",
    notePrompt:
      "Điểm test (…/30): \nNhóm từ vựng yếu: \nCác thì / cấu trúc sai lặp lại: \nSách giáo khoa trường (độ khó, bài nào em thấy khó): ",
  },
  {
    id: "intake_reading",
    order: 4,
    title: "Đọc hiểu dạng B1 Preliminary (Parts 1–6)",
    durationMinutes: 20,
    noteCategory: "reading",
    description:
      "Cho làm 1–2 phần Reading B1 Preliminary để đo đọc ý chính, suy luận & điền từ.",
    measureWhat: "Trình độ đọc, tốc độ, lỗi từ vựng",
    notePrompt:
      "Trình độ Reading (A1/A2/B1/B2): \nSố câu đúng & tốc độ đọc: \nPhần Reading B1 đã quen / hay sai (Parts 1–6): \nLỗi từ vựng gặp phải: ",
  },
  {
    id: "intake_break",
    order: 5,
    title: "Nghỉ giải lao",
    durationMinutes: 5,
    noteCategory: "general",
    description: "Nghỉ ngắn 5 phút trước phần Nghe & Giao Writing về nhà.",
    measureWhat: "Thư giãn giữa buổi",
    notePrompt: "Nghỉ giải lao 5 phút; quan sát mức tập trung của em: ",
  },
  {
    id: "intake_listening",
    order: 6,
    title: "Nghe dạng B1 Preliminary (Parts 1–4)",
    durationMinutes: 20,
    noteCategory: "listening",
    description:
      "Nghe 1–2 phần Listening B1 Preliminary, kiểm tra khả năng nắm ý chính, thái độ và Gap Fill.",
    measureWhat: "Nghe ý chính, nghe chi tiết",
    notePrompt:
      "Trình độ Listening (A1/A2/B1/B2): \nNghe ý chính vs chi tiết: \nĐiểm đúng / tổng & chỗ hay bỏ sót: ",
  },
  {
    id: "intake_writing",
    order: 7,
    title: "Viết ngắn kiểm tra nền & hướng dẫn Writing về nhà",
    durationMinutes: 20,
    noteCategory: "writing",
    description:
      "Viết đoạn ~80–100 từ để kiểm tra cấu trúc câu, đồng thời hướng dẫn cách làm đề Writing B1 về nhà.",
    measureWhat: "Cấu trúc câu, lỗi lặp, chính tả",
    notePrompt:
      "Trình độ Writing (A1/A2/B1/B2): \nCấu trúc câu dùng được: \nLỗi lặp ngữ pháp & chính tả (trích nguyên văn): ",
  },
  {
    id: "intake_wrapup",
    order: 8,
    title: "Tổng kết & giao Writing về nhà",
    durationMinutes: 10,
    noteCategory: "homework",
    description:
      "Trấn an em rằng buổi test chỉ để biết em đang ở đâu, thêm từ vựng vào thẻ ôn và giao 1 bài Writing về nhà.",
    measureWhat: "Thái độ sau test",
    notePrompt:
      "Thái độ & độ tự tin sau test (1–5): \nĐề Writing giao về nhà: \nĐịnh hướng chỉnh lộ trình ngay sau Buổi 1: ",
  },
] as const;

export const INTAKE_PARAMETERS_GUIDE: ReadonlyArray<{
  parameter: string;
  howToRecord: string;
}> = [
  { parameter: "Trình độ từng kỹ năng", howToRecord: "A1/A2/B1/B2, riêng nói, nghe, đọc, viết" },
  { parameter: "Vốn từ", howToRecord: "Điểm ôn/test từ vựng, nhóm từ yếu" },
  { parameter: "Ngữ pháp", howToRecord: "Danh sách thì, cấu trúc sai lặp lại" },
  { parameter: "Phát âm", howToRecord: "Âm cuối, trọng âm, âm khó" },
  { parameter: "Trôi chảy", howToRecord: "Số từ/câu trả lời, số lần ngập ngừng, có tự sửa không" },
  { parameter: "Độ tự tin", howToRecord: "Thang 1–5" },
  { parameter: "Dạng bài B1 Preliminary", howToRecord: "Phần Reading/Listening/Speaking/Writing đã quen, phần sai nhiều, tốc độ" },
  { parameter: "Sách trường", howToRecord: "Độ khó, bài nào em thấy khó" },
  { parameter: "Cách học hợp", howToRecord: "Thích nói, đọc hay trò chơi; tập trung được bao lâu" },
] as const;

export const INTAKE_ADJUSTMENT_RULES: ReadonlyArray<{
  condition: string;
  action: string;
}> = [
  {
    condition: "Chủ yếu A2",
    action: "Giữ giai đoạn 1–2 dài hơn, bài mới chỉ 1 điểm ngữ pháp/buổi, luyện từng part Reading/Listening B1 ngắn.",
  },
  {
    condition: "B1",
    action: "Giữ lộ trình hiện tại (ôn từ vựng + luyện trọn bộ Reading/Listening/Speaking B1 + Writing về nhà).",
  },
  {
    condition: "Từ B1+",
    action: "Bỏ bớt phần cơ bản, tăng tốc độ giải full đề Reading/Listening B1 và siết tiêu chí Writing/Speaking.",
  },
  {
    condition: "Nói yếu hơn đọc/viết",
    action: "Tăng Speaking trên lớp lên 30 phút (tập trung Part 2 miêu tả ảnh & Part 3 tương tác).",
  },
  {
    condition: "Phát âm lỗi nhiều",
    action: "Thêm 5 phút phát âm mỗi buổi (âm cuối /s/, /ed/ và trọng âm).",
  },
  {
    condition: "Từ vựng yếu",
    action: "Tăng ôn từ vựng đầu buổi từ 15 → 20 phút qua FSRS và collocation Part 5 Reading.",
  },
] as const;

export const FULL_REGULAR_SESSION_NOTE_TEMPLATE = [
  "=== GHI CHÚ BUỔI HỌC (ÔN TỪ VỰNG + B1 PRELIMINARY R/L/S + WRITING VỀ NHÀ) ===",
  "",
  "1) [15p] Ôn từ vựng buổi trước:",
  "- Điểm quiz / tỷ lệ nhớ từ cũ: ",
  "- Nhóm từ hay quên hoặc phát âm sai: ",
  "",
  "2) [35p] B1 Preliminary — Reading (Parts 1–6):",
  "- Phạm vi làm bài & điểm (…/32) + thời gian: ",
  "- Câu sai & nguyên nhân (bẫy nhiễu, sót điều kiện, paraphrase, Part 6): ",
  "",
  "3) [30p] B1 Preliminary — Listening (Parts 1–4):",
  "- Phạm vi làm bài & điểm (…/25): ",
  "- Chỗ nghe sót / bẫy tự sửa / chính tả Part 3: ",
  "",
  "4) [25p] B1 Preliminary — Speaking (Parts 1–4):",
  "- Fluency (từ/câu, số lần ngập ngừng, tự sửa): ",
  "- Pronunciation (âm cuối /s/, /ed/, trọng âm): ",
  "- Tương tác Part 3–4 & câu học sinh nói nguyên văn: ",
  "",
  "5) [15p] Chữa Writing bài cũ & Giao Writing về nhà:",
  "- Đề Writing giao về nhà (Part 1 Email / Part 2 Article-Story): ",
  "- Lỗi ngữ pháp/từ vựng cần chú ý: ",
].join("\n");

export const FULL_SESSION_1_NOTE_TEMPLATE = [
  "=== TEMPLATE GHI CHÚ BUỔI 1 (ĐÁNH GIÁ ĐẦU VÀO - 120 PHÚT, KHÔNG DẠY BÀI MỚI) ===",
  "",
  "1) [10p] Làm quen (sở thích, mục tiêu) | Đo độ ngại & phản ứng đầu:",
  "- Độ ngại / phản ứng đầu: ",
  "- Cách học hợp (nói/đọc/trò chơi) & thời gian tập trung: ",
  "",
  "2) [20p] Phỏng vấn nói chuẩn B1 Speaking (3 mức) | Xếp trước để em thoải mái:",
  "- Speaking level (A1/A2/B1/B2): ",
  "- Trôi chảy (số từ/câu, số lần ngập ngừng, tự sửa không): ",
  "- Phát âm (âm cuối, trọng âm, âm khó): ",
  "- Ngữ pháp khi nói & câu trích: ",
  "",
  "3) [15p] Test từ vựng + ngữ pháp (30 câu tăng dần độ khó):",
  "- Điểm test (…/30) & nhóm từ yếu: ",
  "- Danh sách thì / cấu trúc sai lặp lại: ",
  "- Sách trường (độ khó, bài nào em thấy khó): ",
  "",
  "4) [20p] Reading B1 Preliminary (1–2 part):",
  "- Reading level, điểm đúng, tốc độ & lỗi từ vựng: ",
  "- Dạng bài B1 Reading đã quen / sai nhiều: ",
  "",
  "5) [5p] Nghỉ.",
  "",
  "6) [20p] Listening B1 Preliminary (1–2 part):",
  "- Listening level, điểm đúng, nghe ý chính vs chi tiết: ",
  "",
  "7) [20p] Viết đoạn 80–100 từ & hướng dẫn Writing về nhà:",
  "- Writing level, cấu trúc câu, lỗi lặp, chính tả (trích câu): ",
  "",
  "8) [10p] Tổng kết, trấn an & giao Writing về nhà:",
  "- Độ tự tin (1–5) & thái độ sau test: ",
  "- Đề Writing giao về nhà: ",
  "- Đề xuất chỉnh lộ trình (A2 / B1 / B1+, tăng nói nếu nói yếu hơn đọc/viết): ",
].join("\n");

export const TOTAL_AGENDA_MINUTES = SESSION_AGENDA_120M.reduce(
  (sum, item) => sum + item.durationMinutes,
  0
);

export interface ParsedAgendaState {
  completedSections: string[];
  activeSectionId: string | null;
}

export function parseAgendaState(raw: unknown): ParsedAgendaState {
  if (!raw || typeof raw !== "object") {
    return { completedSections: [], activeSectionId: "vocab" };
  }
  const obj = raw as Record<string, unknown>;
  const completedSections = Array.isArray(obj.completedSections)
    ? obj.completedSections.filter((x): x is string => typeof x === "string")
    : [];
  const activeSectionId =
    typeof obj.activeSectionId === "string" ? obj.activeSectionId : "vocab";

  return { completedSections, activeSectionId };
}
