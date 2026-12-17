-- Migrate categories, subject_templates, subjects, plans, plan_phases, reports, and exams from AEAS to B1 Preliminary (PET).

UPDATE public.notes SET category = 'b1_prelim' WHERE category = 'aeas';
ALTER TABLE public.notes DROP CONSTRAINT IF EXISTS notes_category_check;
ALTER TABLE public.notes ADD CONSTRAINT notes_category_check CHECK (
  category = ANY (ARRAY[
    'general'::text,
    'listening'::text,
    'speaking'::text,
    'reading'::text,
    'writing'::text,
    'vocab'::text,
    'grammar'::text,
    'b1_prelim'::text,
    'homework'::text
  ])
);

UPDATE public.error_items SET category = 'b1_prelim' WHERE category = 'aeas';
ALTER TABLE public.error_items DROP CONSTRAINT IF EXISTS error_items_category_check;
ALTER TABLE public.error_items ADD CONSTRAINT error_items_category_check CHECK (
  category = ANY (ARRAY[
    'grammar'::text,
    'vocab'::text,
    'pronunciation'::text,
    'reading'::text,
    'listening'::text,
    'speaking'::text,
    'writing'::text,
    'b1_prelim'::text,
    'fluency'::text
  ])
);

UPDATE public.subject_templates
SET
  code = 'B1_PRELIM',
  name = 'B1 Preliminary (PET)',
  description = 'Luyện đề Cambridge B1 Preliminary (PET): ôn từ vựng buổi trước, Reading (32 câu), Listening (25 câu), Speaking trên lớp và giao Writing về nhà.',
  parameters = '[
    {"key":"learning_style","label":"Learning style","source":"Giáo viên nhập","valueType":"Thích nói/đọc/trò chơi, thời gian tập trung"},
    {"key":"b1_question_types","label":"B1 Preliminary question types","source":"Luyện đề / Ghi chú","valueType":"Dạng đã quen, dạng sai nhiều (Reading/Listening/Speaking/Writing), tốc độ"},
    {"key":"b1_score_by_section","label":"Score by section (B1 Preliminary)","source":"Bài làm R/L/S + Writing về nhà","valueType":"Reading /32, Listening /25, Speaking /30, Writing /20 và thời gian"}
  ]'::jsonb,
  default_phases = '[
    {"name":"Giai đoạn 1 (12/12 – 27/12)","startDate":"2026-12-12","endDate":"2026-12-27","phaseNumber":1,"deliveryMode":"offline","sessionsPerWeek":4,"expectedVocab":"Ôn từ vựng buổi trước qua FSRS + từ vựng nền tảng B1 Preliminary","expectedGrammar":"Cấu trúc câu đơn, hiện tại/quá khứ trong Reading & Writing","expectedSkills":"Đầu vào Reading (Parts 1–3), Listening (Parts 1–2), Speaking (Parts 1–2); giao Writing ngắn về nhà","expectedAssessment":"Chẩn đoán B1 Preliminary (Reading/Listening/Speaking trên lớp + 1 bài Writing về nhà)"},
    {"name":"Giai đoạn 2 (28/12 – 10/1)","startDate":"2026-12-28","endDate":"2027-01-10","phaseNumber":2,"deliveryMode":"offline","sessionsPerWeek":4,"expectedVocab":"Ôn từ vựng buổi trước + từ vựng chủ đề sinh hoạt, du lịch, sức khỏe","expectedGrammar":"Sửa lỗi thì & trật tự từ trích từ bài Writing về nhà","expectedSkills":"Reading Parts 1–5, Listening Parts 1–3 (Gap Fill), Speaking Part 2 miêu tả ảnh; Writing Part 1 Email về nhà","expectedAssessment":"Chữa bài Writing về nhà + mini test Reading/Listening B1"},
    {"name":"Giai đoạn 3 (11/1 – 28/1)","startDate":"2027-01-11","endDate":"2027-01-28","phaseNumber":3,"deliveryMode":"offline","sessionsPerWeek":4,"expectedVocab":"Ôn từ vựng buổi trước + từ vựng môi trường, công nghệ, trường lớp","expectedGrammar":"So sánh, động từ khuyết thiếu, câu điều kiện trong Part 6 & Writing","expectedSkills":"Làm trọn bộ Reading (32 câu), Listening (25 câu), Speaking Parts 1–4 trên lớp; Writing Part 1/2 về nhà","expectedAssessment":"Test giữa khóa B1 Preliminary (Reading + Listening + Speaking + Writing về nhà)"},
    {"name":"Giai đoạn 4 (Tết · 29/1 – 14/2)","startDate":"2027-01-29","endDate":"2027-02-14","phaseNumber":4,"deliveryMode":"online","sessionsPerWeek":4,"expectedVocab":"Ôn từ vựng buổi trước và các từ hay sai","expectedGrammar":"Luyện sửa các lỗi ngữ pháp lặp lại từ Writing về nhà","expectedSkills":"Luyện online Reading, Listening, Speaking phản xạ nhanh; giao Writing về nhà nhẹ","expectedAssessment":"Quiz ôn tập lỗi sai giữa khóa (Reading + Listening + Speaking + Writing)"},
    {"name":"Giai đoạn 5 (15/2 – 1/3)","startDate":"2027-02-15","endDate":"2027-03-01","phaseNumber":5,"deliveryMode":"offline","sessionsPerWeek":4,"expectedVocab":"Ôn từ vựng buổi trước + collocation và phrasal verbs B1 nâng cao","expectedGrammar":"Câu ghép, câu phức, mệnh đề quan hệ trong Writing Part 1/2 & Open Cloze","expectedSkills":"Full test B1 Preliminary Reading/Listening/Speaking chuẩn thời gian trên lớp; chấm STRICT Writing về nhà","expectedAssessment":"Test cuối khóa chuẩn B1 Preliminary (Reading /32, Listening /25, Speaking /30, Writing /20)"}
  ]'::jsonb,
  updated_at = NOW()
