-- =============================================================
-- MathGPT – Migration 0005 (Giai đoạn 5): Phản hồi gia sư AI
-- và Kết quả kiểm chứng toán học.
--
-- Cách chạy: Supabase Dashboard → SQL Editor → dán toàn bộ file → Run.
-- (Chạy SAU migration 0001–0004.)
--
-- BẢO MẬT: phản hồi AI và kết quả kiểm chứng gắn với bước giải
-- riêng của học sinh — chỉ máy chủ truy cập (RLS không có policy).
-- =============================================================

-- ---------- 1. verification_results: kết quả kiểm chứng toán học ----------
create table if not exists public.verification_results (
  id uuid primary key default gen_random_uuid(),
  work_step_id uuid not null references public.work_steps (id) on delete cascade,
  -- Phương pháp kiểm chứng: arithmetic | fraction | linear_equation |
  -- substitution | expression | none
  method text not null default 'none',
  status text not null default 'unverified'
    check (status in ('verified', 'partial', 'unverified')),
  detail text not null default '',
  created_at timestamptz not null default now()
);

comment on table public.verification_results is
  'Kết quả MathVerificationService — độc lập với AI (Phần VIII).';

create index if not exists verification_results_step_idx
  on public.verification_results (work_step_id);

-- ---------- 2. tutor_feedback: phản hồi của gia sư AI ----------
create table if not exists public.tutor_feedback (
  id uuid primary key default gen_random_uuid(),
  -- Phản hồi gắn với một bước giải cụ thể HOẶC với lần làm câu hỏi
  -- (ví dụ: phản hồi khi học sinh xin gợi ý).
  work_step_id uuid references public.work_steps (id) on delete cascade,
  attempt_id uuid references public.question_attempts (id) on delete cascade,
  -- Loại phản hồi
  kind text not null default 'step_analysis'
    check (kind in ('step_analysis', 'hint', 'explain')),
  -- Trạng thái bước giải (Phần VII.1)
  step_status text not null default 'NOT_VERIFIED'
    check (step_status in ('CORRECT', 'PARTIALLY_CORRECT', 'INCORRECT',
                           'NEEDS_CLARIFICATION', 'NOT_VERIFIED')),
  -- Loại lỗi sai (Phần VII.2) — null nếu không có lỗi
  error_kind text
    check (error_kind in ('CONCEPT_ERROR', 'FORMULA_ERROR', 'METHOD_ERROR',
                          'ALGEBRA_ERROR', 'CALCULATION_ERROR', 'CONDITION_ERROR',
                          'PRESENTATION_ERROR', 'INCOMPLETE')),
  comment text not null default '',
  error_location text not null default '',
  explanation text not null default '',
  guiding_question text not null default '',
  next_hint text not null default '',
  -- Trạng thái kiểm chứng: dùng kết quả từ MathVerificationService
  verification_status text not null default 'unverified'
    check (verification_status in ('verified', 'partial', 'unverified')),
  -- Cấp gợi ý đã sử dụng cho phản hồi này (1–4, null nếu không dùng)
  hint_level_used smallint check (hint_level_used between 1 and 4),
  created_at timestamptz not null default now(),
  -- Phải gắn với bước giải hoặc lần làm câu hỏi
  check (work_step_id is not null or attempt_id is not null)
);

comment on table public.tutor_feedback is
  'Phản hồi AI cho từng bước giải — một bước có thể có nhiều phản hồi.';

create index if not exists tutor_feedback_step_idx
  on public.tutor_feedback (work_step_id);
create index if not exists tutor_feedback_attempt_idx
  on public.tutor_feedback (attempt_id);

-- ---------- 3. Khóa RLS + cấp quyền thao tác ----------
alter table public.verification_results enable row level security;
alter table public.tutor_feedback enable row level security;

grant usage on schema public to anon, authenticated, service_role;
grant all on all tables in schema public
  to anon, authenticated, service_role;
grant all on all sequences in schema public
  to anon, authenticated, service_role;
