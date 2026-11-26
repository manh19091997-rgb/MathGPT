import { clientKey, jsonError, jsonOk } from "@/lib/api";
import { ensureTeacherProfile } from "@/lib/db/teachers";
import { rateLimit } from "@/lib/rateLimit";
import { createAuthClient } from "@/lib/supabase/server";
import { teacherSignupSchema } from "@/lib/validation/schemas";

/**
 * Đăng ký tài khoản giáo viên.
 * POST /api/teacher/signup { email, password, displayName }
 */
export async function POST(request: Request) {
  const limit = rateLimit(clientKey(request, "teacher-signup"), 10, 10 * 60 * 1000);
  if (!limit.ok) {
    return jsonError(
      429,
      "rate_limited",
      `Thao tác quá nhiều, vui lòng thử lại sau ${limit.retryAfterSeconds} giây.`,
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = teacherSignupSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(
      400,
      "invalid_input",
      parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ",
    );
  }

  const { email, password, displayName } = parsed.data;
  const authClient = await createAuthClient();
  const { data, error } = await authClient.auth.signUp({ email, password });

  if (error || !data.user) {
    return jsonError(
      400,
      "signup_failed",
      error?.message === "User already registered"
        ? "Email này đã được đăng ký. Em (thầy cô) hãy đăng nhập nhé."
        : "Không đăng ký được tài khoản. Vui lòng thử lại.",
    );
  }

  await ensureTeacherProfile(data.user.id, displayName);

  // Nếu dự án Supabase bật xác nhận email thì chưa có phiên đăng nhập.
  const needsEmailConfirmation = data.session === null;

  return jsonOk({
    ok: true,
    needsEmailConfirmation,
    displayName,
  });
}
