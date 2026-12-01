import { jsonOk } from "@/lib/api";
import { createAuthClient } from "@/lib/supabase/server";

export async function POST() {
  const authClient = await createAuthClient();
  await authClient.auth.signOut();
  return jsonOk({ ok: true });
}
