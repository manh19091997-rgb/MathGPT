-- =============================================================
-- MathGPT – Migration 0007 (Giai đoạn 8): Ảnh bài tập & ảnh lời giải.
--
-- Cách chạy: Supabase Dashboard → SQL Editor → dán toàn bộ file → Run.
-- (Chạy SAU migration 0001–0006.)
--
-- BẢO MẬT:
-- * Kho lưu trữ 'mathgpt-uploads' là RIÊNG TƯ (public = false):
--   trình duyệt không đọc trực tiếp được; mọi ảnh đều được phục vụ
--   qua API máy chủ có kiểm tra quyền.
-- * Ảnh đề bài: học sinh trong lớp được xem.
-- * Ảnh lời giải: CHỈ giáo viên chủ sở hữu được xem; học sinh chỉ
--   xem khi đạt điều kiện mở đáp án (giống lời giải văn bản).
-- =============================================================

-- Ảnh đính kèm cho từng câu hỏi.
alter table public.questions
  add column if not exists problem_image_path text,
  add column if not exists solution_image_path text;

comment on column public.questions.problem_image_path is
  'Đường dẫn ảnh đề bài trong kho lưu trữ (phục vụ qua API có kiểm tra quyền).';
comment on column public.questions.solution_image_path is
  'Đường dẫn ảnh lời giải — chỉ máy chủ và giáo viên được truy cập.';

-- Kho lưu trữ riêng tư cho ảnh.
insert into storage.buckets (id, name, public)
values ('mathgpt-uploads', 'mathgpt-uploads', false)
on conflict (id) do nothing;

-- Lớp bảo mật: không có policy cho storage.objects —
-- chỉ service role (máy chủ) thao tác được.
alter table storage.objects enable row level security;

grant usage on schema public to anon, authenticated, service_role;
grant all on all tables in schema public
  to anon, authenticated, service_role;
grant all on all sequences in schema public
  to anon, authenticated, service_role;
