import type { ReactNode } from "react";

interface EmptyStateProps {
  /** Tiêu đề ngắn. */
  title: string;
  /** Mô tả — nên nói rõ vì sao chưa có dữ liệu. */
  description: string;
  /** Hành động gợi ý (nút, liên kết) — tùy chọn. */
  action?: ReactNode;
}

/**
 * Trạng thái rỗng trung thực: dùng khi chưa có dữ liệu thật.
 * KHÔNG dùng số liệu hay nội dung giả để lấp đầy giao diện.
 */
export default function EmptyState({
  title,
  description,
  action,
}: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-3xl border border-dashed border-blue-200 bg-blue-50/40 px-6 py-10 text-center">
      <p className="font-semibold text-blue-900">{title}</p>
      <p className="max-w-md text-sm text-blue-600">{description}</p>
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}
