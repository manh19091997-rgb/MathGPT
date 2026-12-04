-- =============================================================
-- MathGPT — Migration 0013: lưu bài làm lúc gia sư phản hồi.
--
-- Cách chạy: node scripts/run-migration.mjs supabase/migrations/0013_tutor_feedback_answer_snapshot.sql
-- Chạy SAU migration 0012. Idempotent — chạy lại được.
--
-- Thay đổi:
--   * tutor_feedback.answer_snapshot — bài làm của học sinh tại lúc chấm/chat,
--     dùng để lấy case thật cho bộ eval.
-- =============================================================

alter table public.tutor_feedback
  add column if not exists answer_snapshot text;
