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
      const {
        data: { user },
      } = await authClient.auth.getUser();

      if (!user || !user.email) return null;

      const service = createServiceClient();
      const { data: profile } = await service
        .from("teacher_profiles")
        .select("id, display_name")
        .eq("id", user.id)
        .maybeSingle();

      if (!profile) return null;

      return {
        id: profile.id,
        email: user.email,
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
