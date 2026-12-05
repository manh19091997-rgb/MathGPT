import Link from "next/link";
import { Suspense } from "react";

import ErrorStats from "@/components/teacher/ErrorStats";
import TopicStats from "@/components/teacher/TopicStats";
import { groupWeakStudents } from "@/lib/topics";

import EmptyState from "@/components/ui/EmptyState";
import MathText from "@/components/ui/MathText";
import StageNotice from "@/components/ui/StageNotice";
import { requireTeacher } from "@/lib/auth/teacher";
import { listClassesForTeacher } from "@/lib/db/classes";
import { getDashboardInsights } from "@/lib/db/reports";

type DashboardSearchParams = Promise<{ class?: string | string[] }>;

export default function TeacherDashboardPage({
  searchParams,
}: {
  searchParams: DashboardSearchParams;
}) {
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold text-blue-950">Tổng quan</h1>
      </div>

      <Suspense fallback={<p className="text-sm text-blue-600">Đang tải số liệu…</p>}>
        <DashboardStats searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function DashboardStats({
  searchParams,
}: {
  searchParams: DashboardSearchParams;
}) {
  const teacher = await requireTeacher();
  const classes = await listClassesForTeacher(teacher.id);
  const { class: requested } = await searchParams;
  const classId = classes.find((klass) => klass.id === requested)?.id;
  const insights = await getDashboardInsights(teacher.id, classId);

  const totalClasses = classes.length;
  const weakStudents = groupWeakStudents(insights.topicStats);

  return (
    <>
      {totalClasses === 0 ? (
        <StageNotice>
          Bạn chưa có lớp nào. Hãy tạo lớp đầu tiên tại mục{" "}
          <strong>Lớp học</strong> để bắt đầu.
        </StageNotice>
      ) : null}

      {totalClasses > 1 ? (
        <nav aria-label="Lọc theo lớp" className="flex flex-wrap gap-2">
          {[{ id: undefined, name: "Tất cả lớp" }, ...classes].map((klass) => (
            <Link
              key={klass.id ?? "all"}
              href={klass.id ? `/dashboard?class=${klass.id}` : "/dashboard"}
              aria-current={klass.id === classId ? "page" : undefined}
              className={`rounded-full px-3 py-1 text-sm font-medium ${
                klass.id === classId
                  ? "bg-blue-600 text-white"
                  : "bg-blue-50 text-blue-700 hover:bg-blue-100"
              }`}
            >
              {klass.name}
            </Link>
          ))}
        </nav>
      ) : null}

      <section className="flex flex-col gap-4">
        <div className="rounded-3xl border border-blue-100 bg-white px-5 py-5 shadow-sm">
          <h2 className="text-lg font-semibold text-blue-950">
            Lỗi thường gặp
          </h2>
          <ErrorStats stats={insights.errorStats} />
        </div>

        <div className="rounded-3xl border border-blue-100 bg-white px-5 py-5 shadow-sm">
          <h2 className="text-lg font-semibold text-blue-950">
            Dạng bài đang yếu
          </h2>
          <TopicStats stats={insights.topicStats} />
        </div>

        <div className="rounded-3xl border border-blue-100 bg-white px-5 py-5 shadow-sm">
          <h2 className="text-lg font-semibold text-blue-950">
            Học sinh đang yếu dạng nào
          </h2>
          {weakStudents.length === 0 ? (
            <p className="mt-2 text-sm text-blue-600">
              Chưa có học sinh nào làm sai bài đã chọn dạng.
            </p>
          ) : (
            <ul className="mt-2 flex flex-col divide-y divide-blue-50">
              {weakStudents.map((student) => (
                <li key={student.memberId} className="py-2 text-sm">
                  <Link
                    href={`/students/${student.memberId}`}
                    className="font-medium text-blue-600 hover:underline"
                  >
                    {student.name}
                  </Link>
                  <p className="text-xs text-blue-700">
                    {student.topics
                      .map(
                        (t) =>
                          `${t.topic} (khối ${t.grade}, sai ${t.wrongCount}/${t.submissionCount})`,
                      )
                      .join(" · ")}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>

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
                    <MathText text={item.assignmentName} /> ·{" "}
                    {item.studentCount} học sinh từng làm sai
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
