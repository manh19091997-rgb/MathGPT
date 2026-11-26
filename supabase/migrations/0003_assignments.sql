-- =============================================================
-- MathGPT – Migration 0003 (Giai đoạn 3): Bài tập, Câu hỏi,
-- Gợi ý bốn cấp, Hướng dẫn chấm.
--
-- Cách chạy: Supabase Dashboard → SQL Editor → dán toàn bộ file → Run.
-- (Chạy SAU migration 0001 và 0002.)
--
-- BẢO MẬT: các trường expected_answer, reference_solution,
-- grading_guide, common_mistakes, check_method và nội dung gợi ý
-- CHỈ được đọc từ máy chủ (service role + kiểm tra quyền sở hữu).
-- RLS không có policy → trình duyệt không đọc trực tiếp được.
-- =============================================================

-- ---------- 1. assignments: bài tập giao cho một lớp ----------
create table if not exists public.assignments (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes (id) on delete cascade,
  teacher_id uuid not null references public.teacher_profiles (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 200),
  description text not null default '' check (char_length(description) <= 4000),
  topic text not null default '' check (char_length(topic) <= 100),
  start_at timestamptz,
  due_at timestamptz,
  max_score numeric(6, 2) not null default 10 check (max_score > 0),
  status text not null default 'draft'
    check (status in ('draft', 'published', 'closed')),
  -- Cấu hình hỗ trợ AI (Phần V.3 – đặc tả)
  ai_enabled boolean not null default true,
  hints_enabled boolean not null default true,
  max_hint_level smallint not null default 2
    check (max_hint_level between 1 and 4),
  show_solution_after_submit boolean not null default false,
  max_attempts smallint not null default 3
    check (max_attempts between 1 and 20),
  allow_edit_after_feedback boolean not null default true,
  answer_open_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.assignments is
  'Bài tập do giáo viên tạo và giao cho một lớp; AI không tự giao khi chưa duyệt.';

create index if not exists assignments_class_id_idx
  on public.assignments (class_id);
create index if not exists assignments_teacher_id_idx
  on public.assignments (teacher_id);

-- ---------- 2. questions: câu hỏi trong bài tập ----------
create table if not exists public.questions (
  id uuid primary key default gen_random_uuid(),
  assignment_id uuid not null references public.assignments (id) on delete cascade,
  position integer not null default 1 check (position >= 1),
  content text not null check (char_length(content) between 1 and 8000),
  type text not null default 'tu_luan'
    check (type in ('tu_luan', 'trac_nghiem', 'dien_dau')),
  max_score numeric(6, 2) not null default 1 check (max_score > 0),
  -- BẢO MẬT: chỉ máy chủ được đọc hai trường dưới đây.
  expected_answer text not null default '',
  reference_solution text not null default ''
);

comment on table public.questions is
  'Câu hỏi; expected_answer và reference_solution không được gửi cho học sinh khi chưa phép.';

create index if not exists questions_assignment_id_idx
  on public.questions (assignment_id);

-- ---------- 3. question_rubrics: hướng dẫn chấm từng câu ----------
create table if not exists public.question_rubrics (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null unique references public.questions (id) on delete cascade,
  expected_steps text not null default '',
  grading_guide text not null default '',
  common_mistakes text not null default '',
  check_method text not null default ''
);

comment on table public.question_rubrics is
  'Hướng dẫn chấm do giáo viên thiết lập — chỉ máy chủ được đọc.';

-- ---------- 4. question_hints: gợi ý theo bốn cấp ----------
create table if not exists public.question_hints (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references public.questions (id) on delete cascade,
  level smallint not null check (level between 1 and 4),
  content text not null default '' check (char_length(content) <= 4000),
  unique (question_id, level)
);

comment on table public.question_hints is
  'Gợi ý bốn cấp (Phần VII.3); học sinh chỉ xem tới mức giáo viên cho phép.';

create index if not exists question_hints_question_id_idx
  on public.question_hints (question_id);

-- ---------- 5. Khóa RLS + cấp quyền thao tác ----------
alter table public.assignments enable row level security;
alter table public.questions enable row level security;
alter table public.question_rubrics enable row level security;
alter table public.question_hints enable row level security;

grant usage on schema public to anon, authenticated, service_role;
grant all on all tables in schema public
  to anon, authenticated, service_role;
grant all on all sequences in schema public
  to anon, authenticated, service_role;
