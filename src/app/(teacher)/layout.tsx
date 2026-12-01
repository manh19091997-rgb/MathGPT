import Link from "next/link";
import { Suspense } from "react";
import type { ReactNode } from "react";

import Logo from "@/components/layout/Logo";
import SiteNav from "@/components/layout/SiteNav";
import TeacherUserMenu from "@/components/teacher/TeacherUserMenu";

const TEACHER_LINKS = [
  { href: "/dashboard", label: "Tổng quan" },
  { href: "/classes", label: "Lớp học" },
  { href: "/students", label: "Học sinh" },
  { href: "/assignments", label: "Bài tập" },
] as const;

export default function TeacherLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-full flex-1 flex-col">
      <header className="sticky top-0 z-10 border-b border-blue-100 bg-white/90 backdrop-blur">
        <div className="mx-auto flex w-full max-w-6xl items-center gap-3 px-4 py-3">
          <Link href="/" className="flex items-center gap-2.5 hover:opacity-80">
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
