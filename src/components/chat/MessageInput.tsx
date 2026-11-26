"use client";

import { MAX_INPUT_LENGTH } from "@/config/app";

interface MessageInputProps {
  /** Nội dung hiện tại trong ô nhập. */
  value: string;
  /** Hàm gọi lại khi nội dung thay đổi. */
  onChange: (value: string) => void;
  /** Hàm gọi lại khi người dùng bấm nút Gửi hoặc Enter. */
  onSend: () => void;
}

/** Ô nhập bài toán kèm nút Gửi. */
export default function MessageInput({
  value,
  onChange,
  onSend,
}: MessageInputProps) {
  const canSend = value.trim().length > 0;

  return (
    <div className="border-t border-blue-100 bg-white px-4 py-3">
      <div className="flex items-end gap-2">
        <textarea
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              if (canSend) onSend();
            }
          }}
          maxLength={MAX_INPUT_LENGTH}
          rows={2}
          placeholder="Nhập bài toán của em vào đây... (Ví dụ: Giải phương trình 3x - 5 = 10)"
          aria-label="Ô nhập bài toán"
          className="flex-1 resize-none rounded-2xl border border-blue-200 bg-blue-50/50 px-4 py-2.5 text-sm text-blue-950 placeholder:text-blue-400 focus:border-blue-400 focus:bg-white focus:outline-none"
        />
        <button
          type="button"
          onClick={onSend}
          disabled={!canSend}
          className={`rounded-2xl px-5 py-2.5 text-sm font-semibold transition-colors ${
            canSend
              ? "bg-blue-600 text-white hover:bg-blue-700"
              : "cursor-not-allowed bg-blue-200 text-blue-400"
          }`}
        >
          Gửi
        </button>
      </div>
      <div className="mt-1 flex justify-between text-[11px] text-blue-400">
        <span>Enter để gửi · Shift + Enter xuống dòng</span>
        <span>
          {value.length}/{MAX_INPUT_LENGTH}
        </span>
      </div>
    </div>
  );
}
