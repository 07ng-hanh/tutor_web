-- Phase 2.1 Sync: Recurring Weekly Schedule Slots + Updated 5-Phase Roadmap (4 sessions/week, 12/12/2026 - 01/03/2027)

-- 1. Ensure weekly_schedule_slots table & strict single-owner RLS
create table if not exists public.weekly_schedule_slots (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  student_id uuid references public.students(id) on delete cascade,
  weekday smallint not null check (weekday >= 1 and weekday <= 7),
  start_time text not null,
  end_time text not null,
  duration_minutes int not null default 120 check (duration_minutes >= 15 and duration_minutes <= 300),
  delivery_mode text not null default 'offline' check (delivery_mode in ('offline', 'online')),
  is_active boolean not null default true,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_weekly_schedule_slots_owner_id
  on public.weekly_schedule_slots (owner_id);
create index if not exists idx_weekly_schedule_slots_student_id
  on public.weekly_schedule_slots (student_id);
create index if not exists idx_weekly_schedule_slots_owner_weekday
  on public.weekly_schedule_slots (owner_id, weekday, start_time);

do $$
begin
  if not exists (
    select 1 from pg_trigger where tgname = 'trg_weekly_schedule_slots_updated_at'
  ) then
    create trigger trg_weekly_schedule_slots_updated_at
    before update on public.weekly_schedule_slots
    for each row execute function public.set_updated_at();
  end if;
end $$;

alter table public.weekly_schedule_slots enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies where schemaname = 'public' and tablename = 'weekly_schedule_slots' and policyname = 'weekly_schedule_slots_select_owner'
  ) then
    create policy weekly_schedule_slots_select_owner on public.weekly_schedule_slots
      for select to authenticated
      using (
        owner_id = (select auth.uid())
        and exists (select 1 from public.owner_profile op where op.id = true and op.user_id = (select auth.uid()))
      );
  end if;

  if not exists (
    select 1 from pg_policies where schemaname = 'public' and tablename = 'weekly_schedule_slots' and policyname = 'weekly_schedule_slots_insert_owner'
  ) then
    create policy weekly_schedule_slots_insert_owner on public.weekly_schedule_slots
      for insert to authenticated
      with check (
        owner_id = (select auth.uid())
        and exists (select 1 from public.owner_profile op where op.id = true and op.user_id = (select auth.uid()))
      );
  end if;

  if not exists (
    select 1 from pg_policies where schemaname = 'public' and tablename = 'weekly_schedule_slots' and policyname = 'weekly_schedule_slots_update_owner'
  ) then
    create policy weekly_schedule_slots_update_owner on public.weekly_schedule_slots
      for update to authenticated
      using (
        owner_id = (select auth.uid())
        and exists (select 1 from public.owner_profile op where op.id = true and op.user_id = (select auth.uid()))
      )
      with check (
        owner_id = (select auth.uid())
        and exists (select 1 from public.owner_profile op where op.id = true and op.user_id = (select auth.uid()))
      );
  end if;

  if not exists (
    select 1 from pg_policies where schemaname = 'public' and tablename = 'weekly_schedule_slots' and policyname = 'weekly_schedule_slots_delete_owner'
  ) then
    create policy weekly_schedule_slots_delete_owner on public.weekly_schedule_slots
      for delete to authenticated
      using (
        owner_id = (select auth.uid())
        and exists (select 1 from public.owner_profile op where op.id = true and op.user_id = (select auth.uid()))
      );
  end if;
end $$;

-- 2. Seed default 4 weekly schedule slots (Mon/Tue/Wed 13:00-15:00, Fri 15:00-17:00) if owner has none
insert into public.weekly_schedule_slots (
  owner_id,
  student_id,
  weekday,
  start_time,
  end_time,
  duration_minutes,
  delivery_mode,
  is_active,
  notes
)
select
  op.user_id,
  coalesce(
    (select st.id from public.students st where st.owner_id = op.user_id and st.is_demo = false order by st.created_at asc limit 1),
    (select st.id from public.students st where st.owner_id = op.user_id order by st.created_at asc limit 1)
  ),
  slot.weekday,
  slot.start_time,
  slot.end_time,
  120,
  'offline',
  true,
  slot.notes
