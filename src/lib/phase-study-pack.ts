import {
  derivePhaseFromDate,
  deriveWeekNumber,
  formatShortRangeVN,
} from "@/lib/date-utils";
import {
  formatSemicolonPairs,
  grammarSectionAnalysisSchema,
  vocabSectionAnalysisSchema,
  type GrammarPracticeQuestion,
  type GrammarPracticeSet,
  type GrammarStructureRule,
  type VocabPracticeQuestion,
  type VocabPracticeSet,
} from "@/lib/schemas/submission-analysis";
import type { PlanPhaseRow, SessionRow } from "@/lib/types/database";

export interface PhaseSubmissionLite {
  id: string;
  session_id: string;
  section_kind: string;
  title: string;
  ai_analysis: Record<string, unknown> | null;
  created_at: string;
  updated_at: string;
}

export interface PhasePackItemRow {
  term: string;
  meaningVi: string;
  weekNumber: number;
  sessionNumber: number;
}

export interface MissingPdfSessionRef {
  sessionId: string;
  sessionNumber: number;
  weekNumber: number;
}

export interface PhaseVocabPack {
  items: PhasePackItemRow[];
  itemWeeks: number[];
  practiceWeeks: number[];
  missingPdfSessions: MissingPdfSessionRef[];
  quizletTabText: string;
  quizletSemicolonText: string;
  practiceSet: VocabPracticeSet | null;
}

export interface PhaseGrammarPack {
  items: PhasePackItemRow[];
  itemWeeks: number[];
  practiceWeeks: number[];
  missingPdfSessions: MissingPdfSessionRef[];
  quizletTabText: string;
  quizletSemicolonText: string;
  practiceSet: GrammarPracticeSet | null;
}

export interface PhaseStudyPack {
  phaseNumber: number;
  phaseName: string;
  startDate: string | null;
  endDate: string | null;
  dateRangeLabel: string;
  status: "on_track" | "delayed" | "completed";
  isCurrent: boolean;
  vocab: PhaseVocabPack;
  grammar: PhaseGrammarPack;
}

