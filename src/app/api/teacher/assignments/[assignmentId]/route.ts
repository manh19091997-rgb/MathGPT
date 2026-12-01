import { jsonError, jsonOk } from "@/lib/api";
import { getCurrentTeacher } from "@/lib/auth/teacher";
import {
  deleteAssignmentForTeacher,
  updateAssignmentContentForTeacher,
  updateAssignmentStatusForTeacher,
} from "@/lib/db/assignments";
import {
  editAssignmentSchema,
  updateAssignmentSchema,
} from "@/lib/validation/schemas";

export async function PUT(
  request: Request,
  context: { params: Promise<{ assignmentId: string }> },
) {
  const teacher = await getCurrentTeacher();
  if (!teacher) return jsonError(401, "unauthorized", "Vui lòng đăng nhập.");

  const { assignmentId } = await context.params;
  const body = await request.json().catch(() => null);
  const parsed = editAssignmentSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(
      400,
      "invalid_input",
      parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ",
    );
  }

  const result = await updateAssignmentContentForTeacher(
    teacher.id,
    assignmentId,
    parsed.data,
  );

  if (!result.ok) {
    return jsonError(400, "edit_failed", result.error);
  }
  return jsonOk({ ok: true });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ assignmentId: string }> },
) {
  const teacher = await getCurrentTeacher();
  if (!teacher) return jsonError(401, "unauthorized", "Vui lòng đăng nhập.");

  const { assignmentId } = await context.params;
  const body = await request.json().catch(() => null);
  const parsed = updateAssignmentSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(
      400,
      "invalid_input",
      parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ",
    );
  }

  const result = await updateAssignmentStatusForTeacher(
    teacher.id,
    assignmentId,
    parsed.data.status,
  );

  if (result === "not_found") {
    return jsonError(404, "not_found", "Không tìm thấy bài tập của bạn.");
  }
  if (result === "invalid_transition") {
    return jsonError(
      400,
      "invalid_transition",
      "Không thể chuyển trạng thái theo cách này.",
    );
  }

  return jsonOk({ ok: true });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ assignmentId: string }> },
) {
  const teacher = await getCurrentTeacher();
  if (!teacher) return jsonError(401, "unauthorized", "Vui lòng đăng nhập.");

  const { assignmentId } = await context.params;
  const result = await deleteAssignmentForTeacher(teacher.id, assignmentId);

  if (result === "not_found") {
    return jsonError(404, "not_found", "Không tìm thấy bài tập của bạn.");
  }
  if (result === "not_draft") {
    return jsonError(
      400,
      "not_draft",
      "Chỉ có thể xóa bài tập đang ở trạng thái bản nháp.",
    );
  }

  return jsonOk({ ok: true });
}
