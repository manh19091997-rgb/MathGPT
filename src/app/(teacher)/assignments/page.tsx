import Link from "next/link";

import EmptyState from "@/components/ui/EmptyState";
import StageNotice from "@/components/ui/StageNotice";

/**
 * Danh sách bài tập của giáo viên.
 * Giai đoạn 1: hiển thị trạng thái rỗng trung thực (chưa có bài tập nào).
 */
export default function AssignmentsPage() {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-blue-950">Bài tập</h1>
          <p className="mt-1 text-sm text-blue-700">
            Tạo bài tập, thêm câu hỏi, đáp án, hướng dẫn chấm và gợi ý bốn cấp.
          </p>
        </div>
        <Link
          href="/assignments/new"
          className="rounded-2xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
        >
          Tạo bài tập mới
        </Link>
      </div>

      <StageNotice>
        <strong>Giai đoạn 1 – Chưa kết nối cơ sở dữ liệu:</strong> danh sách bài
        tập thật sẽ hiển thị tại đây từ Giai đoạn 3. AI tạo bản nháp bài tập cũng
        sẽ hoạt động ở Giai đoạn 3.
      </StageNotice>

      <EmptyState
        title="Chưa có bài tập nào"
        description="Khi bạn tạo và xuất bản bài tập (Giai đoạn 3), chúng sẽ xuất hiện tại đây kèm trạng thái và số học sinh đã nộp."
      />
    </div>
  );
}
