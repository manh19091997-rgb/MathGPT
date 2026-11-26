"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

interface TeacherActionsProps {
  /** Tên hiển thị của giáo viên đã đăng nhập. */
  displayName: string;
}

/**
 * Khu vực tài khoản giáo viên trên thanh điều hướng:
 * hiển thị tên và nút đăng xuất (hoạt động thật).
 */
export default function TeacherActions({ displayName }: TeacherActionsProps) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  const handleLogout = async () => {
    setBusy(true);
    try {
      await fetch("/api/teacher/logout", { method: "POST" });
      router.push("/");
      router.refresh();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex items-center gap-2">
      <span className="hidden text-sm text-blue-700 sm:inline">
        {displayName}
      </span>
      <button
        type="button"
        onClick={handleLogout}
        disabled={busy}
        className="rounded-full border border-blue-200 px-3.5 py-1.5 text-sm font-medium text-blue-700 hover:bg-blue-50 disabled:opacity-50"
      >
        {busy ? "Đang đăng xuất…" : "Đăng xuất"}
      </button>
    </div>
  );
}
