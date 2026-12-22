import { formatShortRangeVN } from "@/lib/date-utils";
import {
  buildFourSkillsSummary,
  formatFourSkillsBulletText,
  type SubmissionSummaryLite,
} from "@/lib/four-skills-summary";
import type { ParentReportContent } from "@/lib/schemas/report";
import type {
  AssessmentRow,
  PlanPhaseRow,
  PlanRow,
  StudentRow,
  SubjectRow,
} from "@/lib/types/database";

export function buildPhaseReportDraftContent({
  student,
  phases,
  approvedAssessments,
  submissions = [],
  phaseNumber,
}: {
  student: StudentRow;
  subjects?: SubjectRow[];
  plans?: PlanRow[];
  phases: PlanPhaseRow[];
  approvedAssessments: AssessmentRow[];
  submissions?: SubmissionSummaryLite[];
  phaseNumber: number;
  subjectCodes?: string[];
}): { periodLabel: string; subjectCodes: string[]; content: ParentReportContent } {
  const uniquePhases = Array.from(
    new Map(phases.map((p) => [p.phase_number, p])).values()
  ).sort((a, b) => a.phase_number - b.phase_number);

  const targetPhase =
    uniquePhases.find((p) => p.phase_number === phaseNumber) ?? uniquePhases[0];

  const periodLabel = targetPhase
    ? `Phase ${targetPhase.phase_number} (${formatShortRangeVN(
        targetPhase.start_date,
        targetPhase.end_date
      )})`
    : `Phase ${phaseNumber}`;

  const summary = buildFourSkillsSummary({
    student,
    phases: uniquePhases,
    approvedAssessments,
    submissions,
    phaseNumber,
  });

  const highlights =
    formatFourSkillsBulletText(summary.rows, "strengths") ||
    [
      "Nghe (Listening):",
      "• Theo kịp hướng dẫn và ý chính trong bài nghe ngắn.",
      "",
      "Nói (Speaking):",
      "• Tích cực trao đổi, tự tin trả lời các câu hỏi quen thuộc.",
      "",
      "Đọc (Reading):",
      "• Nắm được ý chính trong các bài đọc B1 Preliminary.",
      "",
      "Viết (Writing):",
      "• Diễn đạt được ý chính bám sát chủ đề đề bài.",
    ].join("\n");

  const areasToPractice =
    formatFourSkillsBulletText(summary.rows, "improvements") ||
    [
      "Nghe (Listening):",
      "• Luyện nghe thông tin chi tiết và chú ý từ đồng nghĩa.",
      "",
      "Nói (Speaking):",
      "• Mở rộng câu trả lời dài hơn và giảm ngập ngừng.",
      "",
      "Đọc (Reading):",
      "• Tăng tốc độ đọc và bổ sung từ vựng B1 Preliminary.",
      "",
      "Viết (Writing):",
      "• Đọc kỹ yêu cầu đề, chia câu rõ ràng và soát lỗi thì.",
    ].join("\n");

  const nextTwoWeeksPlan = formatFourSkillsBulletText(summary.rows, "nextPlan");

  const parentHomeTips = [
    "• Nhắc em ôn lại từ vựng đã học 10–15 phút mỗi tối.",
    "• Khuyến khích em hoàn thành đầy đủ bài Writing và đọc/nghe ngắn B1 Preliminary trước buổi học.",
    "• Động viên em nói 2–3 câu tiếng Anh đơn giản về một hoạt động trong ngày.",
  ].join("\n");

  const content: ParentReportContent = {
    title: "Báo cáo học tập 2 tuần",
    studentDisplayName: student.full_name,
    periodLabel,
    subjectCodes: ["4_SKILLS"],
    comparisonRows: [],
    highlights,
    newVocabulary: [],
    studentQuote: "",
    areasToPractice,
    parentHomeTips,
    nextTwoWeeksPlan,
  };

  return {
    periodLabel,
    subjectCodes: ["4_SKILLS"],
    content,
  };
}
