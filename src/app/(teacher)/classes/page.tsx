import Link from "next/link";

import EmptyState from "@/components/ui/EmptyState";
import StageNotice from "@/components/ui/StageNotice";

/**
 * Danh sách lớp học của giáo viên.
 * Giai đoạn 1: hiển thị trạng thái rỗng trung thực (chưa có lớp nào).
 */
export default function ClassesPage() {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-blue-950">Lớp học</h1>
          <p className="mt-1 text-sm text-blue-700">
            Tạo lớp, lấy mã tham gia và quản lý danh sách học sinh.
          </p>
        </div>
        <Link
          href="/classes/new"
          className="rounded-2xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
        >
          Tạo lớp mới
        </Link>
      </div>

      <StageNotice>
        <strong>Giai đoạn 1 – Chưa kết nối cơ sở dữ liệu:</strong> danh sách lớp
        thật sẽ hiển thị tại đây từ Giai đoạn 2.
      </StageNotice>

      <EmptyState
        title="Chưa có lớp nào"
        description="Khi cơ sở dữ liệu được kết nối (Giai đoạn 2), các lớp bạn tạo sẽ xuất hiện tại đây kèm mã tham gia và danh sách học sinh."
      />
    </div>
  );
}
