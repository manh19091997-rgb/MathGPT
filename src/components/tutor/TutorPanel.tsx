"use client";

import StageNotice from "@/components/ui/StageNotice";
import { HINT_LEVELS, STEP_STATUS_LABELS } from "@/types/domain";

/**
 * Khu vực C – Gia sư AI (giao diện Giai đoạn 1).
 *
 * Bố cục phản hồi theo đặc tả Phần VII: trạng thái bước giải,
 * nhận xét, vị trí lỗi, loại lỗi, giải thích, câu hỏi dẫn dắt,
 * gợi ý tiếp theo, trạng thái kiểm chứng — và bốn nút gợi ý bốn cấp.
 *
 * Chờ Giai đoạn 5: kết nối AI phân tích bước giải thật.
 * Các nút gợi ý bị vô hiệu hóa rõ ràng — không phải nút giả.
 */
export default function TutorPanel() {
  return (
    <section
      aria-label="Gia sư AI"
      className="flex h-full flex-col gap-4 rounded-3xl border border-blue-100 bg-white px-5 py-5 shadow-sm"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-semibold text-blue-950">Gia sư AI</h2>
        <span className="rounded-full border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-700">
          {STEP_STATUS_LABELS.NOT_VERIFIED}
        </span>
      </div>

      <StageNotice>
        Gia sư AI thật sự (nhận xét từng bước, phát hiện lỗi sai, giải thích
        nguyên nhân) sẽ hoạt động từ <strong>Giai đoạn 5</strong>.
      </StageNotice>

      <div className="flex flex-col gap-3">
        <div className="rounded-2xl border border-blue-100 bg-blue-50/40 px-4 py-3">
          <p className="text-xs font-medium text-blue-600">Nhận xét bước vừa làm</p>
          <p className="mt-1 text-sm text-blue-800">
            Chưa có nhận xét — hãy gửi một bước giải khi gia sư AI được kết nối.
          </p>
        </div>

        <div className="rounded-2xl border border-blue-100 bg-blue-50/40 px-4 py-3">
          <p className="text-xs font-medium text-blue-600">Phát hiện lỗi</p>
          <p className="mt-1 text-sm text-blue-800">
            Chưa phát hiện lỗi nào. Khi hoạt động, gia sư sẽ chỉ ra vị trí lỗi
            cụ thể và phân loại lỗi (sai kiến thức, sai công thức, sai tính
            toán…).
          </p>
        </div>

        <div className="rounded-2xl border border-blue-100 bg-blue-50/40 px-4 py-3">
          <p className="text-xs font-medium text-blue-600">Câu hỏi dẫn dắt</p>
          <p className="mt-1 text-sm text-blue-800">
            Gia sư sẽ đặt câu hỏi gợi mở thay vì đưa đáp án.
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <p className="text-sm font-medium text-blue-900">Yêu cầu gợi ý</p>
        {HINT_LEVELS.map((hint) => (
          <button
            key={hint.level}
            type="button"
            disabled
            title="Sẽ kích hoạt từ Giai đoạn 5"
            className="cursor-not-allowed rounded-2xl border border-blue-100 bg-blue-50/60 px-4 py-2.5 text-left text-sm font-medium text-blue-400"
          >
            {hint.label}
            <span className="block text-xs font-normal">
              {hint.description} (Giai đoạn 5)
            </span>
          </button>
        ))}
        <p className="text-xs text-blue-500">
          Giáo viên thiết lập mức gợi ý tối đa cho từng bài tập — học sinh không
          được vượt quá mức đó.
        </p>
      </div>
    </section>
  );
}
