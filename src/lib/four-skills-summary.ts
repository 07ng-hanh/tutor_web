import {
  b1PrelimMetricsSchema,
  eslMetricsSchema,
  type B1PrelimMetrics,
  type EslMetrics,
} from "@/lib/schemas/assessment";
import { writingSectionAnalysisSchema } from "@/lib/schemas/submission-analysis";
import type {
  AssessmentRow,
  PlanPhaseRow,
  StudentRow,
} from "@/lib/types/database";

export type SkillKey = "listening" | "speaking" | "reading" | "writing";

export interface SkillFeedbackRow {
  skill: SkillKey;
  label: string;
  shortLabel: string;
  strengths: string[];
  improvements: string[];
  nextPlan: string[];
}

export interface FourSkillsSummary {
  rows: SkillFeedbackRow[];
  hasApprovedData: boolean;
  latestAssessmentDate: string | null;
}

export interface SubmissionSummaryLite {
  id: string;
  session_id: string;
  section_kind: string | null;
  ai_analysis: Record<string, unknown> | null;
  created_at: string;
}

const SKILL_META: Array<{
  skill: SkillKey;
  label: string;
  shortLabel: string;
}> = [
  { skill: "listening", label: "Nghe (Listening)", shortLabel: "Nghe" },
  { skill: "speaking", label: "Nói (Speaking)", shortLabel: "Nói" },
  { skill: "reading", label: "Đọc (Reading)", shortLabel: "Đọc" },
  { skill: "writing", label: "Viết (Writing)", shortLabel: "Viết" },
];

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function sanitizeBulletText(raw: string): string {
  return raw
    .replace(/\s*\[[^\]]*\]\s*/g, " ")
    .replace(/\b(?:ESL|B1_PRELIM|AEAS)\b/gi, "")
    .replace(/\(\s*\)/g, "")
    .replace(/\s+([,.;:!?])/g, "$1")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^[•\-*]\s*/, "")
    .replace(/[.;]\s*$/, "");
}

export function cleanDisplayText(raw: string, studentCode?: string): string {
  let out = raw
    .replace(/^\s*\[(?:ESL|B1_PRELIM|AEAS)\]\s*/gim, "")
    .replace(/\s*\[(?:ESL|B1_PRELIM|AEAS)\]\s*/gi, " ")
    .replace(/\(\s*AEAS\s*\)/gi, "")
    .replace(/\bAEAS\b/gi, "B1 Preliminary")
    .replace(/\s*\(intake\)\s*/gi, " ")
    .replace(/\s+([,.;:!?])/g, "$1")
    .replace(/\s+/g, " ")
    .trim();

  if (studentCode && studentCode.trim().length > 0) {
    const codeRegex = new RegExp(
      `(?:học sinh\\s+)?(?<![\\p{L}\\p{N}])${escapeRegExp(studentCode.trim())}(?![\\p{L}\\p{N}])`,
      "giu"
    );
    out = out.replace(codeRegex, "em");
  }

  return out;
}

function pushUnique(target: string[], raw: string, maxItems = 3): void {
  if (target.length >= maxItems) return;
  const cleaned = sanitizeBulletText(raw);
  if (!cleaned) return;
  const key = cleaned.toLowerCase();
  if (target.some((item) => item.toLowerCase() === key)) return;
  target.push(cleaned);
}

