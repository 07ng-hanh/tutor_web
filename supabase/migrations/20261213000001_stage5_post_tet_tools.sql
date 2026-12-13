-- Stage 5 (Sau Tết — P2/P3):
-- Ngân hàng lỗi lặp (error_items), trích từ vựng từ sách trường kèm CEFR (textbook_vocab_batches),
-- và theo dõi đếm buổi & học phí (students.tuition_rate_vnd, tuition_payments).
-- Migration idempotent khớp 100% schema đã triển khai trên Supabase.

alter table public.students
  add column if not exists tuition_rate_vnd integer not null default 0,
  add column if not exists tuition_billing_note text;

create table if not exists public.error_items (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  student_id uuid not null references public.students (id) on delete cascade,
  subject_id uuid references public.subjects (id) on delete set null,
  session_id uuid references public.sessions (id) on delete set null,
  assessment_id uuid references public.assessments (id) on delete set null,
  category text not null check (
    category in ('grammar', 'vocab', 'pronunciation', 'writing', 'aeas', 'fluency')
  ),
  error_pattern text not null,
  student_quote text,
  correction text,
  occurrence_count integer not null default 1 check (occurrence_count >= 1),
  status text not null default 'active' check (
    status in ('active', 'improving', 'resolved')
  ),
  last_seen_date date not null default current_date,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists idx_error_items_student_cat_pattern_unique
  on public.error_items (student_id, category, lower(error_pattern));
create index if not exists idx_error_items_owner_id on public.error_items (owner_id);
create index if not exists idx_error_items_student_id on public.error_items (student_id);
create index if not exists idx_error_items_subject_id on public.error_items (subject_id);
create index if not exists idx_error_items_session_id on public.error_items (session_id);
create index if not exists idx_error_items_assessment_id on public.error_items (assessment_id);
create index if not exists idx_error_items_student_status on public.error_items (student_id, status);

alter table public.error_items enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies where schemaname = 'public' and tablename = 'error_items' and policyname = 'error_items_select_owner'
  ) then
    create policy error_items_select_owner on public.error_items for select to authenticated using (owner_id = (select auth.uid()));
  end if;
  if not exists (
    select 1 from pg_policies where schemaname = 'public' and tablename = 'error_items' and policyname = 'error_items_insert_owner'
  ) then
    create policy error_items_insert_owner on public.error_items for insert to authenticated with check (owner_id = (select auth.uid()));
  end if;
  if not exists (
    select 1 from pg_policies where schemaname = 'public' and tablename = 'error_items' and policyname = 'error_items_update_owner'
  ) then
    create policy error_items_update_owner on public.error_items for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
  end if;
  if not exists (
    select 1 from pg_policies where schemaname = 'public' and tablename = 'error_items' and policyname = 'error_items_delete_owner'
  ) then
    create policy error_items_delete_owner on public.error_items for delete to authenticated using (owner_id = (select auth.uid()));
  end if;
end $$;

create table if not exists public.textbook_vocab_batches (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  student_id uuid not null references public.students (id) on delete cascade,
  subject_id uuid references public.subjects (id) on delete set null,
  source_title text not null,
  raw_excerpt text,
  storage_path text,
  status text not null default 'draft' check (status in ('draft', 'approved')),
  items jsonb not null default '[]'::jsonb,
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_textbook_vocab_batches_owner_id on public.textbook_vocab_batches (owner_id);
create index if not exists idx_textbook_vocab_batches_student_id on public.textbook_vocab_batches (student_id);
create index if not exists idx_textbook_vocab_batches_subject_id on public.textbook_vocab_batches (subject_id);

alter table public.textbook_vocab_batches enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies where schemaname = 'public' and tablename = 'textbook_vocab_batches' and policyname = 'textbook_vocab_batches_select_owner'
  ) then
    create policy textbook_vocab_batches_select_owner on public.textbook_vocab_batches for select to authenticated using (owner_id = (select auth.uid()));
  end if;
  if not exists (
    select 1 from pg_policies where schemaname = 'public' and tablename = 'textbook_vocab_batches' and policyname = 'textbook_vocab_batches_insert_owner'
  ) then
    create policy textbook_vocab_batches_insert_owner on public.textbook_vocab_batches for insert to authenticated with check (owner_id = (select auth.uid()));
  end if;
  if not exists (
    select 1 from pg_policies where schemaname = 'public' and tablename = 'textbook_vocab_batches' and policyname = 'textbook_vocab_batches_update_owner'
  ) then
    create policy textbook_vocab_batches_update_owner on public.textbook_vocab_batches for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
  end if;
  if not exists (
    select 1 from pg_policies where schemaname = 'public' and tablename = 'textbook_vocab_batches' and policyname = 'textbook_vocab_batches_delete_owner'
  ) then
    create policy textbook_vocab_batches_delete_owner on public.textbook_vocab_batches for delete to authenticated using (owner_id = (select auth.uid()));
  end if;
end $$;

create table if not exists public.tuition_payments (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  student_id uuid not null references public.students (id) on delete cascade,
  period_label text not null,
  sessions_count integer not null default 0 check (sessions_count >= 0),
  amount_vnd integer not null default 0 check (amount_vnd >= 0),
  status text not null default 'paid' check (status in ('unpaid', 'partial', 'paid')),
  paid_date date,
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_tuition_payments_owner_id on public.tuition_payments (owner_id);
create index if not exists idx_tuition_payments_student_id on public.tuition_payments (student_id);

alter table public.tuition_payments enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies where schemaname = 'public' and tablename = 'tuition_payments' and policyname = 'tuition_payments_select_owner'
  ) then
    create policy tuition_payments_select_owner on public.tuition_payments for select to authenticated using (owner_id = (select auth.uid()));
  end if;
  if not exists (
    select 1 from pg_policies where schemaname = 'public' and tablename = 'tuition_payments' and policyname = 'tuition_payments_insert_owner'
  ) then
    create policy tuition_payments_insert_owner on public.tuition_payments for insert to authenticated with check (owner_id = (select auth.uid()));
  end if;
  if not exists (
    select 1 from pg_policies where schemaname = 'public' and tablename = 'tuition_payments' and policyname = 'tuition_payments_update_owner'
  ) then
    create policy tuition_payments_update_owner on public.tuition_payments for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
  end if;
  if not exists (
    select 1 from pg_policies where schemaname = 'public' and tablename = 'tuition_payments' and policyname = 'tuition_payments_delete_owner'
  ) then
    create policy tuition_payments_delete_owner on public.tuition_payments for delete to authenticated using (owner_id = (select auth.uid()));
  end if;
end $$;
