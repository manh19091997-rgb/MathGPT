import Link from "next/link";
import { Suspense } from "react";

import StudentLogoutButton from "@/components/student/StudentLogoutButton";
import EmptyState from "@/components/ui/EmptyState";
import MathText from "@/components/ui/MathText";
import { getCurrentStudent } from "@/lib/auth/studentSession";
import { listAssignmentsForStudent } from "@/lib/db/submissions";

const STATUS_LABELS: Record<string, string> = {
  not_started: "Chưa làm",
  in_progress: "Đang làm",
  submitted: "Đã nộp",
  graded: "Đã chấm",
};

export default function StudentHomePage() {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold text-blue-950">Bài tập của em</h1>

      <Suspense fallback={<p className="text-sm text-blue-600">Đang tải…</p>}>
        <StudentOverview />
      </Suspense>
    </div>
  );
}

async function StudentOverview() {
  const student = await getCurrentStudent();

  if (!student) {
    return (
      <EmptyState
        title="Em chưa tham gia lớp nào"
        description="Nhập mã lớp do giáo viên cung cấp để tham gia lớp học."
        action={
          <Link
            href="/join"
            className="rounded-2xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
          >
            Tham gia lớp ngay →
          </Link>
        }
      />
    );
  }

  const assignments = await listAssignmentsForStudent(student);

  return (
    <>
      <section className="rounded-3xl border border-blue-100 bg-white px-6 py-5 shadow-sm">
        <p className="text-sm text-blue-700">
          Xin chào, <strong className="text-blue-950">{student.displayName}</strong>!
        </p>
        <p className="mt-1 text-sm text-blue-700">
          Lớp: <strong className="text-blue-950">{student.className}</strong>
        </p>
        <div className="mt-4">
          <StudentLogoutButton />
        </div>
      </section>

      {assignments.length === 0 ? (
        <EmptyState
          title="Chưa có bài tập nào"
          description="Khi giáo viên giao bài, danh sách bài tập sẽ hiển thị tại đây kèm trạng thái."
          action={
            <Link
              href="/chat"
              className="rounded-2xl border border-blue-200 bg-white px-5 py-2.5 text-sm font-semibold text-blue-700 hover:bg-blue-50"
            >
              Thử giao diện Gia sư AI →
            </Link>
          }
        />
      ) : (
        <section className="flex flex-col gap-3">
          {assignments.map((assignment) => {
            const isDone =
              assignment.submissionStatus === "submitted" ||
              assignment.submissionStatus === "graded";
            return (
              <Link
                key={assignment.id}
                href={`/work/${assignment.id}`}
                className="rounded-3xl border border-blue-100 bg-white px-5 py-5 shadow-sm transition-shadow hover:shadow-md"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <h2 className="text-lg font-semibold text-blue-950">
                    <MathText text={assignment.name} />
                  </h2>
                  <span
                    className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                      isDone
                        ? "bg-green-50 text-green-700"
                        : assignment.submissionStatus === "in_progress"
                          ? "bg-amber-50 text-amber-700"
                          : "bg-blue-50 text-blue-600"
                    }`}
                  >
                    {STATUS_LABELS[assignment.submissionStatus]}
                  </span>
                </div>
                {assignment.topic ? (
                  <p className="mt-1 text-sm text-blue-700">
                    <MathText text={assignment.topic} />
                  </p>
                ) : null}
              </Link>
            );
          })}
        </section>
      )}

    </>
  );
}
