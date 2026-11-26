-- =============================================================
-- MathGPT – Migration 0004 (Giai đoạn 4): Bài nộp, Lần làm câu hỏi,
-- Các bước giải.
--
-- Cách chạy: Supabase Dashboard → SQL Editor → dán toàn bộ file → Run.
-- (Chạy SAU migration 0001–0003.)
--
-- BẢO MẬT: work_steps và question_attempts là lời giải riêng của
-- học sinh — chỉ máy chủ được truy cập (RLS không có policy).
-- Học sinh chỉ thấy bài làm CỦA MÌNH qua kiểm tra member_id ở máy chủ.
-- =============================================================

-- ---------- 1. submissions: bài nộp của một học sinh cho một bài tập ----------
create table if not exists public.submissions (
  id uuid primary key default gen_random_uuid(),
  assignment_id uuid not null references public.assignments (id) on delete cascade,
  member_id uuid not null references public.class_members (id) on delete cascade,
  status text not null default 'in_progress'
    check (status in ('in_progress', 'submitted', 'graded')),
  attempt_number smallint not null default 1 check (attempt_number >= 1),
  submitted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.submissions is
  'Bài làm của học sinh; mỗi lần làm lại là một bản ghi attempt_number riêng.';

create index if not exists submissions_assignment_id_idx
  on public.submissions (assignment_id);
create index if not exists submissions_member_id_idx
  on public.submissions (member_id);

create unique index if not exists submissions_unique_attempt_idx
  on public.submissions (assignment_id, member_id, attempt_number);

-- ---------- 2. question_attempts: lần làm từng câu hỏi ----------
create table if not exists public.question_attempts (
  id uuid primary key default gen_random_uuid(),
  submission_id uuid not null references public.submissions (id) on delete cascade,
  question_id uuid not null references public.questions (id) on delete cascade,
  final_answer text not null default '',
  -- Trạng thái do AI phân loại (Phần VII.1) — điền từ Giai đoạn 5.
  status text not null default 'NOT_VERIFIED'
    check (status in ('CORRECT', 'PARTIALLY_CORRECT', 'INCORRECT',
                      'NEEDS_CLARIFICATION', 'NOT_VERIFIED')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (submission_id, question_id)
);

create index if not exists question_attempts_submission_id_idx
  on public.question_attempts (submission_id);

-- ---------- 3. work_steps: từng bước giải học sinh nhập ----------
create table if not exists public.work_steps (
  id uuid primary key default gen_random_uuid(),
  attempt_id uuid not null references public.question_attempts (id) on delete cascade,
  position integer not null check (position >= 1),
  content text not null check (char_length(content) between 1 and 8000),
  created_at timestamptz not null default now()
);

comment on table public.work_steps is
  'Lịch sử các bước giải học sinh nhập — dữ liệu riêng tư của học sinh.';

create index if not exists work_steps_attempt_id_idx
  on public.work_steps (attempt_id);

-- ---------- 4. Khóa RLS + cấp quyền thao tác ----------
alter table public.submissions enable row level security;
alter table public.question_attempts enable row level security;
alter table public.work_steps enable row level security;

grant usage on schema public to anon, authenticated, service_role;
grant all on all tables in schema public
  to anon, authenticated, service_role;
grant all on all sequences in schema public
  to anon, authenticated, service_role;
