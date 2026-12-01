import Link from "next/link";
import type { ReactNode } from "react";

import Logo from "@/components/layout/Logo";

const STUDENT_LINKS = [
  { href: "/me", label: "Bài tập của em" },
] as const;

export default function StudentLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-full flex-1 flex-col">
      <header className="sticky top-0 z-10 border-b border-blue-100 bg-white/90 backdrop-blur">
        <div className="mx-auto flex w-full max-w-6xl items-center gap-3 px-4 py-3">
          <Link href="/" className="flex items-center gap-2.5 hover:opacity-80">
            <Logo size={36} />
            <div className="hidden flex-col sm:flex">
              <span className="text-base font-bold leading-tight text-blue-950">
                MathGPT
              </span>
              <span className="text-xs leading-tight text-blue-600">
                Cổng học sinh
              </span>
            </div>
          </Link>
          <nav className="ml-auto flex items-center gap-2">
            {STUDENT_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="rounded-full px-3.5 py-1.5 text-sm font-medium text-blue-700 hover:bg-blue-50"
              >
                {link.label}
              </Link>
            ))}
            <Link
              href="/join"
              className="rounded-full border border-blue-200 px-3.5 py-1.5 text-sm font-medium text-blue-700 hover:bg-blue-50"
            >
              Tham gia lớp
            </Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">{children}</main>
    </div>
  );
}
