-- Seed SQL (idempotent) — Khởi tạo template ESL & AEAS + 1 học sinh demo (Minh Anh · HS-001)
-- Lưu ý: Cần có ít nhất 1 user trong auth.users (chính là tài khoản gia sư OWNER_EMAIL).
-- Bạn cũng có thể bấm nút "Khởi tạo học sinh mẫu" ngay trên Dashboard sau khi đăng nhập.

do $$
declare
  v_owner_id uuid;
  v_owner_email text;
  v_esl_tpl_id uuid;
  v_aeas_tpl_id uuid;
  v_student_id uuid;
  v_esl_subject_id uuid;
  v_aeas_subject_id uuid;
  v_esl_plan_id uuid;
  v_aeas_plan_id uuid;
  v_session1_id uuid;
begin
  select id, email into v_owner_id, v_owner_email
  from auth.users
  order by created_at asc
  limit 1;

  if v_owner_id is null then
    raise notice 'Chưa có user trong auth.users. Hãy tạo user gia sư trước hoặc dùng nút Seed trên Dashboard.';
    return;
  end if;

  insert into public.owner_profile (id, user_id, email)
  values (true, v_owner_id, coalesce(v_owner_email, ''))
  on conflict (id) do nothing;

  -- Template ESL
  insert into public.subject_templates (owner_id, code, name, description, parameters, default_phases)
  values (
    v_owner_id,
    'ESL',
    'ESL Foundation (A2–B1)',
    'Tiếng Anh tổng quát 4 kỹ năng, từ vựng, ngữ pháp, phát âm và sách giáo khoa trường.',
    '[
      {"key":"levels","label":"Level: listening, speaking, reading, writing","valueType":"cefr_4_skills","source":"Giáo viên / Assessment","options":["A1-","A1","A1+","A2-","A2","A2+","B1-","B1","B1+","B2-","B2","B2+"]},
      {"key":"vocabulary","label":"Vocabulary","valueType":"quiz_0_100 + weak_groups","source":"Giáo viên / Quiz"},
      {"key":"grammar","label":"Grammar","valueType":"structures_correct_wrong_repeated","source":"Ghi chú / Bài làm"},
      {"key":"pronunciation","label":"Pronunciation","valueType":"endings_stress_hard_sounds","source":"Ghi chú giáo viên"},
      {"key":"fluency","label":"Fluency","valueType":"words_per_turn_hesitations_self_corrections","source":"Giáo viên nhập"},
      {"key":"confidence","label":"Confidence","valueType":"scale_1_5","source":"Giáo viên nhập"},
      {"key":"school_textbook","label":"School textbook","valueType":"hard_lesson_and_level","source":"Giáo viên nhập"},
      {"key":"learning_style","label":"Learning style","valueType":"preference_and_attention_span","source":"Giáo viên nhập"}
    ]'::jsonb,
    '[
      {"phaseNumber":1,"name":"Phase 1: Chẩn đoán & Nền tảng","startDate":"2026-12-14","endDate":"2026-12-27","sessionsPerWeek":2,"deliveryMode":"offline","expectedVocab":"120 academic & school words","expectedGrammar":"Present Simple/Continuous, Past Simple","expectedSkills":"Listening gist, Speaking short turns (15–20 words)","expectedAssessment":"Đầu vào Buổi 1 + Mini vocab quiz"},
      {"phaseNumber":2,"name":"Phase 2: Mở rộng câu & Nghe chủ động","startDate":"2026-12-28","endDate":"2027-01-10","sessionsPerWeek":2,"deliveryMode":"offline","expectedVocab":"140 topic words (School, Environment)","expectedGrammar":"Present Perfect, Modals, Comparatives","expectedSkills":"Reading skimming/scanning, Paragraph writing 100w","expectedAssessment":"Mid-phase ESL check"},
      {"phaseNumber":3,"name":"Phase 3: Tăng tốc trước Tết","startDate":"2027-01-11","endDate":"2027-01-28","sessionsPerWeek":2,"deliveryMode":"offline","expectedVocab":"150 core B1 words","expectedGrammar":"Conditionals type 1–2, Passive voice cơ bản","expectedSkills":"Speaking 30s–45s structured answers","expectedAssessment":"Kiểm tra tổng hợp Phase 3"},
      {"phaseNumber":4,"name":"Phase 4: Tết Online (3 buổi/tuần)","startDate":"2027-01-29","endDate":"2027-02-14","sessionsPerWeek":3,"deliveryMode":"online","expectedVocab":"Ôn FSRS + 100 collocations","expectedGrammar":"Consolidation & error repair","expectedSkills":"Online Speaking fluency + Listening note-taking","expectedAssessment":"Checkpoint online cuối Tết"},
      {"phaseNumber":5,"name":"Phase 5: Hoàn thiện B1 & Tổng kết","startDate":"2027-02-15","endDate":"2027-02-28","sessionsPerWeek":2,"deliveryMode":"offline","expectedVocab":"B1 active recall >= 80%","expectedGrammar":"Complex sentences & accuracy check","expectedSkills":"Full 4-skill B1 readiness","expectedAssessment":"Final ESL progress review"}
    ]'::jsonb
  )
  on conflict (owner_id, code) do update set
    name = excluded.name,
    parameters = excluded.parameters,
    default_phases = excluded.default_phases
  returning id into v_esl_tpl_id;

  -- Template AEAS
  insert into public.subject_templates (owner_id, code, name, description, parameters, default_phases)
  values (
    v_owner_id,
    'AEAS',
    'AEAS Exam Prep',
    'Luyện dạng bài thi AEAS, tốc độ làm bài và điểm số theo từng phần.',
    '[
      {"key":"learning_style","label":"Learning style","valueType":"preference_and_attention_span","source":"Giáo viên nhập"},
      {"key":"aeas_question_types","label":"AEAS question types","valueType":"familiar_weak_speed","source":"Luyện đề / Ghi chú"},
      {"key":"score_by_section","label":"Score by section","valueType":"correct_total_and_minutes","source":"Bài làm AEAS"}
    ]'::jsonb,
    '[
      {"phaseNumber":1,"name":"Phase 1: Làm quen cấu trúc đề AEAS","startDate":"2026-12-14","endDate":"2026-12-27","sessionsPerWeek":2,"deliveryMode":"offline","expectedVocab":"AEAS Vocabulary format (synonyms/context)","expectedGrammar":"Sentence completion basics","expectedSkills":"Timed Reading & Listening section drills","expectedAssessment":"Baseline mini AEAS"},
      {"phaseNumber":2,"name":"Phase 2: Kỹ thuật từng dạng bài","startDate":"2026-12-28","endDate":"2027-01-10","sessionsPerWeek":2,"deliveryMode":"offline","expectedVocab":"Vocabulary matching & cloze","expectedGrammar":"Error spotting & connectors","expectedSkills":"Writing task planning (20 mins)","expectedAssessment":"Section timed drill 2"},
      {"phaseNumber":3,"name":"Phase 3: Rút ngắn thời gian làm bài","startDate":"2027-01-11","endDate":"2027-01-28","sessionsPerWeek":2,"deliveryMode":"offline","expectedVocab":"Academic word pairs","expectedGrammar":"Paragraph coherence","expectedSkills":"Speaking picture/topic prompts","expectedAssessment":"Half-test AEAS"},
      {"phaseNumber":4,"name":"Phase 4: Tết Online (3 buổi/tuần)","startDate":"2027-01-29","endDate":"2027-02-14","sessionsPerWeek":3,"deliveryMode":"online","expectedVocab":"High-frequency AEAS errors","expectedGrammar":"Timed grammar checks","expectedSkills":"Online Speaking & Listening drills","expectedAssessment":"Timed online sections"},
      {"phaseNumber":5,"name":"Phase 5: Full Mock & Chiến lược thi","startDate":"2027-02-15","endDate":"2027-02-28","sessionsPerWeek":2,"deliveryMode":"offline","expectedVocab":"Review weak word sets","expectedGrammar":"Final accuracy polish","expectedSkills":"Full timed AEAS mock test","expectedAssessment":"Final Mock AEAS"}
    ]'::jsonb
  )
  on conflict (owner_id, code) do update set
    name = excluded.name,
    parameters = excluded.parameters,
    default_phases = excluded.default_phases
  returning id into v_aeas_tpl_id;

  -- Demo student HS-001
  insert into public.students (owner_id, student_code, full_name, target_level, start_date, end_date, notes, is_demo)
  values (
    v_owner_id,
    'HS-001',
    'Minh Anh (Demo)',
    'A2–B1',
    '2026-12-14',
    '2027-02-28',
    'Học sinh mẫu ESL + luyện đề AEAS (14/12/2026 – 28/02/2027).',
    true
  )
  on conflict (owner_id, student_code) do update set
    full_name = excluded.full_name,
    target_level = excluded.target_level
  returning id into v_student_id;

  -- 2 separate subjects for HS-001
  insert into public.subjects (owner_id, student_id, template_id, code, name, current_phase_index)
  values (v_owner_id, v_student_id, v_esl_tpl_id, 'ESL', 'ESL', 1)
  on conflict (student_id, code) do update set template_id = excluded.template_id
  returning id into v_esl_subject_id;

  insert into public.subjects (owner_id, student_id, template_id, code, name, current_phase_index)
  values (v_owner_id, v_student_id, v_aeas_tpl_id, 'AEAS', 'AEAS', 1)
  on conflict (student_id, code) do update set template_id = excluded.template_id
  returning id into v_aeas_subject_id;

  -- Plans + 5 phases for ESL & AEAS
  insert into public.plans (owner_id, subject_id, title, start_date, end_date)
  values (v_owner_id, v_esl_subject_id, 'Lộ trình ESL (14/12/2026 – 28/02/2027)', '2026-12-14', '2027-02-28')
  on conflict (subject_id) do update set title = excluded.title
  returning id into v_esl_plan_id;

  insert into public.plans (owner_id, subject_id, title, start_date, end_date)
  values (v_owner_id, v_aeas_subject_id, 'Lộ trình AEAS (14/12/2026 – 28/02/2027)', '2026-12-14', '2027-02-28')
  on conflict (subject_id) do update set title = excluded.title
  returning id into v_aeas_plan_id;

  insert into public.plan_phases (owner_id, plan_id, phase_number, name, start_date, end_date, sessions_per_week, delivery_mode, expected_vocab, expected_grammar, expected_skills, expected_assessment, status)
  values
    (v_owner_id, v_esl_plan_id, 1, 'Phase 1: Chẩn đoán & Nền tảng', '2026-12-14', '2026-12-27', 2, 'offline', '120 academic & school words', 'Present Simple/Continuous, Past Simple', 'Listening gist, Speaking 15–20 words/turn', 'Buổi 1 Intake + Vocab check', 'on_track'),
    (v_owner_id, v_esl_plan_id, 2, 'Phase 2: Mở rộng câu & Nghe chủ động', '2026-12-28', '2027-01-10', 2, 'offline', '140 topic words', 'Present Perfect, Modals, Comparatives', 'Reading scan, Paragraph writing 100w', 'Mid-phase ESL check', 'on_track'),
    (v_owner_id, v_esl_plan_id, 3, 'Phase 3: Tăng tốc trước Tết', '2027-01-11', '2027-01-28', 2, 'offline', '150 core B1 words', 'Conditionals 1–2, Passive voice', 'Speaking 30–45s structured', 'Kiểm tra tổng hợp Phase 3', 'on_track'),
    (v_owner_id, v_esl_plan_id, 4, 'Phase 4: Tết Online (3 buổi/tuần)', '2027-01-29', '2027-02-14', 3, 'online', 'Ôn FSRS + 100 collocations', 'Consolidation & error repair', 'Online Speaking + Listening note-taking', 'Checkpoint online cuối Tết', 'on_track'),
    (v_owner_id, v_esl_plan_id, 5, 'Phase 5: Hoàn thiện B1 & Tổng kết', '2027-02-15', '2027-02-28', 2, 'offline', 'B1 active recall >= 80%', 'Complex sentences & accuracy check', 'Full 4-skill B1 readiness', 'Final ESL progress review', 'on_track')
  on conflict (plan_id, phase_number) do nothing;

  insert into public.plan_phases (owner_id, plan_id, phase_number, name, start_date, end_date, sessions_per_week, delivery_mode, expected_vocab, expected_grammar, expected_skills, expected_assessment, status)
  values
    (v_owner_id, v_aeas_plan_id, 1, 'Phase 1: Làm quen cấu trúc đề AEAS', '2026-12-14', '2026-12-27', 2, 'offline', 'AEAS Vocabulary format', 'Sentence completion basics', 'Timed Reading & Listening drills', 'Baseline mini AEAS', 'on_track'),
    (v_owner_id, v_aeas_plan_id, 2, 'Phase 2: Kỹ thuật từng dạng bài', '2026-12-28', '2027-01-10', 2, 'offline', 'Matching & cloze', 'Error spotting & connectors', 'Writing planning (20 mins)', 'Section timed drill 2', 'on_track'),
    (v_owner_id, v_aeas_plan_id, 3, 'Phase 3: Rút ngắn thời gian làm bài', '2027-01-11', '2027-01-28', 2, 'offline', 'Academic word pairs', 'Paragraph coherence', 'Speaking picture prompts', 'Half-test AEAS', 'on_track'),
    (v_owner_id, v_aeas_plan_id, 4, 'Phase 4: Tết Online (3 buổi/tuần)', '2027-01-29', '2027-02-14', 3, 'online', 'High-frequency AEAS errors', 'Timed grammar checks', 'Online Speaking & Listening drills', 'Timed online sections', 'on_track'),
    (v_owner_id, v_aeas_plan_id, 5, 'Phase 5: Full Mock & Chiến lược thi', '2027-02-15', '2027-02-28', 2, 'offline', 'Review weak word sets', 'Final accuracy polish', 'Full timed AEAS mock test', 'Final Mock AEAS', 'on_track')
  on conflict (plan_id, phase_number) do nothing;

  -- Buổi 1 (Intake) nếu chưa có
  select id into v_session1_id
  from public.sessions
  where student_id = v_student_id and session_type = 'intake'
  limit 1;

  if v_session1_id is null then
    insert into public.sessions (owner_id, student_id, session_number, session_type, session_date, phase_number, week_number, duration_minutes, delivery_mode, status)
    values (v_owner_id, v_student_id, 1, 'intake', '2026-12-14', 1, 1, 120, 'offline', 'in_progress')
    returning id into v_session1_id;

    insert into public.session_subjects (session_id, subject_id, owner_id)
    values
      (v_session1_id, v_esl_subject_id, v_owner_id),
      (v_session1_id, v_aeas_subject_id, v_owner_id)
    on conflict do nothing;

    insert into public.notes (owner_id, session_id, student_id, subject_id, category, content)
    values (
      v_owner_id,
      v_session1_id,
      v_student_id,
      v_esl_subject_id,
      'speaking',
      'Buổi 1 ghi chú mẫu: Em hiểu câu hỏi khá nhanh nhưng trả lời ngắn (khoảng 10–14 từ/lượt), hay quên âm cuối /s/ và /ed/. Cần kiểm tra kỹ từ vựng học thuật.'
    );
  end if;
end $$;
