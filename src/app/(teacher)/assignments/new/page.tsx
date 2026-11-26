import Link from "next/link";
import { Suspense } from "react";

import AssignmentComposer from "@/components/teacher/AssignmentComposer";
import EmptyState from "@/components/ui/EmptyState";
import { requireTeacher } from "@/lib/auth/teacher";
import { listClassesForTeacher } from "@/lib/db/classes";

/** Trang tạo bài tập mới. */
export default function NewAssignmentPage() {
  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="text-2xl font-bold text-blue-950">Tạo bài tập mới</h1>
        <p className="mt-1 text-sm text-blue-700">
          Nhập thông tin bài tập, thêm câu hỏi, đáp án chuẩn, hướng dẫn chấm và
          gợi ý bốn cấp. Đáp án chỉ lưu phía máy chủ.
        </p>
      </div>
      <Suspense fallback={<p className="text-sm text-blue-600">Đang tải…</p>}>
        <ComposerWithClasses />
      </Suspense>
    </div>
  );
}

async function ComposerWithClasses() {
  const teacher = await requireTeacher();
  const classes = await listClassesForTeacher(teacher.id);

  if (classes.length === 0) {
    return (
      <EmptyState
        title="Cần tạo lớp trước"
        description="Bài tập được giao cho một lớp cụ thể. Hãy tạo lớp học trước khi tạo bài tập."
        action={
          <Link
            href="/classes/new"
            className="rounded-2xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
          >
            Tạo lớp mới →
          </Link>
        }
      />
    );
  }

  return (
    <AssignmentComposer
      classes={classes.map((klass) => ({
        id: klass.id,
        name: klass.name,
        grade: klass.grade,
      }))}
    />
  );
}
