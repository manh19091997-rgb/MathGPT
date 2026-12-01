import "server-only";

import { createServiceClient } from "@/lib/supabase/server";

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
