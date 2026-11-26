"use client";

import { TUTOR_MODES } from "@/config/app";
import type { TutorMode } from "@/types/chat";

interface ModeSelectorProps {
  /** Chế độ gia sư hiện tại. */
  value: TutorMode;
  /** Hàm gọi lại khi người dùng chọn chế độ khác. */
  onChange: (mode: TutorMode) => void;
}

/** Ô chọn chế độ gia sư: Gợi mở (Socrates) hoặc Giải chi tiết. */
export default function ModeSelector({ value, onChange }: ModeSelectorProps) {
  return (
    <div
      className="flex flex-wrap items-center gap-2"
      role="group"
      aria-label="Chọn chế độ giải"
    >
      <span className="text-xs font-medium text-blue-800">Chế độ:</span>
      {TUTOR_MODES.map((mode) => {
        const isActive = mode.value === value;
        return (
          <button
            key={mode.value}
            type="button"
            onClick={() => onChange(mode.value)}
            aria-pressed={isActive}
            title={mode.description}
            className={`rounded-full border px-3 py-1 text-sm font-medium transition-colors ${
              isActive
                ? "border-blue-600 bg-blue-600 text-white shadow-sm"
                : "border-blue-200 bg-white text-blue-700 hover:border-blue-300 hover:bg-blue-50"
            }`}
          >
            {mode.label}
          </button>
        );
      })}
    </div>
  );
}
