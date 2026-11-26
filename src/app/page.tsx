import Link from "next/link";

import Header from "@/components/layout/Header";
import StageNotice from "@/components/ui/StageNotice";

/**
 * Trang chủ MathGPT: giới thiệu sản phẩm và lối vào hai cổng.
 * Giai đoạn 1 – giao diện; dữ liệu thật sẽ có từ Giai đoạn 2.
 */
export default function Home() {
  return (
    <div className="flex flex-1 flex-col">
      <Header />
      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-6 px-4 py-8">
        <section className="rounded-3xl border border-blue-100 bg-white px-6 py-8 shadow-sm">
          <h1 className="text-2xl font-bold text-blue-950">
            Hệ thống giao bài và gia sư Toán AI
          </h1>
          <p className="mt-2 leading-relaxed text-blue-800">
            Giáo viên tạo lớp, giao bài tập. Học sinh tự giải từng bước, AI phân
            tích quá trình làm bài, phát hiện lỗi sai và gợi ý cách sửa. Giáo
            viên theo dõi tiến bộ của từng học sinh.
          </p>
        </section>

        <StageNotice>
          <strong>Giai đoạn 1 – Xây dựng giao diện.</strong> Các nút cần cơ sở dữ
          liệu (tạo lớp, đăng nhập, nộp bài…) sẽ được kích hoạt từ Giai đoạn 2.
          Hiện chưa có số liệu hay bài tập thật trong hệ thống.
        </StageNotice>

        <section className="grid gap-4 sm:grid-cols-2">
          <Link
            href="/dashboard"
            className="rounded-3xl border border-blue-100 bg-white px-6 py-6 shadow-sm transition-shadow hover:shadow-md"
          >
            <h2 className="text-lg font-semibold text-blue-950">
              Cổng giáo viên
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-blue-700">
              Tạo lớp học, giao bài tập, thiết lập mức gợi ý, theo dõi kết quả và
              lỗi sai của học sinh.
            </p>
            <span className="mt-3 inline-block rounded-full bg-blue-600 px-4 py-1.5 text-sm font-semibold text-white">
              Vào cổng giáo viên →
            </span>
          </Link>

          <Link
            href="/join"
            className="rounded-3xl border border-blue-100 bg-white px-6 py-6 shadow-sm transition-shadow hover:shadow-md"
          >
            <h2 className="text-lg font-semibold text-blue-950">
              Cổng học sinh
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-blue-700">
              Tham gia lớp bằng mã lớp, làm bài theo từng bước và nhận hướng dẫn
              từ gia sư AI.
            </p>
            <span className="mt-3 inline-block rounded-full bg-blue-600 px-4 py-1.5 text-sm font-semibold text-white">
              Vào cổng học sinh →
            </span>
          </Link>
        </section>
      </main>
    </div>
  );
}
