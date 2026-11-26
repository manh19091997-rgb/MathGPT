import "server-only";

import { createServiceClient } from "@/lib/supabase/server";

/**
 * Tạo hồ sơ giáo viên sau khi đăng ký tài khoản.
 * Nếu đã tồn tại thì giữ nguyên (không ghi đè).
 */
export async function ensureTeacherProfile(
  userId: string,
  displayName: string,
): Promise<void> {
  const service = createServiceClient();
  await service
    .from("teacher_profiles")
    .upsert(
      { id: userId, display_name: displayName },
      { onConflict: "id", ignoreDuplicates: true },
    );
}
