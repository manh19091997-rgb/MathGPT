-- =============================================================
-- MathGPT – Migration 0008 (Giai đoạn 11): Tài liệu tham khảo
-- để AI "tự học" trước khi hướng dẫn học sinh.
--
-- Cách chạy: Supabase Dashboard → SQL Editor → dán toàn bộ file → Run.
-- (Chạy SAU migration 0001–0007.)
--
-- Nội dung: danh sách tài liệu (đã trích xuất văn bản) của từng
-- bài tập — máy chủ nạp vào lời nhắc cho AI khi nhận xét/chat.
-- Giáo viên quản lý trong trang tạo/sửa bài tập.
-- =============================================================

alter table public.assignments
  add column if not exists reference_materials jsonb not null default '[]'::jsonb;

comment on column public.assignments.reference_materials is
  'Tài liệu tham khảo của giáo viên (JSON: [{filename, text}]) — AI căn cứ khi hướng dẫn học sinh.';

grant usage on schema public to anon, authenticated, service_role;
grant all on all tables in schema public
  to anon, authenticated, service_role;
grant all on all sequences in schema public
  to anon, authenticated, service_role;
