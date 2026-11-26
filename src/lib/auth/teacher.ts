import "server-only";

import { redirect } from "next/navigation";
import { connection } from "next/server";

import { createAuthClient, createServiceClient } from "@/lib/supabase/server";

/** Thông tin giáo viên đã xác thực — chỉ暴露 dữ liệu cần thiết. */
export interface CurrentTeacher {
  id: string;
  email: string;
  displayName: string;
}

/**
 * Đọc phiên đăng nhập giáo viên từ cookie và kiểm tra với Supabase Auth.
 * Trả về null nếu chưa đăng nhập — KHÔNG tin dữ liệu phía trình duyệt.
 *
 * Nguyên tắc "fail closed": mọi lỗi khi đọc phiên (kể cả chưa cấu hình
 * cơ sở dữ liệu) đều được coi là CHƯA đăng nhập — không bao giờ mở
 * truy cập vì lỗi.
 */
export async function getCurrentTeacher(): Promise<CurrentTeacher | null> {
  try {
    // Đánh dấu chạy tại thời điểm yêu cầu (thư viện xác thực dùng
    // thời gian hiện tại — không được tính trước khi kết xuất trang).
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
}

/**
 * Lấy giáo viên hiện tại hoặc chuyển hướng về trang đăng nhập.
 * Dùng trong các trang bắt buộc phải đăng nhập.
 */
export async function requireTeacher(): Promise<CurrentTeacher> {
  const teacher = await getCurrentTeacher();
  if (!teacher) redirect("/login");
  return teacher;
}