from public.owner_profile op
cross join (
  values
    (1::smallint, '13:00', '15:00', 'Lịch cố định thứ 2 (4 buổi/tuần)'),
    (2::smallint, '13:00', '15:00', 'Lịch cố định thứ 3 (4 buổi/tuần)'),
    (3::smallint, '13:00', '15:00', 'Lịch cố định thứ 4 (4 buổi/tuần)'),
    (5::smallint, '15:00', '17:00', 'Lịch cố định thứ 6 (4 buổi/tuần)')
) as slot(weekday, start_time, end_time, notes)
where op.id = true
  and not exists (
    select 1 from public.weekly_schedule_slots w where w.owner_id = op.user_id
  );

-- 3. Sync ESL & AEAS subject templates default_phases to the new 5-phase schedule (12/12/2026 - 01/03/2027, 4 sessions/week)
update public.subject_templates
set default_phases = '[
  {
    "phaseNumber": 1,
    "name": "Giai đoạn 1 (12/12 – 27/12)",
    "startDate": "2026-12-12",
    "endDate": "2026-12-27",
    "sessionsPerWeek": 4,
    "deliveryMode": "offline",
    "expectedVocab": "Bản thân, gia đình, trường lớp, sở thích",
    "expectedGrammar": "Hiện tại đơn, hiện tại tiếp diễn, câu hỏi Wh-",
    "expectedSkills": "Phát âm âm cuối, trọng âm; giới thiệu, hỏi đáp",
    "expectedAssessment": "Test đầu vào, nói 1–2 phút về bản thân"
  },
  {
    "phaseNumber": 2,
    "name": "Giai đoạn 2 (28/12 – 10/1)",
    "startDate": "2026-12-28",
    "endDate": "2027-01-10",
    "sessionsPerWeek": 4,
    "deliveryMode": "offline",
    "expectedVocab": "Sinh hoạt, du lịch, ăn uống, sức khỏe",
    "expectedGrammar": "Quá khứ đơn, quá khứ tiếp diễn, hiện tại hoàn thành",
    "expectedSkills": "Kể chuyện, đóng vai; nghe lấy ý chính",
    "expectedAssessment": "Kể một trải nghiệm, quiz từ vựng"
  },
  {
    "phaseNumber": 3,
    "name": "Giai đoạn 3 (11/1 – 28/1)",
    "startDate": "2027-01-11",
    "endDate": "2027-01-28",
    "sessionsPerWeek": 4,
    "deliveryMode": "offline",
    "expectedVocab": "Chủ đề trong sách, môi trường, công nghệ",
    "expectedGrammar": "Tương lai, so sánh, động từ khuyết thiếu, câu điều kiện loại 1 và 2",
    "expectedSkills": "Nêu ý kiến, thảo luận; đọc hiểu, viết đoạn ngắn; làm quen đề AEAS",
    "expectedAssessment": "Test giữa khóa: Từ vựng và ngữ pháp GĐ 1–3; Đọc bài ngắn, trả lời câu hỏi; Nghe đoạn hội thoại; Viết đoạn 80–100 từ; Nói 2–3 phút, nêu ý kiến"
  },
  {
    "phaseNumber": 4,
    "name": "Giai đoạn 4 (Tết · 29/1 – 14/2)",
    "startDate": "2027-01-29",
    "endDate": "2027-02-14",
    "sessionsPerWeek": 4,
    "deliveryMode": "online",
    "expectedVocab": "Ôn từ cũ, thêm từ về lễ Tết",
    "expectedGrammar": "Ôn các điểm còn yếu",
    "expectedSkills": "Trò chuyện, kể về Tết; bài đọc, nghe ngắn",
    "expectedAssessment": "Quiz ôn tập: Từ vựng GĐ 1–3 và từ về Tết; Các thì đã học, câu điều kiện, so sánh; Lỗi sai trong test giữa khóa; Kể về kỳ nghỉ Tết"
  },
  {
    "phaseNumber": 5,
    "name": "Giai đoạn 5 (15/2 – 1/3)",
    "startDate": "2027-02-15",
    "endDate": "2027-03-01",
    "sessionsPerWeek": 4,
    "deliveryMode": "offline",
    "expectedVocab": "Bạn bè, mạng xã hội, từ vựng trường lớp",
    "expectedGrammar": "Câu ghép, câu phức, mệnh đề quan hệ",
    "expectedSkills": "Thuyết trình ngắn, đồng ý/phản đối, luyện dạng AEAS",
    "expectedAssessment": "Test cuối khóa: Từ vựng và ngữ pháp toàn khóa; Đọc, nghe theo dạng AEAS; Viết đoạn 120–150 từ; Thuyết trình 3 phút và hỏi đáp; So sánh với test đầu vào"
  }
]'::jsonb
where code = 'ESL';

