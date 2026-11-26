import { clientKey, jsonError, jsonOk } from "@/lib/api";
import { setStudentSessionCookie } from "@/lib/auth/studentSession";
import { joinClass } from "@/lib/db/students";
import { rateLimit } from "@/lib/rateLimit";
import { joinClassSchema } from "@/lib/validation/schemas";

/**
 * Học sinh tham gia lớp bằng mã lớp + tên hiển thị.
 * POST /api/student/join { classCode, displayName }
 *
 * Giới hạn số lần thử mã lớp để chống đoán mã (Phần XII).
 */
export async function POST(request: Request) {
  const limit = rateLimit(clientKey(request, "student-join"), 10, 10 * 60 * 1000);
  if (!limit.ok) {
    return jsonError(
      429,
      "rate_limited",
      `Em thử quá nhiều lần, vui lòng thử lại sau ${limit.retryAfterSeconds} giây.`,
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = joinClassSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(
      400,
      "invalid_input",
      parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ",
    );
  }

  const result = await joinClass(parsed.data);
  if (!result.ok) {
    const status = result.reason === "unknown" ? 500 : 400;
    return jsonError(status, result.reason, result.message);
  }

  // Token phiên chỉ nằm trong cookie HttpOnly — không trả về body.
  await setStudentSessionCookie(result.token);

  return jsonOk({
    ok: true,
    displayName: result.displayName,
    className: result.className,
  });
}
