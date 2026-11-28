"use client";

import { useRef, useState } from "react";

interface ImageFieldProps {
  /** Nhãn hiển thị. */
  label: string;
  /** Đường dẫn ảnh hiện tại (null nếu chưa có). */
  path: string | null;
  /** Gọi khi ảnh thay đổi (đường dẫn mới hoặc null khi xóa). */
  onChange: (path: string | null) => void;
  /** Nút AI đọc ảnh (tùy chọn) — nhận đường dẫn ảnh. */
  aiButton?: {
    label: string;
    onClick: (path: string) => Promise<void>;
  };
}

/**
 * Ô tải ảnh lên + xem trước + nút AI đọc ảnh.
 * Ảnh lưu trong kho riêng tư, hiển thị qua /api/images có kiểm tra quyền.
 */
export default function ImageField({
  label,
  path,
  onChange,
  aiButton,
}: ImageFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    setBusy(true);
    try {
      const form = new FormData();
      form.append("image", file);
      const response = await fetch("/api/teacher/uploads", {
        method: "POST",
        body: form,
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        setError(data?.error?.message ?? "Không tải được ảnh.");
        return;
      }
      onChange(data.path);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium text-blue-700">{label}</span>
        <input
          ref={inputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,application/pdf"
          className="hidden"
          onChange={(event) => handleFile(event.target.files?.[0])}
        />
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={busy}
          className="rounded-full border border-blue-200 bg-white px-3 py-1 text-xs font-medium text-blue-700 hover:bg-blue-50 disabled:opacity-50"
        >
          {busy ? "Đang tải…" : path ? "Đổi tệp" : "Tải ảnh/PDF lên"}
        </button>
        {path ? (
          <button
            type="button"
            onClick={() => onChange(null)}
            className="rounded-full border border-red-200 bg-white px-3 py-1 text-xs font-medium text-red-600 hover:bg-red-50"
          >
            Xóa ảnh
          </button>
        ) : null}
        {aiButton && path ? (
          <button
            type="button"
            onClick={async () => {
              setAiBusy(true);
              setError(null);
              try {
                await aiButton.onClick(path);
              } catch {
                setError("AI không đọc được ảnh này.");
              } finally {
                setAiBusy(false);
              }
            }}
            disabled={aiBusy}
            className="rounded-full bg-blue-600 px-3 py-1 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {aiBusy ? "AI đang đọc…" : aiButton.label}
          </button>
        ) : null}
      </div>

      {path ? (
        path.endsWith(".pdf") ? (
          <a
            href={`/api/images/${path}`}
            target="_blank"
            rel="noreferrer"
            className="text-sm font-medium text-blue-600 hover:underline"
          >
            📄 Xem tệp PDF đã tải lên
          </a>
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={`/api/images/${path}`}
            alt={label}
            className="max-h-48 w-auto rounded-2xl border border-blue-100"
          />
        )
      ) : null}

      {error ? (
        <p role="alert" className="text-xs text-red-600">
          {error}
        </p>
      ) : null}
    </div>
  );
}
