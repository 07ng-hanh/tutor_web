import {
  buildIntakeSuggestions,
  type AdjustmentSuggestion,
} from "@/lib/intake-suggestions";
import {
  b1PrelimMetricsSchema,
  eslMetricsSchema,
  getCefrRank,
  type B1PrelimMetrics,
  type CefrLevel,
  type EslMetrics,
} from "@/lib/schemas/assessment";
import { resolveExpectedMetrics } from "@/lib/schemas/plan";
import type { AssessmentRow, PlanPhaseRow } from "@/lib/types/database";

export type DiffTone = "met" | "exceeded" | "warning" | "behind" | "neutral";

export interface ComparisonRow {
  parameterKey: string;
  parameterLabel: string;
  expected: string;
  actual: string;
  previous: string;
  diffText: string;
  diffTone: DiffTone;
}

export interface ProgressAlert {
  id: string;
  severity: "critical" | "warning";
  title: string;
  description: string;
}

export interface SubjectComparisonResult {
  rows: ComparisonRow[];
  alerts: ProgressAlert[];
  suggestions: AdjustmentSuggestion[];
  overallDiffLabel: string;
  overallTone: DiffTone;
  hasApprovedActual: boolean;
}

function compareCefr(
  expected: CefrLevel,
  actual: CefrLevel | undefined
): { diffText: string; diffTone: DiffTone; gap: number } {
  if (!actual) {
    return { diffText: "Chưa đánh giá", diffTone: "neutral", gap: 0 };
  }
  const diff = getCefrRank(actual) - getCefrRank(expected);
  if (diff > 0) {
    return {
      diffText: `Vượt ${diff} mức`,
      diffTone: "exceeded",
      gap: 0,
    };
  }
  if (diff === 0) {
    return { diffText: "Đạt", diffTone: "met", gap: 0 };
  }
  const missing = Math.abs(diff);
  return {
    diffText: `Thiếu ${missing} mức`,
    diffTone: missing > 1 ? "behind" : "warning",
    gap: missing,
  };
}

function parseEslMetrics(row: AssessmentRow | undefined): EslMetrics | null {
  if (!row) return null;
  const parsed = eslMetricsSchema.safeParse(row.metrics);
  return parsed.success ? parsed.data : null;
}

function parseB1PrelimMetrics(
  row: AssessmentRow | undefined
): B1PrelimMetrics | null {
  if (!row) return null;
  const parsed = b1PrelimMetricsSchema.safeParse(row.metrics);
  return parsed.success ? parsed.data : null;
}

function computeSectionTotals(metrics: B1PrelimMetrics | null): {
  correct: number;
  total: number;
  pct: number | null;
} {
  if (!metrics || metrics.scoreBySection.length === 0) {
    return { correct: 0, total: 0, pct: null };
  }
  const correct = metrics.scoreBySection.reduce((sum, s) => sum + s.correct, 0);
  const total = metrics.scoreBySection.reduce((sum, s) => sum + s.total, 0);
  const pct = total > 0 ? Math.round((correct / total) * 100) : null;
  return { correct, total, pct };
}

function getDelayedProgressAlerts(
  allPhases: PlanPhaseRow[],
  currentPhase: PlanPhaseRow | undefined,
  todayIso: string
): ProgressAlert[] {
  const alerts: ProgressAlert[] = [];
  const sorted = [...allPhases].sort((a, b) => a.phase_number - b.phase_number);

  // Check consecutive delayed phases or a single delayed phase past end_date / > 14 days
  let maxConsecutiveDelayed = 0;
  let runningDelayed = 0;
  for (const phase of sorted) {
    if (phase.status === "delayed") {
      runningDelayed += 1;
      maxConsecutiveDelayed = Math.max(maxConsecutiveDelayed, runningDelayed);
    } else {
      runningDelayed = 0;
    }
  }

  const isCurrentDelayedPastWindow =
    currentPhase?.status === "delayed" && currentPhase.end_date < todayIso;

  if (maxConsecutiveDelayed >= 2 || isCurrentDelayedPastWindow) {
    alerts.push({
      id: "delayed-over-2-weeks",
      severity: "critical",
      title: "Chậm tiến độ quá 2 tuần",
      description:
        maxConsecutiveDelayed >= 2
          ? `Có ${maxConsecutiveDelayed} phase liên tiếp đang ở trạng thái Chậm tiến độ.`
          : `${currentPhase?.name ?? "Phase hiện tại"} đang ở trạng thái Chậm và đã quá mốc ${currentPhase?.end_date}.`,
    });
  }

  return alerts;
}

