import Link from "next/link";
import { Suspense } from "react";

import EmptyState from "@/components/ui/EmptyState";
import { requireTeacher } from "@/lib/auth/teacher";
import { listAssignmentsForTeacher } from "@/lib/db/assignments";

/** Nhãn trạng thái bài tập. */
const STATUS_LABELS: Record<string, string> = {
  draft: "Bản nháp",
  published: "Đã giao",
  closed: "Đã đóng",
};

/**
 * Danh sách bài tập của giáo viên — dữ liệu thật từ cơ sở dữ liệu.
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

      <Suspense fallback={<p className="text-sm text-blue-600">Đang tải danh sách bài tập…</p>}>
        <AssignmentList />
      </Suspense>
    </div>
  );
}

async function AssignmentList() {
  const teacher = await requireTeacher();
  const assignments = await listAssignmentsForTeacher(teacher.id);

  if (assignments.length === 0) {
    return (
      <EmptyState
        title="Chưa có bài tập nào"
        description="Bấm “Tạo bài tập mới” để soạn bài, thêm câu hỏi và giao cho lớp của bạn."
      />
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {assignments.map((assignment) => (
        <Link
          key={assignment.id}
          href={`/assignments/${assignment.id}`}
          className="rounded-3xl border border-blue-100 bg-white px-5 py-5 shadow-sm transition-shadow hover:shadow-md"
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <h2 className="text-lg font-semibold text-blue-950">
              {assignment.name}
            </h2>
            <span
              className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                assignment.status === "published"
                  ? "bg-green-50 text-green-700"
                  : assignment.status === "draft"
                    ? "bg-blue-50 text-blue-600"
                    : "bg-blue-50 text-blue-400"
              }`}
            >
              {STATUS_LABELS[assignment.status]}
            </span>
          </div>
          <p className="mt-1 text-sm text-blue-700">
            Lớp: <strong>{assignment.className}</strong> ·{" "}
            {assignment.questionCount} câu hỏi · {assignment.max_score} điểm
          </p>
          <p className="mt-1 text-xs text-blue-500">
            {assignment.due_at
              ? `Hạn nộp: ${new Date(assignment.due_at).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" })}`
              : "Chưa đặt hạn nộp"}
          </p>
        </Link>
      ))}
    </div>
  );
}
