import { jsonError, jsonOk } from "@/lib/api";
import { getCurrentTeacher } from "@/lib/auth/teacher";
import { deactivateMemberForTeacher } from "@/lib/db/classes";

/**
 * Vô hiệu hóa một học sinh trong lớp (thu hồi toàn bộ phiên của học sinh đó).
 * DELETE /api/teacher/classes/[classId]/members/[memberId]
 *
 * Chỉ chủ sở hữu lớp mới được thao tác — kiểm tra ở tầng dữ liệu.
 */
export async function DELETE(
  _request: Request,
  context: { params: Promise<{ classId: string; memberId: string }> },
) {
  const teacher = await getCurrentTeacher();
  if (!teacher) return jsonError(401, "unauthorized", "Vui lòng đăng nhập.");

  const { classId, memberId } = await context.params;
  const done = await deactivateMemberForTeacher(
    teacher.id,
    classId,
    memberId,
  );

  if (!done) {
    return jsonError(404, "not_found", "Không tìm thấy học sinh trong lớp của bạn.");
  }

  return jsonOk({ ok: true });
}