WHERE code = 'AEAS';

UPDATE public.subject_templates
SET
  default_phases = replace(default_phases::text, 'AEAS', 'B1 Preliminary')::jsonb,
  updated_at = NOW()
WHERE code = 'ESL' AND default_phases::text ILIKE '%AEAS%';

UPDATE public.subjects
SET
  code = 'B1_PRELIM',
  name = 'B1 Preliminary (PET)',
  updated_at = NOW()
WHERE code = 'AEAS';

UPDATE public.plans
SET
  title = replace(title, 'AEAS', 'B1 Preliminary'),
  updated_at = NOW()
WHERE title ILIKE '%AEAS%';

UPDATE public.plan_phases
SET
  expected_vocab = replace(expected_vocab, 'AEAS', 'B1 Preliminary'),
  expected_skills = replace(expected_skills, 'AEAS', 'B1 Preliminary'),
  expected_assessment = replace(expected_assessment, 'AEAS', 'B1 Preliminary'),
  expected_metrics = CASE
    WHEN expected_metrics ? 'aeasAccuracyTarget'
      THEN (expected_metrics - 'aeasAccuracyTarget') || jsonb_build_object('b1AccuracyTarget', expected_metrics -> 'aeasAccuracyTarget')
    ELSE expected_metrics
  END,
  updated_at = NOW()
WHERE expected_vocab ILIKE '%AEAS%'
   OR expected_skills ILIKE '%AEAS%'
   OR expected_assessment ILIKE '%AEAS%'
   OR expected_metrics ? 'aeasAccuracyTarget';

UPDATE public.reports
SET
  include_subject_codes = array_replace(include_subject_codes, 'AEAS', 'B1_PRELIM'),
  updated_at = NOW()
WHERE 'AEAS' = ANY(include_subject_codes);

UPDATE public.exams
SET
  exam_type = 'B1 Preliminary',
  updated_at = NOW()
WHERE exam_type = 'AEAS';
