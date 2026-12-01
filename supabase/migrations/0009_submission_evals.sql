-- =============================================================
-- MathGPT – Migration 0009: Điểm AI ĐỀ XUẤT theo 4 tiêu chí.
--
-- Cách chạy: Supabase Dashboard → SQL Editor → dán toàn bộ file → Run.
-- (Chạy SAU migration 0001–0008.)
--
-- Điểm CHÍNH THỨC vẫn do giáo viên chấm (migration 0006).
-- Bảng này chỉ lưu đề xuất AI (0–3 mỗi tiêu chí, thang 10 = tổng/3*10),
-- chạy NGẦM sau khi học sinh nộp bài; AI lỗi thì không có bản ghi.
-- =============================================================

create table if not exists public.submission_evals (
  submission_id uuid primary key
    references public.submissions (id) on delete cascade,
  identify smallint not null check (identify between 0 and 3),
  plan     smallint not null check (plan between 0 and 3),
  calculate smallint not null check (calculate between 0 and 3),
  explain  smallint not null check (explain between 0 and 3),
  final_correct boolean not null default false,
  errors jsonb not null default '[]'::jsonb,
  hint_count smallint not null default 0,
  ai_used boolean not null default true,
  created_at timestamptz not null default now()
);

comment on table public.submission_evals is
  'Điểm AI đề xuất 4 tiêu chí (mỗi tiêu chí 0–3) — KHÔNG phải điểm chính thức. Giáo viên chấm theo 0006.';

-- Chỉ máy chủ (service role) truy cập — giống submissions/work_steps.
alter table public.submission_evals enable row level security;

grant usage on schema public to anon, authenticated, service_role;
grant all on all tables in schema public
  to anon, authenticated, service_role;
grant all on all sequences in schema public
  to anon, authenticated, service_role;
