import { clientKey, jsonError, jsonOk } from "@/lib/api";
import { setStudentSessionCookie } from "@/lib/auth/studentSession";
import { joinClass } from "@/lib/db/students";
import { rateLimit } from "@/lib/rateLimit";
import { joinClassSchema } from "@/lib/validation/schemas";

export async function POST(request: Request) {
  const key = clientKey(request, "student-join");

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

  await setStudentSessionCookie(result.token);

  return jsonOk({
    ok: true,
    displayName: result.displayName,
    className: result.className,
  });
}
