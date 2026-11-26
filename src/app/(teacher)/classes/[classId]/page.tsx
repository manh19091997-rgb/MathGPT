import { Suspense } from "react";

import {
  CloseClassButton,
  CopyJoinCodeButton,
  CopyJoinLinkButton,
  DeactivateMemberButton,
  RenameClassForm,
} from "@/components/teacher/ClassActions";
import EmptyState from "@/components/ui/EmptyState";
import { requireTeacher } from "@/lib/auth/teacher";
import { getClassDetailForTeacher } from "@/lib/db/classes";

/**
 * Chi tiết lớp học: mã tham gia, danh sách học sinh, quản lý lớp.
 * Chỉ hiển thị nếu lớp thuộc quyền sở hữu của giáo viên đang đăng nhập.
 *
 * `instant = false`: tuyến động này chờ máy chủ trả trọn trang thay vì
 * kết xuất trước từng phần — cách làm chính thức của Next.js 16 cho
 * tuyến đọc dữ liệu thời điểm yêu cầu (tránh lỗi streaming trong dev).
 */
export const instant = false;

export default function ClassDetailPage({
  params,
}: {
  params: Promise<{ classId: string }>;
}) {
  return (
    <Suspense fallback={<p className="text-sm text-blue-600">Đang tải lớp…</p>}>
      <ClassDetailView params={params} />
    </Suspense>
  );
}

async function ClassDetailView({
  params,
}: {
  params: Promise<{ classId: string }>;
}) {
  const { classId } = await params;
  const teacher = await requireTeacher();
  const klass = await getClassDetailForTeacher(teacher.id, classId);

  if (!klass) {
    return (
      <EmptyState
        title="Không tìm thấy lớp"
        description="Lớp này không tồn tại hoặc không thuộc quyền quản lý của bạn."
      />
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-blue-950">{klass.name}</h1>
          <p className="mt-1 text-sm text-blue-700">
            Khối {klass.grade} ·{" "}
            {klass.status === "active" ? "Đang mở" : "Đã đóng"}
          </p>
        </div>
        {klass.status === "active" ? (
          <CloseClassButton classId={klass.id} />
        ) : null}
      </div>

      {/* ===== Mã tham gia ===== */}
      <section className="rounded-3xl border border-blue-100 bg-white px-6 py-5 shadow-sm">
        <h2 className="text-lg font-semibold text-blue-950">Mã tham gia</h2>
        <p className="mt-3 text-3xl font-bold tracking-[0.3em] text-blue-700">
          {klass.join_code}
        </p>
        <p className="mt-2 text-sm text-blue-600">
          Học sinh vào trang <strong>/join</strong>, nhập mã lớp và tên hiển thị
          để tham gia.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <CopyJoinCodeButton code={klass.join_code} />
          <CopyJoinLinkButton code={klass.join_code} />
        </div>
      </section>

      {/* ===== Cài đặt lớp ===== */}
      <section className="rounded-3xl border border-blue-100 bg-white px-6 py-5 shadow-sm">
        <h2 className="text-lg font-semibold text-blue-950">Cài đặt lớp</h2>
        <div className="mt-3">
          <RenameClassForm classId={klass.id} currentName={klass.name} />
        </div>
      </section>

      {/* ===== Danh sách học sinh ===== */}
      <section className="rounded-3xl border border-blue-100 bg-white px-6 py-5 shadow-sm">
        <h2 className="text-lg font-semibold text-blue-950">
          Học sinh ({klass.members.length})
        </h2>

        {klass.members.length === 0 ? (
          <div className="mt-3">
            <EmptyState
              title="Chưa có học sinh nào"
              description="Chia sẻ mã tham gia hoặc đường link để học sinh vào lớp."
            />
          </div>
        ) : (
          <ul className="mt-3 flex flex-col divide-y divide-blue-50">
            {klass.members.map((member) => (
              <li
                key={member.id}
                className="flex flex-wrap items-center justify-between gap-2 py-3"
              >
                <div>
                  <p
                    className={`text-sm font-medium ${
                      member.is_active ? "text-blue-950" : "text-blue-400 line-through"
                    }`}
                  >
                    {member.display_name}
                  </p>
                  <p className="text-xs text-blue-500">
                    Tham gia:{" "}
                    {new Date(member.joined_at).toLocaleString("vi-VN", {
                      timeZone: "Asia/Ho_Chi_Minh",
                    })}
                    {!member.is_active ? " · Đã vô hiệu hóa" : ""}
                  </p>
                </div>
                {member.is_active && klass.status === "active" ? (
                  <DeactivateMemberButton
                    classId={klass.id}
                    memberId={member.id}
                    displayName={member.display_name}
                  />
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
