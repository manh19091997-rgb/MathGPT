import { jsonOk } from "@/lib/api";
import {
  clearStudentSessionCookie,
  getCurrentStudent,
  revokeMemberSessions,
} from "@/lib/auth/studentSession";

export async function POST() {
  const student = await getCurrentStudent();
  if (student) {
    await revokeMemberSessions(student.memberId);
  }
  await clearStudentSessionCookie();
  return jsonOk({ ok: true });
}
