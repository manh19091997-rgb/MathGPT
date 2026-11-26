import { jsonError, jsonOk } from "@/lib/api";
import { getCurrentTeacher } from "@/lib/auth/teacher";
import {
  createClassForTeacher,
  listClassesForTeacher,
} from "@/lib/db/classes";
import { createClassSchema } from "@/lib/validation/schemas";

/**
 * Danh sách lớp của giáo viên.
 * GET /api/teacher/classes
 */
export async function GET() {
  const teacher = await getCurrentTeacher();
  if (!teacher) return jsonError(401, "unauthorized", "Vui lòng đăng nhập.");

  const classes = await listClassesForTeacher(teacher.id);
  return jsonOk({ classes });
}

/**
 * Tạo lớp mới (sinh mã tham gia ngẫu nhiên).
 * POST /api/teacher/classes { name, grade }
 */
export async function POST(request: Request) {
  const teacher = await getCurrentTeacher();
  if (!teacher) return jsonError(401, "unauthorized", "Vui lòng đăng nhập.");

  const body = await request.json().catch(() => null);
  const parsed = createClassSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(
      400,
      "invalid_input",
      parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ",
    );
  }

  const klass = await createClassForTeacher(teacher.id, parsed.data);
  return jsonOk({ class: klass }, 201);
}
