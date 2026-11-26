"use client";

import { useState } from "react";

import GradeSelector from "@/components/ui/GradeSelector";
import StageNotice from "@/components/ui/StageNotice";
import type { Grade } from "@/types/chat";

/**
 * Biểu mẫu tạo lớp học (giao diện Giai đoạn 1).
 * Việc lưu lớp và sinh mã tham gia ngẫu nhiên sẽ hoạt động từ Giai đoạn 2 —
 * nút Tạo lớp bị vô hiệu hóa rõ ràng, không phải nút giả.
 */
export default function ClassComposer() {
  const [name, setName] = useState("");
  const [grade, setGrade] = useState<Grade>(6);

  return (
    <form className="flex flex-col gap-5 rounded-3xl border border-blue-100 bg-white px-6 py-6 shadow-sm">
      <StageNotice>
        <strong>Chưa kích hoạt:</strong> chức năng tạo lớp cần cơ sở dữ liệu
        (Giai đoạn 2). Bạn có thể điền thử biểu mẫu bên dưới.
      </StageNotice>

      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-medium text-blue-900">Tên lớp</span>
        <input
          type="text"
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="Ví dụ: Lớp 7A"
          maxLength={100}
          className="rounded-2xl border border-blue-200 bg-blue-50/50 px-4 py-2.5 text-sm text-blue-950 placeholder:text-blue-400 focus:border-blue-400 focus:bg-white focus:outline-none"
        />
      </label>

      <div className="flex flex-col gap-1.5">
        <span className="text-sm font-medium text-blue-900">Khối lớp</span>
        <GradeSelector value={grade} onChange={setGrade} />
      </div>

      <div className="rounded-2xl border border-blue-100 bg-blue-50/40 px-4 py-3 text-sm text-blue-700">
        Sau khi tạo, hệ thống sẽ sinh một <strong>mã tham gia ngẫu nhiên</strong>{" "}
        để học sinh nhập vào trang tham gia lớp. Mã lớp không phải là phương
        thức xác thực — mỗi học sinh sẽ có phiên truy cập riêng.
      </div>

      <button
        type="button"
        disabled
        title="Sẽ kích hoạt từ Giai đoạn 2"
        className="cursor-not-allowed rounded-2xl bg-blue-200 px-5 py-2.5 text-sm font-semibold text-blue-400"
      >
        Tạo lớp (kích hoạt từ Giai đoạn 2)
      </button>
    </form>
  );
}
