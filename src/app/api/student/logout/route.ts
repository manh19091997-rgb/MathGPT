import { jsonOk } from "@/lib/api";
import {
  clearStudentSessionCookie,
  getCurrentStudent,
  revokeMemberSessions,
} from "@/lib/auth/studentSession";

/**
 * Đăng xuất học sinh: thu hồi phiên trong cơ sở dữ liệu và xóa cookie.
 * POST /api/student/logout
 */
export async function POST() {
  const student = await getCurrentStudent();
  if (student) {
    await revokeMemberSessions(student.memberId);
  }
  await clearStudentSessionCookie();
  return jsonOk({ ok: true });
}
