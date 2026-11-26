import "server-only";

import {
  generateSessionToken,
  hashSessionToken,
  STUDENT_SESSION_TTL_SECONDS,
} from "@/lib/auth/studentSession";
import { createServiceClient } from "@/lib/supabase/server";

/**
 * Tầng truy cập dữ liệu cho phía học sinh.
 */

export type JoinClassResult =
  | {
      ok: true;
      token: string;
      memberId: string;
      displayName: string;
      className: string;
    }
  | {
      ok: false;
      reason: "class_not_found" | "class_closed" | "name_taken" | "unknown";
      message: string;
    };

/**
 * Học sinh tham gia lớp bằng mã lớp + tên hiển thị:
 * 1. Tìm lớp hoạt động theo mã.
 * 2. Tạo bản ghi học sinh (tên phải phân biệt trong cùng lớp).
 * 3. Tạo phiên truy cập: token ngẫu nhiên, lưu hash, có hạn dùng.
 *
 * Mã lớp chỉ để THAM GIA lớp — mỗi học sinh có phiên riêng nên
 * không thể dùng mã lớp để xem bài của người khác.
 */
export async function joinClass(input: {
  classCode: string;
  displayName: string;
}): Promise<JoinClassResult> {
  const service = createServiceClient();

  const { data: klass, error: classError } = await service
    .from("classes")
    .select("id, name, status")
    .eq("join_code", input.classCode)
    .maybeSingle();

  if (classError) {
    return {
      ok: false,
      reason: "unknown",
      message: "Có lỗi xảy ra, em thử lại sau nhé.",
    };
  }
  if (!klass) {
    return {
      ok: false,
      reason: "class_not_found",
      message: "Không tìm thấy lớp với mã này. Em kiểm tra lại mã nhé.",
    };
  }
  if (klass.status !== "active") {
    return {
      ok: false,
      reason: "class_closed",
      message: "Lớp này đã đóng, em liên hệ giáo viên để biết thêm nhé.",
    };
  }

  const { data: member, error: memberError } = await service
    .from("class_members")
    .insert({ class_id: klass.id, display_name: input.displayName })
    .select("id, display_name")
    .single();

  if (memberError) {
    if (memberError.code === "23505") {
      return {
        ok: false,
        reason: "name_taken",
        message:
          "Đã có bạn cùng tên trong lớp. Em thêm chữ cái hoặc số để phân biệt nhé.",
      };
    }
    return {
      ok: false,
      reason: "unknown",
      message: "Có lỗi xảy ra, em thử lại sau nhé.",
    };
  }

  const token = generateSessionToken();
  const expiresAt = new Date(
    Date.now() + STUDENT_SESSION_TTL_SECONDS * 1000,
  ).toISOString();

  const { error: sessionError } = await service.from("student_sessions").insert({
    member_id: member.id,
    token_hash: hashSessionToken(token),
    expires_at: expiresAt,
  });

  if (sessionError) {
    return {
      ok: false,
      reason: "unknown",
      message: "Có lỗi xảy ra, em thử lại sau nhé.",
    };
  }

  return {
    ok: true,
    token,
    memberId: member.id,
    displayName: member.display_name,
    className: klass.name,
  };
}
