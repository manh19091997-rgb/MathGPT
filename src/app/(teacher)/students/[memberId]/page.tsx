import { Suspense } from "react";

import ErrorStats from "@/components/teacher/ErrorStats";
import GradeForm from "@/components/teacher/GradeForm";
import MathText from "@/components/ui/MathText";
import EmptyState from "@/components/ui/EmptyState";
import StageNotice from "@/components/ui/StageNotice";
import { requireTeacher } from "@/lib/auth/teacher";
import { getStudentReport } from "@/lib/db/reports";
import type { StudentFeedbackView } from "@/lib/db/reports";
import { STEP_STATUS_LABELS } from "@/types/domain";

function formatFeedbackTime(iso: string): string {
  return new Date(iso).toLocaleString("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    hour: "2-digit",
    minute: "2-digit",
    day: "2-digit",
    month: "2-digit",
  });
}

function FeedbackCard({ feedback }: { feedback: StudentFeedbackView }) {
  return (
    <div className="rounded-2xl border border-blue-100 bg-white px-3 py-2">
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
        <span className="text-blue-400">
          {" "}
          · {formatFeedbackTime(feedback.createdAt)}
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
  );
}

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

  const submittedCount = report.works.filter(
    (work) => work.submissionStatus === "submitted" || work.submissionStatus === "graded",
  ).length;
  const gradedCount = report.works.filter(
    (work) => work.submissionStatus === "graded" || work.score !== null,
  ).length;
  const scoredWorks = report.works.filter((work) => work.score !== null);
  const averageScore = scoredWorks.length
    ? (
        (scoredWorks.reduce(
          (sum, work) => sum + (work.score ?? 0) / (work.maxScore || 100),
          0,
        ) /
          scoredWorks.length) *
        100
      ).toFixed(0)
    : null;
  const aiEvaluated = report.works.filter((work) => work.aiEval);
  const aiCorrect = aiEvaluated.filter((work) => work.aiEval?.finalCorrect).length;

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
        <div className="mt-3 flex flex-wrap gap-2">
          <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-medium text-blue-700">
            Đã nộp: {submittedCount}/{report.works.length}
          </span>
          <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-medium text-blue-700">
            Đã chấm: {gradedCount}
          </span>
          {averageScore !== null ? (
            <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-medium text-blue-700">
              Điểm TB: {averageScore}%
            </span>
          ) : null}
          {aiEvaluated.length > 0 ? (
            <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700">
              AI chấm đúng: {aiCorrect}/{aiEvaluated.length}
            </span>
          ) : null}
          <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-medium text-blue-700">
            Xin gợi ý: {report.hintUsageTotal}
          </span>
        </div>
      </div>

      <section className="rounded-3xl border border-blue-100 bg-white px-6 py-5 shadow-sm">
        <h2 className="text-lg font-semibold text-blue-950">Lỗi hay lặp lại</h2>
        <ErrorStats stats={report.errorStats} singleStudent />
      </section>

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
                {report.reviewTopics.map((item) => (
                  <span
                    key={item.topic}
                    className="rounded-full bg-amber-50 px-3 py-1 text-sm font-medium text-amber-800"
                  >
                    <MathText text={item.topic} /> · {item.count} lần sai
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
        report.works.map((work) => {
          const aiFeedbacks = work.feedbacks
            .filter((feedback) => feedback.kind === "step_analysis")
            .slice()
            .reverse();
          const hintFeedbacks = work.feedbacks
            .filter((feedback) => feedback.kind === "hint")
            .slice()
            .reverse();
          const visibleFeedbacks = aiFeedbacks.slice(0, 3);
          const hiddenFeedbacks = aiFeedbacks.slice(3);
          return (
          <section
            key={work.submissionId}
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
              <div className="flex flex-wrap items-center gap-2">
                {work.score !== null ? (
                  <span className="rounded-full bg-blue-600 px-3 py-1 text-xs font-semibold text-white">
                    {work.score}/{work.maxScore} điểm
                  </span>
                ) : null}
                {work.aiEval ? (
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-semibold ${
                      work.aiEval.finalCorrect
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-red-50 text-red-600"
                    }`}
                  >
                    AI: {work.aiEval.score}/{work.maxScore}{" "}
                    {work.aiEval.finalCorrect ? "✓" : "✗"}
                  </span>
                ) : null}
                <a
                  href={`/assignments/${work.assignmentId}/report`}
                  className="rounded-full border border-blue-200 bg-white px-3 py-1 text-xs font-medium text-blue-700 hover:bg-blue-50"
                >
                  Xem báo cáo →
                </a>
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

              {work.aiEval && work.aiEval.errors.length > 0 ? (
                <div className="mt-3 rounded-2xl border border-red-100 bg-red-50/50 px-3 py-2">
                  <p className="text-xs font-medium text-red-700">
                    Lỗi AI ghi nhận
                  </p>
                  <ul className="mt-1 list-inside list-disc text-xs text-red-800">
                    {work.aiEval.errors.map((err) => (
                      <li key={err}>
                        <MathText text={err} />
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}

              {hintFeedbacks.length > 0 ? (
                <div className="mt-3 rounded-2xl border border-blue-100 bg-white px-3 py-2">
                  <p className="text-xs font-medium text-blue-600">
                    Đã xin gợi ý:{" "}
                    {hintFeedbacks
                      .map(
                        (feedback) =>
                          `cấp ${feedback.hintLevelUsed ?? "?"} (${formatFeedbackTime(feedback.createdAt)})`,
                      )
                      .join(" · ")}
                  </p>
                </div>
              ) : null}

              {aiFeedbacks.length > 0 ? (
                <div className="mt-3 flex flex-col gap-2">
                  {visibleFeedbacks.map((feedback, feedbackIndex) => (
                    <FeedbackCard
                      key={feedback.createdAt + feedbackIndex}
                      feedback={feedback}
                    />
                  ))}
                  {hiddenFeedbacks.length > 0 ? (
                    <details className="rounded-2xl border border-blue-100 bg-white px-3 py-2">
                      <summary className="cursor-pointer text-xs font-medium text-blue-600">
                        Xem {hiddenFeedbacks.length} nhận xét trước đó
                      </summary>
                      <div className="mt-2 flex flex-col gap-2">
                        {hiddenFeedbacks.map((feedback, feedbackIndex) => (
                          <FeedbackCard
                            key={feedback.createdAt + feedbackIndex}
                            feedback={feedback}
                          />
                        ))}
                      </div>
                    </details>
                  ) : null}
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
          );
        })
      )}

      <StageNotice>
        Hồ sơ này ghi lại <strong>quá trình học tập</strong> qua nhiều bài làm.
        Theo quy tắc sư phạm, hãy đánh giá dựa trên sự tiến bộ qua nhiều bài —
        không kết luận năng lực từ một bài làm đơn lẻ.
      </StageNotice>
    </div>
  );
}
