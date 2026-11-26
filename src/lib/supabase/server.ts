import "server-only";

import { createClient } from "@supabase/supabase-js";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

import { getEnv } from "@/lib/env";

/**
 * Khách hàng Supabase với khóa service role — chỉ dùng ở máy chủ.
 *
 * Mọi truy cập dữ liệu đều đi qua đây kèm bước kiểm tra quyền sở hữu
 * trong mã nguồn (giáo viên chỉ thấy lớp của mình, học sinh chỉ thấy
 * bài của mình). Bật RLS không có policy để chặn mọi truy cập trực
 * tiếp từ trình duyệt như một lớp phòng vệ thêm.
 */
export function createServiceClient() {
  const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = getEnv();

  return createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

/**
 * Khách hàng Supabase Auth dùng cookie (đăng nhập / đăng xuất giáo viên).
 * Thư viện @supabase/ssr tự quản lý access token trong cookie HttpOnly.
 */
export async function createAuthClient() {
  // Đọc cookie TRƯỚC khi kiểm tra biến môi trường: với Cache Components,
  // thao tác cookies() là điểm dừng hợp lệ khi kết xuất trước (prerender);
  // lỗi thiếu cấu hình chỉ xuất hiện lúc chạy thật.
  const cookieStore = await cookies();
  const { SUPABASE_URL, SUPABASE_ANON_KEY } = getEnv();

  return createServerClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options),
          );
        } catch {
          // Server Components không thể ghi cookie — trường hợp này
          // chỉ xảy ra khi đọc và làm mới token; Route Handler sẽ ghi.
        }
      },
    },
  });
}
