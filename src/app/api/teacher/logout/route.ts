import { jsonOk } from "@/lib/api";
import { createAuthClient } from "@/lib/supabase/server";

/**
 * Đăng xuất giáo viên (xóa phiên trong cookie).
 * POST /api/teacher/logout
 */
export async function POST() {
  const authClient = await createAuthClient();
  await authClient.auth.signOut();
  return jsonOk({ ok: true });
}
