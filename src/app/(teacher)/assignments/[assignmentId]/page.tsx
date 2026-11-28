import { Suspense } from "react";

import {
  CloseAssignmentButton,
  DeleteAssignmentButton,
  DuplicateAssignmentButton,
  PublishAssignmentButton,
} from "@/components/teacher/AssignmentActions";
import MathText from "@/components/ui/MathText";
import EmptyState from "@/components/ui/EmptyState";
import StageNotice from "@/components/ui/StageNotice";
import { requireTeacher } from "@/lib/auth/teacher";
import { getAssignmentDetailForTeacher } from "@/lib/db/assignments";
import Link from "next/link";

/** Nhãn trạng thái bài tập. */
const STATUS_LABELS: Record<string, string> = {
  draft: "Bản nháp",
  published: "Đã giao",
  closed: "Đã đóng",
};

/**
 * Chi tiết bài tập — chỉ hiển thị cho chủ sở hữu.
 * Trang này hiển thị đầy đủ đáp án và hướng dẫn chấm (dành cho giáo viên);
 * các trường này KHÔNG bao giờ được gửi sang trang học sinh khi chưa phép.
 *
 * `instant = false`: tuyến động chờ máy chủ trả trọn trang
 * (xem ghi chú ở trang chi tiết lớp).
 */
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

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-blue-950">{assignment.name}</h1>
          <p className="mt-1 text-sm text-blue-700">
            Lớp: <strong>{assignment.className}</strong> ·{" "}
            {assignment.questions.length} câu hỏi · {assignment.max_score} điểm
            {assignment.topic ? ` · Chủ đề: ${assignment.topic}` : ""}
          </p>
          <p className="mt-1 text-xs text-blue-500">
            Trạng thái: <strong>{STATUS_LABELS[assignment.status]}</strong>
            {assignment.due_at
              ? ` · Hạn nộp: ${new Date(assignment.due_at).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" })}`
              : ""}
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
          <DuplicateAssignmentButton assignmentId={assignment.id} />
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
          <p className="mt-2 whitespace-pre-wrap text-sm text-blue-800">
            {assignment.description}
          </p>
        </section>
      ) : null}

      <section className="rounded-3xl border border-blue-100 bg-white px-6 py-5 shadow-sm">
        <h2 className="text-lg font-semibold text-blue-950">
          Cấu hình hỗ trợ AI
        </h2>
        <ul className="mt-2 flex flex-col gap-1 text-sm text-blue-800">
          <li>
            AI hỗ trợ làm bài:{" "}
            <strong>{assignment.ai_enabled ? "Có" : "Không"}</strong>
          </li>
          <li>
            Gợi ý: <strong>{assignment.hints_enabled ? "Có" : "Không"}</strong>{" "}
            · Mức tối đa: <strong>cấp {assignment.max_hint_level}</strong>
          </li>
          <li>
            Xem lời giải sau khi nộp:{" "}
            <strong>
              {assignment.show_solution_after_submit ? "Có" : "Không"}
            </strong>
          </li>
          <li>
            Số lần làm lại tối đa: <strong>{assignment.max_attempts}</strong>
          </li>
          <li>
            Sửa bài sau khi nhận phản hồi:{" "}
            <strong>
              {assignment.allow_edit_after_feedback ? "Có" : "Không"}
            </strong>
          </li>
          <li>
            Mở đáp án lúc:{" "}
            <strong>
              {assignment.answer_open_at
                ? new Date(assignment.answer_open_at).toLocaleString("vi-VN", {
                    timeZone: "Asia/Ho_Chi_Minh",
                  })
                : "Không tự động mở"}
            </strong>
          </li>
        </ul>
      </section>

      <StageNotice>
        Khu vực bên dưới hiển thị đầy đủ đáp án và hướng dẫn chấm — chỉ giáo
        viên chủ sở hữu mới thấy. Học sinh <strong>không bao giờ</strong> nhận
        các thông tin này khi chưa tới điều kiện mở đáp án.
      </StageNotice>

      <section className="flex flex-col gap-4">
        {assignment.questions.map((question, index) => (
          <article
            key={question.id}
            className="flex flex-col gap-3 rounded-3xl border border-blue-100 bg-white px-6 py-5 shadow-sm"
          >
            <h3 className="font-semibold text-blue-950">
              Câu {index + 1} ({question.maxScore} điểm)
            </h3>
            <div className="text-sm leading-relaxed text-blue-900">
              <MathText text={question.content} />
            </div>
            {question.problemImagePath ? (
              question.problemImagePath.endsWith(".pdf") ? (
                <a
                  href={`/api/images/${question.problemImagePath}`}
                  target="_blank"
                  rel="noreferrer"
                  className="text-sm font-medium text-blue-600 hover:underline"
                >
                  📄 File đề bài (PDF)
                </a>
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={`/api/images/${question.problemImagePath}`}
                  alt="Ảnh đề bài"
                  className="max-h-72 w-auto rounded-2xl border border-blue-100"
                />
              )
            ) : null}
            {question.solutionImagePath ? (
              question.solutionImagePath.endsWith(".pdf") ? (
                <a
                  href={`/api/images/${question.solutionImagePath}`}
                  target="_blank"
                  rel="noreferrer"
                  className="text-sm font-medium text-blue-600 hover:underline"
                >
                  📄 File lời giải (PDF)
                </a>
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={`/api/images/${question.solutionImagePath}`}
                  alt="Ảnh lời giải"
                  className="max-h-72 w-auto rounded-2xl border border-blue-100"
                />
              )
            ) : null}

            <div className="rounded-2xl border border-blue-100 bg-blue-50/40 px-4 py-3">
              <p className="text-xs font-medium text-blue-600">Đáp án chuẩn</p>
              <div className="mt-1 text-sm leading-relaxed text-blue-900">
                <MathText text={question.expectedAnswer || "(chưa nhập)"} />
              </div>
            </div>

            {question.referenceSolution ? (
              <div className="rounded-2xl border border-blue-100 bg-blue-50/40 px-4 py-3">
                <p className="text-xs font-medium text-blue-600">
                  Lời giải tham khảo
                </p>
                <div className="mt-1 text-sm leading-relaxed text-blue-900">
                  <MathText text={question.referenceSolution} />
                </div>
              </div>
            ) : null}

            {question.expectedSteps ? (
              <div className="rounded-2xl border border-blue-100 bg-blue-50/40 px-4 py-3">
                <p className="text-xs font-medium text-blue-600">
                  Các bước giải mong đợi
                </p>
                <div className="mt-1 text-sm leading-relaxed text-blue-900">
                  <MathText text={question.expectedSteps} />
                </div>
              </div>
            ) : null}

            {question.gradingGuide ? (
              <div className="rounded-2xl border border-blue-100 bg-blue-50/40 px-4 py-3">
                <p className="text-xs font-medium text-blue-600">
                  Hướng dẫn chấm
                </p>
                <div className="mt-1 text-sm leading-relaxed text-blue-900">
                  <MathText text={question.gradingGuide} />
                </div>
              </div>
            ) : null}

            {question.commonMistakes ? (
              <div className="rounded-2xl border border-amber-100 bg-amber-50/50 px-4 py-3">
                <p className="text-xs font-medium text-amber-700">
                  Lỗi sai thường gặp
                </p>
                <div className="mt-1 text-sm leading-relaxed text-amber-900">
                  <MathText text={question.commonMistakes} />
                </div>
              </div>
            ) : null}

            {question.checkMethod ? (
              <div className="rounded-2xl border border-blue-100 bg-blue-50/40 px-4 py-3">
                <p className="text-xs font-medium text-blue-600">
                  Phương pháp kiểm tra kết quả
                </p>
                <div className="mt-1 text-sm leading-relaxed text-blue-900">
                  <MathText text={question.checkMethod} />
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
                  <MathText text={question.hints[level] || "(chưa soạn)"} />
                </div>
              ))}
            </div>
          </article>
        ))}
      </section>
    </div>
  );
}
