import { redirect } from "next/navigation";
import { Suspense } from "react";

import Workbench from "@/components/student/Workbench";
import EmptyState from "@/components/ui/EmptyState";
import { getCurrentStudent } from "@/lib/auth/studentSession";
import { getAssignmentForStudent } from "@/lib/db/submissions";

/**
 * Trang làm bài của học sinh — giao diện ba khu vực:
 * A. Đề bài (từ bài tập giáo viên đã giao) · B. Bài làm · C. Gia sư AI.
 *
 * Học sinh chỉ thấy đề bài và BÀI LÀM CỦA MÌNH — đáp án, gợi ý,
 * hướng dẫn chấm không bao giờ được gửi xuống trang này.
 *
 * `instant = false`: tuyến động chờ máy chủ trả trọn trang.
 */
export const instant = false;

export default function WorkPage({
  params,
}: {
  params: Promise<{ assignmentId: string }>;
}) {
  return (
    <Suspense fallback={<p className="text-sm text-blue-600">Đang tải bài tập…</p>}>
      <WorkView params={params} />
    </Suspense>
  );
}

async function WorkView({
  params,
}: {
  params: Promise<{ assignmentId: string }>;
}) {
  const { assignmentId } = await params;
  const student = await getCurrentStudent();
  if (!student) redirect("/join");

  const assignment = await getAssignmentForStudent(student, assignmentId);
  if (!assignment) {
    return (
      <EmptyState
        title="Không tìm thấy bài tập"
        description="Bài tập này không tồn tại, chưa được giao hoặc không thuộc lớp của em."
      />
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-2xl font-bold text-blue-950">{assignment.name}</h1>
        <p className="mt-1 text-sm text-blue-700">
          Giải bài theo từng bước, lưu tiến độ và nộp bài khi hoàn thành.
        </p>
      </div>
      <Workbench assignment={assignment} studentName={student.displayName} />
    </div>
  );
}
