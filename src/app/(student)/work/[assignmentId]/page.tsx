import { redirect } from "next/navigation";
import { Suspense } from "react";

import Workbench from "@/components/student/Workbench";
import EmptyState from "@/components/ui/EmptyState";
import MathText from "@/components/ui/MathText";
import { getCurrentStudent } from "@/lib/auth/studentSession";
import { getAssignmentForStudent } from "@/lib/db/submissions";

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
      <h1 className="sr-only">
        <MathText text={assignment.name} />
      </h1>
      <Workbench
        key={student.memberId}
        assignment={assignment}
        studentName={student.displayName}
      />
    </div>
  );
}
