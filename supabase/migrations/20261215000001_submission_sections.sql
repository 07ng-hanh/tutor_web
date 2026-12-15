-- Mở rộng bảng submissions để tách 1 bài làm scan (PDF/ảnh) thành 3 phần:
-- Từ vựng (vocabulary), Ngữ pháp (grammar), Writing (writing) kèm OCR text, phân tích AI và nhận xét chỉnh sửa được.

alter table public.submissions
  add column if not exists parent_submission_id uuid references public.submissions(id) on delete cascade,
  add column if not exists section_kind text check (
    section_kind is null or section_kind in ('vocabulary', 'grammar', 'writing', 'original')
  ),
  add column if not exists ocr_text text,
  add column if not exists ai_analysis jsonb,
  add column if not exists teacher_feedback text,
  add column if not exists page_numbers integer[];

create index if not exists idx_submissions_parent_id on public.submissions (parent_submission_id);
create index if not exists idx_submissions_section_kind on public.submissions (session_id, section_kind);
