"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

interface GradeFormProps {
  submissionId: string;
  maxScore: number;
  currentScore: number | null;
  currentNote: string;
}

/**
 * Phiếu chấm điểm chính thức của giáo viên (Phần IX).
 * AI chỉ đề xuất — giáo viên xác nhận hoặc điều chỉnh điểm cuối cùng.
 */
export default function GradeForm({
  submissionId,
  maxScore,
  currentScore,
  currentNote,
}: GradeFormProps) {
  const router = useRouter();
  const [score, setScore] = useState(currentScore?.toString() ?? "");
  const [note, setNote] = useState(currentNote);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const save = async () => {
    setMessage(null);
    setError(null);
    const value = Number(score);
    if (!Number.isFinite(value) || value < 0 || value > maxScore) {
      setError(`Điểm phải từ 0 đến ${maxScore}.`);
      return;
    }
    setBusy(true);
    try {
      const response = await fetch(`/api/teacher/submissions/${submissionId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ score: value, note: note.trim() }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        setError(data?.error?.message ?? "Không lưu được điểm.");
        return;
      }
      setMessage("Đã lưu điểm chính thức.");
      router.refresh();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-2 rounded-2xl border border-blue-100 bg-blue-50/40 px-4 py-3">
      <p className="text-xs font-medium text-blue-600">
        Điểm chính thức (tối đa {maxScore}) — do giáo viên quyết định
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="number"
          value={score}
          min={0}
          max={maxScore}
          step={0.5}
          onChange={(event) => setScore(event.target.value)}
          placeholder="Nhập điểm"
          className="w-28 rounded-2xl border border-blue-200 bg-white px-3 py-2 text-sm text-blue-950 focus:border-blue-400 focus:outline-none"
        />
        <input
          type="text"
          value={note}
          onChange={(event) => setNote(event.target.value)}
          placeholder="Nhận xét của giáo viên (tùy chọn)"
          maxLength={2000}
          className="flex-1 rounded-2xl border border-blue-200 bg-white px-3 py-2 text-sm text-blue-950 placeholder:text-blue-400 focus:border-blue-400 focus:outline-none"
        />
        <button
          type="button"
          onClick={save}
          disabled={busy}
          className="rounded-2xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
        >
          {busy ? "Đang lưu…" : "Lưu điểm"}
        </button>
      </div>
      {message ? (
        <p role="status" className="text-xs text-green-700">
          {message}
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="text-xs text-red-600">
          {error}
        </p>
      ) : null}
    </div>
  );
}
