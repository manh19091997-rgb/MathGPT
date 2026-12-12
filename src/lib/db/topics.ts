import "server-only";

import { createServiceClient } from "@/lib/supabase/server";
import { DEFAULT_TOPICS_BY_GRADE, OTHER_TOPIC } from "@/lib/topics";

export interface TeacherTopic {
  id: string;
  grade: number;
  name: string;
}

const DUPLICATE_MESSAGE = "Dạng bài này đã có trong khối.";

async function ensureDefaultTopics(teacherId: string) {
  const service = createServiceClient();
  const { data: profile } = await service
    .from("teacher_profiles")
    .select("topics_seeded")
    .eq("id", teacherId)
    .maybeSingle();
  if (!profile || profile.topics_seeded) return;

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
  const seeded = await service
    .from("teacher_topics")
    .upsert(rows, { onConflict: "teacher_id,grade,name", ignoreDuplicates: true });
  if (seeded.error) {
    throw new Error(`Không tạo được dạng bài mặc định: ${seeded.error.message}`);
  }
  const marked = await service
    .from("teacher_profiles")
    .update({ topics_seeded: true })
    .eq("id", teacherId);
  if (marked.error) {
    throw new Error(`Không đánh dấu dạng bài mặc định: ${marked.error.message}`);
  }
}

export async function listTopicsForTeacher(
  teacherId: string,
  grade: number,
): Promise<TeacherTopic[]> {
  await ensureDefaultTopics(teacherId);
  const { data, error } = await createServiceClient()
    .from("teacher_topics")
    .select("id, grade, name")
    .eq("teacher_id", teacherId)
    .eq("grade", grade)
    .order("created_at")
    .order("name");
  if (error) throw new Error(`Không tải được dạng bài: ${error.message}`);
  return data;
}

export async function createTopicForTeacher(
  teacherId: string,
  grade: number,
  name: string,
): Promise<{ ok: true; topic: TeacherTopic } | { ok: false; error: string }> {
  await ensureDefaultTopics(teacherId);
  const { data, error } = await createServiceClient()
    .from("teacher_topics")
    .insert({ teacher_id: teacherId, grade, name })
    .select("id, grade, name")
    .single();
  if (error?.code === "23505") return { ok: false, error: DUPLICATE_MESSAGE };
  if (error) throw new Error(`Không tạo được dạng bài: ${error.message}`);
  return { ok: true, topic: data };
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

export async function renameTopicForTeacher(
  teacherId: string,
  topicId: string,
  name: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const { data, error } = await createServiceClient().rpc("rename_teacher_topic", {
    p_teacher: teacherId,
    p_topic: topicId,
    p_name: name,
  });
  if (error?.code === "23505") return { ok: false, error: DUPLICATE_MESSAGE };
  if (error) throw new Error(`Không đổi được tên dạng bài: ${error.message}`);
  return data ? { ok: true } : { ok: false, error: "Không tìm thấy dạng bài." };
}

export async function deleteTopicForTeacher(
  teacherId: string,
  topicId: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const { data, error } = await createServiceClient().rpc("delete_teacher_topic", {
    p_teacher: teacherId,
    p_topic: topicId,
  });
  if (error) throw new Error(`Không xóa được dạng bài: ${error.message}`);
  return data ? { ok: true } : { ok: false, error: "Không tìm thấy dạng bài." };
}

async function classIdsOfGrade(teacherId: string, grade: number) {
  const { data, error } = await createServiceClient()
    .from("classes")
    .select("id")
    .eq("teacher_id", teacherId)
    .eq("grade", grade);
  if (error) throw new Error(`Không tải được lớp: ${error.message}`);
  return data.map((row) => row.id as string);
}

export async function countAssignmentsUsingTopic(
  teacherId: string,
  topicId: string,
): Promise<number> {
  const topic = await findTopic(teacherId, topicId);
  if (!topic) return 0;
  const classIds = await classIdsOfGrade(teacherId, topic.grade);
  if (classIds.length === 0) return 0;
  const { count } = await createServiceClient()
    .from("assignments")
    .select("id", { count: "exact", head: true })
    .eq("teacher_id", teacherId)
    .eq("topic", topic.name)
    .in("class_id", classIds);
  return count ?? 0;
}

export async function isTopicAllowedForClass(
  teacherId: string,
  classId: string,
  topic: string,
  unchangedFrom?: string,
): Promise<boolean> {
  if (topic === "" || topic === OTHER_TOPIC || topic === unchangedFrom) {
    return true;
  }
  const service = createServiceClient();
  const { data: klass } = await service
    .from("classes")
    .select("grade")
    .eq("id", classId)
    .eq("teacher_id", teacherId)
    .maybeSingle();
  if (!klass) return false;
  const { count } = await service
    .from("teacher_topics")
    .select("id", { count: "exact", head: true })
    .eq("teacher_id", teacherId)
    .eq("grade", klass.grade)
    .eq("name", topic);
  return (count ?? 0) > 0;
}

export const INVALID_TOPIC_MESSAGE = "Dạng bài không thuộc danh sách của bạn.";
