"use client";

import { useState, useSyncExternalStore } from "react";

import { DEV_PREFILL } from "@/config/devPrefill";

interface JoinFormProps {
  initialCode: string;
}

const subscribe = () => () => {};
const getHydratedSnapshot = () => true;
const getServerHydratedSnapshot = () => false;

export default function JoinForm({ initialCode }: JoinFormProps) {
  const [classCode, setClassCode] = useState(initialCode || DEV_PREFILL.classCode);
  const [displayName, setDisplayName] = useState(DEV_PREFILL.studentName);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const hydrated = useSyncExternalStore(
    subscribe,
    getHydratedSnapshot,
    getServerHydratedSnapshot,
  );

  const handleSubmit = async () => {
    setError(null);
    if (classCode.trim().length === 0 || displayName.trim().length === 0) {
      setError("Vui lòng nhập đủ mã lớp và tên hiển thị.");
      return;
    }
    setBusy(true);
    try {
      const response = await fetch("/api/student/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          classCode: classCode.trim().toUpperCase(),
          displayName: displayName.trim(),
        }),
      });
      const data = await response.json().catch(() => null);

      if (!response.ok) {
        setError(data?.error?.message ?? "Không tham gia được lớp, em thử lại nhé.");
        return;
      }

      // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- đổi phiên phải tải lại trang thật để xóa cache client
      window.location.assign("/me");
    } catch {
      setError("Mất kết nối, em kiểm tra mạng rồi thử lại nhé.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form
      className="flex flex-col gap-4 rounded-3xl border border-blue-100 bg-white px-6 py-6 shadow-sm"
      onSubmit={(event) => {
        event.preventDefault();
        if (!busy) handleSubmit();
      }}
    >
      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-medium text-blue-900">Mã lớp</span>
        <input
          type="text"
          value={classCode}
          onChange={(event) => setClassCode(event.target.value.toUpperCase())}
          placeholder="Nhập mã giáo viên cung cấp"
          maxLength={20}
          autoComplete="off"
          className="rounded-2xl border border-blue-200 bg-blue-50/50 px-4 py-2.5 text-sm uppercase tracking-widest text-blue-950 placeholder:normal-case placeholder:tracking-normal placeholder:text-blue-400 focus:border-blue-400 focus:bg-white focus:outline-none"
        />
      </label>

      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-medium text-blue-900">Tên hiển thị</span>
        <input
          type="text"
          value={displayName}
          onChange={(event) => setDisplayName(event.target.value)}
          placeholder="Ví dụ: Nguyễn Minh Anh"
          maxLength={100}
          className="rounded-2xl border border-blue-200 bg-blue-50/50 px-4 py-2.5 text-sm text-blue-950 placeholder:text-blue-400 focus:border-blue-400 focus:bg-white focus:outline-none"
        />
        <span className="text-xs text-blue-500">
          Đã từng vào lớp này? Em nhập đúng tên cũ để thấy lại bài đã làm, tên
          khác sẽ được tính là học sinh mới.
        </span>
      </label>

      {error ? (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={busy || !hydrated}
        className="rounded-2xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-blue-200 disabled:text-blue-400"
      >
        {busy ? "Đang tham gia…" : "Tham gia lớp"}
      </button>
    </form>
  );
}
