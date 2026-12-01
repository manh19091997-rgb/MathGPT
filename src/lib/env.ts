import "server-only";

import { z } from "zod";


const envSchema = z.object({
  SUPABASE_URL: z.string().url({ message: "SUPABASE_URL không hợp lệ" }),
  SUPABASE_ANON_KEY: z.string().min(1, "Thiếu SUPABASE_ANON_KEY"),
  SUPABASE_SERVICE_ROLE_KEY: z
    .string()
    .min(1, "Thiếu SUPABASE_SERVICE_ROLE_KEY"),
});

export type AppEnv = z.infer<typeof envSchema>;

export function getOpenAIKey(): string | undefined {
  return process.env.OPENAI_API_KEY || undefined;
}

let cached: AppEnv | null = null;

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
