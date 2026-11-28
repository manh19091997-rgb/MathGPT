"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

import TutorPanel, {
  type TutorFeedbackView,
} from "@/components/tutor/TutorPanel";
import MathText from "@/components/ui/MathText";
import MathToolbar from "@/components/ui/MathToolbar";
import { createLocalId } from "@/lib/localId";
import type { StudentAssignmentView } from "@/lib/db/submissions";

/** Bước giải phía trình duyệt (chưa lưu). */
interface LocalStep {
  id: string;
  content: string;
}

/** Trạng thái làm một câu hỏi phía trình duyệt. */
interface QuestionState {
  finalAnswer: string;
  steps: LocalStep[];
}

function createStepId(): string {
  return createLocalId("step");
}

/** Các khu vực trên giao diện làm bài (dùng cho tab trên điện thoại). */
type PanelId = "problem" | "work" | "tutor";

const PANEL_TABS: ReadonlyArray<{ id: PanelId; label: string }> = [
  { id: "problem", label: "Đề bài" },
  { id: "work", label: "Bài làm" },
  { id: "tutor", label: "Gia sư AI" },
];

const STATUS_LABELS: Record<string, string> = {
  not_started: "Chưa làm",
  in_progress: "Đang làm",
  submitted: "Đã nộp",
  graded: "Đã chấm",
};

interface WorkbenchProps {
  /** Bài tập theo góc nhìn học sinh (KHÔNG kèm đáp án). */
  assignment: StudentAssignmentView;
  /** Tên học sinh đang làm bài. */
  studentName: string;
}

/**
 * Giao diện làm bài ba khu vực (Phần VI.3) — hoạt động thật:
 * chọn câu hỏi, nhập lời giải theo từng bước, lưu tiến độ, nộp bài.
 *
 * Chờ Giai đoạn 5: gửi bước để AI nhận xét (Khu vực C).
 */
