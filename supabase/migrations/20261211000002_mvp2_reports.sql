-- MVP-2 Schema: Parent A4 Reports (every 2 weeks) & Session Zalo Summary

-- 1. Add zalo_summary column on sessions
alter table public.sessions
  add column if not exists zalo_summary text;

-- 2. Create reports table
create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  phase_number int not null check (phase_number >= 1),
  period_label text not null,
  include_subject_codes text[] not null default array['ESL','AEAS'],
  status text not null default 'draft' check (status in ('draft', 'finalized')),
  content jsonb not null default '{}'::jsonb,
  zalo_summary text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (student_id, phase_number)
);

-- Indexes on owner_id & (student_id, phase_number)
create index if not exists idx_reports_owner_id on public.reports (owner_id);
create index if not exists idx_reports_student_phase on public.reports (student_id, phase_number desc);

-- updated_at trigger
do $$
begin
  if not exists (
    select 1 from pg_trigger where tgname = 'trg_reports_updated_at'
  ) then
    create trigger trg_reports_updated_at
    before update on public.reports
    for each row execute function public.set_updated_at();
  end if;
end $$;

-- Enable RLS
alter table public.reports enable row level security;

-- Explicit single-owner RLS policies
do $$
begin
  if not exists (
    select 1 from pg_policies where schemaname = 'public' and tablename = 'reports' and policyname = 'reports_select_owner'
  ) then
    create policy reports_select_owner on public.reports
      for select to authenticated
      using (
        owner_id = (select auth.uid())
        and exists (select 1 from public.owner_profile op where op.id = true and op.user_id = (select auth.uid()))
      );
  end if;

  if not exists (
    select 1 from pg_policies where schemaname = 'public' and tablename = 'reports' and policyname = 'reports_insert_owner'
  ) then
    create policy reports_insert_owner on public.reports
      for insert to authenticated
      with check (
        owner_id = (select auth.uid())
        and exists (select 1 from public.owner_profile op where op.id = true and op.user_id = (select auth.uid()))
      );
  end if;

  if not exists (
    select 1 from pg_policies where schemaname = 'public' and tablename = 'reports' and policyname = 'reports_update_owner'
  ) then
    create policy reports_update_owner on public.reports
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
    select 1 from pg_policies where schemaname = 'public' and tablename = 'reports' and policyname = 'reports_delete_owner'
  ) then
    create policy reports_delete_owner on public.reports
      for delete to authenticated
      using (
        owner_id = (select auth.uid())
        and exists (select 1 from public.owner_profile op where op.id = true and op.user_id = (select auth.uid()))
      );
  end if;
end $$;
