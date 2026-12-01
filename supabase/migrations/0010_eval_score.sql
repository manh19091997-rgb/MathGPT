-- =============================================================
-- MathGPT – Migration 0010: Điểm AI đề xuất theo thang 10 (bỏ 4 tiêu chí).
--
-- Cách chạy: node scripts/run-migration.mjs supabase/migrations/0010_eval_score.sql
-- (hoặc Supabase Dashboard → SQL Editor → dán toàn bộ file → Run.)
--
-- Backfill điểm cũ = tổng 4 tiêu chí /12 *10, làm tròn 0,5 (giống toTen cũ).
-- Điểm CHÍNH THỨC vẫn do giáo viên chấm (migration 0006).
-- =============================================================

alter table public.submission_evals
  add column if not exists score numeric(3,1)
    check (score >= 0 and score <= 10);

update public.submission_evals
set score = round(((identify + plan + calculate + explain) * 10.0 / 12) * 2) / 2
where score is null;

alter table public.submission_evals
  drop column if exists identify,
  drop column if exists plan,
  drop column if exists calculate,
  drop column if exists explain;

comment on table public.submission_evals is
  'Điểm AI đề xuất thang 0–10 — KHÔNG phải điểm chính thức. Giáo viên chấm theo 0006.';
