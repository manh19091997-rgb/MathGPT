"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { confirmDialog } from "@/components/ui/ConfirmDialog";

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

export function CloseAssignmentButton({ assignmentId }: { assignmentId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  return (
    <button
      type="button"
      disabled={busy}
      onClick={async () => {
        if (
          !(await confirmDialog({
            title: "Đóng bài tập?",
            message: "Học sinh sẽ không thể làm bài nữa.",
            confirmLabel: "Đóng bài tập",
            danger: true,
          }))
        ) {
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

export function DeleteAssignmentButton({ assignmentId }: { assignmentId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  return (
    <button
      type="button"
      disabled={busy}
      onClick={async () => {
        if (
          !(await confirmDialog({
            title: "Xóa bản nháp này?",
            message: "Hành động không thể hoàn tác.",
            confirmLabel: "Xóa",
            danger: true,
          }))
        ) {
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
