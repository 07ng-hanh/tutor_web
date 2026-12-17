import { formatShortRangeVN, getTodayIsoDateVN } from "@/lib/date-utils";
import { buildSubjectComparison } from "@/lib/progress-comparison";
import type {
  ParentReportContent,
  ReportComparisonRow,
} from "@/lib/schemas/report";
import type {
  AssessmentRow,
  PlanPhaseRow,
  PlanRow,
  StudentRow,
  SubjectRow,
} from "@/lib/types/database";

export function buildPhaseReportDraftContent({
  student,
  subjects,
  plans,
  phases,
  approvedAssessments,
  phaseNumber,
  subjectCodes,
}: {
  student: StudentRow;
  subjects: SubjectRow[];
  plans: PlanRow[];
  phases: PlanPhaseRow[];
  approvedAssessments: AssessmentRow[];
  phaseNumber: number;
  subjectCodes?: string[];
}): { periodLabel: string; subjectCodes: string[]; content: ParentReportContent } {
  const selectedCodes =
    subjectCodes && subjectCodes.length > 0
      ? subjectCodes
      : subjects.map((s) => s.code);

  const selectedSubjects = subjects.filter((s) =>
    selectedCodes.includes(s.code)
  );
  const effectiveSubjects =
    selectedSubjects.length > 0 ? selectedSubjects : subjects;

  const planBySubject = new Map(plans.map((p) => [p.subject_id, p]));
  const todayIso = getTodayIsoDateVN();
  const approvedOnly = approvedAssessments.filter(
    (a) => a.status === "approved"
  );

  const comparisonRows: ReportComparisonRow[] = [];
  const highlightsList: string[] = [];
  const practiceList: string[] = [];
  const nextPlanParts: string[] = [];
  const vocabSeed = new Set<string>();
  let periodLabel = `Phase ${phaseNumber}`;

  for (const subject of effectiveSubjects) {
    const plan = planBySubject.get(subject.id);
    const subjectPhases = plan
      ? phases.filter((p) => p.plan_id === plan.id)
      : [];
    const targetPhase =
      subjectPhases.find((p) => p.phase_number === phaseNumber) ??
      subjectPhases[0];
    const nextPhase = subjectPhases.find(
      (p) => p.phase_number === phaseNumber + 1
    );

    if (targetPhase) {
      periodLabel = `Phase ${targetPhase.phase_number} (${formatShortRangeVN(
        targetPhase.start_date,
        targetPhase.end_date
      )})`;
    }

    const subjectApproved = approvedOnly.filter(
      (a) => a.subject_id === subject.id
    );
    const comparison = buildSubjectComparison({
      subjectCode: subject.code,
      currentPhase: targetPhase,
      allPhases: subjectPhases,
      approvedAssessments: subjectApproved,
      todayIso,
    });

    for (const row of comparison.rows) {
      comparisonRows.push({
        subjectCode: subject.code,
        parameter: row.parameterLabel,
        previousPeriod: row.previous,
        currentPeriod: row.actual,
        statusText: row.diffText,
      });
    }

    const latestAssessment = [...subjectApproved].sort((a, b) => {
      const aTime = a.approved_at ?? a.created_at;
      const bTime = b.approved_at ?? b.created_at;
      return bTime.localeCompare(aTime);
    })[0];

    if (latestAssessment?.summary) {
      highlightsList.push(`[${subject.code}] ${latestAssessment.summary}`);
    }

    for (const suggestion of comparison.suggestions) {
      practiceList.push(`[${subject.code}] ${suggestion.recommendation}`);
    }

    if (nextPhase) {
      const details = [
        nextPhase.expected_vocab ? `Vocabulary: ${nextPhase.expected_vocab}` : null,
        nextPhase.expected_grammar ? `Grammar: ${nextPhase.expected_grammar}` : null,
        nextPhase.expected_skills ? `Skills: ${nextPhase.expected_skills}` : null,
      ]
        .filter(Boolean)
        .join("; ");
      nextPlanParts.push(
        `[${subject.code}] ${nextPhase.name} (${formatShortRangeVN(
          nextPhase.start_date,
          nextPhase.end_date
        )}): ${details || "Tiếp tục theo lộ trình."}`
      );
    }

    // Collect English terms/weak groups as initial vocabulary items if present
    if (latestAssessment?.metrics && typeof latestAssessment.metrics === "object") {
      const metrics = latestAssessment.metrics as Record<string, unknown>;
      const vocab = metrics.vocabulary as
        | { weakGroups?: string[] }
        | undefined;
      if (vocab?.weakGroups) {
        for (const item of vocab.weakGroups) {
          vocabSeed.add(item);
        }
      }
      const gram = metrics.grammar as
        | { correctStructures?: string[] }
        | undefined;
      if (gram?.correctStructures) {
        for (const item of gram.correctStructures.slice(0, 3)) {
          vocabSeed.add(item);
        }
      }
    }
  }

  const finalCodes = effectiveSubjects.map((s) => s.code);

  const content: ParentReportContent = {
    title: `Báo cáo tiến độ học tập (${finalCodes.join(" + ")})`,
    studentDisplayName: `${student.full_name} (${student.student_code})`,
    periodLabel,
    subjectCodes: finalCodes,
    comparisonRows,
    highlights:
      highlightsList.join("\n") ||
      "Học sinh tham gia đầy đủ các buổi học, hợp tác tốt với giáo viên và bắt đầu hình thành thói quen ghi chép từ vựng.",
    newVocabulary:
      vocabSeed.size > 0
        ? Array.from(vocabSeed).slice(0, 12)
        : [
            "academic context",
            "summarize",
            "compare and contrast",
            "evidence",
          ],
    studentQuote:
      '"I want to explain my ideas more clearly in English."',
    areasToPractice:
      practiceList.join("\n") ||
      "Tiếp tục luyện phát âm âm cuối (final sounds), mở rộng câu trả lời Speaking và ôn lại các nhóm từ vựng học thuật của kỳ vừa qua.",
    parentHomeTips:
      "Phụ huynh nhắc em ôn từ vựng 10–15 phút mỗi tối trước khi ngủ và khuyến khích em kể lại ngắn gọn 2–3 câu tiếng Anh về một hoạt động trong ngày.",
    nextTwoWeeksPlan:
      nextPlanParts.join("\n") ||
      "Duy trì lịch học đều đặn: ôn từ vựng buổi trước, luyện Reading/Listening/Speaking B1 Preliminary trên lớp và hoàn thành Writing về nhà.",
  };

  return {
    periodLabel,
    subjectCodes: finalCodes,
    content,
  };
}
