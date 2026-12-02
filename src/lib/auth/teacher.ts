import "server-only";

import { redirect } from "next/navigation";
import { connection } from "next/server";
import { cache } from "react";

import { createAuthClient, createServiceClient } from "@/lib/supabase/server";

export interface CurrentTeacher {
  id: string;
  email: string;
  displayName: string;
}

export const getCurrentTeacher = cache(
  async (): Promise<CurrentTeacher | null> => {
    try {
      await connection();

      const authClient = await createAuthClient();
      const { data } = await authClient.auth.getClaims();
      const claims = data?.claims;

      if (!claims?.sub || !claims.email) return null;

      const service = createServiceClient();
      const { data: profile } = await service
        .from("teacher_profiles")
        .select("id, display_name")
        .eq("id", claims.sub)
        .maybeSingle();

      if (!profile) return null;

      return {
        id: profile.id,
        email: claims.email,
        displayName: profile.display_name,
      };
    } catch {
      return null;
    }
  },
);

export async function requireTeacher(): Promise<CurrentTeacher> {
  const teacher = await getCurrentTeacher();
  if (!teacher) redirect("/login");
  return teacher;
}
