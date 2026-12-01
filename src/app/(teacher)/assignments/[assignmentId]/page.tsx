import { Suspense } from "react";

import {
  CloseAssignmentButton,
  DeleteAssignmentButton,
  PublishAssignmentButton,
} from "@/components/teacher/AssignmentActions";
import MathText from "@/components/ui/MathText";
import EmptyState from "@/components/ui/EmptyState";
import { requireTeacher } from "@/lib/auth/teacher";
import { getAssignmentDetailForTeacher } from "@/lib/db/assignments";
import Link from "next/link";

const STATUS_LABELS: Record<string, string> = {
  draft: "Bản nháp",
  published: "Đã giao",
  closed: "Đã đóng",
};

export const instant = false;

export default function AssignmentDetailPage({
  params,
}: {
  params: Promise<{ assignmentId: string }>;
}) {
  return (
    <Suspense fallback={<p className="text-sm text-blue-600">Đang tải bài tập…</p>}>
      <AssignmentDetailView params={params} />
    </Suspense>
  );
}

function ImageOrPdf({
  path,
  alt,
  label,
}: {
  path: string;
  alt: string;
  label: string;
}) {
  if (path.endsWith(".pdf")) {
    return (
      <a
        href={`/api/images/${path}`}
        target="_blank"
        rel="noreferrer"
        className="text-sm font-medium text-blue-600 hover:underline"
      >
        📄 {label} (PDF)
      </a>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`/api/images/${path}`}
      alt={alt}
      className="max-h-72 w-auto rounded-2xl border border-blue-100"
    />
  );
}

async function AssignmentDetailView({
  params,
}: {
  params: Promise<{ assignmentId: string }>;
}) {
  const { assignmentId } = await params;
  const teacher = await requireTeacher();
  const assignment = await getAssignmentDetailForTeacher(teacher.id, assignmentId);

  if (!assignment) {
    return (
      <EmptyState
        title="Không tìm thấy bài tập"
        description="Bài tập này không tồn tại hoặc không thuộc quyền quản lý của bạn."
      />
    );
  }

  const hints: Record<string, string> = assignment.hints ?? {};

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-blue-950">
            <MathText text={assignment.name} />
          </h1>
          <p className="mt-1 text-sm text-blue-700">
            Lớp: <strong>{assignment.className}</strong> ·{" "}
            {assignment.max_score} điểm
            {assignment.topic ? (
              <>
                {" · Chủ đề: "}
                <MathText text={assignment.topic} />
              </>
            ) : null}
          </p>
          <p className="mt-1 text-xs text-blue-500">
            Trạng thái: <strong>{STATUS_LABELS[assignment.status]}</strong>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/assignments/${assignment.id}/report`}
            className="rounded-2xl border border-blue-200 bg-white px-5 py-2.5 text-sm font-semibold text-blue-700 hover:bg-blue-50"
          >
            Xem báo cáo →
          </Link>
          <Link
            href={`/assignments/${assignment.id}/edit`}
            className="rounded-2xl border border-blue-200 bg-white px-5 py-2.5 text-sm font-semibold text-blue-700 hover:bg-blue-50"
          >
            Sửa bài tập
          </Link>
          {assignment.status === "draft" ? (
            <>
              <PublishAssignmentButton assignmentId={assignment.id} />
              <DeleteAssignmentButton assignmentId={assignment.id} />
            </>
          ) : null}
          {assignment.status === "published" ? (
            <CloseAssignmentButton assignmentId={assignment.id} />
          ) : null}
        </div>
      </div>

      {assignment.description ? (
        <section className="rounded-3xl border border-blue-100 bg-white px-6 py-5 shadow-sm">
          <h2 className="text-lg font-semibold text-blue-950">Mô tả</h2>
          <p className="mt-2 text-sm text-blue-800">
            <MathText text={assignment.description} />
          </p>
        </section>
      ) : null}

      <section className="flex flex-col gap-4">
        <article className="flex flex-col gap-3 rounded-3xl border border-blue-100 bg-white px-6 py-5 shadow-sm">
          <div className="text-sm leading-relaxed text-blue-900">
            <MathText text={assignment.content} />
          </div>
          {assignment.problem_image_path ? (
            <ImageOrPdf
              path={assignment.problem_image_path}
              alt="Ảnh đề bài"
              label="File đề bài"
            />
          ) : null}
          {assignment.solution_image_path ? (
            <ImageOrPdf
              path={assignment.solution_image_path}
              alt="Ảnh lời giải"
              label="File lời giải"
            />
          ) : null}

          <div className="rounded-2xl border border-blue-100 bg-blue-50/40 px-4 py-3">
            <p className="text-xs font-medium text-blue-600">Đáp án chuẩn</p>
            <div className="mt-1 text-sm leading-relaxed text-blue-900">
              <MathText text={assignment.expected_answer || "(chưa nhập)"} />
            </div>
          </div>

          {assignment.reference_solution ? (
            <div className="rounded-2xl border border-blue-100 bg-blue-50/40 px-4 py-3">
              <p className="text-xs font-medium text-blue-600">
                Lời giải tham khảo
              </p>
              <div className="mt-1 text-sm leading-relaxed text-blue-900">
                <MathText text={assignment.reference_solution} />
              </div>
            </div>
          ) : null}

          {assignment.grading_guide ? (
            <div className="rounded-2xl border border-blue-100 bg-blue-50/40 px-4 py-3">
              <p className="text-xs font-medium text-blue-600">
                Hướng dẫn chấm
              </p>
              <div className="mt-1 text-sm leading-relaxed text-blue-900">
                <MathText text={assignment.grading_guide} />
              </div>
            </div>
          ) : null}

          {assignment.common_mistakes ? (
            <div className="rounded-2xl border border-amber-100 bg-amber-50/50 px-4 py-3">
              <p className="text-xs font-medium text-amber-700">
                Lỗi sai thường gặp
              </p>
              <div className="mt-1 text-sm leading-relaxed text-amber-900">
                <MathText text={assignment.common_mistakes} />
              </div>
            </div>
          ) : null}

          {assignment.check_method ? (
            <div className="rounded-2xl border border-blue-100 bg-blue-50/40 px-4 py-3">
              <p className="text-xs font-medium text-blue-600">
                Phương pháp kiểm tra kết quả
              </p>
              <div className="mt-1 text-sm leading-relaxed text-blue-900">
                <MathText text={assignment.check_method} />
              </div>
            </div>
          ) : null}

          <div className="flex flex-col gap-2">
            <p className="text-xs font-medium text-blue-600">
              Gợi ý bốn cấp
            </p>
            {[1, 2, 3, 4].map((level) => (
              <div key={level} className="text-sm text-blue-800">
                <strong>Cấp {level}:</strong>{" "}
                <MathText text={hints[String(level)] || "(chưa soạn)"} />
              </div>
            ))}
          </div>
        </article>
      </section>
    </div>
  );
}
