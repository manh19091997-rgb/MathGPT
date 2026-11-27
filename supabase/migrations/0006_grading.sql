-- =============================================================
-- MathGPT – Migration 0006 (Giai đoạn 6): Điểm đánh giá chính thức.
--
-- Cách chạy: Supabase Dashboard → SQL Editor → dán toàn bộ file → Run.
-- (Chạy SAU migration 0001–0005.)
--
-- Nguyên tắc (Phần IX – đặc tả): điểm CHÍNH THỨC do giáo viên
-- xác nhận/điều chỉnh — AI chỉ đưa nhận xét đề xuất, không tự
-- quyết định điểm số cuối cùng.
-- =============================================================

alter table public.submissions
  add column if not exists score numeric(6, 2)
    check (score is null or (score >= 0 and score <= 1000)),
  add column if not exists graded_at timestamptz,
  add column if not exists grading_note text not null default '';

comment on column public.submissions.score is
  'Điểm chính thức do giáo viên xác nhận — không phải do AI tự chấm.';
comment on column public.submissions.grading_note is
  'Nhận xét của giáo viên khi chấm bài.';

grant usage on schema public to anon, authenticated, service_role;
grant all on all tables in schema public
  to anon, authenticated, service_role;
grant all on all sequences in schema public
  to anon, authenticated, service_role;