update public.subject_templates
set default_phases = '[
  {
    "phaseNumber": 1,
    "name": "Giai đoạn 1 (12/12 – 27/12)",
    "startDate": "2026-12-12",
    "endDate": "2026-12-27",
    "sessionsPerWeek": 4,
    "deliveryMode": "offline",
    "expectedVocab": "Làm quen từ vựng AEAS cơ bản (đồng nghĩa/ngữ cảnh)",
    "expectedGrammar": "Cấu trúc câu đơn và thì hiện tại/quá khứ trong bài đọc",
    "expectedSkills": "Đánh giá đầu vào Đọc & Nghe dạng AEAS (20p/buổi nếu nền yếu)",
    "expectedAssessment": "Test đầu vào dạng AEAS (Đọc 1–2 bài, Nghe 1–2 đoạn)"
  },
  {
    "phaseNumber": 2,
    "name": "Giai đoạn 2 (28/12 – 10/1)",
    "startDate": "2026-12-28",
    "endDate": "2027-01-10",
    "sessionsPerWeek": 4,
    "deliveryMode": "offline",
    "expectedVocab": "Từ vựng chủ đề sinh hoạt, du lịch, sức khỏe",
    "expectedGrammar": "Nhận diện lỗi câu và liên từ cơ bản",
    "expectedSkills": "Nghe lấy ý chính, đọc skimming/scanning theo từng dạng",
    "expectedAssessment": "Quiz từ vựng AEAS + mini drill Đọc/Nghe"
  },
  {
    "phaseNumber": 3,
    "name": "Giai đoạn 3 (11/1 – 28/1)",
    "startDate": "2027-01-11",
    "endDate": "2027-01-28",
    "sessionsPerWeek": 4,
    "deliveryMode": "offline",
    "expectedVocab": "Từ vựng sách trường, môi trường, công nghệ",
    "expectedGrammar": "So sánh, động từ khuyết thiếu, câu điều kiện trong bài đọc viết",
    "expectedSkills": "Làm quen đầy đủ dạng đề AEAS, viết đoạn 80–100 từ",
    "expectedAssessment": "Test giữa khóa: Đọc bài ngắn, Nghe hội thoại, Viết 80–100 từ, Nói 2–3 phút"
  },
  {
    "phaseNumber": 4,
    "name": "Giai đoạn 4 (Tết · 29/1 – 14/2)",
    "startDate": "2027-01-29",
    "endDate": "2027-02-14",
    "sessionsPerWeek": 4,
    "deliveryMode": "online",
    "expectedVocab": "Ôn từ vựng GĐ 1–3 và từ lỗi hay sai",
    "expectedGrammar": "Sửa lỗi lặp từ test giữa khóa",
    "expectedSkills": "Luyện online bài đọc & nghe ngắn giữ nhịp",
    "expectedAssessment": "Quiz ôn tập lỗi sai giữa khóa"
  },
  {
    "phaseNumber": 5,
    "name": "Giai đoạn 5 (15/2 – 1/3)",
    "startDate": "2027-02-15",
    "endDate": "2027-03-01",
    "sessionsPerWeek": 4,
    "deliveryMode": "offline",
    "expectedVocab": "Từ vựng học thuật & trường lớp nâng cao",
    "expectedGrammar": "Câu ghép, câu phức, mệnh đề quan hệ",
    "expectedSkills": "Luyện dạng AEAS chuẩn thời gian; viết đoạn 120–150 từ",
    "expectedAssessment": "Test cuối khóa theo dạng AEAS + so sánh với đầu vào"
  }
]'::jsonb
where code = 'AEAS';

