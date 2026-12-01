import { Suspense } from "react";

import StudentDirectory from "@/components/teacher/StudentDirectory";
import EmptyState from "@/components/ui/EmptyState";
import { requireTeacher } from "@/lib/auth/teacher";
import { listStudentsByClassForTeacher } from "@/lib/db/classes";

export default function StudentsPage() {
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold text-blue-950">Học sinh</h1>
        <p className="mt-1 text-sm text-blue-700">
          Toàn bộ học sinh trong các lớp của bạn, nhóm theo từng lớp.
        </p>
      </div>

      <Suspense
        fallback={<p className="text-sm text-blue-600">Đang tải danh sách học sinh…</p>}
      >
        <StudentDirectoryLoader />
      </Suspense>
    </div>
  );
}

async function StudentDirectoryLoader() {
  const teacher = await requireTeacher();
  const groups = await listStudentsByClassForTeacher(teacher.id);

  const total = groups.reduce((sum, group) => sum + group.members.length, 0);
  if (total === 0) {
    return (
      <EmptyState
        title="Chưa có học sinh nào"
        description="Tạo lớp và chia sẻ mã tham gia để học sinh vào lớp."
      />
    );
  }

  return <StudentDirectory groups={groups} />;
}
