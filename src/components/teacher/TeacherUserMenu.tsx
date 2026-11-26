import Link from "next/link";

import TeacherActions from "@/components/teacher/TeacherActions";
import { getCurrentTeacher } from "@/lib/auth/teacher";

/**
 * Hiển thị trạng thái đăng nhập của giáo viên trên thanh điều hướng.
 * Đọc phiên — phải nằm trong ranh giới <Suspense> (xem layout).
 */
export default async function TeacherUserMenu() {
  const teacher = await getCurrentTeacher();

  if (!teacher) {
    return (
      <Link
        href="/login"
        className="rounded-full border border-blue-200 px-3.5 py-1.5 text-sm font-medium text-blue-700 hover:bg-blue-50"
      >
        Đăng nhập
      </Link>
    );
  }

  return <TeacherActions displayName={teacher.displayName} />;
}
