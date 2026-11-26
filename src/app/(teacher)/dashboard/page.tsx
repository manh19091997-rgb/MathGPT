import EmptyState from "@/components/ui/EmptyState";
import StageNotice from "@/components/ui/StageNotice";
import StatCard from "@/components/ui/StatCard";

/**
 * Dashboard giáo viên (Giai đoạn 1 – bố cục giao diện).
 *
 * Nguyên tắc: KHÔNG hiển thị số liệu giả. Khi chưa có cơ sở dữ liệu,
 * các chỉ số hiển thị dấu gạch ngang kèm ghi chú rõ ràng.
 * Số liệu thật sẽ được lấy từ Giai đoạn 2 và Giai đoạn 6.
 */
export default function TeacherDashboardPage() {
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold text-blue-950">Tổng quan</h1>
        <p className="mt-1 text-sm text-blue-700">
          Toàn bộ số liệu bên dưới sẽ được lấy từ cơ sở dữ liệu thật của hệ
          thống.
        </p>
      </div>

      <StageNotice>
        <strong>Giai đoạn 1 – Chưa có dữ liệu:</strong> cơ sở dữ liệu sẽ được kết
        nối từ Giai đoạn 2. Sau đó, các chỉ số dưới đây hiển thị số liệu thực tế
        của lớp và bài tập.
      </StageNotice>

      <section aria-label="Chỉ số tổng quan" className="grid grid-cols-2 gap-4 lg:grid-cols-3">
        <StatCard label="Tổng số lớp" />
        <StatCard label="Tổng số học sinh" />
        <StatCard label="Bài tập đã giao" />
        <StatCard label="Bài đang chờ hoàn thành" />
        <StatCard label="Bài đã hoàn thành" />
        <StatCard label="Tỷ lệ hoàn thành" />
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <div className="flex flex-col gap-3 rounded-3xl border border-blue-100 bg-white px-5 py-5 shadow-sm">
          <h2 className="text-lg font-semibold text-blue-950">
            Câu hỏi học sinh sai nhiều
          </h2>
          <EmptyState
            title="Chưa có dữ liệu"
            description="Danh sách câu hỏi có tỷ lệ sai cao sẽ hiển thị tại đây khi học sinh bắt đầu làm bài."
          />
        </div>

        <div className="flex flex-col gap-3 rounded-3xl border border-blue-100 bg-white px-5 py-5 shadow-sm">
          <h2 className="text-lg font-semibold text-blue-950">
            Dạng toán học sinh còn yếu
          </h2>
          <EmptyState
            title="Chưa có dữ liệu"
            description="Phân tích lỗi sai theo chủ đề sẽ hiển thị tại đây dựa trên quá trình làm bài của học sinh."
          />
        </div>
      </section>
    </div>
  );
}
