import Link from "next/link";
import { Suspense } from "react";
import type { ReactNode } from "react";

import Logo from "@/components/layout/Logo";
import SiteNav from "@/components/layout/SiteNav";
import TeacherUserMenu from "@/components/teacher/TeacherUserMenu";

/** Các liên kết điều hướng của Teacher Portal. */
const TEACHER_LINKS = [
  { href: "/dashboard", label: "Tổng quan" },
  { href: "/classes", label: "Lớp học" },
  { href: "/assignments", label: "Bài tập" },
] as const;

/**
 * Bộ khung Teacher Portal: logo, điều hướng, khu vực nội dung.
 * Việc đăng nhập thật sẽ hoạt động từ Giai đoạn 2 (Supabase Auth).
 */
export default function TeacherLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-full flex-1 flex-col">
      <header className="sticky top-0 z-10 border-b border-blue-100 bg-white/90 backdrop-blur">
        <div className="mx-auto flex w-full max-w-6xl items-center gap-3 px-4 py-3">
          <Link href="/" className="flex items-center gap-2.5">
            <Logo size={36} />
            <div className="flex flex-col">
              <span className="text-base font-bold leading-tight text-blue-950">
                MathGPT
              </span>
              <span className="text-xs leading-tight text-blue-600">
                Cổng giáo viên
              </span>
            </div>
          </Link>
          <span className="ml-auto rounded-full bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-700">
            Giai đoạn 1 – Giao diện
          </span>
        </div>
      </header>

      <Suspense
        fallback={<div className="h-14 border-b border-blue-100 bg-white/90" />}
      >
        <SiteNav links={TEACHER_LINKS}>
          <Suspense fallback={null}>
            <TeacherUserMenu />
          </Suspense>
        </SiteNav>
      </Suspense>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">{children}</main>
    </div>
  );
}
