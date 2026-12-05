-- =============================================================
-- MathGPT — Migration 0014: loại lỗi AI ghi nhận khi chấm bài nộp.
--
-- Cách chạy: node scripts/run-migration.mjs supabase/migrations/0014_submission_eval_error_kind.sql
-- Chạy SAU migration 0013. Idempotent — chạy lại được.
-- =============================================================

alter table public.submission_evals
  add column if not exists error_kind text
    check (error_kind in ('CONCEPT_ERROR', 'FORMULA_ERROR', 'METHOD_ERROR',
                          'ALGEBRA_ERROR', 'CALCULATION_ERROR', 'CONDITION_ERROR',
                          'PRESENTATION_ERROR', 'INCOMPLETE')),
  add column if not exists error_location text;
