alter table public.teacher_profiles
  add column if not exists topics_seeded boolean not null default false;

update public.teacher_profiles p
  set topics_seeded = true
  where exists (select 1 from public.teacher_topics t where t.teacher_id = p.id);

create unique index if not exists teacher_topics_lower_name_idx
  on public.teacher_topics (teacher_id, grade, lower(name));

create or replace function public.rename_teacher_topic(
  p_teacher uuid, p_topic uuid, p_name text
) returns boolean
language plpgsql
as $$
declare
  current_topic record;
begin
  select grade, name into current_topic
    from public.teacher_topics
    where id = p_topic and teacher_id = p_teacher
    for update;
  if not found then
    return false;
  end if;
  if current_topic.name = p_name then
    return true;
  end if;
  update public.teacher_topics set name = p_name where id = p_topic;
  update public.assignments set topic = p_name
    where teacher_id = p_teacher
      and topic = current_topic.name
      and class_id in (
        select id from public.classes
        where teacher_id = p_teacher and grade = current_topic.grade
      );
  return true;
end;
$$;

create or replace function public.delete_teacher_topic(
  p_teacher uuid, p_topic uuid
) returns boolean
language plpgsql
as $$
declare
  current_topic record;
begin
  select grade, name into current_topic
    from public.teacher_topics
    where id = p_topic and teacher_id = p_teacher
    for update;
  if not found then
    return false;
  end if;
  delete from public.teacher_topics where id = p_topic;
  update public.assignments set topic = ''
    where teacher_id = p_teacher
      and topic = current_topic.name
      and class_id in (
        select id from public.classes
        where teacher_id = p_teacher and grade = current_topic.grade
      );
  return true;
end;
$$;

revoke all on function public.rename_teacher_topic(uuid, uuid, text) from public, anon, authenticated;
revoke all on function public.delete_teacher_topic(uuid, uuid) from public, anon, authenticated;
