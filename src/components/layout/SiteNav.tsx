"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

interface NavLink {
  /** Đường dẫn điều hướng. */
  href: string;
  /** Nhãn hiển thị. */
  label: string;
}

interface SiteNavProps {
  /** Danh sách liên kết điều hướng của cổng. */
  links: readonly NavLink[];
  /** Nội dung bên phải thanh điều hướng (tùy chọn). */
  children?: ReactNode;
}

/**
 * Thanh điều hướng dùng chung cho hai cổng.
 * Tự động làm nổi liên kết của trang hiện tại.
 */
export default function SiteNav({ links, children }: SiteNavProps) {
  const pathname = usePathname();

  return (
    <nav className="border-b border-blue-100 bg-white/90 backdrop-blur">
      <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
        <div className="flex flex-wrap items-center gap-1">
          {links.map((link) => {
            const isActive =
              pathname === link.href || pathname.startsWith(`${link.href}/`);
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={isActive ? "page" : undefined}
                className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors ${
                  isActive
                    ? "bg-blue-600 text-white shadow-sm"
                    : "text-blue-700 hover:bg-blue-50"
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </div>
        {children ? <div className="ml-auto flex items-center gap-2">{children}</div> : null}
      </div>
    </nav>
  );
}
