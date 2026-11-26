"use client";

import { useState } from "react";

import TutorPanel from "@/components/tutor/TutorPanel";
import { createLocalId } from "@/lib/localId";
import type { WorkStep } from "@/types/domain";

/** Tạo ID tạm thời cho một bước giải phía trình duyệt. */
function createStepId(): string {
  return createLocalId("step");
}

/**
 * Dữ liệu minh họa cho giao diện Giai đoạn 1.
 * Đây KHÔNG phải bài tập thật — chỉ để xem trước bố cục Khu vực A.
 * Bài tập thật sẽ được lấy từ cơ sở dữ liệu khi giáo viên giao bài.
 */
const SAMPLE_PROBLEM = {
  title: "Bài toán minh họa (không phải bài tập thật)",
  content: "Giải phương trình: 3x + 5 = 20",
  requirement: "Trình bày lời giải theo từng bước và kiểm tra lại kết quả.",
};

/** Các khu vực trên giao diện làm bài (dùng cho tab trên điện thoại). */
type PanelId = "problem" | "work" | "tutor";

const PANEL_TABS: ReadonlyArray<{ id: PanelId; label: string }> = [
  { id: "problem", label: "Đề bài" },
  { id: "work", label: "Bài làm" },
  { id: "tutor", label: "Gia sư AI" },
];

/**
 * Giao diện làm bài ba khu vực (Phần VI.3 – đặc tả).
 *
 * Hoạt động thật ngay: thêm / sửa / xóa bước giải ngay trên trang
 * (chưa lưu vào hệ thống — lưu bài hoạt động từ Giai đoạn 4).
 * Chờ Giai đoạn 4–5: gửi bước để AI nhận xét, lưu tiến độ, nộp bài.
 */
export default function Workbench() {
  const [activePanel, setActivePanel] = useState<PanelId>("work");
  const [steps, setSteps] = useState<WorkStep[]>(() => [
    { id: createStepId(), content: "" },
  ]);

  const updateStep = (id: string, content: string) => {
    setSteps((previous) =>
      previous.map((step) => (step.id === id ? { ...step, content } : step)),
    );
  };

  const addStep = () => {
    setSteps((previous) => [...previous, { id: createStepId(), content: "" }]);
  };

  const removeStep = (id: string) => {
    setSteps((previous) =>
      previous.length > 1 ? previous.filter((step) => step.id !== id) : previous,
    );
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Tab trên điện thoại — trên máy tính cả ba khu vực hiển thị song song */}
      <div className="flex gap-1 rounded-full border border-blue-100 bg-white p-1 lg:hidden">
        {PANEL_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActivePanel(tab.id)}
            aria-pressed={activePanel === tab.id}
            className={`flex-1 rounded-full px-3 py-2 text-sm font-medium transition-colors ${
              activePanel === tab.id
                ? "bg-blue-600 text-white shadow-sm"
                : "text-blue-700 hover:bg-blue-50"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-[0.85fr_1.5fr_1fr]">
        {/* ===== KHU VỰC A – ĐỀ BÀI ===== */}
        <section
          aria-label="Đề bài"
          className={`${
            activePanel === "problem" ? "block" : "hidden lg:block"
          } h-full rounded-3xl border border-blue-100 bg-white px-4 py-4 shadow-sm`}
        >
          <h2 className="text-base font-semibold text-blue-950">Đề bài</h2>

          <div className="mt-2.5 rounded-2xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] leading-relaxed text-amber-800">
            <strong>Xem trước giao diện:</strong> đề bài bên dưới là dữ liệu minh
            họa, không phải bài tập thật. Bài thật sẽ hiển thị tại đây khi giáo
            viên giao bài (Giai đoạn 3–4).
          </div>

          <div className="mt-3 flex flex-col gap-2.5">
            <p className="text-xs font-medium text-blue-900">
              {SAMPLE_PROBLEM.title}
            </p>
            <p className="rounded-2xl border border-blue-100 bg-blue-50/40 px-3 py-2.5 text-sm text-blue-950">
              {SAMPLE_PROBLEM.content}
            </p>
            <p className="text-xs text-blue-700">
              <strong>Yêu cầu:</strong> {SAMPLE_PROBLEM.requirement}
            </p>
          </div>
        </section>

        {/* ===== KHU VỰC B – BÀI LÀM ===== */}
        <section
          aria-label="Bài làm"
          className={`${
            activePanel === "work" ? "block" : "hidden lg:block"
          } rounded-3xl border border-blue-100 bg-white px-5 py-5 shadow-sm`}
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xl font-semibold text-blue-950">Bài làm</h2>
            <button
              type="button"
              onClick={addStep}
              className="rounded-full border border-blue-200 px-3.5 py-1.5 text-sm font-medium text-blue-700 hover:bg-blue-50"
            >
              + Thêm bước
            </button>
          </div>

          <p className="mt-1 text-xs text-blue-500">
            Nhập lời giải theo từng bước. Em có thể sửa hoặc xóa bước trước khi
            nộp bài.
          </p>

          <ol className="mt-4 flex flex-col gap-4">
            {steps.map((step, index) => (
              <li
                key={step.id}
                className="flex flex-col gap-2 rounded-2xl border border-blue-100 bg-blue-50/30 px-4 py-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-base font-semibold text-blue-900">
                    Bước {index + 1}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeStep(step.id)}
                    disabled={steps.length <= 1}
                    className={`rounded-full px-3 py-1 text-xs font-medium ${
                      steps.length <= 1
                        ? "cursor-not-allowed bg-blue-50 text-blue-300"
                        : "bg-red-50 text-red-600 hover:bg-red-100"
                    }`}
                  >
                    Xóa
                  </button>
                </div>
                <textarea
                  value={step.content}
                  onChange={(event) => updateStep(step.id, event.target.value)}
                  placeholder="Em làm gì ở bước này? (Ví dụ: Chuyển 5 sang vế phải: 3x = 20 − 5)"
                  rows={5}
                  maxLength={4000}
                  className="resize-y rounded-2xl border border-blue-200 bg-white px-4 py-3 text-base text-blue-950 placeholder:text-blue-400 focus:border-blue-400 focus:outline-none"
                />
                <button
                  type="button"
                  disabled
                  title="Sẽ kích hoạt từ Giai đoạn 5"
                  className="cursor-not-allowed self-start rounded-2xl bg-blue-200 px-4 py-2 text-xs font-semibold text-blue-400"
                >
                  Gửi bước để nhận xét (Giai đoạn 5)
                </button>
              </li>
            ))}
          </ol>

          <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-blue-100 pt-4">
            <button
              type="button"
              disabled
              title="Sẽ kích hoạt từ Giai đoạn 4"
              className="cursor-not-allowed rounded-2xl bg-blue-200 px-4 py-2.5 text-sm font-semibold text-blue-400"
            >
              Lưu tiến độ (Giai đoạn 4)
            </button>
            <button
              type="button"
              disabled
              title="Sẽ kích hoạt từ Giai đoạn 4"
              className="cursor-not-allowed rounded-2xl bg-blue-200 px-4 py-2.5 text-sm font-semibold text-blue-400"
            >
              Nộp bài (Giai đoạn 4)
            </button>
            <span className="text-xs text-blue-500">
              Các bước em nhập hiện chưa được lưu vào hệ thống.
            </span>
          </div>
        </section>

        {/* ===== KHU VỰC C – GIA SƯ AI ===== */}
        <div className={activePanel === "tutor" ? "block" : "hidden lg:block"}>
          <TutorPanel />
        </div>
      </div>
    </div>
  );
}
