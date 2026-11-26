import { jsonError, jsonOk } from "@/lib/api";
import { getCurrentTeacher } from "@/lib/auth/teacher";
import { updateClassForTeacher } from "@/lib/db/classes";
import { updateClassSchema } from "@/lib/validation/schemas";

/**
 * Cập nhật lớp học (đổi tên, đổi khối, đóng lớp).
 * PATCH /api/teacher/classes/[classId]
 *
 * Chỉ chủ sở hữu lớp mới được cập nhật — kiểm tra ở tầng dữ liệu.
 */
export async function PATCH(
  request: Request,
  context: { params: Promise<{ classId: string }> },
) {
  const teacher = await getCurrentTeacher();
  if (!teacher) return jsonError(401, "unauthorized", "Vui lòng đăng nhập.");

  const { classId } = await context.params;
  const body = await request.json().catch(() => null);
  const parsed = updateClassSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(
      400,
      "invalid_input",
      parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ",
    );
  }

  const updated = await updateClassForTeacher(teacher.id, classId, {
    name: parsed.data.name,
    grade: parsed.data.grade,
    status: parsed.data.status,
  });

  if (!updated) {
    return jsonError(404, "not_found", "Không tìm thấy lớp của bạn.");
  }

  return jsonOk({ ok: true });
}
