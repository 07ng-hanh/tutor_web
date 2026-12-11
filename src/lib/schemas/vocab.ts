import { z } from "zod";

export const createVocabCardSchema = z.object({
  studentId: z.string().uuid(),
  subjectId: z.string().uuid().nullable().optional(),
  sessionId: z.string().uuid().nullable().optional(),
  word: z.string().trim().min(1, "Nhập từ vựng tiếng Anh.").max(120),
  meaningVi: z.string().trim().min(1, "Nhập nghĩa tiếng Việt.").max(250),
  partOfSpeech: z.string().trim().max(30).optional(),
  exampleSentence: z.string().trim().max(400).optional(),
  topic: z.string().trim().max(100).optional(),
  cefrLevel: z.string().trim().max(20).optional(),
});

export const bulkVocabItemSchema = z.object({
  word: z.string().trim().min(1).max(120),
  meaningVi: z.string().trim().min(1).max(250),
  exampleSentence: z.string().trim().max(400).optional(),
  cefrLevel: z.string().trim().max(20).optional(),
});

export const bulkVocabCardsSchema = z.object({
  studentId: z.string().uuid(),
  subjectId: z.string().uuid().nullable().optional(),
  sessionId: z.string().uuid().nullable().optional(),
  items: z.array(bulkVocabItemSchema).min(1).max(50),
});

export const reviewVocabCardSchema = z.object({
  cardId: z.string().uuid(),
  studentId: z.string().uuid(),
  rating: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]),
});

export const saveVocabQuizNoteSchema = z.object({
  studentId: z.string().uuid(),
  sessionId: z.string().uuid().nullable().optional(),
  totalQuestions: z.number().int().min(1).max(50),
  correctCount: z.number().int().min(0).max(50),
  weakWords: z.array(z.string().trim().min(1)).max(30),
});
