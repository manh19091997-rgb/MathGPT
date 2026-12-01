import { Suspense } from "react";

import GradeForm from "@/components/teacher/GradeForm";
import MathText from "@/components/ui/MathText";
import EmptyState from "@/components/ui/EmptyState";
import StageNotice from "@/components/ui/StageNotice";
import { requireTeacher } from "@/lib/auth/teacher";
import { getStudentReport } from "@/lib/db/reports";
import { STEP_STATUS_LABELS } from "@/types/domain";

export const instant = false;

export default function StudentDetailPage({
  params,
}: {
  params: Promise<{ memberId: string }>;
}) {
  return (
    <Suspense fallback={<p className="text-sm text-blue-600">Đang tải hồ sơ…</p>}>
      <StudentView params={params} />
    </Suspense>
  );
}

async function StudentView({
  params,
}: {
  params: Promise<{ memberId: string }>;
}) {
  const { memberId } = await params;
  const teacher = await requireTeacher();
  const report = await getStudentReport(teacher.id, memberId);

  if (!report) {
    return (
      <EmptyState
        title="Không tìm thấy học sinh"
        description="Học sinh này không tồn tại hoặc không thuộc lớp của bạn."
      />
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold text-blue-950">{report.displayName}</h1>
        <p className="mt-1 text-sm text-blue-700">
          Lớp: <strong>{report.className}</strong> · Tham gia:{" "}
          {new Date(report.joinedAt).toLocaleString("vi-VN", {
            timeZone: "Asia/Ho_Chi_Minh",
          })}
          {!report.isActive ? " · Đã vô hiệu hóa" : ""}
        </p>
        <p className="mt-1 text-sm text-blue-700">
          Tổng số lần dùng gợi ý: <strong>{report.hintUsageTotal}</strong>
        </p>
      </div>

      {/* ===== Kiến thức cần ôn tập ===== */}
      <section className="rounded-3xl border border-blue-100 bg-white px-6 py-5 shadow-sm">
        <h2 className="text-lg font-semibold text-blue-950">
          Kiến thức cần ôn tập
        </h2>
        {report.reviewTopics.length === 0 ? (
          <p className="mt-2 text-sm text-blue-600">
            Chưa ghi nhận chủ đề nào cần ôn tập thêm.
          </p>
        ) : (
          <div className="mt-2 flex flex-wrap gap-2">
                {report.reviewTopics.map((topic) => (
                  <span
                    key={topic}
                    className="rounded-full bg-amber-50 px-3 py-1 text-sm font-medium text-amber-800"
                  >
                    <MathText text={topic} />
                  </span>
                ))}
          </div>
        )}
      </section>

      {/* ===== Lịch sử làm bài ===== */}
      {report.works.length === 0 ? (
        <EmptyState
          title="Chưa có bài làm nào"
          description="Khi học sinh bắt đầu làm bài, toàn bộ quá trình sẽ hiển thị tại đây."
        />
      ) : (
        report.works.map((work) => (
          <section
            key={work.assignmentId}
            className="rounded-3xl border border-blue-100 bg-white px-6 py-5 shadow-sm"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="text-lg font-semibold text-blue-950">
                  <MathText text={work.assignmentName} />
                </h2>
                <p className="mt-1 text-xs text-blue-500">
                  {work.topic ? (
                    <>
                      Chủ đề: <MathText text={work.topic} /> ·{" "}
                    </>
                  ) : null}
                  Trạng thái:{" "}
                  {work.submissionStatus === "graded"
                    ? "Đã chấm"
                    : work.submissionStatus === "submitted"
                      ? "Đã nộp"
                      : "Đang làm"}
                  {work.submittedAt
                    ? ` · Nộp lúc ${new Date(work.submittedAt).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" })}`
                    : ""}
                </p>
              </div>
            </div>

            <div className="mt-4 rounded-2xl border border-blue-100 bg-blue-50/30 px-4 py-3">
              <p className="text-sm font-medium text-blue-950">
                <MathText text={work.problemContent} />
              </p>

              <div className="mt-3 rounded-2xl bg-white px-3 py-2">
                <p className="text-xs font-medium text-blue-600">Bài làm</p>
                {work.answer ? (
                  <div className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-blue-950">
                    <MathText text={work.answer} />
                  </div>
                ) : (
                  <p className="mt-1 text-sm text-blue-400">Chưa có bài làm.</p>
                )}
              </div>

              {work.feedbacks.length > 0 ? (
                <div className="mt-3 flex flex-col gap-2">
                  {work.feedbacks.map((feedback, feedbackIndex) => (
                    <div
                      key={feedbackIndex}
                      className="rounded-2xl border border-blue-100 bg-white px-3 py-2"
                    >
                      <p className="text-xs">
                        <span
                          className={`font-semibold ${
                            feedback.stepStatus === "CORRECT"
                              ? "text-green-700"
                              : feedback.stepStatus === "INCORRECT"
                                ? "text-red-600"
                                : "text-blue-700"
                          }`}
                        >
                          {STEP_STATUS_LABELS[
                            feedback.stepStatus as keyof typeof STEP_STATUS_LABELS
                          ] ?? feedback.stepStatus}
                        </span>
                        {feedback.errorLocation ? (
                          <span className="text-blue-500"> · Vị trí: </span>
                        ) : null}
                        {feedback.errorLocation ? (
                          <MathText text={feedback.errorLocation} />
                        ) : null}
                      </p>
                      <p className="mt-1 text-xs text-blue-800">
                        <MathText text={feedback.comment} />
                      </p>
                      {feedback.guidingQuestion ? (
                        <p className="mt-1 text-xs italic text-blue-600">
                          Gợi mở: <MathText text={feedback.guidingQuestion} />
                        </p>
                      ) : null}
                    </div>
                  ))}
                </div>
              ) : null}
            </div>

            {work.submissionStatus !== "in_progress" ? (
              <div className="mt-4">
                <GradeForm
                  submissionId={work.submissionId}
                  maxScore={work.maxScore}
                  currentScore={work.score}
                  currentNote={work.gradingNote}
                />
              </div>
            ) : null}
          </section>
        ))
      )}

      <StageNotice>
        Hồ sơ này ghi lại <strong>quá trình học tập</strong> qua nhiều bài làm.
        Theo quy tắc sư phạm, hãy đánh giá dựa trên sự tiến bộ qua nhiều bài —
        không kết luận năng lực từ một bài làm đơn lẻ.
      </StageNotice>
    </div>
  );
}
