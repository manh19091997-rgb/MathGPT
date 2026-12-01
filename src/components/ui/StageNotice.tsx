import type { ReactNode } from "react";

interface StageNoticeProps {
  children: ReactNode;
}

export default function StageNotice({ children }: StageNoticeProps) {
  return (
    <div className="rounded-2xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm leading-relaxed text-blue-800">
      {children}
    </div>
  );
}
