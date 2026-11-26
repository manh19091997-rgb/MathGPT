import { clientKey, jsonError, jsonOk } from "@/lib/api";
import { ensureTeacherProfile } from "@/lib/db/teachers";
import { rateLimit } from "@/lib/rateLimit";
import { createAuthClient, createServiceClient } from "@/lib/supabase/server";
import { teacherLoginSchema } from "@/lib/validation/schemas";

/**
 * Đăng nhập giáo viên.
 * POST /api/teacher/login { email, password }
 */
export async function POST(request: Request) {
  const limit = rateLimit(clientKey(request, "teacher-login"), 10, 10 * 60 * 1000);
  if (!limit.ok) {
    return jsonError(
      429,
      "rate_limited",
      `Thao tác quá nhiều, vui lòng thử lại sau ${limit.retryAfterSeconds} giây.`,
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = teacherLoginSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(
      400,
      "invalid_input",
      parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ",
    );
  }

  const { email, password } = parsed.data;
  const authClient = await createAuthClient();
  const { data, error } = await authClient.auth.signInWithPassword({
    email,
    password,
  });

  if (error || !data.user) {
    return jsonError(401, "invalid_credentials", "Email hoặc mật khẩu không đúng.");
  }

  // Bảo đảm hồ sơ giáo viên tồn tại (trường hợp tài khoản tạo trước khi có hồ sơ).
  const service = createServiceClient();
  const { data: profile } = await service
    .from("teacher_profiles")
    .select("display_name")
    .eq("id", data.user.id)
    .maybeSingle();

  if (!profile) {
    await ensureTeacherProfile(
      data.user.id,
      email.split("@")[0].slice(0, 100) || "Giáo viên",
    );
  }

  return jsonOk({
    ok: true,
    displayName: profile?.display_name ?? email.split("@")[0],
  });
}
