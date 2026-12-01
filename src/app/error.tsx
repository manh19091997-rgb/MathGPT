"use client";

export default function GlobalError({ reset }: { reset: () => void }) {
  return (
    <div className="mx-auto flex w-full max-w-md flex-col items-center gap-3 rounded-3xl border border-blue-100 bg-white p-10 text-center">
      <h2 className="text-lg font-semibold text-blue-950">
        Đã có lỗi xảy ra
      </h2>
      <p className="text-sm text-blue-700">
        Trang gặp trục trặc tạm thời. Em bấm thử lại nhé.
      </p>
      <button
        type="button"
        onClick={reset}
        className="rounded-2xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
      >
        Thử lại
      </button>
    </div>
  );
}
