import { Suspense } from "react";

import EmptyState from "@/components/ui/EmptyState";
import MathText from "@/components/ui/MathText";
import StageNotice from "@/components/ui/StageNotice";
import { requireTeacher } from "@/lib/auth/teacher";
import { listClassesForTeacher } from "@/lib/db/classes";
import { getDashboardInsights } from "@/lib/db/reports";

export default function TeacherDashboardPage() {
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold text-blue-950">Tổng quan</h1>
      </div>

      <Suspense fallback={<p className="text-sm text-blue-600">Đang tải số liệu…</p>}>
        <DashboardStats />
      </Suspense>
    </div>
  );
}

async function DashboardStats() {
  const teacher = await requireTeacher();
  const [classes, insights] = await Promise.all([
    listClassesForTeacher(teacher.id),
    getDashboardInsights(teacher.id),
  ]);

  const totalClasses = classes.length;

  return (
    <>
      {totalClasses === 0 ? (
        <StageNotice>
          Bạn chưa có lớp nào. Hãy tạo lớp đầu tiên tại mục{" "}
          <strong>Lớp học</strong> để bắt đầu.
        </StageNotice>
      ) : null}

      <section className="flex flex-col gap-4">
        <div className="flex flex-col gap-3 rounded-3xl border border-blue-100 bg-white px-5 py-5 shadow-sm">
          <h2 className="text-lg font-semibold text-blue-950">
            Bài tập học sinh hay sai
          </h2>
          {insights.topErrorProblems.length === 0 ? (
            <EmptyState
              title="Chưa có dữ liệu"
              description="Khi học sinh làm bài và gia sư AI phân tích, các bài tập hay bị sai sẽ hiển thị tại đây."
            />
          ) : (
            <ul className="flex flex-col divide-y divide-blue-50">
              {insights.topErrorProblems.map((item, index) => (
                <li key={index} className="py-2.5">
                  <p className="text-sm font-medium text-blue-950">
                    <MathText text={item.problemContent} />
                  </p>
                  <p className="mt-0.5 text-xs text-blue-600">
                    <MathText text={item.assignmentName} />
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </>
  );
}
