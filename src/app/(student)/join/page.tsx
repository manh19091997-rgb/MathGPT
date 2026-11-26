import { Suspense } from "react";

import JoinForm from "@/components/student/JoinForm";

/**
 * Trang tham gia lớp học.
 * Mã lớp từ đường link tham gia (/join?code=...) được đọc phía máy chủ
 * và điền sẵn vào biểu mẫu.
 */
export default function JoinPage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string | string[] }>;
}) {
  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-4">
      <h1 className="text-2xl font-bold text-blue-950">Tham gia lớp học</h1>
      <Suspense fallback={<p className="text-sm text-blue-600">Đang tải…</p>}>
        <JoinView searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function JoinView({
  searchParams,
}: {
  searchParams: Promise<{ code?: string | string[] }>;
}) {
  const params = await searchParams;
  const raw = Array.isArray(params.code) ? params.code[0] : params.code;
  const initialCode = typeof raw === "string" ? raw.toUpperCase().slice(0, 20) : "";

  return <JoinForm initialCode={initialCode} />;
}