function splitSentences(text: string): string[] {
  return text
    .split(/[\n]+|(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 12);
}

function detectSkillsFromSentence(sentence: string): SkillKey[] {
  const lower = sentence.toLowerCase();
  const matched: SkillKey[] = [];
  if (/(listening|kỹ năng nghe|phần nghe|\bnghe\b)/.test(lower)) {
    matched.push("listening");
  }
  if (
    /(speaking|kỹ năng nói|phát âm|trôi chảy|ngập ngừng|âm cuối|trọng âm|giao tiếp|\bnói\b)/.test(
      lower
    )
  ) {
    matched.push("speaking");
  }
  if (/(reading|kỹ năng đọc|đọc hiểu|tốc độ đọc|\bđọc\b)/.test(lower)) {
    matched.push("reading");
  }
  if (/(writing|bài viết|viết đoạn|kỹ năng viết|email|article|story|\bviết\b)/.test(lower)) {
    matched.push("writing");
  }
  return matched;
}

function isImprovementSentence(sentence: string): boolean {
  const lower = sentence.toLowerCase();
  return /(cần|chưa|hạn chế|lỗi|sai|bỏ sót|chậm|ngập ngừng|yếu|thiếu|cải thiện|khắc phục|luyện thêm|quên|rơi âm|quá dài|quá ngắn|còn ngắn|gặp khó)/.test(
    lower
  );
}

function isStrengthSentence(sentence: string): boolean {
  const lower = sentence.toLowerCase();
  return /(tốt|khá|rõ ràng|tự tin|chính xác|tiến bộ|nổi bật|nhanh|chủ động|tích cực|ổn|hiểu ý|đúng|thích|giải thích được|bám sát)/.test(
    lower
  );
}

function shortenClause(sentence: string, maxLen = 140): string {
  const cleaned = sanitizeBulletText(sentence);
  if (cleaned.length <= maxLen) return cleaned;
  const subParts = cleaned.split(/;\s+|,\s+(?=tuy nhiên|nhưng|còn|dù)/i);
  const first = subParts[0]?.trim() ?? cleaned;
  if (first.length <= maxLen) return first;
  return `${first.slice(0, maxLen).replace(/\s+\S*$/, "")}`;
}

function extractMetricsFromAssessments(assessments: AssessmentRow[]): {
  latestEsl: EslMetrics | null;
  latestB1: B1PrelimMetrics | null;
} {
  const sorted = [...assessments].sort((a, b) => {
    const aTime = a.approved_at ?? a.created_at;
    const bTime = b.approved_at ?? b.created_at;
    return bTime.localeCompare(aTime);
  });

  let latestEsl: EslMetrics | null = null;
  let latestB1: B1PrelimMetrics | null = null;

  for (const row of sorted) {
    if (!latestEsl) {
      const parsedEsl = eslMetricsSchema.safeParse(row.metrics);
      if (parsedEsl.success) {
        latestEsl = parsedEsl.data;
      }
    }
    if (!latestB1) {
      const parsedB1 = b1PrelimMetricsSchema.safeParse(row.metrics);
      if (parsedB1.success) {
        latestB1 = parsedB1.data;
      }
    }
    if (latestEsl && latestB1) break;
  }

  return { latestEsl, latestB1 };
}

function findSectionScore(
  b1: B1PrelimMetrics | null,
  skill: SkillKey
): { correct: number; total: number; durationMinutes: number | null } | null {
  if (!b1) return null;
  const pattern =
    skill === "listening"
      ? /listening|nghe/i
      : skill === "speaking"
        ? /speaking|nói/i
        : skill === "reading"
          ? /reading|đọc/i
          : /writing|viết/i;
  const match = b1.scoreBySection.find(
    (s) => pattern.test(s.section) && s.total > 0 && s.correct > 0
  );
  if (!match) return null;
  return {
    correct: match.correct,
    total: match.total,
    durationMinutes: match.durationMinutes,
  };
}

function buildDefaultNextPlan(
  skill: SkillKey,
  nextPhase?: PlanPhaseRow
): string[] {
  const phaseHint = nextPhase?.expected_skills?.trim();
  const baseBySkill: Record<SkillKey, string[]> = {
    listening: [
      "Luyện Listening B1 Preliminary (nghe ý chính và điền thông tin chi tiết).",
      "Nghe lại đoạn sai kèm đối chiếu từ khóa.",
    ],
    speaking: [
      "Luyện Speaking B1 Preliminary (Parts 1–3), mở rộng câu trả lời 2–3 câu.",
      "Sửa âm cuối và giảm ngập ngừng khi phản xạ.",
    ],
    reading: [
      "Luyện Reading B1 Preliminary theo từng phần, canh thời gian làm bài.",
      "Ghi chú từ vựng mới và luyện tìm bằng chứng trong bài đọc.",
    ],
    writing: [
      "Luyện Writing Part 1/2 (B1 Preliminary), kiểm tra đủ các ý đề bài.",
      "Sửa lỗi thì, chia câu rõ ràng và dùng từ nối phù hợp.",
    ],
  };

  if (phaseHint) {
    const cleanedHint = sanitizeBulletText(phaseHint);
    const skillHints = splitSentences(cleanedHint).filter((s) =>
      detectSkillsFromSentence(s).includes(skill)
    );
    if (skillHints[0]) {
      return [shortenClause(skillHints[0], 110), baseBySkill[skill][1] ?? ""].filter(
        Boolean
      );
    }
  }

  return baseBySkill[skill];
}

export function buildFourSkillsSummary({
  student,
  phases,
  approvedAssessments,
  submissions = [],
  phaseNumber,
}: {
  student: Pick<StudentRow, "student_code">;
  phases: PlanPhaseRow[];
  approvedAssessments: AssessmentRow[];
  submissions?: SubmissionSummaryLite[];
  phaseNumber?: number;
}): FourSkillsSummary {
  const approvedOnly = approvedAssessments.filter(
    (a) => a.status === "approved"
  );

  const { latestEsl, latestB1 } = extractMetricsFromAssessments(approvedOnly);

  const sortedAssessments = [...approvedOnly].sort((a, b) => {
    const aTime = a.approved_at ?? a.created_at;
    const bTime = b.approved_at ?? b.created_at;
    return bTime.localeCompare(aTime);
  });

  const latestAssessmentDate =
    sortedAssessments[0]?.approved_at ?? sortedAssessments[0]?.created_at ?? null;

  const uniquePhases = Array.from(
    new Map(phases.map((p) => [p.phase_number, p])).values()
  ).sort((a, b) => a.phase_number - b.phase_number);
  const nextPhase = phaseNumber
    ? uniquePhases.find((p) => p.phase_number === phaseNumber + 1)
    : uniquePhases[1] ?? uniquePhases[0];

  const buckets: Record<
    SkillKey,
    { strengths: string[]; improvements: string[]; nextPlan: string[] }
  > = {
    listening: { strengths: [], improvements: [], nextPlan: [] },
    speaking: { strengths: [], improvements: [], nextPlan: [] },
    reading: { strengths: [], improvements: [], nextPlan: [] },
    writing: { strengths: [], improvements: [], nextPlan: [] },
  };

  // 1. Pull concrete Writing results from latest graded Writing submission
  const latestWriting = [...submissions]
    .filter((s) => s.section_kind === "writing" && s.ai_analysis)
    .sort((a, b) => b.created_at.localeCompare(a.created_at))[0];

  if (latestWriting?.ai_analysis) {
    const parsedWriting = writingSectionAnalysisSchema.safeParse(
      latestWriting.ai_analysis
    );
    if (parsedWriting.success && parsedWriting.data.grading) {
      const grading = parsedWriting.data.grading;
      const strengthNotes = grading.criteria.flatMap((c) => c.strengths);
      for (const s of strengthNotes.slice(0, 2)) {
        pushUnique(buckets.writing.strengths, s.note_vi, 2);
      }
      if (grading.linking_devices.used_correctly.length > 0) {
        pushUnique(
          buckets.writing.strengths,
          `Dùng đúng từ nối: ${grading.linking_devices.used_correctly.slice(0, 4).join(", ")}`,
          3
        );
      }
      for (const priority of grading.top_3_priorities_vi.slice(0, 3)) {
        pushUnique(
          buckets.writing.improvements,
          cleanDisplayText(priority, student.student_code),
          3
        );
      }
    }
  }

  // 2. Pull structured signals from approved assessments (unified, never split by subject)
  if (latestB1) {
    for (const meta of SKILL_META) {
      const sec = findSectionScore(latestB1, meta.skill);
      if (!sec) continue;
      const ratio = sec.correct / sec.total;
      const label = `Bài B1 Preliminary đạt ${sec.correct}/${sec.total}${sec.durationMinutes ? ` (${sec.durationMinutes} phút)` : ""}`;
      if (ratio >= 0.7) {
        pushUnique(buckets[meta.skill].strengths, label, 3);
      } else {
        pushUnique(buckets[meta.skill].improvements, `${label} — cần tăng độ chính xác`, 3);
      }
    }

    if (latestB1.questionTypes.familiarTypes.length > 0) {
      for (const item of latestB1.questionTypes.familiarTypes) {
        const skills = detectSkillsFromSentence(item);
        const targets: SkillKey[] = skills.length > 0 ? skills : ["reading"];
        for (const sk of targets) {
          pushUnique(buckets[sk].strengths, `Quen dạng: ${item}`, 3);
        }
      }
    }

    if (latestB1.questionTypes.weakTypes.length > 0) {
      for (const item of latestB1.questionTypes.weakTypes) {
        const skills = detectSkillsFromSentence(item);
        const targets: SkillKey[] = skills.length > 0 ? skills : ["reading"];
        for (const sk of targets) {
          pushUnique(buckets[sk].improvements, `Hay nhầm dạng: ${item}`, 3);
        }
      }
    }
  }

  if (latestEsl) {
    if (latestEsl.confidence >= 4) {
      pushUnique(
        buckets.speaking.strengths,
        `Tự tin giao tiếp (mức ${latestEsl.confidence}/5)`,
        3
      );
    }
    if (
      latestEsl.fluency.wordsPerResponse !== null &&
      latestEsl.fluency.wordsPerResponse >= 18
    ) {
      pushUnique(
        buckets.speaking.strengths,
        `Câu trả lời khá dài (${latestEsl.fluency.wordsPerResponse} từ/lượt)`,
        3
      );
    } else if (
      latestEsl.fluency.wordsPerResponse !== null &&
      latestEsl.fluency.wordsPerResponse < 15
    ) {
      pushUnique(
        buckets.speaking.improvements,
        `Mở rộng câu trả lời Speaking (hiện ~${latestEsl.fluency.wordsPerResponse} từ/lượt)`,
        3
      );
    }
    if (
      latestEsl.fluency.hesitationCount !== null &&
      latestEsl.fluency.hesitationCount >= 3
    ) {
      pushUnique(
        buckets.speaking.improvements,
        `Giảm ngập ngừng khi nói (${latestEsl.fluency.hesitationCount} lần/lượt luyện)`,
        3
      );
    }
    if (latestEsl.pronunciation.finalSounds.trim().length > 0) {
      pushUnique(
        buckets.speaking.improvements,
        `Âm cuối cần luyện: ${latestEsl.pronunciation.finalSounds}`,
        3
      );
    }
    if (latestEsl.pronunciation.difficultSounds.length > 0) {
      pushUnique(
        buckets.speaking.improvements,
        `Âm khó cần sửa: ${latestEsl.pronunciation.difficultSounds.slice(0, 4).join(", ")}`,
        3
      );
    }
    if (latestEsl.grammar.repeatedErrors.length > 0) {
      pushUnique(
        buckets.writing.improvements,
        `Lỗi ngữ pháp lặp lại: ${latestEsl.grammar.repeatedErrors.slice(0, 3).join(", ")}`,
        3
      );
    }
    if (latestEsl.vocabulary.weakGroups.length > 0) {
      pushUnique(
        buckets.reading.improvements,
        `Bổ sung từ vựng nhóm: ${latestEsl.vocabulary.weakGroups.slice(0, 3).join(", ")}`,
        3
      );
    }
  }

  // 3. Classify short sentences from approved assessment summaries into the 4 skills
  const seenSummaries = new Set<string>();
  for (const assessment of sortedAssessments.slice(0, 4)) {
    if (!assessment.summary) continue;
    const cleanedSummary = cleanDisplayText(
      assessment.summary,
      student.student_code
    );
    const sig = cleanedSummary.toLowerCase();
    if (!cleanedSummary || seenSummaries.has(sig)) continue;
    seenSummaries.add(sig);

    for (const sentence of splitSentences(cleanedSummary)) {
      const skills = detectSkillsFromSentence(sentence);
      if (skills.length === 0) continue;

      const shortText = shortenClause(sentence);
      const hasStrength = isStrengthSentence(sentence);
      const hasImprove = isImprovementSentence(sentence);

      for (const sk of skills) {
        if (hasStrength && !hasImprove) {
          pushUnique(buckets[sk].strengths, shortText, 3);
        } else if (hasImprove && !hasStrength) {
          pushUnique(buckets[sk].improvements, shortText, 3);
        } else if (hasStrength && hasImprove) {
          // Split at contrast marker ("tuy nhiên", "nhưng", "dù")
          const splitContrast = sentence.split(
            /\s*(?:,\s*)?(?:tuy nhiên|nhưng|dù vậy|dù|còn lại)\s*/i
          );
          if (splitContrast.length >= 2) {
            if (splitContrast[0]) {
              pushUnique(buckets[sk].strengths, shortenClause(splitContrast[0]), 3);
            }
            if (splitContrast[1]) {
              pushUnique(
                buckets[sk].improvements,
                shortenClause(splitContrast[1]),
                3
              );
            }
          } else {
            pushUnique(buckets[sk].improvements, shortText, 3);
          }
        }
      }
    }
  }

  // 4. Fill clean fallbacks and concise next-2-weeks plan bullets per skill
  const rows: SkillFeedbackRow[] = SKILL_META.map((meta) => {
    const bucket = buckets[meta.skill];
    const hasAnyData = approvedOnly.length > 0 || Boolean(latestWriting?.ai_analysis);

    if (hasAnyData && bucket.strengths.length === 0) {
      bucket.strengths.push(
        meta.skill === "listening"
          ? "Theo kịp hướng dẫn và ý chính trong bài nghe ngắn."
          : meta.skill === "speaking"
            ? "Chủ động giao tiếp và trả lời được các câu hỏi quen thuộc."
            : meta.skill === "reading"
              ? "Hiểu được ý chính của các đoạn đọc ngắn B1 Preliminary."
              : "Diễn đạt được ý cơ bản bám sát chủ đề đề bài."
      );
    }

    if (hasAnyData && bucket.improvements.length === 0) {
      bucket.improvements.push(
        meta.skill === "listening"
          ? "Luyện nghe chi tiết và chú ý từ đồng nghĩa trong đáp án."
          : meta.skill === "speaking"
            ? "Mở rộng ý trả lời dài hơn và kiểm soát ngữ pháp khi nói."
            : meta.skill === "reading"
              ? "Tăng tốc độ đọc và mở rộng từ vựng B1 Preliminary."
              : "Đọc kỹ đề bài, chia câu rõ ràng và soát lỗi ngữ pháp cơ bản."
      );
    }

    const defaultPlan = buildDefaultNextPlan(meta.skill, nextPhase);
    const nextPlan = defaultPlan.slice(0, 2);

    return {
      skill: meta.skill,
      label: meta.label,
      shortLabel: meta.shortLabel,
      strengths: bucket.strengths.slice(0, 3),
      improvements: bucket.improvements.slice(0, 3),
      nextPlan,
    };
  });

  return {
    rows,
    hasApprovedData:
      approvedOnly.length > 0 || Boolean(latestWriting?.ai_analysis),
    latestAssessmentDate,
  };
}

export function formatFourSkillsBulletText(
  rows: SkillFeedbackRow[],
  field: "strengths" | "improvements" | "nextPlan"
): string {
  const blocks: string[] = [];
  for (const row of rows) {
    const items = row[field];
    if (items.length === 0) continue;
    blocks.push(
      [`${row.label}:`, ...items.map((item) => `• ${item}`)].join("\n")
    );
  }
  return blocks.join("\n\n");
}

export function buildDashboardFourSkillsSnapshot(summary: FourSkillsSummary): {
  strengthsPreview: string;
  improvementsPreview: string;
} {
  if (!summary.hasApprovedData) {
    return {
      strengthsPreview: "Chưa có đánh giá đã duyệt",
      improvementsPreview: "Cần duyệt buổi học hoặc bài làm",
    };
  }

  const strengthParts = summary.rows
    .filter((r) => r.strengths[0])
    .slice(0, 2)
    .map((r) => `${r.shortLabel}: ${r.strengths[0]}`);

  const improveParts = summary.rows
    .filter((r) => r.improvements[0])
    .slice(0, 2)
    .map((r) => `${r.shortLabel}: ${r.improvements[0]}`);

  return {
    strengthsPreview:
      strengthParts.join(" · ") || "Đã có đánh giá 4 kỹ năng đã duyệt",
    improvementsPreview:
      improveParts.join(" · ") || "Tiếp tục duy trì luyện đều 4 kỹ năng",
  };
}
