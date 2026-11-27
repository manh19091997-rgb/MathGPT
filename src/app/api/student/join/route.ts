import { clientKey, jsonError, jsonOk } from "@/lib/api";
import { setStudentSessionCookie } from "@/lib/auth/studentSession";
import { joinClass } from "@/lib/db/students";
import { rateLimit } from "@/lib/rateLimit";
import { joinClassSchema } from "@/lib/validation/schemas";

/**
 * Học sinh tham gia lớp bằng mã lớp + tên hiển thị.
 * POST /api/student/join { classCode, displayName }
 *
 * Chống đoán mã lớp (Phần XII): giới hạn chung cho mọi yêu cầu +
 * giới hạn CHẶT HƠN cho các lần thử mã sai. Học sinh hợp lệ trong
 * cùng lớp vẫn vào được bình thường.
 */
export async function POST(request: Request) {
  const key = clientKey(request, "student-join");

  // Giới hạn chung: 60 yêu cầu / 10 phút (đủ cho cả lớp cùng tham gia).
  const general = rateLimit(key, 60, 10 * 60 * 1000);
  if (!general.ok) {
    return jsonError(
      429,
      "rate_limited",
      `Em thử quá nhiều lần, vui lòng thử lại sau ${general.retryAfterSeconds} giây.`,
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
    // Thử mã sai bị giới hạn chặt hơn để chống đoán mã lớp.
    if (result.reason === "class_not_found") {
      const failed = rateLimit(clientKey(request, "student-join-fail"), 10, 10 * 60 * 1000);
      if (!failed.ok) {
        return jsonError(
          429,
          "rate_limited",
          `Em thử quá nhiều lần, vui lòng thử lại sau ${failed.retryAfterSeconds} giây.`,
        );
      }
    }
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
