-- =============================================================
-- MathGPT — Migration 0012: lưu error_line + ai_used của phản hồi gia sư.
--
-- Cách chạy: node scripts/run-migration.mjs supabase/migrations/0012_tutor_feedback_error_line.sql
-- (hoặc Supabase Dashboard → SQL Editor → dán toàn bộ file → Run.)
-- Chạy SAU migration 0011. Idempotent — chạy lại được.
--
-- Thay đổi:
--   * tutor_feedback.error_line — số dòng lỗi (1-based) để tô đỏ sau khi reload
--   * tutor_feedback.ai_used    — phản hồi do AI sinh hay chỉ kiểm chứng toán học
-- =============================================================

alter table public.tutor_feedback
  add column if not exists error_line smallint check (error_line >= 1),
  add column if not exists ai_used boolean not null default true;
