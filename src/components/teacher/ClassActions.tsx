"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

/** Nút sao chép mã tham gia. */
export function CopyJoinCodeButton({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);

  return (
    <button
      type="button"
      onClick={async () => {
        await navigator.clipboard.writeText(code);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }}
      className="rounded-2xl border border-blue-200 bg-white px-4 py-2 text-sm font-semibold text-blue-700 hover:bg-blue-50"
    >
      {copied ? "Đã sao chép!" : "Sao chép mã lớp"}
    </button>
  );
}

/** Nút sao chép đường link tham gia. */
export function CopyJoinLinkButton({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);

  return (
    <button
      type="button"
      onClick={async () => {
        const link = `${window.location.origin}/join?code=${encodeURIComponent(code)}`;
        await navigator.clipboard.writeText(link);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }}
      className="rounded-2xl border border-blue-200 bg-white px-4 py-2 text-sm font-semibold text-blue-700 hover:bg-blue-50"
    >
      {copied ? "Đã sao chép!" : "Sao chép link tham gia"}
    </button>
  );
}

/** Biểu mẫu đổi tên lớp. */
export function RenameClassForm({
  classId,
  currentName,
}: {
  classId: string;
  currentName: string;
}) {
  const router = useRouter();
  const [name, setName] = useState(currentName);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const save = async () => {
    setMessage(null);
    setBusy(true);
    try {
      const response = await fetch(`/api/teacher/classes/${classId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim() }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        setMessage(data?.error?.message ?? "Không đổi được tên lớp.");
        return;
      }
      setMessage("Đã đổi tên lớp.");
      router.refresh();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <label className="text-sm font-medium text-blue-900">Tên lớp</label>
      <div className="flex flex-wrap gap-2">
        <input
          type="text"
          value={name}
          onChange={(event) => setName(event.target.value)}
          maxLength={100}
          className="flex-1 rounded-2xl border border-blue-200 bg-blue-50/50 px-4 py-2.5 text-sm text-blue-950 focus:border-blue-400 focus:bg-white focus:outline-none"
        />
        <button
          type="button"
          onClick={save}
          disabled={busy || name.trim().length === 0}
          className="rounded-2xl border border-blue-200 bg-white px-4 py-2.5 text-sm font-semibold text-blue-700 hover:bg-blue-50 disabled:opacity-50"
        >
          {busy ? "Đang lưu…" : "Đổi tên"}
        </button>
      </div>
      {message ? (
        <p role="status" className="text-xs text-blue-600">
          {message}
        </p>
      ) : null}
    </div>
  );
}

/** Nút đóng lớp. */
export function CloseClassButton({ classId }: { classId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  return (
    <button
      type="button"
      disabled={busy}
      onClick={async () => {
        if (!window.confirm("Đóng lớp? Học sinh sẽ không thể tham gia hoặc làm bài nữa.")) {
          return;
        }
        setBusy(true);
        try {
          await fetch(`/api/teacher/classes/${classId}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ status: "closed" }),
          });
          router.refresh();
        } finally {
          setBusy(false);
        }
      }}
      className="rounded-2xl border border-red-200 bg-white px-4 py-2.5 text-sm font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50"
    >
      {busy ? "Đang đóng…" : "Đóng lớp"}
    </button>
  );
}

/** Nút vô hiệu hóa một học sinh (thu hồi phiên của học sinh đó). */
export function DeactivateMemberButton({
  classId,
  memberId,
  displayName,
}: {
  classId: string;
  memberId: string;
  displayName: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  return (
    <button
      type="button"
      disabled={busy}
      onClick={async () => {
        if (
          !window.confirm(
            `Vô hiệu hóa học sinh "${displayName}"? Học sinh sẽ bị đăng xuất và không thể truy cập lớp.`,
          )
        ) {
          return;
        }
        setBusy(true);
        try {
          await fetch(`/api/teacher/classes/${classId}/members/${memberId}`, {
            method: "DELETE",
          });
          router.refresh();
        } finally {
          setBusy(false);
        }
      }}
      className="rounded-full border border-red-200 px-3 py-1 text-xs font-medium text-red-600 hover:bg-red-50 disabled:opacity-50"
    >
      {busy ? "Đang xử lý…" : "Vô hiệu hóa"}
    </button>
  );
}