export function buildSubjectComparison({
  subjectCode,
  currentPhase,
  allPhases,
  approvedAssessments,
  todayIso,
}: {
  subjectCode: string;
  currentPhase: PlanPhaseRow | undefined;
  allPhases: PlanPhaseRow[];
  approvedAssessments: AssessmentRow[];
  todayIso: string;
}): SubjectComparisonResult {
  // Strictly enforce human-in-the-loop: ONLY approved assessments are allowed
  const approvedOnly = approvedAssessments
    .filter((a) => a.status === "approved")
    .sort((a, b) => {
      const aTime = a.approved_at ?? a.created_at;
      const bTime = b.approved_at ?? b.created_at;
      return bTime.localeCompare(aTime);
    });

  const latestRow = approvedOnly[0];
  const prevRow = approvedOnly[1];
  const expected = resolveExpectedMetrics(
    currentPhase?.expected_metrics,
    subjectCode,
    currentPhase?.phase_number ?? 1
  );

  const alerts = getDelayedProgressAlerts(allPhases, currentPhase, todayIso);
  const code = subjectCode.toUpperCase();

  if (code === "ESL") {
    const actual = parseEslMetrics(latestRow);
    const previous = parseEslMetrics(prevRow);

    const skillDefs: Array<{
      key: keyof EslMetrics["levels"];
      label: string;
    }> = [
      { key: "listening", label: "Level: Listening" },
      { key: "speaking", label: "Level: Speaking" },
      { key: "reading", label: "Level: Reading" },
      { key: "writing", label: "Level: Writing" },
    ];

    const rows: ComparisonRow[] = [];
    let maxGap = 0;
    let hasExceeded = false;

    for (const skill of skillDefs) {
      const expLevel = expected.levels?.[skill.key] ?? "A2";
      const actLevel = actual?.levels[skill.key];
      const prevLevel = previous?.levels[skill.key];
      const cmp = compareCefr(expLevel, actLevel);
      maxGap = Math.max(maxGap, cmp.gap);
      if (cmp.diffTone === "exceeded") hasExceeded = true;

      if (cmp.gap >= 2 && actLevel) {
        alerts.push({
          id: `lag-${skill.key}`,
          severity: "critical",
          title: `${skill.label} thấp hơn Expected quá 1 mức`,
          description: `Expected ${expLevel}, Actual ${actLevel} (thiếu ${cmp.gap} bậc CEFR).`,
        });
      }

      rows.push({
        parameterKey: `level_${skill.key}`,
        parameterLabel: skill.label,
        expected: expLevel,
        actual: actLevel ?? "—",
        previous: prevLevel ?? "—",
        diffText: cmp.diffText,
        diffTone: cmp.diffTone,
      });
    }

    // Vocabulary
    const expVocabTarget = expected.vocabQuizTarget ?? null;
    const actQuiz = actual?.vocabulary.quizScore ?? null;
    const prevQuiz = previous?.vocabulary.quizScore ?? null;
    let vocabDiffText = "Chưa đánh giá";
    let vocabDiffTone: DiffTone = "neutral";
    if (actQuiz !== null && expVocabTarget !== null) {
      const delta = actQuiz - expVocabTarget;
      if (delta >= 5) {
        vocabDiffText = `Vượt (+${Math.round(delta)} điểm)`;
        vocabDiffTone = "exceeded";
      } else if (delta >= 0) {
        vocabDiffText = "Đạt";
        vocabDiffTone = "met";
      } else {
        vocabDiffText = `Thiếu ${Math.abs(Math.round(delta))} điểm`;
        vocabDiffTone = delta < -15 ? "behind" : "warning";
        if (delta < -15) {
          alerts.push({
            id: "lag-vocab",
            severity: "warning",
            title: "Vocabulary quiz thấp hơn mục tiêu đáng kể",
            description: `Quiz đạt ${actQuiz}/100 so với mục tiêu ${expVocabTarget}/100.`,
          });
        }
      }
    } else if (actual) {
      vocabDiffText =
        actual.vocabulary.weakGroups.length > 0 ? "Cần ôn thêm" : "Đã ghi nhận";
      vocabDiffTone =
        actual.vocabulary.weakGroups.length > 0 ? "warning" : "neutral";
    }

    rows.push({
      parameterKey: "vocabulary",
      parameterLabel: "Vocabulary",
      expected: [
        expVocabTarget !== null ? `Quiz >= ${expVocabTarget}%` : null,
        currentPhase?.expected_vocab ?? null,
      ]
        .filter(Boolean)
        .join(" · ") || "—",
      actual: actual
        ? [
            actQuiz !== null ? `Quiz ${actQuiz}/100` : null,
            actual.vocabulary.weakGroups.length > 0
              ? `Yếu: ${actual.vocabulary.weakGroups.join(", ")}`
              : null,
          ]
            .filter(Boolean)
            .join(" · ") || "Đã đánh giá"
        : "—",
      previous: previous
        ? [
            prevQuiz !== null ? `Quiz ${prevQuiz}/100` : null,
            previous.vocabulary.weakGroups.length > 0
              ? `Yếu: ${previous.vocabulary.weakGroups.join(", ")}`
              : null,
          ]
            .filter(Boolean)
            .join(" · ") || "—"
        : "—",
      diffText: vocabDiffText,
      diffTone: vocabDiffTone,
    });

    // Grammar
    rows.push({
      parameterKey: "grammar",
      parameterLabel: "Grammar",
      expected: currentPhase?.expected_grammar ?? "Theo lộ trình",
      actual: actual
        ? [
            actual.grammar.correctStructures.length > 0
              ? `Đúng: ${actual.grammar.correctStructures.join(", ")}`
              : null,
            actual.grammar.repeatedErrors.length > 0
              ? `Lỗi lặp: ${actual.grammar.repeatedErrors.join(", ")}`
              : null,
          ]
            .filter(Boolean)
            .join(" · ") || "Đã ghi nhận"
        : "—",
      previous: previous
        ? previous.grammar.repeatedErrors.join(", ") || "Không ghi nhận lỗi lặp"
        : "—",
      diffText: actual
        ? actual.grammar.repeatedErrors.length > 0
          ? `${actual.grammar.repeatedErrors.length} lỗi lặp`
          : "Đạt"
        : "Chưa đánh giá",
      diffTone: actual
        ? actual.grammar.repeatedErrors.length > 0
          ? "warning"
          : "met"
        : "neutral",
    });

    // Pronunciation
    const pronSummary = (m: EslMetrics | null) =>
      m
        ? [
            m.pronunciation.finalSounds
              ? `Âm cuối: ${m.pronunciation.finalSounds}`
              : null,
            m.pronunciation.wordStress
              ? `Trọng âm: ${m.pronunciation.wordStress}`
              : null,
            m.pronunciation.difficultSounds.length > 0
              ? `Âm khó: ${m.pronunciation.difficultSounds.join(", ")}`
              : null,
          ]
            .filter(Boolean)
            .join(" · ") || "Ổn định"
        : "—";

    rows.push({
      parameterKey: "pronunciation",
      parameterLabel: "Pronunciation",
      expected: "Phát âm rõ âm cuối & trọng âm",
      actual: pronSummary(actual),
      previous: pronSummary(previous),
      diffText: actual
        ? actual.pronunciation.difficultSounds.length >= 2
          ? "Cần thêm drill"
          : "Đạt"
        : "Chưa đánh giá",
      diffTone: actual
        ? actual.pronunciation.difficultSounds.length >= 2
          ? "warning"
          : "met"
        : "neutral",
    });

    // Fluency
    const fluencySummary = (m: EslMetrics | null) =>
      m
        ? `${m.fluency.wordsPerResponse ?? "—"} từ/câu · ${m.fluency.hesitationCount ?? "—"} ngập ngừng · ${m.fluency.selfCorrectionCount ?? "—"} tự sửa`
        : "—";

    rows.push({
      parameterKey: "fluency",
      parameterLabel: "Fluency",
      expected: currentPhase?.expected_skills ?? "Trả lời trọn câu, ít ngập ngừng",
      actual: fluencySummary(actual),
      previous: fluencySummary(previous),
      diffText: actual ? "Đã theo dõi" : "Chưa đánh giá",
      diffTone: actual ? "neutral" : "neutral",
    });

    // Confidence
    const expConf = expected.confidenceTarget ?? null;
    const actConf = actual?.confidence ?? null;
    let confDiff = "Chưa đánh giá";
    let confTone: DiffTone = "neutral";
    if (actConf !== null && expConf !== null) {
      if (actConf > expConf) {
        confDiff = `Vượt (${actConf}/${expConf})`;
        confTone = "exceeded";
      } else if (actConf === expConf) {
        confDiff = "Đạt";
        confTone = "met";
      } else {
        confDiff = `Thiếu ${expConf - actConf} mức`;
        confTone = expConf - actConf > 1 ? "behind" : "warning";
      }
    }

    rows.push({
      parameterKey: "confidence",
      parameterLabel: "Confidence",
      expected: expConf !== null ? `${expConf}/5` : "3/5",
      actual: actConf !== null ? `${actConf}/5` : "—",
      previous: previous ? `${previous.confidence}/5` : "—",
      diffText: confDiff,
      diffTone: confTone,
    });

    // School textbook
    rows.push({
      parameterKey: "school_textbook",
      parameterLabel: "School textbook",
      expected: "Theo kịp bài trên lớp",
      actual: actual
        ? actual.schoolTextbook.hardLesson || `Mức: ${actual.schoolTextbook.difficultyLevel}`
        : "—",
      previous: previous
        ? previous.schoolTextbook.hardLesson || `Mức: ${previous.schoolTextbook.difficultyLevel}`
        : "—",
      diffText: actual ? "Đã ghi nhận" : "Chưa đánh giá",
      diffTone: "neutral",
    });

    const suggestions = actual ? buildIntakeSuggestions(actual, null) : [];
    const overallTone: DiffTone = !actual
      ? "neutral"
      : maxGap >= 2
      ? "behind"
      : maxGap === 1
      ? "warning"
      : hasExceeded
      ? "exceeded"
      : "met";
    const overallDiffLabel = !actual
      ? "Chưa có Actual"
      : maxGap >= 2
      ? `Thiếu ${maxGap} mức`
      : maxGap === 1
      ? "Thiếu 1 mức"
      : hasExceeded
      ? "Đạt / Vượt"
      : "Đạt mục tiêu";

    return {
      rows,
      alerts,
      suggestions,
      overallDiffLabel,
      overallTone,
      hasApprovedActual: Boolean(actual),
    };
  }

  // B1 Preliminary (or custom subject)
  const actual = parseB1PrelimMetrics(latestRow);
  const previous = parseB1PrelimMetrics(prevRow);
  const actScore = computeSectionTotals(actual);
  const prevScore = computeSectionTotals(previous);
  const expPct = expected.b1AccuracyTarget ?? 65;

  let scoreDiffText = "Chưa đánh giá";
  let scoreDiffTone: DiffTone = "neutral";
  if (actScore.pct !== null) {
    const gap = expPct - actScore.pct;
    if (gap <= -5) {
      scoreDiffText = `Vượt (+${Math.abs(gap)}%)`;
      scoreDiffTone = "exceeded";
    } else if (gap <= 0) {
      scoreDiffText = "Đạt";
      scoreDiffTone = "met";
    } else {
      scoreDiffText = `Thiếu ${gap}%`;
      scoreDiffTone = gap > 15 ? "behind" : "warning";
      if (gap > 15) {
        alerts.push({
          id: "lag-b1-score",
          severity: "critical",
          title: "Điểm B1 Preliminary thấp hơn mục tiêu > 15%",
          description: `Đạt ${actScore.pct}% (${actScore.correct}/${actScore.total}) so với Expected ${expPct}%.`,
        });
      }
    }
  }

  const rows: ComparisonRow[] = [
    {
      parameterKey: "score_by_section",
      parameterLabel: "Score by section (R/L/S + Writing)",
      expected: `>= ${expPct}% · ${currentPhase?.expected_assessment ?? "Hoàn thành bài B1 Preliminary"}`,
      actual:
        actScore.pct !== null
          ? `${actScore.correct}/${actScore.total} điểm (${actScore.pct}%)`
          : "—",
      previous:
        prevScore.pct !== null
          ? `${prevScore.correct}/${prevScore.total} điểm (${prevScore.pct}%)`
          : "—",
      diffText: scoreDiffText,
      diffTone: scoreDiffTone,
    },
    {
      parameterKey: "b1_question_types",
      parameterLabel: "B1 Preliminary question types",
      expected: currentPhase?.expected_skills ?? "Làm quen dạng bài mục tiêu",
      actual: actual
        ? [
            actual.questionTypes.familiarTypes.length > 0
              ? `Quen: ${actual.questionTypes.familiarTypes.join(", ")}`
              : null,
            actual.questionTypes.weakTypes.length > 0
              ? `Sai nhiều: ${actual.questionTypes.weakTypes.join(", ")}`
              : null,
          ]
            .filter(Boolean)
            .join(" · ") || `Tốc độ: ${actual.questionTypes.pacingNote}`
        : "—",
      previous: previous
        ? previous.questionTypes.weakTypes.join(", ") || "—"
        : "—",
      diffText: actual
        ? actual.questionTypes.pacingNote === "slow"
          ? "Tốc độ chậm"
          : "Đạt nhịp"
        : "Chưa đánh giá",
      diffTone: actual
        ? actual.questionTypes.pacingNote === "slow"
          ? "warning"
          : "met"
        : "neutral",
    },
    {
      parameterKey: "learning_style",
      parameterLabel: "Learning style",
      expected: "Tập trung theo block bài thi",
      actual: actual?.learningStyle.attentionSpanMinutes
        ? `Tập trung ${actual.learningStyle.attentionSpanMinutes} phút`
        : "—",
      previous: previous?.learningStyle.attentionSpanMinutes
        ? `Tập trung ${previous.learningStyle.attentionSpanMinutes} phút`
        : "—",
      diffText: actual ? "Đã theo dõi" : "Chưa đánh giá",
      diffTone: "neutral",
    },
  ];

  const suggestions = actual ? buildIntakeSuggestions(null, actual) : [];

  return {
    rows,
    alerts,
    suggestions,
    overallDiffLabel: actual ? scoreDiffText : "Chưa có Actual",
    overallTone: actual ? scoreDiffTone : "neutral",
    hasApprovedActual: Boolean(actual),
  };
}
