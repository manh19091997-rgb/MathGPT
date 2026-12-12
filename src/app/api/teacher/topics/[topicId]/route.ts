import { jsonError, jsonOk } from "@/lib/api";
import { getCurrentTeacher } from "@/lib/auth/teacher";
import {
  countAssignmentsUsingTopic,
  deleteTopicForTeacher,
  renameTopicForTeacher,
} from "@/lib/db/topics";
import { topicNameSchema } from "@/lib/validation/schemas";

type Context = { params: Promise<{ topicId: string }> };

export async function GET(_request: Request, context: Context) {
  const teacher = await getCurrentTeacher();
  if (!teacher) return jsonError(401, "unauthorized", "Vui lòng đăng nhập.");

  const { topicId } = await context.params;
  return jsonOk({
    assignmentCount: await countAssignmentsUsingTopic(teacher.id, topicId),
  });
}

export async function PATCH(request: Request, context: Context) {
  const teacher = await getCurrentTeacher();
  if (!teacher) return jsonError(401, "unauthorized", "Vui lòng đăng nhập.");

  const { topicId } = await context.params;
  const body = await request.json().catch(() => null);
  const parsed = topicNameSchema.safeParse(body?.name);
  if (!parsed.success) {
    return jsonError(
      400,
      "invalid_input",
      parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ",
    );
  }

  const result = await renameTopicForTeacher(teacher.id, topicId, parsed.data);
  if (!result.ok) return jsonError(409, "rename_failed", result.error);
  return jsonOk({ ok: true });
}

export async function DELETE(_request: Request, context: Context) {
  const teacher = await getCurrentTeacher();
  if (!teacher) return jsonError(401, "unauthorized", "Vui lòng đăng nhập.");

  const { topicId } = await context.params;
  const result = await deleteTopicForTeacher(teacher.id, topicId);
  if (!result.ok) return jsonError(404, "not_found", result.error);
  return jsonOk({ ok: true });
}
