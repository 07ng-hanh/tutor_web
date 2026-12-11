import { z } from "zod";

export const subjectTemplateParameterSchema = z.object({
  key: z.string().min(1),
  label: z.string().min(1),
  valueType: z.string().min(1),
  source: z.string().min(1),
  options: z.array(z.string()).optional(),
});

export type SubjectTemplateParameter = z.infer<
  typeof subjectTemplateParameterSchema
>;

export const planPhaseTemplateSchema = z.object({
  phaseNumber: z.number().int().min(1),
  name: z.string().min(1),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  sessionsPerWeek: z.number().int().min(1).max(7),
  deliveryMode: z.enum(["offline", "online", "hybrid"]),
  expectedVocab: z.string(),
  expectedGrammar: z.string(),
  expectedSkills: z.string(),
  expectedAssessment: z.string(),
});

export type PlanPhaseTemplate = z.infer<typeof planPhaseTemplateSchema>;

export interface DefaultSubjectTemplate {
  code: string;
  name: string;
  description: string;
  parameters: SubjectTemplateParameter[];
  defaultPhases: PlanPhaseTemplate[];
}

export const CEFR_OPTIONS = [
  "A1-",
  "A1",
  "A1+",
  "A2-",
  "A2",
  "A2+",
  "B1-",
  "B1",
  "B1+",
  "B2-",
  "B2",
  "B2+",
] as const;

export const DEFAULT_ESL_TEMPLATE: DefaultSubjectTemplate = {
  code: "ESL",
  name: "ESL Foundation (A2–B1)",
  description:
    "Tiếng Anh tổng quát 4 kỹ năng, từ vựng, ngữ pháp, phát âm và sách giáo khoa trường.",
  parameters: [
    {
      key: "levels",
      label: "Level: listening, speaking, reading, writing",
      valueType: "A1, A2, B1, B2 (thêm +/-)",
      source: "Giáo viên / Assessment",
      options: [...CEFR_OPTIONS],
    },
    {
      key: "vocabulary",
      label: "Vocabulary",
      valueType: "Điểm quiz 0–100, nhóm từ yếu",
      source: "Giáo viên / Quiz",
    },
    {
      key: "grammar",
      label: "Grammar",
      valueType: "Thì/cấu trúc đúng, sai, lỗi lặp",
      source: "Ghi chú / Bài làm",
    },
    {
      key: "pronunciation",
      label: "Pronunciation",
      valueType: "Âm cuối, trọng âm, âm khó (danh sách)",
      source: "Ghi chú giáo viên",
    },
    {
      key: "fluency",
      label: "Fluency",
      valueType: "Số từ/câu trả lời, số lần ngập ngừng, tự sửa",
      source: "Giáo viên nhập",
    },
    {
      key: "confidence",
      label: "Confidence",
      valueType: "Thang 1–5",
      source: "Giáo viên nhập",
    },
    {
      key: "school_textbook",
      label: "School textbook",
      valueType: "Bài khó, mức độ",
      source: "Giáo viên nhập",
    },
    {
      key: "learning_style",
      label: "Learning style",
      valueType: "Thích nói/đọc/trò chơi, thời gian tập trung",
      source: "Giáo viên nhập",
    },
  ],
  defaultPhases: [
    {
      phaseNumber: 1,
      name: "Phase 1: Chẩn đoán & Nền tảng",
      startDate: "2026-12-14",
      endDate: "2026-12-27",
      sessionsPerWeek: 2,
      deliveryMode: "offline",
      expectedVocab: "120 academic & school words",
      expectedGrammar: "Present Simple/Continuous, Past Simple",
      expectedSkills: "Listening gist, Speaking short turns (15–20 words)",
      expectedAssessment: "Đầu vào Buổi 1 + Mini vocab quiz",
    },
    {
      phaseNumber: 2,
      name: "Phase 2: Mở rộng câu & Nghe chủ động",
      startDate: "2026-12-28",
      endDate: "2027-01-10",
      sessionsPerWeek: 2,
      deliveryMode: "offline",
      expectedVocab: "140 topic words (School, Environment)",
      expectedGrammar: "Present Perfect, Modals, Comparatives",
      expectedSkills: "Reading skimming/scanning, Paragraph writing 100w",
      expectedAssessment: "Mid-phase ESL check",
    },
    {
      phaseNumber: 3,
      name: "Phase 3: Tăng tốc trước Tết",
      startDate: "2027-01-11",
      endDate: "2027-01-28",
      sessionsPerWeek: 2,
      deliveryMode: "offline",
      expectedVocab: "150 core B1 words",
      expectedGrammar: "Conditionals type 1–2, Passive voice cơ bản",
      expectedSkills: "Speaking 30s–45s structured answers",
      expectedAssessment: "Kiểm tra tổng hợp Phase 3",
    },
    {
      phaseNumber: 4,
      name: "Phase 4: Tết Online (3 buổi/tuần)",
      startDate: "2027-01-29",
      endDate: "2027-02-14",
      sessionsPerWeek: 3,
      deliveryMode: "online",
      expectedVocab: "Ôn FSRS + 100 collocations",
      expectedGrammar: "Consolidation & error repair",
      expectedSkills: "Online Speaking fluency + Listening note-taking",
      expectedAssessment: "Checkpoint online cuối Tết",
    },
    {
      phaseNumber: 5,
      name: "Phase 5: Hoàn thiện B1 & Tổng kết",
      startDate: "2027-02-15",
      endDate: "2027-02-28",
      sessionsPerWeek: 2,
      deliveryMode: "offline",
      expectedVocab: "B1 active recall >= 80%",
      expectedGrammar: "Complex sentences & accuracy check",
      expectedSkills: "Full 4-skill B1 readiness",
      expectedAssessment: "Final ESL progress review",
    },
  ],
};

