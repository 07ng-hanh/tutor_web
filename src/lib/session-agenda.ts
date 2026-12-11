import type { NoteCategory } from "@/lib/types/database";

export interface SessionAgendaSection {
  id: string;
  order: number;
  title: string;
  durationMinutes: number;
  noteCategory: NoteCategory;
  description: string;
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
    description: "Làm đề theo thời gian quy định, chấm điểm & phân tích dạng lỗi.",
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
