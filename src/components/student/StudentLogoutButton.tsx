"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

/**
 * Nút đăng xuất học sinh: thu hồi phiên và xóa cookie.
 */
export default function StudentLogoutButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  return (
    <button
      type="button"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        try {
          await fetch("/api/student/logout", { method: "POST" });
          router.push("/join");
          router.refresh();
        } finally {
          setBusy(false);
        }
      }}
      className="rounded-2xl border border-blue-200 bg-white px-4 py-2.5 text-sm font-semibold text-blue-700 hover:bg-blue-50 disabled:opacity-50"
    >
      {busy ? "Đang đăng xuất…" : "Đăng xuất"}
    </button>
  );
}