function cleanQuizletField(raw: string): string {
  return raw
    .replace(/[\t\r\n]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Format chuẩn Quizlet Import mặc định: Term[TAB]Definition mỗi dòng. */
export function formatQuizletTabPairs(
  entries: Array<{ term: string; meaning: string }>
): string {
  return entries
    .map((entry) => {
      const term = cleanQuizletField(entry.term);
      const meaning = cleanQuizletField(entry.meaning);
      if (!term) return "";
      return meaning ? `${term}\t${meaning}` : term;
    })
    .filter((line) => line.length > 0)
    .join("\n");
}

/** Nhãn tiêu đề cho PDF tổng hợp theo Phase (VD: "Phase 1 (12/12–27/12) · Tổng hợp Tuần 1, 2, 4"). */
export function buildPhaseMetaLabel(
  pack: Pick<PhaseStudyPack, "phaseNumber" | "phaseName" | "dateRangeLabel">,
  weeks: number[]
): string {
  const phaseHead = pack.dateRangeLabel
    ? `${pack.phaseName} (${pack.dateRangeLabel})`
    : pack.phaseName;
  if (weeks.length === 0) {
    return phaseHead;
  }
  return `${phaseHead} · Tổng hợp Tuần ${weeks.join(", ")}`;
}

function sortUniqueNumbers(values: Iterable<number>): number[] {
  return Array.from(new Set(values)).sort((a, b) => a - b);
}

function addMissingSessionRef(
  target: MissingPdfSessionRef[],
  seen: Set<string>,
  session: SessionRow,
  weekNumber: number
) {
  if (seen.has(session.id)) return;
  seen.add(session.id);
  target.push({
    sessionId: session.id,
    sessionNumber: session.session_number,
    weekNumber,
  });
}

function mergeDedupedItem(
  itemMap: Map<string, PhasePackItemRow>,
  termRaw: string,
  meaningRaw: string,
  weekNumber: number,
  sessionNumber: number
): boolean {
  const term = termRaw.trim();
  if (!term) return false;
  const meaningVi = meaningRaw.trim();
  const key = term.toLowerCase();
  const existing = itemMap.get(key);
  if (!existing) {
    itemMap.set(key, { term, meaningVi, weekNumber, sessionNumber });
    return true;
  }
  if (!existing.meaningVi && meaningVi) {
    itemMap.set(key, { ...existing, meaningVi });
  }
  return true;
}

export function buildPhaseStudyPacks({
  studentStartDate,
  currentPhaseNumber,
  phases,
  sessions,
  submissions,
}: {
  studentStartDate: string;
  currentPhaseNumber: number | null;
  phases: PlanPhaseRow[];
  sessions: SessionRow[];
  submissions: PhaseSubmissionLite[];
}): PhaseStudyPack[] {
  const canonicalPhaseMap = new Map<number, PlanPhaseRow>();
  const sortedPhaseRows = [...phases].sort(
    (a, b) => a.phase_number - b.phase_number
  );
  for (const row of sortedPhaseRows) {
    if (!canonicalPhaseMap.has(row.phase_number)) {
      canonicalPhaseMap.set(row.phase_number, row);
    }
  }
  const canonicalPhases = Array.from(canonicalPhaseMap.values());

  const submissionsBySession = new Map<string, PhaseSubmissionLite[]>();
  const sortedSubmissions = [...submissions].sort((a, b) =>
    a.created_at.localeCompare(b.created_at)
  );
  for (const sub of sortedSubmissions) {
    const list = submissionsBySession.get(sub.session_id) ?? [];
    list.push(sub);
    submissionsBySession.set(sub.session_id, list);
  }

  const sessionsByPhase = new Map<
    number,
    Array<{ session: SessionRow; weekNumber: number }>
  >();
  const sortedSessions = [...sessions].sort((a, b) => {
    const byDate = a.session_date.localeCompare(b.session_date);
    if (byDate !== 0) return byDate;
    return a.session_number - b.session_number;
  });

  for (const session of sortedSessions) {
    const derivedPhase =
      session.phase_number ??
      derivePhaseFromDate(session.session_date, canonicalPhases).phaseNumber ??
      1;
    const weekNumber =
      session.week_number ??
      deriveWeekNumber(session.session_date, studentStartDate);

    if (!canonicalPhaseMap.has(derivedPhase)) {
      const existingList = sessionsByPhase.get(derivedPhase) ?? [];
      existingList.push({ session, weekNumber });
      sessionsByPhase.set(derivedPhase, existingList);
      continue;
    }

    const existingList = sessionsByPhase.get(derivedPhase) ?? [];
    existingList.push({ session, weekNumber });
    sessionsByPhase.set(derivedPhase, existingList);
  }

  const allPhaseNumbers = sortUniqueNumbers([
    ...canonicalPhaseMap.keys(),
    ...sessionsByPhase.keys(),
  ]);

  return allPhaseNumbers.map((phaseNumber) => {
    const phaseMeta = canonicalPhaseMap.get(phaseNumber);
    const phaseSessions = sessionsByPhase.get(phaseNumber) ?? [];

    const vocabItemsMap = new Map<string, PhasePackItemRow>();
    const vocabItemWeeks = new Set<number>();
    const vocabPracticeWeeks = new Set<number>();
    const vocabQuestionsMap = new Map<string, VocabPracticeQuestion>();
    const vocabMissingSessions: MissingPdfSessionRef[] = [];
    const vocabMissingSeen = new Set<string>();

    const grammarItemsMap = new Map<string, PhasePackItemRow>();
    const grammarItemWeeks = new Set<number>();
    const grammarPracticeWeeks = new Set<number>();
    const grammarStructuresMap = new Map<string, GrammarStructureRule>();
    const grammarQuestionsMap = new Map<string, GrammarPracticeQuestion>();
    const grammarMissingSessions: MissingPdfSessionRef[] = [];
    const grammarMissingSeen = new Set<string>();

    for (const { session, weekNumber } of phaseSessions) {
      const sessionSubs = submissionsBySession.get(session.id) ?? [];

      for (const sub of sessionSubs) {
        if (!sub.ai_analysis) continue;

        if (sub.section_kind === "vocabulary") {
          const parsed = vocabSectionAnalysisSchema.safeParse(sub.ai_analysis);
          if (!parsed.success) continue;

          let hasAnyItem = false;
          for (const item of parsed.data.items) {
            if (
              mergeDedupedItem(
                vocabItemsMap,
                item.word,
                item.meaningVi,
                weekNumber,
                session.session_number
              )
            ) {
              hasAnyItem = true;
            }
          }
          if (hasAnyItem) {
            vocabItemWeeks.add(weekNumber);
          }

          const practiceQuestions = parsed.data.practiceSet?.questions ?? [];
          if (practiceQuestions.length > 0) {
            vocabPracticeWeeks.add(weekNumber);
            for (const q of practiceQuestions) {
              const key = q.targetWord.trim().toLowerCase();
              if (!key) continue;
              // Ghi đè bằng bản mới nhất nếu cùng từ xuất hiện ở nhiều buổi trong Phase
              vocabQuestionsMap.set(key, q);
            }
          } else if (hasAnyItem) {
            addMissingSessionRef(
              vocabMissingSessions,
              vocabMissingSeen,
              session,
              weekNumber
            );
          }
          continue;
        }

        if (sub.section_kind === "grammar") {
          const parsed = grammarSectionAnalysisSchema.safeParse(sub.ai_analysis);
          if (!parsed.success) continue;

          let hasAnyItem = false;
          for (const item of parsed.data.items) {
            if (
              mergeDedupedItem(
                grammarItemsMap,
                item.phrase,
                item.meaningVi,
                weekNumber,
                session.session_number
              )
            ) {
              hasAnyItem = true;
            }
          }
          if (hasAnyItem) {
            grammarItemWeeks.add(weekNumber);
          }

          const practiceSet = parsed.data.practiceSet;
          if (practiceSet && practiceSet.questions.length > 0) {
            grammarPracticeWeeks.add(weekNumber);
            for (const rule of practiceSet.structures) {
              const ruleKey = rule.ruleTitleEn.trim().toLowerCase();
              if (ruleKey && !grammarStructuresMap.has(ruleKey)) {
                grammarStructuresMap.set(ruleKey, rule);
              }
            }
            for (const q of practiceSet.questions) {
              const qKey = q.promptEn.trim().toLowerCase();
              if (qKey && !grammarQuestionsMap.has(qKey)) {
                grammarQuestionsMap.set(qKey, q);
              }
            }
          } else if (hasAnyItem) {
            addMissingSessionRef(
              grammarMissingSessions,
              grammarMissingSeen,
              session,
              weekNumber
            );
          }
        }
      }
    }

    const vocabItems = Array.from(vocabItemsMap.values());
    const vocabQuestions = Array.from(vocabQuestionsMap.values()).map(
      (q, idx) => ({
        ...q,
        number: idx + 1,
      })
    );
    const vocabEntries = vocabItems.map((i) => ({
      term: i.term,
      meaning: i.meaningVi,
    }));

    const grammarItems = Array.from(grammarItemsMap.values());
    const grammarStructures = Array.from(grammarStructuresMap.values());
    const grammarQuestions = Array.from(grammarQuestionsMap.values()).map(
      (q, idx) => ({
        ...q,
        number: idx + 1,
      })
    );
    const grammarEntries = grammarItems.map((i) => ({
      term: i.term,
      meaning: i.meaningVi,
    }));

    const startDate = phaseMeta?.start_date ?? null;
    const endDate = phaseMeta?.end_date ?? null;
    const dateRangeLabel =
      startDate && endDate ? formatShortRangeVN(startDate, endDate) : "";

    return {
      phaseNumber,
      phaseName: phaseMeta?.name ?? `Phase ${phaseNumber}`,
      startDate,
      endDate,
      dateRangeLabel,
      status: phaseMeta?.status ?? "on_track",
      isCurrent: currentPhaseNumber === phaseNumber,
      vocab: {
        items: vocabItems,
        itemWeeks: sortUniqueNumbers(vocabItemWeeks),
        practiceWeeks: sortUniqueNumbers(vocabPracticeWeeks),
        missingPdfSessions: vocabMissingSessions,
        quizletTabText: formatQuizletTabPairs(vocabEntries),
        quizletSemicolonText: formatSemicolonPairs(vocabEntries),
        practiceSet:
          vocabQuestions.length > 0 ? { questions: vocabQuestions } : null,
      },
      grammar: {
        items: grammarItems,
        itemWeeks: sortUniqueNumbers(grammarItemWeeks),
        practiceWeeks: sortUniqueNumbers(grammarPracticeWeeks),
        missingPdfSessions: grammarMissingSessions,
        quizletTabText: formatQuizletTabPairs(grammarEntries),
        quizletSemicolonText: formatSemicolonPairs(grammarEntries),
        practiceSet:
          grammarQuestions.length > 0
            ? {
                structures: grammarStructures,
                questions: grammarQuestions,
              }
            : null,
      },
    };
  });
}
