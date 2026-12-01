-- =============================================================
-- MathGPT – Migration 0010: Một bài tập = một câu hỏi,
-- một bài làm = một text area, không còn bảng bước giải.
--
-- Cách chạy:
--   node scripts/run-migration.mjs supabase/migrations/0011_one_exercise_one_answer.sql
-- (Chạy SAU migration 0001–0009.)
-- MỘT LẦN DUY NHẤT: chạy thành công rồi KHÔNG chạy lại — các bảng nguồn
-- (questions, question_attempts…) đã bị xóa ở cuối file này. File có guard
-- tự bỏ qua phần backfill nếu bảng nguồn đã không còn.
--
-- Thay đổi:
--   * questions + question_rubrics + question_hints  -> gộp vào assignments
--   * question_attempts + work_steps                 -> gộp vào submissions.answer
--   * verification_results                           -> xóa (chỉ ghi, không nơi nào đọc)
--   * tutor_feedback.attempt_id / work_step_id       -> submission_id
--
-- GIẢ ĐỊNH: chưa có bài tập nào nhiều câu (position > 1 bị bỏ qua).
-- =============================================================

-- ---------- 1. assignments nhận field của câu hỏi ----------
alter table public.assignments
  add column if not exists content text not null default '',
  add column if not exists question_type text not null default 'tu_luan'
    check (question_type in ('tu_luan', 'trac_nghiem', 'dien_dau')),
  add column if not exists expected_answer text not null default '',
  add column if not exists reference_solution text not null default '',
  add column if not exists grading_guide text not null default '',
  add column if not exists common_mistakes text not null default '',
  add column if not exists check_method text not null default '',
  add column if not exists problem_image_path text,
  add column if not exists solution_image_path text,
  add column if not exists hints jsonb not null default '{}'::jsonb;

comment on column public.assignments.content is
  'Đề bài — trường duy nhất của bài tập (mỗi bài một câu).';
comment on column public.assignments.hints is
  'Gợi ý bốn cấp theo level ("1".."4") — chỉ máy chủ được đọc.';

-- ---------- 2. Backfill từ questions + rubrics + hints ----------
do $$
begin
  if to_regclass('public.questions') is null then
    return;
  end if;
  if exists (
    select 1 from public.questions
    group by assignment_id
    having count(*) > 1
  ) then
    raise exception 'Có bài tập nhiều câu hỏi — migration một-câu không được chạy, giữ nguyên dữ liệu';
  end if;
update public.assignments a
set content = q.content,
    question_type = q.type,
    expected_answer = q.expected_answer,
    reference_solution = q.reference_solution,
    problem_image_path = q.problem_image_path,
    solution_image_path = q.solution_image_path
from (
  select distinct on (assignment_id)
         assignment_id, content, type, expected_answer, reference_solution,
         problem_image_path, solution_image_path
  from public.questions
  order by assignment_id, position
) q
where q.assignment_id = a.id;

update public.assignments a
set grading_guide = r.grading_guide,
    common_mistakes = r.common_mistakes,
    check_method = r.check_method
from public.questions q
join public.question_rubrics r on r.question_id = q.id
where q.assignment_id = a.id
  and q.id = (
    select q2.id from public.questions q2
    where q2.assignment_id = a.id
    order by q2.position limit 1
  );

update public.assignments a
set hints = coalesce(
  (
    select jsonb_object_agg(h.level::text, h.content)
    from public.questions q
    join public.question_hints h on h.question_id = q.id
    where q.assignment_id = a.id
      and q.id = (
        select q2.id from public.questions q2
        where q2.assignment_id = a.id
        order by q2.position limit 1
      )
      and h.content <> ''
  ),
  '{}'::jsonb
);
end $$;

-- ---------- 3. submissions nhận toàn bộ bài làm ----------
alter table public.submissions
  add column if not exists answer text not null default '';

comment on column public.submissions.answer is
  'Toàn bộ nội dung học sinh nhập vào text area duy nhất.';

do $$
begin
  if to_regclass('public.question_attempts') is null then
    return;
  end if;
update public.submissions s
set answer = coalesce(
  nullif(
    (
      select string_agg(qa.final_answer, E'\n' order by qa.created_at)
      from public.question_attempts qa
      where qa.submission_id = s.id
    ),
    ''
  ),
  (
    select string_agg(ws.content, E'\n' order by ws.position)
    from public.work_steps ws
    join public.question_attempts qa on qa.id = ws.attempt_id
    where qa.submission_id = s.id
  ),
  ''
)
where s.answer = '';
end $$;

-- ---------- 4. tutor_feedback: attempt_id/work_step_id -> submission_id ----------
alter table public.tutor_feedback
  add column if not exists submission_id uuid
    references public.submissions (id) on delete cascade;

do $$
begin
  if to_regclass('public.question_attempts') is null then
    return;
  end if;
update public.tutor_feedback tf
set submission_id = coalesce(
  (
    select qa.submission_id
    from public.question_attempts qa
    where qa.id = tf.attempt_id
  ),
  (
    select qa.submission_id
    from public.work_steps ws
    join public.question_attempts qa on qa.id = ws.attempt_id
    where ws.id = tf.work_step_id
  )
)
where tf.submission_id is null;
end $$;

-- Không được còn bản ghi mồ côi (check constraint cũ buộc một trong hai không null).
do $$
begin
  if exists (select 1 from public.tutor_feedback where submission_id is null) then
    raise exception 'tutor_feedback còn bản ghi không trỏ được tới submission — dừng migration';
  end if;
end $$;

alter table public.tutor_feedback
  alter column submission_id set not null;

-- Bỏ check constraint cũ (tên tự động sinh, tra bằng định nghĩa cho chắc).
do $$
declare c record;
begin
  for c in
    select conname
    from pg_constraint
    where conrelid = 'public.tutor_feedback'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) like '%work_step_id%'
  loop
    execute format('alter table public.tutor_feedback drop constraint %I', c.conname);
  end loop;
end $$;

alter table public.tutor_feedback
  drop column if exists work_step_id,
  drop column if exists attempt_id;

create index if not exists tutor_feedback_submission_idx
  on public.tutor_feedback (submission_id);

-- ---------- 5. Xóa các bảng không còn dùng ----------
-- Thứ tự: bảng con trước, bảng cha sau (FK).
drop table if exists public.verification_results;
drop table if exists public.work_steps;
drop table if exists public.question_attempts;
drop table if exists public.question_hints;
drop table if exists public.question_rubrics;
drop table if exists public.questions;
