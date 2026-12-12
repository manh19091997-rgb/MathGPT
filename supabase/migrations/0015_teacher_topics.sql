create table if not exists public.teacher_topics (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references public.teacher_profiles (id) on delete cascade,
  grade int not null check (grade between 6 and 9),
  name text not null check (char_length(name) between 1 and 100),
  created_at timestamptz not null default now(),
  unique (teacher_id, grade, name)
);

create index if not exists teacher_topics_teacher_grade_idx
  on public.teacher_topics (teacher_id, grade);

alter table public.teacher_topics enable row level security;
