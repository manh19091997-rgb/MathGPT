"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

interface NavLink {
  href: string;
  label: string;
}

interface SiteNavProps {
  links: readonly NavLink[];
  children?: ReactNode;
}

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
                    ? "bg-blue-600 text-white shadow-sm hover:bg-blue-700"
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
