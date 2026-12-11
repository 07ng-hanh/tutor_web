-- Phase 2 Schema: Session 120m Agenda & Schedule Time, Homework Assignments, Exam Bank & Usages, FSRS Vocab Cards

-- 1. Extend sessions with optional HH:MM start_time and 120-min agenda_state
alter table public.sessions
  add column if not exists start_time text;

alter table public.sessions
  add column if not exists agenda_state jsonb not null default '{}'::jsonb;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'sessions_start_time_format_chk'
  ) then
    alter table public.sessions
      add constraint sessions_start_time_format_chk
      check (start_time is null or start_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$');
  end if;
end $$;

create index if not exists idx_sessions_owner_date_time
  on public.sessions (owner_id, session_date, start_time);

-- 2. Assignments (Homework tracker)
create table if not exists public.assignments (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  subject_id uuid references public.subjects(id) on delete set null,
  session_id uuid references public.sessions(id) on delete set null,
  title text not null,
  description text,
  assigned_date date not null default current_date,
  due_date date,
  status text not null default 'assigned' check (status in ('assigned', 'submitted', 'graded', 'missed')),
  submitted_at timestamptz,
  score numeric(5,2),
  max_score numeric(5,2),
  feedback_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_assignments_owner_id on public.assignments (owner_id);
create index if not exists idx_assignments_student_id on public.assignments (student_id);
create index if not exists idx_assignments_subject_id on public.assignments (subject_id);
create index if not exists idx_assignments_session_id on public.assignments (session_id);
create index if not exists idx_assignments_student_status_due on public.assignments (student_id, status, due_date);

-- 3. Exams (Internal copyright-protected exam bank, no audio transcription)
create table if not exists public.exams (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  file_type text not null check (file_type in ('pdf', 'image', 'audio')),
  storage_path text not null,
  file_name text not null,
  mime_type text not null,
  file_size_bytes bigint not null check (file_size_bytes > 0),
  exam_type text not null default 'AEAS',
  skill text not null default 'Mixed',
  question_type text,
  topic text,
  cefr_level text,
  duration_minutes int check (duration_minutes is null or duration_minutes > 0),
  has_answer_key boolean not null default false,
  notes text,
  ai_suggested_labels jsonb,
  label_status text not null default 'approved' check (label_status in ('draft', 'approved')),
  search_vector tsvector generated always as (
    to_tsvector(
      'simple',
      coalesce(title, '') || ' ' ||
      coalesce(exam_type, '') || ' ' ||
      coalesce(skill, '') || ' ' ||
      coalesce(question_type, '') || ' ' ||
      coalesce(topic, '') || ' ' ||
      coalesce(cefr_level, '') || ' ' ||
      coalesce(notes, '')
    )
  ) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_exams_owner_id on public.exams (owner_id);
create index if not exists idx_exams_owner_created on public.exams (owner_id, created_at desc);
create index if not exists idx_exams_search_vector on public.exams using gin (search_vector);

-- 4. Exam usages (tracks which exam was assigned/used for which student & session)
create table if not exists public.exam_usages (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  exam_id uuid not null references public.exams(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  session_id uuid references public.sessions(id) on delete set null,
  subject_id uuid references public.subjects(id) on delete set null,
  assigned_date date not null default current_date,
  status text not null default 'assigned' check (status in ('assigned', 'completed')),
  score_correct int check (score_correct is null or score_correct >= 0),
  score_total int check (score_total is null or score_total > 0),
  duration_minutes int check (duration_minutes is null or duration_minutes > 0),
  result_note text,
  synced_note_id uuid references public.notes(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_exam_usages_owner_id on public.exam_usages (owner_id);
create index if not exists idx_exam_usages_exam_id on public.exam_usages (exam_id);
create index if not exists idx_exam_usages_student_id on public.exam_usages (student_id);
create index if not exists idx_exam_usages_session_id on public.exam_usages (session_id);
create index if not exists idx_exam_usages_subject_id on public.exam_usages (subject_id);
create index if not exists idx_exam_usages_synced_note_id on public.exam_usages (synced_note_id);

-- 5. Spaced Repetition Vocabulary Cards (ts-fsrs state)
create table if not exists public.vocab_cards (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  subject_id uuid references public.subjects(id) on delete set null,
  session_id uuid references public.sessions(id) on delete set null,
  word text not null,
  meaning_vi text not null,
  part_of_speech text,
  example_sentence text,
  topic text,
  cefr_level text,
  fsrs_due timestamptz not null default now(),
  fsrs_stability double precision not null default 0,
  fsrs_difficulty double precision not null default 0,
  fsrs_elapsed_days int not null default 0,
  fsrs_scheduled_days int not null default 0,
  fsrs_learning_steps int not null default 0,
  fsrs_reps int not null default 0,
  fsrs_lapses int not null default 0,
  fsrs_state smallint not null default 0,
  fsrs_last_review timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists idx_vocab_cards_student_word_unique
  on public.vocab_cards (student_id, lower(word));
create index if not exists idx_vocab_cards_owner_id on public.vocab_cards (owner_id);
create index if not exists idx_vocab_cards_student_id on public.vocab_cards (student_id);
create index if not exists idx_vocab_cards_subject_id on public.vocab_cards (subject_id);
create index if not exists idx_vocab_cards_session_id on public.vocab_cards (session_id);
create index if not exists idx_vocab_cards_student_due on public.vocab_cards (student_id, fsrs_due);

-- 6. updated_at triggers + Strict single-owner RLS policies
do $$
declare
  tbl text;
  trig_name text;
begin
  foreach tbl in array array['assignments', 'exams', 'exam_usages', 'vocab_cards']
  loop
    trig_name := 'trg_' || tbl || '_updated_at';
    if not exists (select 1 from pg_trigger where tgname = trig_name) then
      execute format(
        'create trigger %I before update on public.%I for each row execute function public.set_updated_at()',
        trig_name,
        tbl
      );
    end if;

    execute format('alter table public.%I enable row level security', tbl);

    if not exists (
      select 1 from pg_policies where schemaname = 'public' and tablename = tbl and policyname = tbl || '_select_owner'
    ) then
      execute format(
        'create policy %I_select_owner on public.%I for select to authenticated using (
          owner_id = (select auth.uid())
          and exists (select 1 from public.owner_profile op where op.id = true and op.user_id = (select auth.uid()))
        )',
        tbl,
        tbl
      );
    end if;

    if not exists (
      select 1 from pg_policies where schemaname = 'public' and tablename = tbl and policyname = tbl || '_insert_owner'
    ) then
      execute format(
        'create policy %I_insert_owner on public.%I for insert to authenticated with check (
          owner_id = (select auth.uid())
          and exists (select 1 from public.owner_profile op where op.id = true and op.user_id = (select auth.uid()))
        )',
        tbl,
        tbl
      );
    end if;

    if not exists (
      select 1 from pg_policies where schemaname = 'public' and tablename = tbl and policyname = tbl || '_update_owner'
    ) then
      execute format(
        'create policy %I_update_owner on public.%I for update to authenticated using (
          owner_id = (select auth.uid())
          and exists (select 1 from public.owner_profile op where op.id = true and op.user_id = (select auth.uid()))
        ) with check (
          owner_id = (select auth.uid())
          and exists (select 1 from public.owner_profile op where op.id = true and op.user_id = (select auth.uid()))
        )',
        tbl,
        tbl
      );
    end if;

    if not exists (
      select 1 from pg_policies where schemaname = 'public' and tablename = tbl and policyname = tbl || '_delete_owner'
    ) then
      execute format(
        'create policy %I_delete_owner on public.%I for delete to authenticated using (
          owner_id = (select auth.uid())
          and exists (select 1 from public.owner_profile op where op.id = true and op.user_id = (select auth.uid()))
        )',
        tbl,
        tbl
      );
    end if;
  end loop;
end $$;
