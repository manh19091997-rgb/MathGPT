interface StatCardProps {
  /** Tên chỉ số. */
  label: string;
  /**
   * Giá trị hiển thị. Giai đoạn 1 chưa có cơ sở dữ liệu nên
   * để trống — thẻ sẽ hiển thị dấu gạch ngang thay vì số liệu giả.
   */
  value?: string;
  /** Ghi chú giải thích nguồn số liệu. */
  note?: string;
}

/** Thẻ chỉ số cho Dashboard giáo viên. */
export default function StatCard({ label, value, note }: StatCardProps) {
  return (
    <div className="rounded-3xl border border-blue-100 bg-white px-5 py-4 shadow-sm">
      <p className="text-xs font-medium text-blue-600">{label}</p>
      <p className="mt-1 text-2xl font-bold text-blue-950">{value ?? "—"}</p>
      <p className="mt-1 text-[11px] text-blue-400">
        {note ?? "Chờ dữ liệu từ cơ sở dữ liệu"}
      </p>
    </div>
  );
}
