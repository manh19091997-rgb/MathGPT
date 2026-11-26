"use client";

import { useState } from "react";

import StageNotice from "@/components/ui/StageNotice";

/**
 * Biểu mẫu tham gia lớp học (giao diện Giai đoạn 1).
 *
 * Hoạt động thật ngay: kiểm tra mã lớp và tên hiển thị không được để trống.
 * Chờ Giai đoạn 2: kiểm tra mã lớp với cơ sở dữ liệu, tạo bản ghi học sinh
 * và phiên truy cập bảo mật (cookie HttpOnly).
 */
export default function JoinPage() {
  const [classCode, setClassCode] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [error, setError] = useState<string | null>(null);

  const canSubmit = classCode.trim().length > 0 && displayName.trim().length > 0;

  const handleSubmit = () => {
    if (!canSubmit) {
      setError("Vui lòng nhập đủ mã lớp và tên hiển thị.");
      return;
    }
    setError(null);
    // Giai đoạn 2: gửi mã lớp + tên đến máy chủ để tham gia lớp thật.
  };

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-4">
      <h1 className="text-2xl font-bold text-blue-950">Tham gia lớp học</h1>

      <StageNotice>
        <strong>Chưa kích hoạt:</strong> việc tham gia lớp thật (tạo phiên truy
        cập bảo mật) sẽ hoạt động từ Giai đoạn 2. Bạn có thể điền thử biểu mẫu
        bên dưới.
      </StageNotice>

      <form
        className="flex flex-col gap-4 rounded-3xl border border-blue-100 bg-white px-6 py-6 shadow-sm"
        onSubmit={(event) => {
          event.preventDefault();
          handleSubmit();
        }}
      >
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-blue-900">Mã lớp</span>
          <input
            type="text"
            value={classCode}
            onChange={(event) => setClassCode(event.target.value)}
            placeholder="Nhập mã giáo viên cung cấp"
            maxLength={20}
            autoComplete="off"
            className="rounded-2xl border border-blue-200 bg-blue-50/50 px-4 py-2.5 text-sm uppercase tracking-widest text-blue-950 placeholder:normal-case placeholder:tracking-normal placeholder:text-blue-400 focus:border-blue-400 focus:bg-white focus:outline-none"
          />
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-blue-900">Tên hiển thị</span>
          <input
            type="text"
            value={displayName}
            onChange={(event) => setDisplayName(event.target.value)}
            placeholder="Ví dụ: Nguyễn Minh Anh"
            maxLength={100}
            className="rounded-2xl border border-blue-200 bg-blue-50/50 px-4 py-2.5 text-sm text-blue-950 placeholder:text-blue-400 focus:border-blue-400 focus:bg-white focus:outline-none"
          />
          <span className="text-xs text-blue-500">
            Tên này được dùng để giáo viên nhận ra em trong lớp.
          </span>
        </label>

        {error ? (
          <p role="alert" className="text-sm text-red-600">
            {error}
          </p>
        ) : null}

        <button
          type="submit"
          disabled
          title="Sẽ kích hoạt từ Giai đoạn 2"
          className="cursor-not-allowed rounded-2xl bg-blue-200 px-5 py-2.5 text-sm font-semibold text-blue-400"
        >
          Tham gia lớp (kích hoạt từ Giai đoạn 2)
        </button>
      </form>
    </div>
  );
}