-- 4. Update existing ESL & AEAS plan_phases, plans, and students to the updated roadmap
update public.students
set start_date = '2026-12-12',
    end_date = '2027-03-01'
where start_date between '2026-12-10' and '2026-12-16';

update public.plans p
set start_date = '2026-12-12',
    end_date = '2027-03-01',
    title = case
      when sub.code = 'ESL' then 'Lộ trình ESL (12/12/2026 – 01/03/2027)'
      when sub.code = 'AEAS' then 'Lộ trình AEAS (12/12/2026 – 01/03/2027)'
      else p.title
    end
from public.subjects sub
where p.subject_id = sub.id
  and sub.code in ('ESL', 'AEAS')
  and p.start_date between '2026-12-10' and '2026-12-16';

update public.plan_phases ph
set
  name = v.name,
  start_date = v.start_date,
  end_date = v.end_date,
  sessions_per_week = v.sessions_per_week,
  delivery_mode = v.delivery_mode,
  expected_vocab = v.expected_vocab,
  expected_grammar = v.expected_grammar,
  expected_skills = v.expected_skills,
  expected_assessment = v.expected_assessment
from public.plans p
join public.subjects sub on sub.id = p.subject_id
cross join (
  values
    (1, 'Giai đoạn 1 (12/12 – 27/12)', date '2026-12-12', date '2026-12-27', 4, 'offline',
      'Bản thân, gia đình, trường lớp, sở thích',
      'Hiện tại đơn, hiện tại tiếp diễn, câu hỏi Wh-',
      'Phát âm âm cuối, trọng âm; giới thiệu, hỏi đáp',
      'Test đầu vào, nói 1–2 phút về bản thân'),
    (2, 'Giai đoạn 2 (28/12 – 10/1)', date '2026-12-28', date '2027-01-10', 4, 'offline',
      'Sinh hoạt, du lịch, ăn uống, sức khỏe',
      'Quá khứ đơn, quá khứ tiếp diễn, hiện tại hoàn thành',
      'Kể chuyện, đóng vai; nghe lấy ý chính',
      'Kể một trải nghiệm, quiz từ vựng'),
    (3, 'Giai đoạn 3 (11/1 – 28/1)', date '2027-01-11', date '2027-01-28', 4, 'offline',
      'Chủ đề trong sách, môi trường, công nghệ',
      'Tương lai, so sánh, động từ khuyết thiếu, câu điều kiện loại 1 và 2',
      'Nêu ý kiến, thảo luận; đọc hiểu, viết đoạn ngắn; làm quen đề AEAS',
      'Test giữa khóa: Từ vựng và ngữ pháp giai đoạn 1–3; Đọc một bài ngắn, trả lời câu hỏi; Nghe một đoạn hội thoại; Viết đoạn 80–100 từ; Nói 2–3 phút, nêu ý kiến'),
    (4, 'Giai đoạn 4 (Tết · 29/1 – 14/2)', date '2027-01-29', date '2027-02-14', 4, 'online',
      'Ôn từ cũ, thêm từ về lễ Tết',
      'Ôn các điểm còn yếu',
      'Trò chuyện, kể về Tết; bài đọc, nghe ngắn',
      'Quiz ôn tập: Từ vựng giai đoạn 1–3 và từ về Tết; Các thì đã học, câu điều kiện, so sánh; Lỗi sai trong test giữa khóa; Kể về kỳ nghỉ Tết'),
    (5, 'Giai đoạn 5 (15/2 – 1/3)', date '2027-02-15', date '2027-03-01', 4, 'offline',
      'Bạn bè, mạng xã hội, từ vựng trường lớp',
      'Câu ghép, câu phức, mệnh đề quan hệ',
      'Thuyết trình ngắn, đồng ý/phản đối, luyện dạng AEAS',
      'Test cuối khóa: Từ vựng và ngữ pháp toàn khóa; Đọc, nghe theo dạng AEAS; Viết đoạn 120–150 từ; Thuyết trình 3 phút và hỏi đáp; So sánh với test đầu vào')
) as v(phase_number, name, start_date, end_date, sessions_per_week, delivery_mode, expected_vocab, expected_grammar, expected_skills, expected_assessment)
where ph.plan_id = p.id
  and ph.phase_number = v.phase_number
  and sub.code = 'ESL';

