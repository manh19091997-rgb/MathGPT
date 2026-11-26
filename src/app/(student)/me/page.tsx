import Link from "next/link";
import { Suspense } from "react";

import StudentLogoutButton from "@/components/student/StudentLogoutButton";
import EmptyState from "@/components/ui/EmptyState";
import StageNotice from "@/components/ui/StageNotice";
import { getCurrentStudent } from "@/lib/auth/studentSession";

/**
 * Trang chủ học sinh: tên, lớp và danh sách bài tập được giao.
 * Danh sách bài tập sẽ hoạt động từ Giai đoạn 3.
 */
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

      <StageNotice>
        Tính năng bài tập sẽ hoạt động từ <strong>Giai đoạn 3</strong>. Khi giáo
        viên giao bài, danh sách bài tập sẽ hiển thị tại đây kèm hạn nộp và trạng
        thái.
      </StageNotice>

      <EmptyState
        title="Chưa có bài tập nào"
        description="Khi có bài tập, em sẽ thấy ba nhóm: Chưa làm, Đang làm, Đã hoàn thành — kèm hạn nộp cho từng bài."
        action={
          <Link
            href="/work"
            className="rounded-2xl border border-blue-200 bg-white px-5 py-2.5 text-sm font-semibold text-blue-700 hover:bg-blue-50"
          >
            Xem trước giao diện làm bài →
          </Link>
        }
      />
    </>
  );
}
