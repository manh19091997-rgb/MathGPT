"use client";

import { GRADES } from "@/config/app";
import type { Grade } from "@/types/chat";

interface GradeSelectorProps {
  value: Grade;
  onChange: (grade: Grade) => void;
}

export default function GradeSelector({ value, onChange }: GradeSelectorProps) {
  return (
    <div
      className="flex items-center gap-2"
      role="group"
      aria-label="Chọn khối lớp"
    >
      <span className="text-xs font-medium text-blue-800">Lớp:</span>
      <div className="flex gap-1">
        {GRADES.map((grade) => {
          const isActive = grade === value;
          return (
            <button
              key={grade}
              type="button"
              onClick={() => onChange(grade)}
              aria-pressed={isActive}
              className={`rounded-full px-3 py-1 text-sm font-medium transition-colors ${
                isActive
                  ? "bg-blue-600 text-white shadow-sm hover:bg-blue-700"
                  : "bg-blue-50 text-blue-700 hover:bg-blue-100"
              }`}
            >
              {grade}
            </button>
          );
        })}
      </div>
    </div>
  );
}
