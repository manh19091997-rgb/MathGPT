import { Suspense } from "react";

import EmptyState from "@/components/ui/EmptyState";
import StageNotice from "@/components/ui/StageNotice";
import StatCard from "@/components/ui/StatCard";
import { requireTeacher } from "@/lib/auth/teacher";
import { listClassesForTeacher } from "@/lib/db/classes";

/**
 * Dashboard giáo viên.
 *
 * Nguyên tắc: KHÔNG hiển thị số liệu giả. Số lớp và số học sinh lấy
 * từ cơ sở dữ liệu thật. Các chỉ số về bài tập sẽ hiển thị từ Giai
 * đoạn 3 khi tính năng bài tập hoàn thành.
 */
export default function TeacherDashboardPage() {
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold text-blue-950">Tổng quan</h1>
        <p className="mt-1 text-sm text-blue-700">
          Số liệu lớp và học sinh lấy trực tiếp từ cơ sở dữ liệu của hệ thống.
        </p>
      </div>

      <Suspense fallback={<p className="text-sm text-blue-600">Đang tải số liệu…</p>}>
        <DashboardStats />
      </Suspense>
    </div>
  );
}

async function DashboardStats() {
  const teacher = await requireTeacher();
  const classes = await listClassesForTeacher(teacher.id);

  const totalClasses = classes.length;
  const totalStudents = classes.reduce(
    (sum, klass) => sum + klass.activeMemberCount,
    0,
  );

  return (
    <>
      <section aria-label="Chỉ số tổng quan" className="grid grid-cols-2 gap-4 lg:grid-cols-3">
        <StatCard
          label="Tổng số lớp"
          value={String(totalClasses)}
          note="Dữ liệu thật từ cơ sở dữ liệu"
        />
        <StatCard
          label="Tổng số học sinh"
          value={String(totalStudents)}
          note="Học sinh đang hoạt động"
        />
        <StatCard label="Bài tập đã giao" note="Tính năng bài tập – Giai đoạn 3" />
        <StatCard label="Bài đang chờ hoàn thành" note="Tính năng bài tập – Giai đoạn 3" />
        <StatCard label="Bài đã hoàn thành" note="Tính năng bài tập – Giai đoạn 3" />
        <StatCard label="Tỷ lệ hoàn thành" note="Tính năng bài tập – Giai đoạn 3" />
      </section>

      {totalClasses === 0 ? (
        <StageNotice>
          Bạn chưa có lớp nào. Hãy tạo lớp đầu tiên tại mục{" "}
          <strong>Lớp học</strong> để bắt đầu.
        </StageNotice>
      ) : null}

      <section className="grid gap-4 lg:grid-cols-2">
        <div className="flex flex-col gap-3 rounded-3xl border border-blue-100 bg-white px-5 py-5 shadow-sm">
          <h2 className="text-lg font-semibold text-blue-950">
            Câu hỏi học sinh sai nhiều
          </h2>
          <EmptyState
            title="Chưa có dữ liệu"
            description="Danh sách câu hỏi có tỷ lệ sai cao sẽ hiển thị tại đây khi học sinh bắt đầu làm bài (Giai đoạn 6)."
          />
        </div>

        <div className="flex flex-col gap-3 rounded-3xl border border-blue-100 bg-white px-5 py-5 shadow-sm">
          <h2 className="text-lg font-semibold text-blue-950">
            Dạng toán học sinh còn yếu
          </h2>
          <EmptyState
            title="Chưa có dữ liệu"
            description="Phân tích lỗi sai theo chủ đề sẽ hiển thị tại đây dựa trên quá trình làm bài của học sinh (Giai đoạn 6)."
          />
        </div>
      </section>
    </>
  );
}