export default function Workbench({ assignment, studentName }: WorkbenchProps) {
  const router = useRouter();
  const readOnly =
    assignment.submissionStatus === "submitted" ||
    assignment.submissionStatus === "graded";

  const [activePanel, setActivePanel] = useState<PanelId>("work");
  const [activeQuestion, setActiveQuestion] = useState(0);
  const [states, setStates] = useState<Record<string, QuestionState>>(() => {
    const initial: Record<string, QuestionState> = {};
    for (const question of assignment.questions) {
      const savedSteps = question.steps.map((step) => ({
        id: createStepId(),
        content: step.content,
      }));
      initial[question.id] = {
        finalAnswer: question.finalAnswer,
        // Luôn có ít nhất một ô nhập bước để học sinh bắt đầu.
        steps:
          savedSteps.length > 0
            ? savedSteps
            : [{ id: createStepId(), content: "" }],
      };
    }
    return initial;
  });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<TutorFeedbackView | null>(null);
  const [aiUsed, setAiUsed] = useState(false);
  const [tutorLoading, setTutorLoading] = useState(false);
  const [tutorError, setTutorError] = useState<string | null>(null);
  const [hintResponse, setHintResponse] = useState<{
    level: number;
    content: string;
  } | null>(null);

  const question = assignment.questions[activeQuestion];
  const questionState = states[question.id];
  const stepRefs = useRef<Record<string, HTMLTextAreaElement | null>>({});
  const answerRef = useRef<HTMLInputElement | null>(null);

  const updateState = (questionId: string, patch: Partial<QuestionState>) => {
    setStates((previous) => ({
      ...previous,
      [questionId]: { ...previous[questionId], ...patch },
    }));
  };

  const addStep = () => {
    updateState(question.id, {
      steps: [...questionState.steps, { id: createStepId(), content: "" }],
    });
  };

  const updateStep = (stepId: string, content: string) => {
    updateState(question.id, {
      steps: questionState.steps.map((step) =>
        step.id === stepId ? { ...step, content } : step,
      ),
    });
  };

  const removeStep = (stepId: string) => {
    if (questionState.steps.length <= 1) return;
    updateState(question.id, {
      steps: questionState.steps.filter((step) => step.id !== stepId),
    });
  };

  /** Gửi một bước giải để gia sư AI phân tích. */
  const analyzeStep = async (displayIndex: number) => {
    setTutorError(null);
    setHintResponse(null);

    const filled = questionState.steps
      .map((step, index) => ({ content: step.content.trim(), index }))
      .filter((step) => step.content.length > 0);
    const position = filled.findIndex((step) => step.index === displayIndex);

    if (position === -1) {
      setTutorError("Em cần nhập nội dung bước này trước khi gửi nhé.");
      setActivePanel("tutor");
      return;
    }

    setTutorLoading(true);
    setActivePanel("tutor");
    try {
      const response = await fetch(
        `/api/student/tutor/${assignment.id}/analyze`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            questionId: question.id,
            steps: filled.map((step) => ({ content: step.content })),
            stepIndex: position,
          }),
        },
      );
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        setTutorError(data?.error?.message ?? "Gia sư đang bận, em thử lại nhé.");
        return;
      }
      setFeedback(data.feedback);
      setAiUsed(Boolean(data.aiUsed));
    } finally {
      setTutorLoading(false);
    }
  };

  /** Xin gợi ý cấp N từ gia sư. */
  const requestHint = async (level: number) => {
    setTutorError(null);
    setTutorLoading(true);
    setActivePanel("tutor");
    try {
      const response = await fetch(
        `/api/student/tutor/${assignment.id}/hint`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ questionId: question.id, level }),
        },
      );
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        setTutorError(data?.error?.message ?? "Không lấy được gợi ý, em thử lại nhé.");
        return;
      }
      setHintResponse(data.hint);
    } finally {
      setTutorLoading(false);
    }
  };

  /** Chat hỏi đáp trực tiếp với gia sư AI. */
  const chatWithAI = async (
    message: string,
    history: Array<{ role: "student" | "tutor"; content: string }>,
  ): Promise<string> => {
    const response = await fetch(`/api/student/tutor/${assignment.id}/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        questionId: question.id,
        message,
        history: history.slice(-12),
      }),
    });
    const data = await response.json().catch(() => null);
    if (!response.ok) {
      throw new Error(data?.error?.message ?? "Không gửi được câu hỏi.");
    }
    return String(data.answer ?? "");
  };

  const saveProgress = async () => {
    setError(null);
    setMessage(null);
    setBusy(true);
    try {
      const response = await fetch(
        `/api/student/submissions/${assignment.id}/save`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            questions: assignment.questions.map((q) => ({
              questionId: q.id,
              finalAnswer: states[q.id].finalAnswer.trim(),
              steps: states[q.id].steps
                .filter((step) => step.content.trim().length > 0)
                .map((step) => ({ content: step.content.trim() })),
            })),
          }),
        },
      );
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        setError(data?.error?.message ?? "Không lưu được, em thử lại nhé.");
        return;
      }
      setMessage("Đã lưu tiến độ!");
    } finally {
      setBusy(false);
    }
  };

  const submitWork = async () => {
    setError(null);
    setMessage(null);
    if (!window.confirm("Nộp bài? Sau khi nộp, em không thể sửa bài nữa.")) {
      return;
    }
    setBusy(true);
    try {
      // Lưu lần cuối trước khi nộp.
      const saveResponse = await fetch(
        `/api/student/submissions/${assignment.id}/save`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            questions: assignment.questions.map((q) => ({
              questionId: q.id,
              finalAnswer: states[q.id].finalAnswer.trim(),
              steps: states[q.id].steps
                .filter((step) => step.content.trim().length > 0)
                .map((step) => ({ content: step.content.trim() })),
            })),
          }),
        },
      );
      if (!saveResponse.ok) {
        const data = await saveResponse.json().catch(() => null);
        setError(data?.error?.message ?? "Không nộp được bài, em thử lại nhé.");
        return;
      }

      const response = await fetch(
        `/api/student/submissions/${assignment.id}/submit`,
        { method: "POST" },
      );
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        setError(data?.error?.message ?? "Không nộp được bài, em thử lại nhé.");
        return;
      }
      setMessage("Em đã nộp bài thành công!");
      router.refresh();
    } finally {
      setBusy(false);
    }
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

          <div className="mt-3 flex flex-col gap-2.5">
            <p className="text-xs font-medium text-blue-900">{assignment.name}</p>
            {assignment.description ? (
              <p className="text-xs text-blue-700">{assignment.description}</p>
            ) : null}
            <p className="text-xs text-blue-500">
              {assignment.topic ? `Chủ đề: ${assignment.topic} · ` : ""}
              {assignment.maxScore} điểm ·{" "}
              {assignment.dueAt
                ? `Hạn nộp: ${new Date(assignment.dueAt).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" })}`
                : "Không giới hạn thời gian"}
            </p>
          </div>

          {/* Chọn câu hỏi */}
          {assignment.questions.length > 1 ? (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {assignment.questions.map((q, index) => (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => setActiveQuestion(index)}
                  aria-pressed={activeQuestion === index}
                  className={`rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
                    activeQuestion === index
                      ? "bg-blue-600 text-white shadow-sm"
                      : "bg-blue-50 text-blue-700 hover:bg-blue-100"
                  }`}
                >
                  Câu {index + 1}
                </button>
              ))}
            </div>
          ) : null}

          <div className="mt-3 rounded-2xl border border-blue-100 bg-blue-50/40 px-3 py-2.5">
            <p className="text-xs font-medium text-blue-600">
              Câu {activeQuestion + 1} ({question.maxScore} điểm)
            </p>
            <div className="mt-1 text-sm leading-relaxed text-blue-950">
              <MathText text={question.content} />
            </div>
            {question.problemImagePath ? (
              question.problemImagePath.endsWith(".pdf") ? (
                <details className="mt-2">
                  <summary className="cursor-pointer text-xs font-medium text-blue-600">
                    📄 Xem file bài tập gốc
                  </summary>
                  <a
                    href={`/api/images/${question.problemImagePath}`}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-1 inline-block text-sm text-blue-600 hover:underline"
                  >
                    Mở file PDF trong tab mới
                  </a>
                </details>
              ) : (
                <details className="mt-2">
                  <summary className="cursor-pointer text-xs font-medium text-blue-600">
                    📎 Xem ảnh đề bài gốc
                  </summary>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={`/api/images/${question.problemImagePath}`}
                    alt="Ảnh đề bài"
                    className="mt-2 max-h-72 w-auto rounded-2xl border border-blue-100"
                  />
                </details>
              )
            ) : null}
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
            <h2 className="text-xl font-semibold text-blue-950">
              Bài làm – Câu {activeQuestion + 1}
            </h2>
            {!readOnly ? (
              <button
                type="button"
                onClick={addStep}
                className="rounded-full border border-blue-200 px-3.5 py-1.5 text-sm font-medium text-blue-700 hover:bg-blue-50"
              >
                + Thêm bước
              </button>
            ) : null}
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
            <span className="rounded-full bg-blue-50 px-2.5 py-1 font-medium text-blue-700">
              {STATUS_LABELS[assignment.submissionStatus]}
            </span>
            <span className="text-blue-500">
              Học sinh: {studentName}
              {readOnly ? " · Bài đã nộp, không thể sửa" : ""}
            </span>
          </div>

          <ol className="mt-4 flex flex-col gap-4">
            {questionState.steps.map((step, index) => (
              <li
                key={step.id}
                className="flex flex-col gap-2 rounded-2xl border border-blue-100 bg-blue-50/30 px-4 py-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-base font-semibold text-blue-900">
                    Bước {index + 1}
                  </span>
                  {!readOnly ? (
                    <button
                      type="button"
                      onClick={() => removeStep(step.id)}
                      disabled={questionState.steps.length <= 1}
                      className={`rounded-full px-3 py-1 text-xs font-medium ${
                        questionState.steps.length <= 1
                          ? "cursor-not-allowed bg-blue-50 text-blue-300"
                          : "bg-red-50 text-red-600 hover:bg-red-100"
                      }`}
                    >
                      Xóa
                    </button>
                  ) : null}
                </div>
                <MathToolbar
                  getTarget={() => stepRefs.current[step.id] ?? null}
                  previewText={step.content}
                />
                <textarea
                  value={step.content}
                  onChange={(event) => updateStep(step.id, event.target.value)}
                  ref={(element) => {
                    stepRefs.current[step.id] = element;
                  }}
                  placeholder="Em hãy viết bước giải của em vào đây"
                  rows={5}
                  maxLength={8000}
                  readOnly={readOnly}
                  className="resize-y rounded-2xl border border-blue-200 bg-white px-4 py-3 text-base text-blue-950 placeholder:text-blue-400 focus:border-blue-400 focus:outline-none read-only:bg-blue-50/40"
                />
                {!readOnly ? (
                  <button
                    type="button"
                    onClick={() => analyzeStep(index)}
                    disabled={tutorLoading}
                    className="self-start rounded-2xl border border-blue-200 bg-white px-4 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-50 disabled:opacity-50"
                  >
                    {tutorLoading ? "Đang gửi…" : "Gửi bước để nhận xét"}
                  </button>
                ) : null}
              </li>
            ))}
          </ol>

          {/* Đáp số cuối cùng */}
          <label className="mt-4 flex flex-col gap-1.5">
            <span className="text-sm font-medium text-blue-900">
              Đáp số / kết quả cuối cùng của câu {activeQuestion + 1}
            </span>
            <MathToolbar
              getTarget={() => answerRef.current}
              previewText={questionState.finalAnswer}
            />
            <input
              type="text"
              value={questionState.finalAnswer}
              onChange={(event) =>
                updateState(question.id, { finalAnswer: event.target.value })
              }
              ref={answerRef}
              placeholder="Nhập đáp số của em vào đây"
              maxLength={8000}
              readOnly={readOnly}
              className="rounded-2xl border border-blue-200 bg-white px-4 py-2.5 text-base text-blue-950 placeholder:text-blue-400 focus:border-blue-400 focus:outline-none read-only:bg-blue-50/40"
            />
          </label>

          {message ? (
            <p role="status" className="mt-3 text-sm text-green-700">
              {message}
            </p>
          ) : null}
          {error ? (
            <p role="alert" className="mt-3 text-sm text-red-600">
              {error}
            </p>
          ) : null}

          {!readOnly ? (
            <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-blue-100 pt-4">
              <button
                type="button"
                onClick={saveProgress}
                disabled={busy}
                className="rounded-2xl border border-blue-200 bg-white px-4 py-2.5 text-sm font-semibold text-blue-700 hover:bg-blue-50 disabled:opacity-50"
              >
                {busy ? "Đang lưu…" : "Lưu tiến độ"}
              </button>
              <button
                type="button"
                onClick={submitWork}
                disabled={busy}
                className="rounded-2xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {busy ? "Đang nộp…" : "Nộp bài"}
              </button>
              <span className="text-xs text-blue-500">
                Nhớ bấm Lưu tiến độ trước khi rời trang nhé.
              </span>
            </div>
          ) : null}
        </section>

        {/* ===== KHU VỰC C – GIA SƯ AI ===== */}
        <div className={activePanel === "tutor" ? "block" : "hidden lg:block"}>
          <TutorPanel
            feedback={feedback}
            aiUsed={aiUsed}
            loading={tutorLoading}
            error={tutorError}
            hintsEnabled={assignment.hintsEnabled}
            maxHintLevel={assignment.maxHintLevel}
            readOnly={readOnly}
            onAnalyzeLatestStep={() => {
              const lastIndex = questionState.steps.reduce(
                (last, step, index) =>
                  step.content.trim().length > 0 ? index : last,
                -1,
              );
              analyzeStep(lastIndex === -1 ? 0 : lastIndex);
            }}
            onRequestHint={requestHint}
            hintResponse={hintResponse}
            onChat={chatWithAI}
            chatEnabled={assignment.aiEnabled}
          />
        </div>
      </div>
    </div>
  );
}
