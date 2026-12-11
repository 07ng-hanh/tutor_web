import {
  createEmptyCard,
  fsrs,
  Rating,
  State,
  type Card,
  type Grade,
} from "ts-fsrs";
import type { VocabCardRow } from "@/lib/types/database";

export type FsrsRatingNumber = 1 | 2 | 3 | 4;

const STATE_MAP: Record<number, State> = {
  0: State.New,
  1: State.Learning,
  2: State.Review,
  3: State.Relearning,
};

const GRADE_MAP: Record<FsrsRatingNumber, Grade> = {
  1: Rating.Again,
  2: Rating.Hard,
  3: Rating.Good,
  4: Rating.Easy,
};

const scheduler = fsrs({
  request_retention: 0.9,
  maximum_interval: 365,
  enable_fuzz: true,
});

export function vocabRowToFsrsCard(
  row: VocabCardRow,
  now: Date = new Date()
): Card {
  if (row.fsrs_reps === 0 && !row.fsrs_last_review) {
    return createEmptyCard(new Date(row.fsrs_due || now.toISOString()));
  }
  return {
    due: new Date(row.fsrs_due),
    stability: row.fsrs_stability,
    difficulty: row.fsrs_difficulty,
    elapsed_days: row.fsrs_elapsed_days,
    scheduled_days: row.fsrs_scheduled_days,
    learning_steps: row.fsrs_learning_steps,
    reps: row.fsrs_reps,
    lapses: row.fsrs_lapses,
    state: STATE_MAP[row.fsrs_state] ?? State.New,
    last_review: row.fsrs_last_review
      ? new Date(row.fsrs_last_review)
      : undefined,
  };
}

export function isVocabCardDue(
  row: VocabCardRow,
  now: Date = new Date()
): boolean {
  const dueMs = Date.parse(row.fsrs_due);
  if (Number.isNaN(dueMs)) return true;
  return dueMs <= now.getTime();
}

export function formatNextIntervalVN(
  dueDate: Date,
  scheduledDays: number,
  now: Date = new Date()
): string {
  if (scheduledDays >= 30) {
    const months = Math.max(1, Math.round(scheduledDays / 30));
    return `${months} tháng`;
  }
  if (scheduledDays >= 1) {
    return `${scheduledDays} ngày`;
  }
  const diffMinutes = Math.max(
    1,
    Math.round((dueDate.getTime() - now.getTime()) / 60000)
  );
  if (diffMinutes >= 60) {
    const hours = Math.round(diffMinutes / 60);
    return `${hours} giờ`;
  }
  return `${diffMinutes} phút`;
}

export interface FsrsDbUpdate {
  fsrs_due: string;
  fsrs_stability: number;
  fsrs_difficulty: number;
  fsrs_elapsed_days: number;
  fsrs_scheduled_days: number;
  fsrs_learning_steps: number;
  fsrs_reps: number;
  fsrs_lapses: number;
  fsrs_state: number;
  fsrs_last_review: string;
}

export function reviewVocabCardWithFsrs(
  row: VocabCardRow,
  rating: FsrsRatingNumber,
  now: Date = new Date()
): { update: FsrsDbUpdate; nextIntervalLabel: string } {
  const card = vocabRowToFsrsCard(row, now);
  const grade = GRADE_MAP[rating];
  const record = scheduler.next(card, now, grade);
  const next = record.card;

  return {
    update: {
      fsrs_due: next.due.toISOString(),
      fsrs_stability: next.stability,
      fsrs_difficulty: next.difficulty,
      fsrs_elapsed_days: next.elapsed_days,
      fsrs_scheduled_days: next.scheduled_days,
      fsrs_learning_steps: next.learning_steps,
      fsrs_reps: next.reps,
      fsrs_lapses: next.lapses,
      fsrs_state: Number(next.state),
      fsrs_last_review: (next.last_review ?? now).toISOString(),
    },
    nextIntervalLabel: formatNextIntervalVN(next.due, next.scheduled_days, now),
  };
}

export function previewVocabIntervals(
  row: VocabCardRow,
  now: Date = new Date()
): Record<FsrsRatingNumber, string> {
  const card = vocabRowToFsrsCard(row, now);
  const preview = scheduler.repeat(card, now);

  return {
    1: formatNextIntervalVN(
      preview[Rating.Again].card.due,
      preview[Rating.Again].card.scheduled_days,
      now
    ),
    2: formatNextIntervalVN(
      preview[Rating.Hard].card.due,
      preview[Rating.Hard].card.scheduled_days,
      now
    ),
    3: formatNextIntervalVN(
      preview[Rating.Good].card.due,
      preview[Rating.Good].card.scheduled_days,
      now
    ),
    4: formatNextIntervalVN(
      preview[Rating.Easy].card.due,
      preview[Rating.Easy].card.scheduled_days,
      now
    ),
  };
}

export interface VocabQuizQuestion {
  cardId: string;
  word: string;
  exampleSentence: string | null;
  cefrLevel: string | null;
  correctMeaning: string;
  options: string[];
  mode: "mc" | "recall";
}

function deterministicShuffle<T>(items: T[], seedStr: string): T[] {
  const arr = [...items];
  let seed = 0;
  for (let i = 0; i < seedStr.length; i += 1) {
    seed = (seed * 31 + seedStr.charCodeAt(i)) >>> 0;
  }
  for (let i = arr.length - 1; i > 0; i -= 1) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const j = seed % (i + 1);
    const tmp = arr[i];
    const swap = arr[j];
    if (tmp !== undefined && swap !== undefined) {
      arr[i] = swap;
      arr[j] = tmp;
    }
  }
  return arr;
}

export function generateVocabQuiz(
  cards: VocabCardRow[],
  maxQuestions = 12,
  now: Date = new Date()
): VocabQuizQuestion[] {
  if (cards.length === 0) return [];

  const prioritized = [...cards].sort((a, b) => {
    const dueA = isVocabCardDue(a, now) ? 0 : 1;
    const dueB = isVocabCardDue(b, now) ? 0 : 1;
    if (dueA !== dueB) return dueA - dueB;
    if (a.fsrs_lapses !== b.fsrs_lapses) return b.fsrs_lapses - a.fsrs_lapses;
    return a.fsrs_due.localeCompare(b.fsrs_due);
  });

  const selected = prioritized.slice(0, maxQuestions);
  const allMeanings = Array.from(
    new Set(cards.map((c) => c.meaning_vi.trim()).filter((m) => m.length > 0))
  );

  return selected.map((card) => {
    const distractors = deterministicShuffle(
      allMeanings.filter((m) => m !== card.meaning_vi.trim()),
      card.word
    ).slice(0, 3);

    if (distractors.length >= 2) {
      const options = deterministicShuffle(
        [card.meaning_vi.trim(), ...distractors],
        `${card.id}-${card.word}`
      );
      return {
        cardId: card.id,
        word: card.word,
        exampleSentence: card.example_sentence,
        cefrLevel: card.cefr_level,
        correctMeaning: card.meaning_vi.trim(),
        options,
        mode: "mc" as const,
      };
    }

    return {
      cardId: card.id,
      word: card.word,
      exampleSentence: card.example_sentence,
      cefrLevel: card.cefr_level,
      correctMeaning: card.meaning_vi.trim(),
      options: [],
      mode: "recall" as const,
    };
  });
}
