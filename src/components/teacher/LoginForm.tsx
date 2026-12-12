"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { DEV_PREFILL } from "@/config/devPrefill";

type Mode = "login" | "signup";

export default function LoginForm() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("login");
  const [email, setEmail] = useState(DEV_PREFILL.teacherEmail);
  const [password, setPassword] = useState(DEV_PREFILL.teacherPassword);
  const [displayName, setDisplayName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async () => {
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      const endpoint = mode === "login" ? "/api/teacher/login" : "/api/teacher/signup";
      const payload =
        mode === "login"
          ? { email, password }
          : { email, password, displayName };

      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await response.json().catch(() => null);

      if (!response.ok) {
        setError(data?.error?.message ?? "Có lỗi xảy ra, vui lòng thử lại.");
        return;
      }

      if (mode === "signup" && data?.needsEmailConfirmation) {
        setNotice(
          "Đăng ký thành công! Vui lòng kiểm tra email để xác nhận tài khoản, sau đó đăng nhập.",
        );
        setMode("login");
        return;
      }

      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("Không kết nối được, vui lòng thử lại.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-4">
      <h1 className="text-2xl font-bold text-blue-950">
        {mode === "login" ? "Đăng nhập giáo viên" : "Đăng ký tài khoản giáo viên"}
      </h1>

      <form
        className="flex flex-col gap-4 rounded-3xl border border-blue-100 bg-white px-6 py-6 shadow-sm"
        onSubmit={(event) => {
          event.preventDefault();
          if (!busy) handleSubmit();
        }}
      >
        {mode === "signup" ? (
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-medium text-blue-900">
              Tên hiển thị
            </span>
            <input
              type="text"
              value={displayName}
              onChange={(event) => setDisplayName(event.target.value)}
              placeholder="Ví dụ: Cô Nguyễn Thị Mai"
              maxLength={100}
              className="rounded-2xl border border-blue-200 bg-blue-50/50 px-4 py-2.5 text-sm text-blue-950 placeholder:text-blue-400 focus:border-blue-400 focus:bg-white focus:outline-none"
            />
          </label>
        ) : null}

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
            placeholder={mode === "signup" ? "Tối thiểu 8 ký tự" : "••••••••"}
            autoComplete={mode === "login" ? "current-password" : "new-password"}
            className="rounded-2xl border border-blue-200 bg-blue-50/50 px-4 py-2.5 text-sm text-blue-950 placeholder:text-blue-400 focus:border-blue-400 focus:bg-white focus:outline-none"
          />
        </label>

        {error ? (
          <p role="alert" className="text-sm text-red-600">
            {error}
          </p>
        ) : null}
        {notice ? (
          <p role="status" className="text-sm text-green-700">
            {notice}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={busy}
          className="rounded-2xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-blue-200 disabled:text-blue-400"
        >
          {busy
            ? "Đang xử lý…"
            : mode === "login"
              ? "Đăng nhập"
              : "Đăng ký"}
        </button>

        <button
          type="button"
          onClick={() => {
            setMode(mode === "login" ? "signup" : "login");
            setError(null);
            setNotice(null);
          }}
          className="text-sm font-medium text-blue-600 hover:underline"
        >
          {mode === "login"
            ? "Chưa có tài khoản? Đăng ký ngay"
            : "Đã có tài khoản? Đăng nhập"}
        </button>
      </form>
    </div>
  );
}
