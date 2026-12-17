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
        "Nêu ý kiến, thảo luận; đọc hiểu, viết đoạn ngắn; làm quen đề B1 Preliminary (Reading, Listening, Speaking)",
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
      expectedSkills:
        "Thuyết trình ngắn, đồng ý/phản đối, luyện Reading/Listening/Speaking B1 Preliminary",
      expectedAssessment:
        "Test cuối khóa: Từ vựng và ngữ pháp toàn khóa; Đọc, nghe, nói chuẩn B1 Preliminary và Writing về nhà; So sánh với test đầu vào",
    },
  ],
};

export const DEFAULT_B1_PRELIM_TEMPLATE: DefaultSubjectTemplate = {
  code: "B1_PRELIM",
  name: "B1 Preliminary (PET)",
  description:
    "Luyện đề Cambridge B1 Preliminary (PET): ôn từ vựng buổi trước, Reading (32 câu), Listening (25 câu), Speaking trên lớp và giao Writing về nhà.",
  parameters: [
    {
      key: "learning_style",
      label: "Learning style",
      valueType: "Thích nói/đọc/trò chơi, thời gian tập trung",
      source: "Giáo viên nhập",
    },
    {
      key: "b1_question_types",
      label: "B1 Preliminary question types",
      valueType:
        "Dạng đã quen, dạng sai nhiều (Reading Parts 1–6 / Listening Parts 1–4 / Speaking Parts 1–4), tốc độ",
      source: "Luyện đề / Ghi chú",
    },
    {
      key: "b1_score_by_section",
      label: "Score by section (B1 Preliminary)",
      valueType: "Reading /32, Listening /25, Speaking /30, Writing /20 và thời gian",
      source: "Bài làm R/L/S trên lớp + Writing về nhà",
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
      expectedVocab: "Ôn từ vựng buổi trước qua FSRS + từ vựng nền tảng B1 Preliminary",
      expectedGrammar: "Cấu trúc câu đơn và thì hiện tại/quá khứ trong Reading & Writing",
      expectedSkills:
        "Đánh giá đầu vào Reading (Parts 1–3), Listening (Parts 1–2), Speaking (Parts 1–2); giao Writing ngắn về nhà",
      expectedAssessment:
        "Chẩn đoán B1 Preliminary (Reading/Listening/Speaking trên lớp + Writing về nhà)",
    },
    {
      phaseNumber: 2,
      name: "Giai đoạn 2 (28/12 – 10/1)",
      startDate: "2026-12-28",
      endDate: "2027-01-10",
      sessionsPerWeek: 4,
      deliveryMode: "offline",
      expectedVocab: "Ôn từ vựng buổi trước + chủ đề sinh hoạt, du lịch, sức khỏe",
      expectedGrammar: "Sửa lỗi thì & trật tự từ trích từ bài Writing về nhà",
      expectedSkills:
        "Reading Parts 1–5, Listening Parts 1–3 (Gap Fill), Speaking Part 2 miêu tả ảnh; Writing Part 1 Email về nhà",
      expectedAssessment: "Chữa bài Writing về nhà + mini test Reading/Listening B1",
    },
    {
      phaseNumber: 3,
      name: "Giai đoạn 3 (11/1 – 28/1)",
      startDate: "2027-01-11",
      endDate: "2027-01-28",
      sessionsPerWeek: 4,
      deliveryMode: "offline",
      expectedVocab: "Ôn từ vựng buổi trước + từ vựng sách trường, môi trường, công nghệ",
      expectedGrammar:
        "So sánh, động từ khuyết thiếu, câu điều kiện trong Part 6 & Writing",
      expectedSkills:
        "Làm trọn bộ Reading (32 câu), Listening (25 câu), Speaking Parts 1–4 trên lớp; Writing Part 1/2 về nhà",
      expectedAssessment:
        "Test giữa khóa B1 Preliminary (Reading + Listening + Speaking + Writing về nhà)",
    },
    {
      phaseNumber: 4,
      name: "Giai đoạn 4 (Tết · 29/1 – 14/2)",
      startDate: "2027-01-29",
      endDate: "2027-02-14",
      sessionsPerWeek: 4,
      deliveryMode: "online",
      expectedVocab: "Ôn từ vựng buổi trước và các từ hay sai",
      expectedGrammar: "Luyện sửa các lỗi ngữ pháp lặp lại từ Writing về nhà",
      expectedSkills:
        "Luyện online Reading, Listening, Speaking phản xạ nhanh; giao Writing về nhà nhẹ",
      expectedAssessment: "Quiz ôn tập lỗi sai giữa khóa (Reading + Listening + Speaking + Writing)",
    },
    {
      phaseNumber: 5,
      name: "Giai đoạn 5 (15/2 – 1/3)",
      startDate: "2027-02-15",
      endDate: "2027-03-01",
      sessionsPerWeek: 4,
      deliveryMode: "offline",
      expectedVocab: "Ôn từ vựng buổi trước + collocation và phrasal verbs B1 nâng cao",
      expectedGrammar: "Câu ghép, câu phức, mệnh đề quan hệ trong Writing & Open Cloze",
      expectedSkills:
        "Full test B1 Preliminary Reading/Listening/Speaking chuẩn thời gian; chấm STRICT Writing về nhà",
      expectedAssessment:
        "Test cuối khóa chuẩn B1 Preliminary (Reading /32, Listening /25, Speaking /30, Writing /20)",
    },
  ],
};
