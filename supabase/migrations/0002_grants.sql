-- =============================================================
-- MathGPT – Migration 0002 (Giai đoạn 2): Cấp quyền thao tác bảng.
--
-- Lý do: các dự án Supabase mới không tự động cấp quyền cho các
-- vai trò anon / authenticated / service_role trên bảng do bạn tạo.
-- Lệnh này chỉ CẤP QUYỀN THAO TÁC — Row Level Security (đã bật
-- trong migration 0001, không có policy) vẫn chặn mọi truy cập
-- trực tiếp từ trình duyệt. Toàn bộ truy vấn đều đi qua máy chủ.
--
-- Cách chạy: Supabase Dashboard → SQL Editor → dán toàn bộ file → Run.
-- (Chạy SAU migration 0001.)
-- =============================================================

grant usage on schema public to anon, authenticated, service_role;

grant all on all tables in schema public
  to anon, authenticated, service_role;

grant all on all sequences in schema public
  to anon, authenticated, service_role;

-- Các bảng tạo trong tương lai cũng được cấp quyền tự động.
alter default privileges in schema public
  grant all on tables to anon, authenticated, service_role;

alter default privileges in schema public
  grant all on sequences to anon, authenticated, service_role;
