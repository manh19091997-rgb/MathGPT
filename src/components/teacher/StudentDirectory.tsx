"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

import { DeactivateMemberButton } from "@/components/teacher/ClassActions";
import EmptyState from "@/components/ui/EmptyState";
import type { ClassDetail } from "@/lib/db/classes";

interface StudentDirectoryProps {
  groups: ClassDetail[];
}

export default function StudentDirectory({ groups }: StudentDirectoryProps) {
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();

  const visible = useMemo(
    () =>
      groups
        .map((group) => {
          if (!q) return { group, members: group.members };
          if (group.name.toLowerCase().includes(q)) return { group, members: group.members };
          const members = group.members.filter((member) =>
            member.display_name.toLowerCase().includes(q),
          );
          return { group, members };
        })
        .filter((entry) => entry.members.length > 0),
    [groups, q],
  );

  const matchCount = visible.reduce((sum, entry) => sum + entry.members.length, 0);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <label htmlFor="student-search" className="sr-only">
          Tìm học sinh
        </label>
        <input
          id="student-search"
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Tìm theo tên học sinh hoặc tên lớp…"
          className="w-full max-w-md rounded-2xl border border-blue-200 bg-white px-4 py-2.5 text-sm text-blue-950 placeholder:text-blue-400 focus:border-blue-400 focus:outline-none"
        />
        {q ? (
          <p aria-live="polite" className="mt-2 text-xs text-blue-500">
            {matchCount} kết quả cho “{query.trim()}”
          </p>
        ) : null}
      </div>

      {visible.length === 0 ? (
        <EmptyState
          title="Không tìm thấy học sinh"
          description="Thử tên khác, hoặc kiểm tra lại tên lớp."
        />
      ) : (
        visible.map(({ group, members }) => (
          <section
            key={group.id}
            className="rounded-3xl border border-blue-100 bg-white px-6 py-5 shadow-sm"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-semibold text-blue-950">
                <Link href={`/classes/${group.id}`} className="hover:text-blue-700">
                  {group.name}
                </Link>
              </h2>
              <span
                className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                  group.status === "active"
                    ? "bg-green-50 text-green-700"
                    : "bg-blue-50 text-blue-600"
                }`}
              >
                {group.status === "active" ? "Đang mở" : "Đã đóng"}
              </span>
            </div>
            <p className="mt-1 text-xs text-blue-500">
              Khối {group.grade} · {members.length} học sinh
            </p>

            <ul className="mt-3 flex flex-col divide-y divide-blue-50">
              {members.map((member) => (
                <li
                  key={member.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-3"
                >
                  <div>
                    <Link
                      href={`/students/${member.id}`}
                      className={`text-sm font-medium hover:underline ${
                        member.is_active
                          ? "text-blue-950"
                          : "text-blue-400 line-through"
                      }`}
                    >
                      {member.display_name}
                    </Link>
                    <p className="text-xs text-blue-500">
                      Tham gia:{" "}
                      {new Date(member.joined_at).toLocaleString("vi-VN", {
                        timeZone: "Asia/Ho_Chi_Minh",
                      })}
                      {!member.is_active ? " · Đã vô hiệu hóa" : ""}
                    </p>
                  </div>
                  {member.is_active && group.status === "active" ? (
                    <DeactivateMemberButton
                      classId={group.id}
                      memberId={member.id}
                      displayName={member.display_name}
                    />
                  ) : null}
                </li>
              ))}
            </ul>
          </section>
        ))
      )}
    </div>
  );
}
