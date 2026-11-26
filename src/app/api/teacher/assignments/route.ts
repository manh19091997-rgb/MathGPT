import { jsonError, jsonOk } from "@/lib/api";
import { getCurrentTeacher } from "@/lib/auth/teacher";
import {
  createAssignmentForTeacher,
  listAssignmentsForTeacher,
} from "@/lib/db/assignments";
import { createAssignmentSchema } from "@/lib/validation/schemas";

/**
 * Danh sách bài tập của giáo viên.
 * GET /api/teacher/assignments
 */
export async function GET() {
  const teacher = await getCurrentTeacher();
  if (!teacher) return jsonError(401, "unauthorized", "Vui lòng đăng nhập.");

  const assignments = await listAssignmentsForTeacher(teacher.id);
  return jsonOk({ assignments });
}

/**
 * Tạo bài tập mới (bản nháp hoặc xuất bản ngay).
 * POST /api/teacher/assignments
 *
 * AI không tham gia bước này — giáo viên toàn quyền nội dung.
 * Chỉ giáo viên sở hữu lớp mới được giao bài cho lớp đó.
 */
export async function POST(request: Request) {
  const teacher = await getCurrentTeacher();
  if (!teacher) return jsonError(401, "unauthorized", "Vui lòng đăng nhập.");

  const body = await request.json().catch(() => null);
  const parsed = createAssignmentSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(
      400,
      "invalid_input",
      parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ",
    );
  }

  try {
    const assignment = await createAssignmentForTeacher(teacher.id, parsed.data);
    return jsonOk({ assignment }, 201);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Không tạo được bài tập.";
    return jsonError(400, "create_failed", message);
  }
}
