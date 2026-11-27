import { Suspense } from "react";

import EmptyState from "@/components/ui/EmptyState";
import StageNotice from "@/components/ui/StageNotice";
import StatCard from "@/components/ui/StatCard";
import { requireTeacher } from "@/lib/auth/teacher";
import { listAssignmentsForTeacher } from "@/lib/db/assignments";
import { listClassesForTeacher } from "@/lib/db/classes";
import { getDashboardInsights } from "@/lib/db/reports";
import { ERROR_KIND_LABELS } from "@/types/domain";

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
  const assignments = await listAssignmentsForTeacher(teacher.id);
  const insights = await getDashboardInsights(teacher.id);

  const totalClasses = classes.length;
  const totalStudents = classes.reduce(
    (sum, klass) => sum + klass.activeMemberCount,
    0,
  );
  const assignedCount = assignments.filter((a) => a.status === "published").length;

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
        <StatCard
          label="Bài tập đã giao"
          value={String(assignedCount)}
          note="Bài đã xuất bản cho lớp"
        />
        <StatCard
          label="Bài đang chờ hoàn thành"
          note="Xem chi tiết tại báo cáo từng bài tập"
        />
        <StatCard
          label="Bài đã hoàn thành"
          note="Xem chi tiết tại báo cáo từng bài tập"
        />
        <StatCard
          label="Tỷ lệ hoàn thành"
          note="Xem chi tiết tại báo cáo từng bài tập"
        />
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
          {insights.topErrorQuestions.length === 0 ? (
            <EmptyState
              title="Chưa có dữ liệu"
              description="Khi học sinh làm bài và gia sư AI phân tích, các câu hỏi hay bị sai sẽ hiển thị tại đây."
            />
          ) : (
            <ul className="flex flex-col divide-y divide-blue-50">
              {insights.topErrorQuestions.map((item, index) => (
                <li key={index} className="py-2.5">
                  <p className="text-sm font-medium text-blue-950">
                    {item.questionContent}
                  </p>
                  <p className="mt-0.5 text-xs text-blue-600">
                    {item.assignmentName} · {item.incorrectSteps}/
                    {item.analyzedSteps} bước bị đánh giá sai
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="flex flex-col gap-3 rounded-3xl border border-blue-100 bg-white px-5 py-5 shadow-sm">
          <h2 className="text-lg font-semibold text-blue-950">
            Dạng toán học sinh còn yếu
          </h2>
          {insights.errorKinds.length === 0 ? (
            <EmptyState
              title="Chưa có dữ liệu"
              description="Phân tích lỗi sai theo loại sẽ hiển thị tại đây dựa trên quá trình làm bài của học sinh."
            />
          ) : (
            <>
              <ul className="flex flex-col gap-2">
                {insights.errorKinds.map((item) => (
                  <li key={item.kind} className="flex items-center gap-2 text-sm">
                    <span className="rounded-full bg-red-50 px-3 py-1 font-medium text-red-700">
                      {ERROR_KIND_LABELS[item.kind] ?? item.kind}
                    </span>
                    <span className="text-blue-600">{item.count} lần</span>
                  </li>
                ))}
              </ul>
              <p className="text-xs text-blue-500">
                Tổng số lần học sinh dùng gợi ý:{" "}
                <strong>{insights.totalHintsUsed}</strong>
              </p>
            </>
          )}
        </div>
      </section>
    </>
  );
}