export const DEFAULT_AEAS_TEMPLATE: DefaultSubjectTemplate = {
  code: "AEAS",
  name: "AEAS Exam Prep",
  description:
    "Luyện dạng bài thi AEAS, tốc độ làm bài và điểm số theo từng phần.",
  parameters: [
    {
      key: "learning_style",
      label: "Learning style",
      valueType: "Thích nói/đọc/trò chơi, thời gian tập trung",
      source: "Giáo viên nhập",
    },
    {
      key: "aeas_question_types",
      label: "AEAS question types",
      valueType: "Dạng đã quen, dạng sai nhiều, tốc độ",
      source: "Luyện đề / Ghi chú",
    },
    {
      key: "score_by_section",
      label: "Score by section",
      valueType: "Số câu đúng/tổng và thời gian theo từng phần",
      source: "Bài làm AEAS",
    },
  ],
  defaultPhases: [
    {
      phaseNumber: 1,
      name: "Phase 1: Làm quen cấu trúc đề AEAS",
      startDate: "2026-12-14",
      endDate: "2026-12-27",
      sessionsPerWeek: 2,
      deliveryMode: "offline",
      expectedVocab: "AEAS Vocabulary format (synonyms/context)",
      expectedGrammar: "Sentence completion basics",
      expectedSkills: "Timed Reading & Listening section drills",
      expectedAssessment: "Baseline mini AEAS",
    },
    {
      phaseNumber: 2,
      name: "Phase 2: Kỹ thuật từng dạng bài",
      startDate: "2026-12-28",
      endDate: "2027-01-10",
      sessionsPerWeek: 2,
      deliveryMode: "offline",
      expectedVocab: "Vocabulary matching & cloze",
      expectedGrammar: "Error spotting & connectors",
      expectedSkills: "Writing task planning (20 mins)",
      expectedAssessment: "Section timed drill 2",
    },
    {
      phaseNumber: 3,
      name: "Phase 3: Rút ngắn thời gian làm bài",
      startDate: "2027-01-11",
      endDate: "2027-01-28",
      sessionsPerWeek: 2,
      deliveryMode: "offline",
      expectedVocab: "Academic word pairs",
      expectedGrammar: "Paragraph coherence",
      expectedSkills: "Speaking picture/topic prompts",
      expectedAssessment: "Half-test AEAS",
    },
    {
      phaseNumber: 4,
      name: "Phase 4: Tết Online (3 buổi/tuần)",
      startDate: "2027-01-29",
      endDate: "2027-02-14",
      sessionsPerWeek: 3,
      deliveryMode: "online",
      expectedVocab: "High-frequency AEAS errors",
      expectedGrammar: "Timed grammar checks",
      expectedSkills: "Online Speaking & Listening drills",
      expectedAssessment: "Timed online sections",
    },
    {
      phaseNumber: 5,
      name: "Phase 5: Full Mock & Chiến lược thi",
      startDate: "2027-02-15",
      endDate: "2027-02-28",
      sessionsPerWeek: 2,
      deliveryMode: "offline",
      expectedVocab: "Review weak word sets",
      expectedGrammar: "Final accuracy polish",
      expectedSkills: "Full timed AEAS mock test",
      expectedAssessment: "Final Mock AEAS",
    },
  ],
};
