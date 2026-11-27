import "server-only";

import { z } from "zod";

/**
 * Biến môi trường phía máy chủ — KHÔNG dùng tiền tố NEXT_PUBLIC_
 * nên không bao giờ bị đưa xuống trình duyệt.
 *
 * Kiểm tra lười (lazy): khi chưa cấu hình .env.local, website vẫn
 * biên dịch được; chỉ báo lỗi rõ ràng khi thực sự cần kết nối dữ liệu.
 */

const envSchema = z.object({
  /** Địa chỉ dự án Supabase. */
  SUPABASE_URL: z.string().url({ message: "SUPABASE_URL không hợp lệ" }),
  /** Khóa anon của Supabase (chỉ dùng phía máy chủ trong dự án này). */
  SUPABASE_ANON_KEY: z.string().min(1, "Thiếu SUPABASE_ANON_KEY"),
  /** Khóa service role — CHỈ máy chủ được giữ, không bao giờ gửi đi nơi khác. */
  SUPABASE_SERVICE_ROLE_KEY: z
    .string()
    .min(1, "Thiếu SUPABASE_SERVICE_ROLE_KEY"),
});

export type AppEnv = z.infer<typeof envSchema>;

/**
 * Khóa API OpenAI (tùy chọn — Giai đoạn 5).
 * Để trống nếu chưa có: hệ thống dùng phản hồi dự phòng từ
 * MathVerificationService, không tốn phí.
 */
export function getOpenAIKey(): string | undefined {
  return process.env.OPENAI_API_KEY || undefined;
}

let cached: AppEnv | null = null;

/**
 * Đọc và kiểm tra biến môi trường máy chủ.
 * Ném lỗi dễ hiểu nếu chưa cấu hình — hướng dẫn trong README.
 */
export function getEnv(): AppEnv {
  if (cached) return cached;

  const parsed = envSchema.safeParse({
    SUPABASE_URL: process.env.SUPABASE_URL,
    SUPABASE_ANON_KEY: process.env.SUPABASE_ANON_KEY,
    SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
  });

  if (!parsed.success) {
    const missing = parsed.error.issues.map((issue) => issue.message).join("; ");
    throw new Error(
      `Chưa cấu hình kết nối cơ sở dữ liệu (${missing}). ` +
        "Hãy tạo file .env.local theo hướng dẫn trong README.",
    );
  }

  cached = parsed.data;
  return cached;
}
