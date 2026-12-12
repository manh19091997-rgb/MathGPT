import "server-only";

import { createServiceClient } from "@/lib/supabase/server";
import { DEFAULT_TOPICS_BY_GRADE } from "@/lib/topics";

export interface TeacherTopic {
  id: string;
  grade: number;
  name: string;
}

async function seedDefaultTopics(teacherId: string) {
  const now = Date.now();
  const rows = Object.entries(DEFAULT_TOPICS_BY_GRADE).flatMap(
    ([grade, names]) =>
      names.map((name, index) => ({
        teacher_id: teacherId,
        grade: Number(grade),
        name,
        created_at: new Date(now + index).toISOString(),
      })),
  );
  const { error } = await createServiceClient()
    .from("teacher_topics")
    .upsert(rows, { onConflict: "teacher_id,grade,name", ignoreDuplicates: true });
  if (error) throw new Error(`Không tạo được dạng bài mặc định: ${error.message}`);
}

export async function listTopicsForTeacher(
  teacherId: string,
  grade: number,
): Promise<TeacherTopic[]> {
  const service = createServiceClient();
  const query = () =>
    service
      .from("teacher_topics")
      .select("id, grade, name")
      .eq("teacher_id", teacherId)
      .eq("grade", grade)
      .order("created_at")
      .order("name");

  const first = await query();
  if (first.error) throw new Error(`Không tải được dạng bài: ${first.error.message}`);
  if (first.data.length > 0) return first.data;

  const { count } = await service
    .from("teacher_topics")
    .select("id", { count: "exact", head: true })
    .eq("teacher_id", teacherId);
  if (count !== 0) return [];

  await seedDefaultTopics(teacherId);
  const second = await query();
  if (second.error) throw new Error(`Không tải được dạng bài: ${second.error.message}`);
  return second.data;
}

export async function createTopicForTeacher(
  teacherId: string,
  grade: number,
  name: string,
): Promise<{ ok: true; topic: TeacherTopic } | { ok: false; error: string }> {
  const { data, error } = await createServiceClient()
    .from("teacher_topics")
    .insert({ teacher_id: teacherId, grade, name })
    .select("id, grade, name")
    .single();
  if (error?.code === "23505") {
    return { ok: false, error: "Dạng bài này đã có trong khối." };
  }
  if (error) throw new Error(`Không tạo được dạng bài: ${error.message}`);
  return { ok: true, topic: data };
}

async function assignmentClassIds(teacherId: string, grade: number) {
  const { data, error } = await createServiceClient()
    .from("classes")
    .select("id")
    .eq("teacher_id", teacherId)
    .eq("grade", grade);
  if (error) throw new Error(`Không tải được lớp: ${error.message}`);
  return data.map((row) => row.id as string);
}

async function findTopic(teacherId: string, topicId: string) {
  const { data } = await createServiceClient()
    .from("teacher_topics")
    .select("id, grade, name")
    .eq("id", topicId)
    .eq("teacher_id", teacherId)
    .maybeSingle();
  return data as TeacherTopic | null;
}

async function relabelAssignments(
  teacherId: string,
  grade: number,
  from: string,
  to: string,
) {
  const classIds = await assignmentClassIds(teacherId, grade);
  if (classIds.length === 0) return;
  const { error } = await createServiceClient()
    .from("assignments")
    .update({ topic: to })
    .eq("teacher_id", teacherId)
    .eq("topic", from)
    .in("class_id", classIds);
  if (error) throw new Error(`Không cập nhật được bài tập: ${error.message}`);
}

export async function renameTopicForTeacher(
  teacherId: string,
  topicId: string,
  name: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const topic = await findTopic(teacherId, topicId);
  if (!topic) return { ok: false, error: "Không tìm thấy dạng bài." };
  if (topic.name === name) return { ok: true };

  const { error } = await createServiceClient()
    .from("teacher_topics")
    .update({ name })
    .eq("id", topicId)
    .eq("teacher_id", teacherId);
  if (error?.code === "23505") {
    return { ok: false, error: "Dạng bài này đã có trong khối." };
  }
  if (error) throw new Error(`Không đổi được tên dạng bài: ${error.message}`);

  await relabelAssignments(teacherId, topic.grade, topic.name, name);
  return { ok: true };
}

export async function deleteTopicForTeacher(
  teacherId: string,
  topicId: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const topic = await findTopic(teacherId, topicId);
  if (!topic) return { ok: false, error: "Không tìm thấy dạng bài." };

  const { error } = await createServiceClient()
    .from("teacher_topics")
    .delete()
    .eq("id", topicId)
    .eq("teacher_id", teacherId);
  if (error) throw new Error(`Không xóa được dạng bài: ${error.message}`);

  await relabelAssignments(teacherId, topic.grade, topic.name, "");
  return { ok: true };
}

export async function countAssignmentsUsingTopic(
  teacherId: string,
  topicId: string,
): Promise<number> {
  const topic = await findTopic(teacherId, topicId);
  if (!topic) return 0;
  const classIds = await assignmentClassIds(teacherId, topic.grade);
  if (classIds.length === 0) return 0;
  const { count } = await createServiceClient()
    .from("assignments")
    .select("id", { count: "exact", head: true })
    .eq("teacher_id", teacherId)
    .eq("topic", topic.name)
    .in("class_id", classIds);
  return count ?? 0;
}
