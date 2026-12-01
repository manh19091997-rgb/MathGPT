import "server-only";

import {
  generateSessionToken,
  hashSessionToken,
  STUDENT_SESSION_TTL_SECONDS,
} from "@/lib/auth/studentSession";
import { createServiceClient } from "@/lib/supabase/server";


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
      reason:
        | "class_not_found"
        | "class_closed"
        | "name_taken"
        | "member_disabled"
        | "unknown";
      message: string;
    };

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

  const issueSession = async (memberId: string): Promise<string | null> => {
    const token = generateSessionToken();
    const expiresAt = new Date(
      Date.now() + STUDENT_SESSION_TTL_SECONDS * 1000,
    ).toISOString();
    const { error } = await service.from("student_sessions").insert({
      member_id: memberId,
      token_hash: hashSessionToken(token),
      expires_at: expiresAt,
    });
    return error ? null : token;
  };

  const { data: member, error: memberError } = await service
    .from("class_members")
    .insert({ class_id: klass.id, display_name: input.displayName })
    .select("id, display_name")
    .single();

  if (memberError) {
    if (memberError.code === "23505") {
      const { data: rows } = await service
        .from("class_members")
        .select("id, display_name, is_active")
        .eq("class_id", klass.id);
      const wanted = input.displayName.toLowerCase();
      const existing = (rows ?? []).find(
        (row) => row.display_name.toLowerCase() === wanted,
      );
      if (existing && !existing.is_active) {
        return {
          ok: false,
          reason: "member_disabled",
          message:
            "Tài khoản em trong lớp đã bị vô hiệu hóa. Em liên hệ thầy/cô nhé.",
        };
      }
      if (existing) {
        const token = await issueSession(existing.id);
        if (!token) {
          return {
            ok: false,
            reason: "unknown",
            message: "Có lỗi xảy ra, em thử lại sau nhé.",
          };
        }
        return {
          ok: true,
          token,
          memberId: existing.id,
          displayName: existing.display_name,
          className: klass.name,
        };
      }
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

  const token = await issueSession(member.id);
  if (!token) {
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
