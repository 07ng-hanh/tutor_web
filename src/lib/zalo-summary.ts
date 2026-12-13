import { formatIsoDateVN } from "@/lib/date-utils";
import type {
  AssessmentRow,
  NoteRow,
  SessionRow,
  SubjectRow,
} from "@/lib/types/database";

export function buildZaloSessionSummary({
  studentName,
  session,
  subjects,
  notes,
  approvedAssessments,
}: {
  studentName: string;
  session: SessionRow;
  subjects: SubjectRow[];
  notes: NoteRow[];
  approvedAssessments: AssessmentRow[];
}): string {
  const subjectNames = subjects.map((s) => s.code).join(" + ") || "ESL";
  const dateText = formatIsoDateVN(session.session_date);

  const approvedText = Array.from(
    new Set(
      approvedAssessments
        .filter((a) => a.status === "approved" && a.summary)
        .map((a) => a.summary?.trim())
        .filter((s): s is string => Boolean(s))
    )
  )
    .slice(0, 2)
    .join(" ");

  const firstNote = notes[0]?.content.trim();
  const highlight =
    approvedText ||
    (firstNote
      ? firstNote.slice(0, 160)
      : "Em hoàn thành tốt nội dung trọng tâm của buổi học và hợp tác tích cực.");

  const homeworkLine = firstNote
    ?.split("\n")
    .find((line) => /bài về nhà|giao bài/i.test(line))
    ?.trim();
  const nextFocus = homeworkLine
    ? homeworkLine.slice(0, 140)
    : "Ở nhà em ôn lại từ vựng mới (15 phút/ngày) và hoàn thành bài luyện đã giao.";

  return [
    `[Cập nhật buổi ${session.session_number} - ${dateText}] Bé ${studentName} (${subjectNames}):`,
    `• Điểm nổi bật: ${highlight}`,
    `• Cần lưu ý ở nhà: ${nextFocus}`,
  ].join("\n");
}
