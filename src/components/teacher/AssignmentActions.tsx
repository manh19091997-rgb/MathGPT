"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

/** Nút xuất bản bài tập (bản nháp → đã giao cho lớp). */
export function PublishAssignmentButton({ assignmentId }: { assignmentId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  return (
    <button
      type="button"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        try {
          await fetch(`/api/teacher/assignments/${assignmentId}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ status: "published" }),
          });
          router.refresh();
        } finally {
          setBusy(false);
        }
      }}
      className="rounded-2xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
    >
      {busy ? "Đang xuất bản…" : "Duyệt và xuất bản"}
    </button>
  );
}

/** Nút đóng bài tập (học sinh không làm bài nữa). */
export function CloseAssignmentButton({ assignmentId }: { assignmentId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  return (
    <button
      type="button"
      disabled={busy}
      onClick={async () => {
        if (!window.confirm("Đóng bài tập này? Học sinh sẽ không thể làm bài nữa.")) {
          return;
        }
        setBusy(true);
        try {
          await fetch(`/api/teacher/assignments/${assignmentId}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ status: "closed" }),
          });
          router.refresh();
        } finally {
          setBusy(false);
        }
      }}
      className="rounded-2xl border border-red-200 bg-white px-5 py-2.5 text-sm font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50"
    >
      {busy ? "Đang đóng…" : "Đóng bài tập"}
    </button>
  );
}

/** Nút xóa bản nháp bài tập. */
export function DeleteAssignmentButton({ assignmentId }: { assignmentId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  return (
    <button
      type="button"
      disabled={busy}
      onClick={async () => {
        if (!window.confirm("Xóa bản nháp này? Hành động không thể hoàn tác.")) {
          return;
        }
        setBusy(true);
        try {
          await fetch(`/api/teacher/assignments/${assignmentId}`, {
            method: "DELETE",
          });
          router.push("/assignments");
          router.refresh();
        } finally {
          setBusy(false);
        }
      }}
      className="rounded-2xl border border-red-200 bg-white px-5 py-2.5 text-sm font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50"
    >
      {busy ? "Đang xóa…" : "Xóa bản nháp"}
    </button>
  );
}

/** Nút sao chép bài tập (tạo bản nháp mới đầy đủ). */
export function DuplicateAssignmentButton({
  assignmentId,
}: {
  assignmentId: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  return (
    <button
      type="button"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        try {
          const response = await fetch(
            `/api/teacher/assignments/${assignmentId}`,
            { method: "POST" },
          );
          const data = await response.json().catch(() => null);
          if (response.ok) {
            // Mở bản sao ở trang sửa để giáo viên chỉnh trước khi giao.
            router.push(`/assignments/${data.assignment.id}/edit`);
            router.refresh();
          }
        } finally {
          setBusy(false);
        }
      }}
      className="rounded-2xl border border-blue-200 bg-white px-5 py-2.5 text-sm font-semibold text-blue-700 hover:bg-blue-50 disabled:opacity-50"
    >
      {busy ? "Đang sao chép…" : "Sao chép bài tập"}
    </button>
  );
}
