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
    id: "warmup",
    order: 1,
    title: "Khởi động",
    durationMinutes: 15,
    noteCategory: "speaking",
    description: "Hỏi đáp ngắn bằng tiếng Anh, kiểm tra bài cũ & tạo đà giao tiếp.",
  },
  {
    id: "vocab",
    order: 2,
    title: "Ôn từ vựng",
    durationMinutes: 15,
    noteCategory: "vocab",
    description: "Ôn thẻ FSRS đến hạn, kiểm tra nhanh từ mới của buổi trước.",
  },
  {
    id: "new_lesson",
    order: 3,
    title: "Bài mới",
    durationMinutes: 20,
    noteCategory: "grammar",
    description: "Giảng điểm ngữ pháp, cấu trúc câu hoặc kỹ năng trọng tâm.",
  },
  {
    id: "aeas_practice",
    order: 4,
    title: "Luyện đề AEAS",
    durationMinutes: 40,
    noteCategory: "aeas",
    description:
      "Làm đề theo thời gian quy định, chấm điểm & phân tích dạng lỗi (nếu GĐ 1–2 còn yếu nền: giảm còn 20 phút, dồn sang bài mới và nói).",
  },
  {
    id: "speaking_practice",
    order: 5,
    title: "Luyện nói",
    durationMinutes: 20,
    noteCategory: "speaking",
    description: "Luyện trả lời dài, sửa âm cuối (/s/, /ed/), trọng âm & độ trôi chảy.",
  },
  {
    id: "wrap_up",
    order: 6,
    title: "Tổng kết & Giao bài",
    durationMinutes: 10,
    noteCategory: "homework",
    description: "Chốt lỗi cần nhớ, thêm từ mới vào thẻ FSRS và giao bài về nhà.",
  },
] as const;

export const SESSION_1_INTAKE_AGENDA_120M: readonly IntakeAgendaSection[] = [
  {
    id: "intake_icebreak",
    order: 1,
    title: "Làm quen, sở thích & mục tiêu",
    durationMinutes: 10,
    noteCategory: "general",
    description: "Trò chuyện tự nhiên, hỏi sở thích, mục tiêu học tập để giảm căng thẳng.",
    measureWhat: "Độ ngại, phản ứng đầu",
    notePrompt:
      "Độ ngại (1-5): \nSở thích / mục tiêu em chia sẻ: \nCách học em thích (nói/đọc/trò chơi), khả năng tập trung: ",
  },
  {
    id: "intake_speaking",
    order: 2,
    title: "Phỏng vấn nói 3 mức",
    durationMinutes: 20,
    noteCategory: "speaking",
    description:
      "Mức 1: bản thân → Mức 2: kể chuyện quá khứ → Mức 3: nêu ý kiến. Xếp nói trước để em thoải mái, không để cuối; ghi chú nhận xét trực tiếp.",
    measureWhat: "Trôi chảy, phát âm, ngữ pháp khi nói, độ dài câu",
    notePrompt:
      "Trình độ Speaking (A1/A2/B1/B2): \nĐộ dài câu (từ/câu): \nSố lần ngập ngừng & khả năng tự sửa: \nPhát âm (âm cuối /s/, /ed/, trọng âm, âm khó): \nNgữ pháp khi nói & câu trích nguyên văn: ",
  },
  {
    id: "intake_vocab_grammar",
    order: 3,
    title: "Test từ vựng + ngữ pháp (30 câu)",
    durationMinutes: 15,
    noteCategory: "grammar",
    description: "Làm 30 câu tăng dần độ khó để rà nền từ vựng và các thì bị hổng.",
    measureWhat: "Vốn từ, thì nào hổng",
    notePrompt:
      "Điểm test (…/30): \nNhóm từ vựng yếu: \nCác thì / cấu trúc sai lặp lại: \nSách giáo khoa trường (độ khó, bài nào em thấy khó): ",
  },
  {
    id: "intake_reading",
    order: 4,
    title: "Đọc hiểu dạng AEAS (1–2 bài)",
    durationMinutes: 20,
    noteCategory: "reading",
    description: "Cho làm 1–2 bài đọc hiểu chuẩn dạng AEAS để đo khả năng đọc.",
    measureWhat: "Trình độ đọc, tốc độ, lỗi từ vựng",
    notePrompt:
      "Trình độ Reading (A1/A2/B1/B2): \nSố câu đúng & tốc độ đọc: \nDạng bài AEAS đã quen / sai nhiều: \nLỗi từ vựng gặp phải: ",
  },
  {
    id: "intake_break",
    order: 5,
    title: "Nghỉ giải lao",
    durationMinutes: 5,
    noteCategory: "general",
    description: "Nghỉ ngắn 5 phút trước phần Nghe & Viết.",
    measureWhat: "Thư giãn giữa buổi",
    notePrompt: "Nghỉ giải lao 5 phút; quan sát mức tập trung của em: ",
  },
  {
    id: "intake_listening",
    order: 6,
    title: "Nghe dạng AEAS (1–2 đoạn)",
    durationMinutes: 20,
    noteCategory: "listening",
    description: "Nghe 1–2 đoạn dạng AEAS, kiểm tra khả năng nắm ý chính và chi tiết.",
    measureWhat: "Nghe ý chính, nghe chi tiết",
    notePrompt:
      "Trình độ Listening (A1/A2/B1/B2): \nNghe ý chính vs chi tiết: \nĐiểm đúng / tổng & chỗ hay bỏ sót: ",
  },
  {
    id: "intake_writing",
    order: 7,
    title: "Viết đoạn 80–100 từ (đề quen thuộc)",
    durationMinutes: 20,
    noteCategory: "writing",
    description: "Viết đoạn văn ngắn 80–100 từ về chủ đề quen thuộc để xem cấu trúc câu.",
    measureWhat: "Cấu trúc câu, lỗi lặp, chính tả",
    notePrompt:
      "Trình độ Writing (A1/A2/B1/B2): \nCấu trúc câu dùng được: \nLỗi lặp ngữ pháp & chính tả (trích nguyên văn): ",
  },
  {
    id: "intake_wrapup",
    order: 8,
    title: "Tổng kết & giao bài nhẹ",
    durationMinutes: 10,
    noteCategory: "homework",
    description:
      "Trấn an em rằng buổi test chỉ để biết em đang ở đâu, thống nhất cách học và giao bài nhẹ.",
    measureWhat: "Thái độ sau test",
    notePrompt:
      "Thái độ & độ tự tin sau test (1–5): \nBài tập nhẹ giao về nhà: \nĐịnh hướng chỉnh lộ trình ngay sau Buổi 1: ",
  },
] as const;

