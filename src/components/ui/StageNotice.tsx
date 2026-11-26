import type { ReactNode } from "react";

interface StageNoticeProps {
  /** Nội dung thông báo. */
  children: ReactNode;
}

/**
 * Banner thông báo trung thực về giới hạn của giai đoạn hiện tại.
 * Dùng để người dùng luôn biết chức năng nào đã hoạt động thật,
 * chức năng nào còn chờ giai đoạn sau — không có nút giả.
 */
export default function StageNotice({ children }: StageNoticeProps) {
  return (
    <div className="rounded-2xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm leading-relaxed text-blue-800">
      {children}
    </div>
  );
}
