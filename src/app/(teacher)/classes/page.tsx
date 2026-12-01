import Link from "next/link";
import { Suspense } from "react";

import { requireTeacher } from "@/lib/auth/teacher";
import { listClassesForTeacher } from "@/lib/db/classes";
import { CopyJoinCodeButton } from "@/components/teacher/ClassActions";
import EmptyState from "@/components/ui/EmptyState";

export default function ClassesPage() {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-blue-950">Lớp học</h1>
          <p className="mt-1 text-sm text-blue-700">
            Tạo lớp, lấy mã tham gia và quản lý danh sách học sinh.
          </p>
        </div>
        <Link
          href="/classes/new"
          className="rounded-2xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
        >
          Tạo lớp mới
        </Link>
      </div>

      <Suspense fallback={<p className="text-sm text-blue-600">Đang tải danh sách lớp…</p>}>
        <ClassList />
      </Suspense>
    </div>
  );
}

async function ClassList() {
  const teacher = await requireTeacher();
  const classes = await listClassesForTeacher(teacher.id);

  if (classes.length === 0) {
    return (
      <EmptyState
        title="Chưa có lớp nào"
        description="Bấm “Tạo lớp mới” để tạo lớp đầu tiên và nhận mã tham gia cho học sinh."
      />
    );
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {classes.map((klass) => (
        <div
          key={klass.id}
          className="relative rounded-3xl border border-blue-100 bg-white px-5 py-5 shadow-sm transition-shadow hover:shadow-md"
        >
          <Link href={`/classes/${klass.id}`} className="block">
            <div className="flex items-start justify-between gap-2">
              <h2 className="text-lg font-semibold text-blue-950">{klass.name}</h2>
              <span
                className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                  klass.status === "active"
                    ? "bg-green-50 text-green-700"
                    : "bg-blue-50 text-blue-600"
                }`}
              >
                {klass.status === "active" ? "Đang mở" : "Đã đóng"}
              </span>
            </div>
            <p className="mt-1 text-sm text-blue-700">
              Khối {klass.grade} · {klass.activeMemberCount}/{klass.memberCount}{" "}
              học sinh đang hoạt động
            </p>
            <p className="mt-2 text-sm text-blue-600">
              Mã lớp: <strong className="tracking-wider">{klass.join_code}</strong>
            </p>
          </Link>
          {/* Ngoài <Link> để bấm copy không mở trang lớp. */}
          <div className="absolute bottom-4 right-5">
            <CopyJoinCodeButton code={klass.join_code} />
          </div>
        </div>
      ))}
    </div>
  );
}
