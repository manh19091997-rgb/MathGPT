"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import GradeSelector from "@/components/ui/GradeSelector";
import type { Grade } from "@/types/chat";

/**
 * Biểu mẫu tạo lớp học — hoạt động thật (Giai đoạn 2).
 * Sau khi tạo, hệ thống sinh mã tham gia ngẫu nhiên và chuyển
 * đến trang chi tiết lớp.
 */
export default function ClassComposer() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [grade, setGrade] = useState<Grade>(6);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async () => {
    setError(null);
    if (name.trim().length === 0) {
      setError("Vui lòng nhập tên lớp.");
      return;
    }
    setBusy(true);
    try {
      const response = await fetch("/api/teacher/classes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), grade }),
      });
      const data = await response.json().catch(() => null);

      if (!response.ok) {
        setError(data?.error?.message ?? "Không tạo được lớp, vui lòng thử lại.");
        return;
      }

      router.push(`/classes/${data.class.id}`);
      router.refresh();
    } finally {
      setBusy(false);
    }
  };

  return (
    <form
      className="flex flex-col gap-5 rounded-3xl border border-blue-100 bg-white px-6 py-6 shadow-sm"
      onSubmit={(event) => {
        event.preventDefault();
        if (!busy) handleSubmit();
      }}
    >
      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-medium text-blue-900">Tên lớp</span>
        <input
          type="text"
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="Ví dụ: Lớp 7A"
          maxLength={100}
          className="rounded-2xl border border-blue-200 bg-blue-50/50 px-4 py-2.5 text-sm text-blue-950 placeholder:text-blue-400 focus:border-blue-400 focus:bg-white focus:outline-none"
        />
      </label>

      <div className="flex flex-col gap-1.5">
        <span className="text-sm font-medium text-blue-900">Khối lớp</span>
        <GradeSelector value={grade} onChange={setGrade} />
      </div>

      <div className="rounded-2xl border border-blue-100 bg-blue-50/40 px-4 py-3 text-sm text-blue-700">
        Sau khi tạo, hệ thống sẽ sinh một <strong>mã tham gia ngẫu nhiên</strong>{" "}
        để học sinh nhập vào trang tham gia lớp. Mã lớp không phải là phương
        thức xác thực — mỗi học sinh sẽ có phiên truy cập riêng.
      </div>

      {error ? (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={busy}
        className="rounded-2xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-blue-200 disabled:text-blue-400"
      >
        {busy ? "Đang tạo lớp…" : "Tạo lớp"}
      </button>
    </form>
  );
}
