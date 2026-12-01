import "server-only";

import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { connection } from "next/server";

import { createServiceClient } from "@/lib/supabase/server";

export const STUDENT_COOKIE = "mathgpt_student";

export const STUDENT_SESSION_TTL_SECONDS = 14 * 24 * 60 * 60;

export function generateSessionToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashSessionToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export async function setStudentSessionCookie(token: string): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(STUDENT_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: STUDENT_SESSION_TTL_SECONDS,
  });
}

export async function clearStudentSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(STUDENT_COOKIE);
}

export interface CurrentStudent {
  memberId: string;
  displayName: string;
  classId: string;
  className: string;
  classStatus: string;
}

export async function getCurrentStudent(): Promise<CurrentStudent | null> {
  try {
    await connection();

    const cookieStore = await cookies();
    const token = cookieStore.get(STUDENT_COOKIE)?.value;
    if (!token) return null;

    const service = createServiceClient();
    const { data: session } = await service
      .from("student_sessions")
      .select(
        "id, member_id, expires_at, revoked_at, class_members!inner(id, display_name, is_active, class_id, classes!inner(id, name, status))",
      )
      .eq("token_hash", hashSessionToken(token))
      .maybeSingle();

    if (!session) return null;
    if (session.revoked_at !== null) return null;
    if (new Date(session.expires_at).getTime() <= Date.now()) return null;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const member = session.class_members as any;
    if (!member || member.is_active !== true) return null;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const klass = member.classes as any;
    if (!klass || klass.status !== "active") return null;

    return {
      memberId: member.id,
      displayName: member.display_name,
      classId: klass.id,
      className: klass.name,
      classStatus: klass.status,
    };
  } catch {
    return null;
  }
}

export async function revokeMemberSessions(memberId: string): Promise<void> {
  const service = createServiceClient();
  await service
    .from("student_sessions")
    .update({ revoked_at: new Date().toISOString() })
    .eq("member_id", memberId)
    .is("revoked_at", null);
}
