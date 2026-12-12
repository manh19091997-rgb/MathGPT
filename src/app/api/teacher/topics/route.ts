import { jsonError, jsonOk } from "@/lib/api";
import { getCurrentTeacher } from "@/lib/auth/teacher";
import { createTopicForTeacher, listTopicsForTeacher } from "@/lib/db/topics";
import {
  createTopicSchema,
  gradeSchema,
} from "@/lib/validation/schemas";

export async function GET(request: Request) {
  const teacher = await getCurrentTeacher();
  if (!teacher) return jsonError(401, "unauthorized", "Vui lòng đăng nhập.");

  const grade = gradeSchema.safeParse(
    Number(new URL(request.url).searchParams.get("grade")),
  );
  if (!grade.success) {
    return jsonError(400, "invalid_input", "Khối lớp không hợp lệ.");
  }

  return jsonOk({ topics: await listTopicsForTeacher(teacher.id, grade.data) });
}

export async function POST(request: Request) {
  const teacher = await getCurrentTeacher();
  if (!teacher) return jsonError(401, "unauthorized", "Vui lòng đăng nhập.");

  const body = await request.json().catch(() => null);
  const parsed = createTopicSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(
      400,
      "invalid_input",
      parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ",
    );
  }

  await listTopicsForTeacher(teacher.id, parsed.data.grade);
  const result = await createTopicForTeacher(
    teacher.id,
    parsed.data.grade,
    parsed.data.name,
  );
  if (!result.ok) return jsonError(409, "duplicate", result.error);
  return jsonOk({ topic: result.topic }, 201);
}
