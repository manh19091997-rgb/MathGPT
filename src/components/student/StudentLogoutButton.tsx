"use client";

import { useState } from "react";

export default function StudentLogoutButton() {
  const [busy, setBusy] = useState(false);

  return (
    <button
      type="button"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        try {
          await fetch("/api/student/logout", { method: "POST" });
          // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- đổi phiên phải tải lại trang thật để xóa cache client
          window.location.assign("/join");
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
