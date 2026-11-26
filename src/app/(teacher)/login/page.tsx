"use client";

import { useState } from "react";

import StageNotice from "@/components/ui/StageNotice";

/**
 * Biểu mẫu đăng nhập giáo viên (giao diện).
 * Việc xác thực thật (Supabase Auth) sẽ hoạt động từ Giai đoạn 2 —
 * nút Đăng nhập tạm thời bị vô hiệu hóa, không phải nút giả.
 */
export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-4">
      <h1 className="text-2xl font-bold text-blue-950">Đăng nhập giáo viên</h1>

      <StageNotice>
        <strong>Chưa kích hoạt:</strong> hệ thống xác thực sẽ hoạt động từ Giai
        đoạn 2. Hiện tại bạn có thể xem trước giao diện bên dưới.
      </StageNotice>

      <form className="flex flex-col gap-4 rounded-3xl border border-blue-100 bg-white px-6 py-6 shadow-sm">
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-blue-900">Email</span>
          <input
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="giao.vien@truong.edu.vn"
            autoComplete="email"
            className="rounded-2xl border border-blue-200 bg-blue-50/50 px-4 py-2.5 text-sm text-blue-950 placeholder:text-blue-400 focus:border-blue-400 focus:bg-white focus:outline-none"
          />
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-blue-900">Mật khẩu</span>
          <input
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="••••••••"
            autoComplete="current-password"
            className="rounded-2xl border border-blue-200 bg-blue-50/50 px-4 py-2.5 text-sm text-blue-950 placeholder:text-blue-400 focus:border-blue-400 focus:bg-white focus:outline-none"
          />
        </label>

        <button
          type="button"
          disabled
          title="Sẽ kích hoạt từ Giai đoạn 2"
          className="cursor-not-allowed rounded-2xl bg-blue-200 px-5 py-2.5 text-sm font-semibold text-blue-400"
        >
          Đăng nhập (kích hoạt từ Giai đoạn 2)
        </button>
      </form>
    </div>
  );
}