export const INTAKE_PARAMETERS_GUIDE: ReadonlyArray<{
  parameter: string;
  howToRecord: string;
}> = [
  { parameter: "Trình độ từng kỹ năng", howToRecord: "A1/A2/B1/B2, riêng nói, nghe, đọc, viết" },
  { parameter: "Vốn từ", howToRecord: "Điểm test từ vựng, nhóm từ yếu" },
  { parameter: "Ngữ pháp", howToRecord: "Danh sách thì, cấu trúc sai lặp lại" },
  { parameter: "Phát âm", howToRecord: "Âm cuối, trọng âm, âm khó" },
  { parameter: "Trôi chảy", howToRecord: "Số từ/câu trả lời, số lần ngập ngừng, có tự sửa không" },
  { parameter: "Độ tự tin", howToRecord: "Thang 1–5" },
  { parameter: "Dạng bài AEAS", howToRecord: "Đã quen chưa, sai nhiều dạng nào, tốc độ làm bài" },
  { parameter: "Sách trường", howToRecord: "Độ khó, bài nào em thấy khó" },
  { parameter: "Cách học hợp", howToRecord: "Thích nói, đọc hay trò chơi; tập trung được bao lâu" },
] as const;

export const INTAKE_ADJUSTMENT_RULES: ReadonlyArray<{
  condition: string;
  action: string;
}> = [
  {
    condition: "Chủ yếu A2",
    action: "Giữ giai đoạn 1–2 dài hơn, bài mới chỉ 1 điểm ngữ pháp/buổi, cắt mệnh đề quan hệ.",
  },
  {
    condition: "B1",
    action: "Giữ lộ trình hiện tại.",
  },
  {
    condition: "Từ B1+",
    action: "Bỏ bớt phần cơ bản, tăng đọc, viết, dạng AEAS khó.",
  },
  {
    condition: "Nói yếu hơn đọc/viết",
    action: "Tăng luyện nói 20 → 30 phút, bớt AEAS.",
  },
  {
    condition: "Phát âm lỗi nhiều",
    action: "Thêm 5 phút phát âm mỗi buổi.",
  },
  {
    condition: "Từ vựng yếu",
    action: "Ôn từ 15 → 20 phút, ưu tiên từ trong sách trường.",
  },
] as const;

export const FULL_SESSION_1_NOTE_TEMPLATE = [
  "=== TEMPLATE GHI CHÚ BUỔI 1 (ĐÁNH GIÁ ĐẦU VÀO - 120 PHÚT, KHÔNG DẠY BÀI MỚI) ===",
  "",
  "1) [10p] Làm quen (sở thích, mục tiêu) | Đo độ ngại & phản ứng đầu:",
  "- Độ ngại / phản ứng đầu: ",
  "- Cách học hợp (nói/đọc/trò chơi) & thời gian tập trung: ",
  "",
  "2) [20p] Phỏng vấn nói 3 mức (bản thân → kể chuyện quá khứ → nêu ý kiến) | Xếp trước để em thoải mái:",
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
  "4) [20p] Đọc hiểu dạng AEAS (1–2 bài):",
  "- Reading level, tốc độ & lỗi từ vựng: ",
  "- Dạng bài AEAS (đã quen chưa, sai nhiều dạng nào): ",
  "",
  "5) [5p] Nghỉ.",
  "",
  "6) [20p] Nghe dạng AEAS (1–2 đoạn):",
  "- Listening level, nghe ý chính vs chi tiết: ",
  "",
  "7) [20p] Viết đoạn 80–100 từ (đề quen thuộc):",
  "- Writing level, cấu trúc câu, lỗi lặp, chính tả (trích câu): ",
  "",
  "8) [10p] Tổng kết, trấn an & giao bài nhẹ:",
  "- Độ tự tin (1–5) & thái độ sau test: ",
  "- Bài nhẹ giao về nhà: ",
  "- Đề xuất chỉnh lộ trình (A2 / B1 / B1+, tăng nói, giảm AEAS GĐ 1–2 xuống 20p nếu nền yếu): ",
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
    return { completedSections: [], activeSectionId: "warmup" };
  }
  const obj = raw as Record<string, unknown>;
  const completedSections = Array.isArray(obj.completedSections)
    ? obj.completedSections.filter((x): x is string => typeof x === "string")
    : [];
  const activeSectionId =
    typeof obj.activeSectionId === "string" ? obj.activeSectionId : "warmup";

  return { completedSections, activeSectionId };
}
