import "server-only";

import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { connection } from "next/server";

import { createServiceClient } from "@/lib/supabase/server";

/** Tên cookie phiên học sinh. */
export const STUDENT_COOKIE = "mathgpt_student";

/** Thời hạn phiên: 14 ngày. */
export const STUDENT_SESSION_TTL_SECONDS = 14 * 24 * 60 * 60;

/**
 * Sinh token phiên ngẫu nhiên (256 bit).
 * Token thô chỉ nằm trong cookie HttpOnly — cơ sở dữ liệu chỉ giữ hash.
 */
export function generateSessionToken(): string {
  return randomBytes(32).toString("base64url");
}

/** Hash SHA-256 (hex, 64 ký tự) của token để lưu vào cơ sở dữ liệu. */
export function hashSessionToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/** Ghi cookie phiên học sinh (HttpOnly — trình duyệt không đọc được bằng JS). */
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

/** Xóa cookie phiên học sinh (đăng xuất). */
export async function clearStudentSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(STUDENT_COOKIE);
}

/** Thông tin học sinh sau khi xác minh phiên. */
export interface CurrentStudent {
  memberId: string;
  displayName: string;
  classId: string;
  className: string;
  classStatus: string;
}

/**
 * Xác minh phiên học sinh từ cookie:
 * token hợp lệ → hash khớp → chưa hết hạn → chưa thu hồi →
 * học sinh còn hoạt động → lớp còn hoạt động.
 * Trả về null nếu bất kỳ điều kiện nào không đạt — kể cả khi có lỗi
 * hệ thống ("fail closed": lỗi không bao giờ mở truy cập).
 */
export async function getCurrentStudent(): Promise<CurrentStudent | null> {
  try {
    // Đánh dấu chạy tại thời điểm yêu cầu (so sánh hạn phiên dùng
    // thời gian hiện tại — không được tính trước khi kết xuất trang).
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

/** Thu hồi phiên của một học sinh (khi bị vô hiệu hóa hoặc đăng xuất). */
export async function revokeMemberSessions(memberId: string): Promise<void> {
  const service = createServiceClient();
  await service
    .from("student_sessions")
    .update({ revoked_at: new Date().toISOString() })
    .eq("member_id", memberId)
    .is("revoked_at", null);
}
