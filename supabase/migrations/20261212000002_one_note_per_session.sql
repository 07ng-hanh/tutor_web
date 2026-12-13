-- Mỗi buổi học chỉ có 1 ghi chú chung (ESL + AEAS dạy chung một buổi).
-- Lúc áp dụng trên DB live chỉ có 1 ghi chú, không có buổi nào trùng ghi chú.
-- Nếu chạy lại trên DB khác có ghi chú trùng, cần gộp thủ công trước khi tạo unique index.

update public.notes
set subject_id = null, category = 'general'
where subject_id is not null or category <> 'general';

create unique index if not exists notes_session_id_key on public.notes (session_id);
