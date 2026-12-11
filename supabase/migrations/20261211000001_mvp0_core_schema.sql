-- MVP-0 Core Schema: Multi-student, Multi-subject, Single-owner RLS + Private Storage
-- Strict compliance: no SECURITY DEFINER, no auth.role(), indexed FKs & owner_id

-- 1. Trigger helper for updated_at (SECURITY INVOKER, empty search_path)
create or replace function public.set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 2. Single-owner singleton lock table
create table if not exists public.owner_profile (
  id boolean primary key default true check (id = true),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  email text not null,
  created_at timestamptz not null default now()
);

-- 3. Subject templates (configurable assessment parameters + default 2-week phases)
create table if not exists public.subject_templates (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  code text not null,
  name text not null,
  description text,
  parameters jsonb not null default '[]'::jsonb,
  default_phases jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_id, code)
);

-- 4. Students
create table if not exists public.students (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  student_code text not null,
  full_name text not null,
  target_level text,
  start_date date not null,
  end_date date,
  notes text,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_id, student_code)
);

-- 5. Subjects per student
create table if not exists public.subjects (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  template_id uuid references public.subject_templates(id) on delete set null,
  code text not null,
  name text not null,
  custom_parameters jsonb not null default '[]'::jsonb,
  current_phase_index int not null default 1 check (current_phase_index >= 1),
  status text not null default 'active' check (status in ('active', 'paused', 'completed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (student_id, code)
);

-- 6. Learning plans (one plan per student+subject)
create table if not exists public.plans (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  subject_id uuid not null unique references public.subjects(id) on delete cascade,
  title text not null,
  start_date date not null,
  end_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 7. Two-week plan phases
create table if not exists public.plan_phases (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  plan_id uuid not null references public.plans(id) on delete cascade,
  phase_number int not null check (phase_number >= 1),
  name text not null,
  start_date date not null,
  end_date date not null,
  sessions_per_week int not null default 2 check (sessions_per_week >= 1),
  delivery_mode text not null default 'offline' check (delivery_mode in ('offline', 'online', 'hybrid')),
  expected_vocab text,
  expected_grammar text,
  expected_skills text,
  expected_assessment text,
  expected_metrics jsonb not null default '{}'::jsonb,
  status text not null default 'on_track' check (status in ('on_track', 'delayed', 'completed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (plan_id, phase_number)
);

-- 8. Tutoring sessions (can span 1 or more subjects for the same student)
create table if not exists public.sessions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  session_number int not null default 1 check (session_number >= 1),
  session_type text not null default 'regular' check (session_type in ('intake', 'regular', 'review')),
  session_date date not null default current_date,
  phase_number int,
  week_number int,
  duration_minutes int not null default 120 check (duration_minutes > 0),
  delivery_mode text not null default 'offline' check (delivery_mode in ('offline', 'online')),
  meeting_url text,
  status text not null default 'completed' check (status in ('scheduled', 'in_progress', 'completed', 'cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 9. Junction between sessions and subjects
create table if not exists public.session_subjects (
  session_id uuid not null references public.sessions(id) on delete cascade,
  subject_id uuid not null references public.subjects(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (session_id, subject_id)
);

-- 10. Raw tutor notes (text-only, no audio recording/transcription)
create table if not exists public.notes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  session_id uuid not null references public.sessions(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  subject_id uuid references public.subjects(id) on delete set null,
  category text not null default 'general' check (
    category in ('general', 'listening', 'speaking', 'reading', 'writing', 'vocab', 'grammar', 'aeas', 'homework')
  ),
  content text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 11. Student work submissions (images, PDFs, pasted text, manual audio files)
create table if not exists public.submissions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  session_id uuid not null references public.sessions(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  subject_id uuid references public.subjects(id) on delete set null,
  title text not null,
  submission_type text not null check (submission_type in ('image', 'pdf', 'text', 'audio')),
  text_content text,
  storage_path text,
  file_name text,
  mime_type text,
  file_size_bytes bigint,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 12. Assessments (draft vs approved; Buổi 1 intake saved as manual approved)
create table if not exists public.assessments (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  session_id uuid not null references public.sessions(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  subject_id uuid not null references public.subjects(id) on delete cascade,
  is_intake boolean not null default false,
  status text not null default 'draft' check (status in ('draft', 'approved')),
  source text not null default 'manual' check (source in ('manual', 'ai_draft')),
  metrics jsonb not null default '{}'::jsonb,
  evidence jsonb not null default '{}'::jsonb,
  summary text,
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (session_id, subject_id)
);

-- Indexes on all FKs & owner_id columns
create index if not exists idx_subject_templates_owner_id on public.subject_templates (owner_id);
create index if not exists idx_students_owner_id on public.students (owner_id);
create index if not exists idx_subjects_owner_id on public.subjects (owner_id);
create index if not exists idx_subjects_student_id on public.subjects (student_id);
create index if not exists idx_subjects_template_id on public.subjects (template_id);
create index if not exists idx_plans_owner_id on public.plans (owner_id);
create index if not exists idx_plan_phases_owner_id on public.plan_phases (owner_id);
create index if not exists idx_plan_phases_plan_id on public.plan_phases (plan_id);
create index if not exists idx_sessions_owner_id on public.sessions (owner_id);
create index if not exists idx_sessions_student_date on public.sessions (student_id, session_date desc);
create index if not exists idx_session_subjects_owner_id on public.session_subjects (owner_id);
create index if not exists idx_session_subjects_subject_id on public.session_subjects (subject_id);
create index if not exists idx_notes_owner_id on public.notes (owner_id);
create index if not exists idx_notes_session_id on public.notes (session_id);
create index if not exists idx_notes_student_id on public.notes (student_id);
create index if not exists idx_notes_subject_id on public.notes (subject_id);
create index if not exists idx_submissions_owner_id on public.submissions (owner_id);
create index if not exists idx_submissions_session_id on public.submissions (session_id);
create index if not exists idx_submissions_student_id on public.submissions (student_id);
create index if not exists idx_submissions_subject_id on public.submissions (subject_id);
create index if not exists idx_assessments_owner_id on public.assessments (owner_id);
create index if not exists idx_assessments_student_id on public.assessments (student_id);
create index if not exists idx_assessments_subject_status on public.assessments (subject_id, status);

-- updated_at triggers
drop trigger if exists trg_subject_templates_updated_at on public.subject_templates;
create trigger trg_subject_templates_updated_at before update on public.subject_templates
for each row execute function public.set_updated_at();

drop trigger if exists trg_students_updated_at on public.students;
create trigger trg_students_updated_at before update on public.students
for each row execute function public.set_updated_at();

drop trigger if exists trg_subjects_updated_at on public.subjects;
create trigger trg_subjects_updated_at before update on public.subjects
for each row execute function public.set_updated_at();

drop trigger if exists trg_plans_updated_at on public.plans;
create trigger trg_plans_updated_at before update on public.plans
for each row execute function public.set_updated_at();

drop trigger if exists trg_plan_phases_updated_at on public.plan_phases;
create trigger trg_plan_phases_updated_at before update on public.plan_phases
for each row execute function public.set_updated_at();

drop trigger if exists trg_sessions_updated_at on public.sessions;
create trigger trg_sessions_updated_at before update on public.sessions
for each row execute function public.set_updated_at();

drop trigger if exists trg_notes_updated_at on public.notes;
create trigger trg_notes_updated_at before update on public.notes
for each row execute function public.set_updated_at();

drop trigger if exists trg_submissions_updated_at on public.submissions;
create trigger trg_submissions_updated_at before update on public.submissions
for each row execute function public.set_updated_at();

drop trigger if exists trg_assessments_updated_at on public.assessments;
create trigger trg_assessments_updated_at before update on public.assessments
for each row execute function public.set_updated_at();

-- Enable RLS on ALL tables
alter table public.owner_profile enable row level security;
alter table public.subject_templates enable row level security;
alter table public.students enable row level security;
alter table public.subjects enable row level security;
alter table public.plans enable row level security;
alter table public.plan_phases enable row level security;
alter table public.sessions enable row level security;
alter table public.session_subjects enable row level security;
alter table public.notes enable row level security;
alter table public.submissions enable row level security;
alter table public.assessments enable row level security;

-- owner_profile policies (single user lock)
drop policy if exists owner_profile_select on public.owner_profile;
create policy owner_profile_select on public.owner_profile
  for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists owner_profile_insert on public.owner_profile;
create policy owner_profile_insert on public.owner_profile
  for insert to authenticated
  with check (id = true and user_id = (select auth.uid()));

-- Explicit single-owner policies for all domain tables
do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'subject_templates',
    'students',
    'subjects',
    'plans',
    'plan_phases',
    'sessions',
    'session_subjects',
    'notes',
    'submissions',
    'assessments'
  ]
  loop
    execute format('drop policy if exists %I_select_owner on public.%I', tbl, tbl);
    execute format(
      'create policy %I_select_owner on public.%I for select to authenticated using (
        owner_id = (select auth.uid())
        and exists (select 1 from public.owner_profile op where op.id = true and op.user_id = (select auth.uid()))
      )',
      tbl, tbl
    );

    execute format('drop policy if exists %I_insert_owner on public.%I', tbl, tbl);
    execute format(
      'create policy %I_insert_owner on public.%I for insert to authenticated with check (
        owner_id = (select auth.uid())
        and exists (select 1 from public.owner_profile op where op.id = true and op.user_id = (select auth.uid()))
      )',
      tbl, tbl
    );

    execute format('drop policy if exists %I_update_owner on public.%I', tbl, tbl);
    execute format(
      'create policy %I_update_owner on public.%I for update to authenticated using (
        owner_id = (select auth.uid())
        and exists (select 1 from public.owner_profile op where op.id = true and op.user_id = (select auth.uid()))
      ) with check (
        owner_id = (select auth.uid())
        and exists (select 1 from public.owner_profile op where op.id = true and op.user_id = (select auth.uid()))
      )',
      tbl, tbl
    );

    execute format('drop policy if exists %I_delete_owner on public.%I', tbl, tbl);
    execute format(
      'create policy %I_delete_owner on public.%I for delete to authenticated using (
        owner_id = (select auth.uid())
        and exists (select 1 from public.owner_profile op where op.id = true and op.user_id = (select auth.uid()))
      )',
      tbl, tbl
    );
  end loop;
end $$;

-- Private Storage Bucket: tutor-files (25 MB max per file)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'tutor-files',
  'tutor-files',
  false,
  26214400,
  array[
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/heic',
    'application/pdf',
    'text/plain',
    'audio/mpeg',
    'audio/mp4',
    'audio/wav',
    'audio/ogg'
  ]
)
on conflict (id) do nothing;

-- Storage RLS policies (folder prefix = {owner_id}/...)
drop policy if exists tutor_files_select_owner on storage.objects;
create policy tutor_files_select_owner on storage.objects
  for select to authenticated
  using (
    bucket_id = 'tutor-files'
    and (storage.foldername(name))[1] = ((select auth.uid())::text)
    and exists (select 1 from public.owner_profile op where op.id = true and op.user_id = (select auth.uid()))
  );

drop policy if exists tutor_files_insert_owner on storage.objects;
create policy tutor_files_insert_owner on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'tutor-files'
    and (storage.foldername(name))[1] = ((select auth.uid())::text)
    and exists (select 1 from public.owner_profile op where op.id = true and op.user_id = (select auth.uid()))
  );

drop policy if exists tutor_files_update_owner on storage.objects;
create policy tutor_files_update_owner on storage.objects
  for update to authenticated
  using (
    bucket_id = 'tutor-files'
    and (storage.foldername(name))[1] = ((select auth.uid())::text)
    and exists (select 1 from public.owner_profile op where op.id = true and op.user_id = (select auth.uid()))
  )
  with check (
    bucket_id = 'tutor-files'
    and (storage.foldername(name))[1] = ((select auth.uid())::text)
    and exists (select 1 from public.owner_profile op where op.id = true and op.user_id = (select auth.uid()))
  );

drop policy if exists tutor_files_delete_owner on storage.objects;
create policy tutor_files_delete_owner on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'tutor-files'
    and (storage.foldername(name))[1] = ((select auth.uid())::text)
    and exists (select 1 from public.owner_profile op where op.id = true and op.user_id = (select auth.uid()))
  );
