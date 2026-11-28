import Link from "next/link";
import { Suspense } from "react";

import EmptyState from "@/components/ui/EmptyState";
import MathText from "@/components/ui/MathText";
import StageNotice from "@/components/ui/StageNotice";
import { requireTeacher } from "@/lib/auth/teacher";
import { getAssignmentReport } from "@/lib/db/reports";
import { ERROR_KIND_LABELS } from "@/types/domain";

/**
 * Báo cáo chi tiết một bài tập (Phần X – đặc tả):
 * tiến độ từng học sinh, câu hỏi sai nhiều, lỗi sai phổ biến.
 *
 * `instant = false`: tuyến động chờ máy chủ trả trọn trang.
 */
export const instant = false;

export default function AssignmentReportPage({
  params,
}: {
  params: Promise<{ assignmentId: string }>;
}) {
  return (
    <Suspense fallback={<p className="text-sm text-blue-600">Đang tải báo cáo…</p>}>
      <ReportView params={params} />
    </Suspense>
  );
}

const STATUS_LABELS: Record<string, string> = {
  in_progress: "Đang làm",
  submitted: "Đã nộp",
  graded: "Đã chấm",
};

async function ReportView({
  params,
}: {
  params: Promise<{ assignmentId: string }>;
}) {
  const { assignmentId } = await params;
  const teacher = await requireTeacher();
  const report = await getAssignmentReport(teacher.id, assignmentId);

  if (!report) {
    return (
      <EmptyState
        title="Không tìm thấy bài tập"
        description="Bài tập này không tồn tại hoặc không thuộc quyền quản lý của bạn."
      />
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold text-blue-950">
          Báo cáo: {report.name}
        </h1>
        <p className="mt-1 text-sm text-blue-700">
          <Link
            href={`/assignments/${report.id}`}
            className="text-blue-600 hover:underline"
          >
            ← Quay lại bài tập
          </Link>
        </p>
      </div>

      {/* ===== Tổng quan ===== */}
      <section
        aria-label="Tiến độ"
        className="grid grid-cols-2 gap-4 lg:grid-cols-4"
      >
        <div className="rounded-3xl border border-blue-100 bg-white px-5 py-4 shadow-sm">
          <p className="text-xs font-medium text-blue-600">Tổng số học sinh</p>
          <p className="mt-1 text-2xl font-bold text-blue-950">
            {report.totals.students}
          </p>
        </div>
        <div className="rounded-3xl border border-blue-100 bg-white px-5 py-4 shadow-sm">
          <p className="text-xs font-medium text-blue-600">Đã bắt đầu</p>
          <p className="mt-1 text-2xl font-bold text-blue-950">
            {report.totals.students - report.totals.notStarted}
          </p>
        </div>
        <div className="rounded-3xl border border-blue-100 bg-white px-5 py-4 shadow-sm">
          <p className="text-xs font-medium text-blue-600">Đã nộp</p>
          <p className="mt-1 text-2xl font-bold text-blue-950">
            {report.totals.submitted}
          </p>
        </div>
        <div className="rounded-3xl border border-blue-100 bg-white px-5 py-4 shadow-sm">
          <p className="text-xs font-medium text-blue-600">Số lần dùng gợi ý</p>
          <p className="mt-1 text-2xl font-bold text-blue-950">
            {report.totals.hintsUsed}
          </p>
        </div>
      </section>

      {/* ===== Bảng học sinh ===== */}
      <section className="rounded-3xl border border-blue-100 bg-white px-6 py-5 shadow-sm">
        <h2 className="text-lg font-semibold text-blue-950">
          Tiến độ từng học sinh
        </h2>
        {report.students.length === 0 ? (
          <p className="mt-3 text-sm text-blue-600">
            Chưa có học sinh nào trong bài tập này.
          </p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-blue-100 text-xs text-blue-600">
                  <th className="py-2 pr-4 font-medium">Học sinh</th>
                  <th className="py-2 pr-4 font-medium">Trạng thái</th>
                  <th className="py-2 pr-4 font-medium">Số bước</th>
                  <th className="py-2 pr-4 font-medium">Gợi ý</th>
                  <th className="py-2 pr-4 font-medium">Nhận xét AI</th>
                  <th className="py-2 pr-4 font-medium">Điểm</th>
                  <th className="py-2 font-medium">Chi tiết</th>
                </tr>
              </thead>
              <tbody>
                {report.students.map((student) => (
                  <tr
                    key={student.submissionId}
                    className="border-b border-blue-50"
                  >
                    <td className="py-2.5 pr-4 font-medium text-blue-950">
                      {student.displayName}
                    </td>
                    <td className="py-2.5 pr-4 text-blue-700">
                      {STATUS_LABELS[student.status] ?? student.status}
                    </td>
                    <td className="py-2.5 pr-4 text-blue-700">
                      {student.stepCount}
                    </td>
                    <td className="py-2.5 pr-4 text-blue-700">
                      {student.hintCount}
                    </td>
                    <td className="py-2.5 pr-4 text-blue-700">
                      {student.feedbackCount}
                    </td>
                    <td className="py-2.5 pr-4 text-blue-700">
                      {student.score !== null
                        ? `${student.score}/${report.maxScore}`
                        : "—"}
                    </td>
                    <td className="py-2.5">
                      <Link
                        href={`/students/${student.memberId}`}
                        className="text-blue-600 hover:underline"
                      >
                        Xem quá trình →
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* ===== Câu hỏi sai nhiều ===== */}
      <section className="rounded-3xl border border-blue-100 bg-white px-6 py-5 shadow-sm">
        <h2 className="text-lg font-semibold text-blue-950">
          Câu hỏi có tỷ lệ sai cao
        </h2>
        {report.questionStats.length === 0 ? (
          <p className="mt-3 text-sm text-blue-600">Chưa có dữ liệu phân tích.</p>
        ) : (
          <ul className="mt-3 flex flex-col divide-y divide-blue-50">
            {report.questionStats.map((question) => (
              <li key={question.questionId} className="py-3">
                <div className="text-sm font-medium text-blue-950">
                  Câu {question.position}: <MathText text={question.content} />
                </div>
                <p className="mt-1 text-xs text-blue-600">
                  {question.analyzedSteps} bước đã phân tích ·{" "}
                  <strong className="text-green-700">
                    {question.correctSteps} đúng
                  </strong>{" "}
                  ·{" "}
                  <strong className="text-red-600">
                    {question.incorrectSteps} sai
                  </strong>
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* ===== Lỗi sai phổ biến ===== */}
      <section className="rounded-3xl border border-blue-100 bg-white px-6 py-5 shadow-sm">
        <h2 className="text-lg font-semibold text-blue-950">Lỗi sai phổ biến</h2>
        {report.errorKinds.length === 0 ? (
          <p className="mt-3 text-sm text-blue-600">Chưa ghi nhận lỗi nào.</p>
        ) : (
          <ul className="mt-3 flex flex-col gap-2">
            {report.errorKinds.map((item) => (
              <li key={item.kind} className="flex items-center gap-2 text-sm">
                <span className="rounded-full bg-red-50 px-3 py-1 font-medium text-red-700">
                  {ERROR_KIND_LABELS[item.kind] ?? item.kind}
                </span>
                <span className="text-blue-600">{item.count} lần</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <StageNotice>
        Số liệu phản ánh <strong>quá trình làm bài</strong> của học sinh. Theo
        quy tắc sư phạm, không nên kết luận về năng lực học sinh chỉ qua một bài
        làm — hãy xem lịch sử qua nhiều bài tại trang chi tiết từng học sinh.
      </StageNotice>
    </div>
  );
}