update public.plan_phases ph
set
  name = v.name,
  start_date = v.start_date,
  end_date = v.end_date,
  sessions_per_week = v.sessions_per_week,
  delivery_mode = v.delivery_mode,
  expected_vocab = v.expected_vocab,
  expected_grammar = v.expected_grammar,
  expected_skills = v.expected_skills,
  expected_assessment = v.expected_assessment
from public.plans p
join public.subjects sub on sub.id = p.subject_id
cross join (
  values
    (1, 'Giai đoạn 1 (12/12 – 27/12)', date '2026-12-12', date '2026-12-27', 4, 'offline',
      'Làm quen từ vựng AEAS cơ bản (đồng nghĩa/ngữ cảnh)',
      'Cấu trúc câu đơn và thì hiện tại/quá khứ trong bài đọc',
      'Đánh giá đầu vào Đọc & Nghe dạng AEAS (20p/buổi nếu nền yếu)',
      'Test đầu vào dạng AEAS (Đọc 1–2 bài, Nghe 1–2 đoạn)'),
    (2, 'Giai đoạn 2 (28/12 – 10/1)', date '2026-12-28', date '2027-01-10', 4, 'offline',
      'Từ vựng chủ đề sinh hoạt, du lịch, sức khỏe',
      'Nhận diện lỗi câu và liên từ cơ bản',
      'Nghe lấy ý chính, đọc skimming/scanning theo từng dạng',
      'Quiz từ vựng AEAS + mini drill Đọc/Nghe'),
    (3, 'Giai đoạn 3 (11/1 – 28/1)', date '2027-01-11', date '2027-01-28', 4, 'offline',
      'Từ vựng sách trường, môi trường, công nghệ',
      'So sánh, động từ khuyết thiếu, câu điều kiện trong bài đọc viết',
      'Làm quen đầy đủ dạng đề AEAS, viết đoạn 80–100 từ',
      'Test giữa khóa: Đọc bài ngắn, Nghe hội thoại, Viết 80–100 từ, Nói 2–3 phút'),
    (4, 'Giai đoạn 4 (Tết · 29/1 – 14/2)', date '2027-01-29', date '2027-02-14', 4, 'online',
      'Ôn từ vựng GĐ 1–3 và từ lỗi hay sai',
      'Sửa lỗi lặp từ test giữa khóa',
      'Luyện online bài đọc & nghe ngắn giữ nhịp',
      'Quiz ôn tập lỗi sai giữa khóa'),
    (5, 'Giai đoạn 5 (15/2 – 1/3)', date '2027-02-15', date '2027-03-01', 4, 'offline',
      'Từ vựng học thuật & trường lớp nâng cao',
      'Câu ghép, câu phức, mệnh đề quan hệ',
      'Luyện dạng AEAS chuẩn thời gian; viết đoạn 120–150 từ',
      'Test cuối khóa theo dạng AEAS + so sánh với đầu vào')
) as v(phase_number, name, start_date, end_date, sessions_per_week, delivery_mode, expected_vocab, expected_grammar, expected_skills, expected_assessment)
where ph.plan_id = p.id
  and ph.phase_number = v.phase_number
  and sub.code = 'AEAS';
