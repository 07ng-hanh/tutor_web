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
      name: "Giai đoạn 1 (12/12 – 27/12)",
      startDate: "2026-12-12",
      endDate: "2026-12-27",
      sessionsPerWeek: 4,
      deliveryMode: "offline",
      expectedVocab: "Bản thân, gia đình, trường lớp, sở thích",
      expectedGrammar: "Hiện tại đơn, hiện tại tiếp diễn, câu hỏi Wh-",
      expectedSkills: "Phát âm âm cuối, trọng âm; giới thiệu, hỏi đáp",
      expectedAssessment: "Test đầu vào, nói 1–2 phút về bản thân",
    },
    {
      phaseNumber: 2,
      name: "Giai đoạn 2 (28/12 – 10/1)",
      startDate: "2026-12-28",
      endDate: "2027-01-10",
      sessionsPerWeek: 4,
      deliveryMode: "offline",
      expectedVocab: "Sinh hoạt, du lịch, ăn uống, sức khỏe",
      expectedGrammar: "Quá khứ đơn, quá khứ tiếp diễn, hiện tại hoàn thành",
      expectedSkills: "Kể chuyện, đóng vai; nghe lấy ý chính",
      expectedAssessment: "Kể một trải nghiệm, quiz từ vựng",
    },
    {
      phaseNumber: 3,
      name: "Giai đoạn 3 (11/1 – 28/1)",
      startDate: "2027-01-11",
      endDate: "2027-01-28",
      sessionsPerWeek: 4,
      deliveryMode: "offline",
      expectedVocab: "Chủ đề trong sách, môi trường, công nghệ",
      expectedGrammar:
        "Tương lai, so sánh, động từ khuyết thiếu, câu điều kiện loại 1 và 2",
      expectedSkills:
        "Nêu ý kiến, thảo luận; đọc hiểu, viết đoạn ngắn; làm quen đề AEAS",
      expectedAssessment:
        "Test giữa khóa: Từ vựng và ngữ pháp GĐ 1–3; Đọc bài ngắn, trả lời câu hỏi; Nghe đoạn hội thoại; Viết đoạn 80–100 từ; Nói 2–3 phút, nêu ý kiến",
    },
    {
      phaseNumber: 4,
      name: "Giai đoạn 4 (Tết · 29/1 – 14/2)",
      startDate: "2027-01-29",
      endDate: "2027-02-14",
      sessionsPerWeek: 4,
      deliveryMode: "online",
      expectedVocab: "Ôn từ cũ, thêm từ về lễ Tết",
      expectedGrammar: "Ôn các điểm còn yếu",
      expectedSkills: "Trò chuyện, kể về Tết; bài đọc, nghe ngắn",
      expectedAssessment:
        "Quiz ôn tập: Từ vựng GĐ 1–3 và từ về Tết; Các thì đã học, câu điều kiện, so sánh; Lỗi sai trong test giữa khóa; Kể về kỳ nghỉ Tết",
    },
    {
      phaseNumber: 5,
      name: "Giai đoạn 5 (15/2 – 1/3)",
      startDate: "2027-02-15",
      endDate: "2027-03-01",
      sessionsPerWeek: 4,
      deliveryMode: "offline",
      expectedVocab: "Bạn bè, mạng xã hội, từ vựng trường lớp",
      expectedGrammar: "Câu ghép, câu phức, mệnh đề quan hệ",
      expectedSkills: "Thuyết trình ngắn, đồng ý/phản đối, luyện dạng AEAS",
      expectedAssessment:
        "Test cuối khóa: Từ vựng và ngữ pháp toàn khóa; Đọc, nghe theo dạng AEAS; Viết đoạn 120–150 từ; Thuyết trình 3 phút và hỏi đáp; So sánh với test đầu vào",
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
      name: "Giai đoạn 1 (12/12 – 27/12)",
      startDate: "2026-12-12",
      endDate: "2026-12-27",
      sessionsPerWeek: 4,
      deliveryMode: "offline",
      expectedVocab: "Làm quen từ vựng AEAS cơ bản (đồng nghĩa/ngữ cảnh)",
      expectedGrammar: "Cấu trúc câu đơn và thì hiện tại/quá khứ trong bài đọc",
      expectedSkills:
        "Đánh giá đầu vào Đọc & Nghe dạng AEAS (20p/buổi nếu nền yếu)",
      expectedAssessment: "Test đầu vào dạng AEAS (Đọc 1–2 bài, Nghe 1–2 đoạn)",
    },
    {
      phaseNumber: 2,
      name: "Giai đoạn 2 (28/12 – 10/1)",
      startDate: "2026-12-28",
      endDate: "2027-01-10",
      sessionsPerWeek: 4,
      deliveryMode: "offline",
      expectedVocab: "Từ vựng chủ đề sinh hoạt, du lịch, sức khỏe",
      expectedGrammar: "Nhận diện lỗi câu và liên từ cơ bản",
      expectedSkills: "Nghe lấy ý chính, đọc skimming/scanning theo từng dạng",
      expectedAssessment: "Quiz từ vựng AEAS + mini drill Đọc/Nghe",
    },
    {
      phaseNumber: 3,
      name: "Giai đoạn 3 (11/1 – 28/1)",
      startDate: "2027-01-11",
      endDate: "2027-01-28",
      sessionsPerWeek: 4,
      deliveryMode: "offline",
      expectedVocab: "Từ vựng sách trường, môi trường, công nghệ",
      expectedGrammar:
        "So sánh, động từ khuyết thiếu, câu điều kiện trong bài đọc viết",
      expectedSkills: "Làm quen đầy đủ dạng đề AEAS, viết đoạn 80–100 từ",
      expectedAssessment:
        "Test giữa khóa: Đọc bài ngắn, Nghe hội thoại, Viết 80–100 từ, Nói 2–3 phút",
    },
    {
      phaseNumber: 4,
      name: "Giai đoạn 4 (Tết · 29/1 – 14/2)",
      startDate: "2027-01-29",
      endDate: "2027-02-14",
      sessionsPerWeek: 4,
      deliveryMode: "online",
      expectedVocab: "Ôn từ vựng GĐ 1–3 và từ lỗi hay sai",
      expectedGrammar: "Sửa lỗi lặp từ test giữa khóa",
      expectedSkills: "Luyện online bài đọc & nghe ngắn giữ nhịp",
      expectedAssessment: "Quiz ôn tập lỗi sai giữa khóa",
    },
    {
      phaseNumber: 5,
      name: "Giai đoạn 5 (15/2 – 1/3)",
      startDate: "2027-02-15",
      endDate: "2027-03-01",
      sessionsPerWeek: 4,
      deliveryMode: "offline",
      expectedVocab: "Từ vựng học thuật & trường lớp nâng cao",
      expectedGrammar: "Câu ghép, câu phức, mệnh đề quan hệ",
      expectedSkills: "Luyện dạng AEAS chuẩn thời gian; viết đoạn 120–150 từ",
      expectedAssessment:
        "Test cuối khóa theo dạng AEAS + so sánh với đầu vào",
    },
  ],
};
