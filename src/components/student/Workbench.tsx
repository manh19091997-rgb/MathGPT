"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";

import TutorPanel, {
  type TutorEntry,
} from "@/components/tutor/TutorPanel";
import { confirmDialog } from "@/components/ui/ConfirmDialog";
import EditorBoundary from "@/components/ui/EditorBoundary";
import FormulaTextarea from "@/components/ui/FormulaTextarea";
import FullScreenLoading from "@/components/ui/FullScreenLoading";
import MathText from "@/components/ui/MathText";
import type { StudentAssignmentView } from "@/lib/db/submissions";

const MathRichEditor = dynamic(
  () => import("@/components/ui/MathRichEditor"),
  { ssr: false },
);

const AUTOSAVE_DELAY_MS = 2000;
const SAVE_RETRY_DELAY_MS = 10_000;
const SAVE_TIMEOUT_MS = 15_000;

function initialAnswer(assignment: StudentAssignmentView): string {
  return assignment.answer;
}

const STATUS_LABELS: Record<string, string> = {
  not_started: "Chưa làm",
  in_progress: "Đang làm",
  submitted: "Đã nộp",
  graded: "Đã chấm",
};

interface WorkbenchProps {
  assignment: StudentAssignmentView;
  studentName: string;
}

function ProblemContent({
  assignment,
  large = false,
}: {
  assignment: StudentAssignmentView;
  large?: boolean;
}) {
  return (
    <div className="flex flex-col gap-2.5">
      {assignment.description ? (
        <p className={large ? "text-sm text-blue-700" : "text-xs text-blue-700"}>
          <MathText text={assignment.description} />
        </p>
      ) : null}
      {assignment.topic ? (
        <p className={large ? "text-sm text-blue-500" : "text-xs text-blue-500"}>
          Chủ đề: <MathText text={assignment.topic} />
        </p>
      ) : null}
      <div
        className={`rounded-2xl border border-blue-100 bg-blue-50/40 px-3 py-2.5 leading-relaxed text-blue-950 ${
          large ? "text-base" : "text-sm"
        }`}
      >
        <MathText text={assignment.content} />
      </div>
      {assignment.problemImagePath ? (
        assignment.problemImagePath.endsWith(".pdf") ? (
          <details className="mt-1">
            <summary className="cursor-pointer text-xs font-medium text-blue-600">
              Xem file bài tập gốc
            </summary>
            <a
              href={`/api/images/${assignment.problemImagePath}`}
              target="_blank"
              rel="noreferrer"
              className="mt-1 inline-block text-sm text-blue-600 hover:underline"
            >
              Mở file PDF trong tab mới
            </a>
          </details>
        ) : (
          <details className="mt-1">
            <summary className="cursor-pointer text-xs font-medium text-blue-600">
              Xem ảnh đề bài gốc
            </summary>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={`/api/images/${assignment.problemImagePath}`}
              alt="Ảnh đề bài"
              className="mt-2 max-h-72 w-auto rounded-2xl border border-blue-100"
            />
          </details>
        )
      ) : null}
    </div>
  );
}

export default function Workbench({ assignment, studentName }: WorkbenchProps) {
  const router = useRouter();
  const submitted =
    assignment.submissionStatus === "submitted" ||
    assignment.submissionStatus === "graded";
  const readOnly = submitted || assignment.status === "closed";

  const [started, setStarted] = useState(
    () => assignment.submissionStatus !== "not_started",
  );
  const [tutorOpen, setTutorOpen] = useState(false);
  const [problemOpen, setProblemOpen] = useState(false);
  const [answer, setAnswer] = useState<string>(() => initialAnswer(assignment));
  const [statesOwner, setStatesOwner] = useState(studentName);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [alertSaveError, setAlertSaveError] = useState(false);
  const [entries, setEntries] = useState<TutorEntry[]>(
    () => assignment.tutorEntries,
  );
  const [feedbackStale, setFeedbackStale] = useState(false);
  if (statesOwner !== studentName) {
    setStatesOwner(studentName);
    setAnswer(initialAnswer(assignment));
    setStarted(assignment.submissionStatus !== "not_started");
    setTutorOpen(false);
    setProblemOpen(false);
    setEntries(assignment.tutorEntries);
    setFeedbackStale(false);
    setMessage(null);
    setError(null);
    setAlertSaveError(false);
  }
  const [tutorPending, setTutorPending] = useState<string | null>(null);
  const [savedAnswer, setSavedAnswer] = useState(() =>
    initialAnswer(assignment).trim(),
  );
  const [savedAt, setSavedAt] = useState<Date | null>(null);
  const [saveError, setSaveError] = useState<{
    content: string;
    message: string;
    retryable: boolean;
  } | null>(null);
  const [tutorUnread, setTutorUnread] = useState(false);
  const tutorOpenRef = useRef(tutorOpen);
  const [submissionStatus, setSubmissionStatus] = useState(
    assignment.submissionStatus,
  );
  const answerRef = useRef(answer);
  const unsavedRef = useRef<string | null>(null);
  const saveQueueRef = useRef<Promise<unknown>>(Promise.resolve());
  const dirty = !readOnly && answer.trim() !== savedAnswer;
  const latestFeedback = [...entries]
    .reverse()
    .find((entry) => entry.kind === "feedback");
  const shownError = error ?? (alertSaveError ? saveError?.message : null);
  const errorLine = feedbackStale ? null : latestFeedback?.feedback.errorLine;
  const [loading, setLoading] = useState<{
    label: string;
    description?: string;
  } | null>(null);

  useEffect(() => {
    if (!tutorOpen && !problemOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setTutorOpen(false);
        setProblemOpen(false);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [tutorOpen, problemOpen]);

  const run = async (
    label: string,
    description: string | undefined,
    action: () => Promise<void>,
  ) => {
    setLoading({ label, description });
    try {
      await action();
    } finally {
      setLoading(null);
    }
  };
  const persistAnswer = (content: string): Promise<string | null> => {
    const request = saveQueueRef.current.then(async () => {
      const response = await fetch(
        `/api/student/submissions/${assignment.id}/save`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ answer: content }),
          keepalive: true,
          signal: AbortSignal.timeout(SAVE_TIMEOUT_MS),
        },
      ).catch(() => null);
      if (!response?.ok) {
        const data = await response?.json().catch(() => null);
        const failure = String(
          data?.error?.message ?? "Không lưu được, em thử lại nhé.",
        );
        setSaveError({
          content,
          message: failure,
          retryable: !response || response.status >= 500,
        });
        return failure;
      }
      setSaveError(null);
      setSavedAnswer(content);
      setSavedAt(new Date());
      setSubmissionStatus((current) =>
        current === "not_started" ? "in_progress" : current,
      );
      return null;
    });
    saveQueueRef.current = request;
    return request;
  };

  useEffect(() => {
    answerRef.current = answer;
    tutorOpenRef.current = tutorOpen;
    unsavedRef.current = dirty ? answer.trim() : null;
  });

  useEffect(() => {
    if (!dirty || busy) return;
    const content = answer.trim();
    const failedBefore = saveError?.content === content;
    if (failedBefore && !saveError.retryable) return;
    const timer = setTimeout(
      () => void persistAnswer(content),
      failedBefore ? SAVE_RETRY_DELAY_MS : AUTOSAVE_DELAY_MS,
    );
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [answer, dirty, busy, saveError]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  useEffect(
    () => () => {
      if (unsavedRef.current !== null) void persistAnswer(unsavedRef.current);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const [tutorError, setTutorError] = useState<string | null>(null);

  const updateAnswer = (content: string) => {
    setAnswer(content);
    setFeedbackStale(true);
    setMessage(null);
    setError(null);
    setAlertSaveError(false);
  };

  const openTutor = () => {
    setTutorOpen(true);
    setTutorUnread(false);
  };

  const addEntry = (entry: TutorEntry) =>
    setEntries((previous) => [
      ...previous.filter(
        (other) =>
          entry.kind !== "hint" ||
          other.kind !== "hint" ||
          other.level !== entry.level,
      ),
      entry,
    ]);

  const askTutor = async (
    pendingLabel: string,
    path: "analyze" | "hint" | "chat",
    body: object,
    fallbackError: string,
  ) => {
    setTutorError(null);
    setTutorPending(pendingLabel);
    openTutor();
    try {
      if (dirty || submissionStatus === "not_started") {
        const failure = await persistAnswer(answer.trim());
        if (failure && path === "analyze") {
          setTutorError(failure);
          return null;
        }
      }
      const response = await fetch(
        `/api/student/tutor/${assignment.id}/${path}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        },
      );
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        setTutorError(data?.error?.message ?? fallbackError);
        return null;
      }
      return data;
    } catch {
      setTutorError(fallbackError);
      return null;
    } finally {
      setTutorPending(null);
      setTutorUnread(!tutorOpenRef.current);
    }
  };

  const analyzeAnswer = async () => {
    setError(null);
    const content = answer.trim();
    if (!content) {
      setError("Em cần nhập nội dung trước khi gửi nhé.");
      return;
    }
    const data = await askTutor(
      "Gia sư đang đọc bài làm của em…",
      "analyze",
      { answer: content },
      "Gia sư đang bận, em thử lại nhé.",
    );
    if (!data) return;
    addEntry({
      kind: "feedback",
      feedback: data.feedback,
      aiUsed: Boolean(data.aiUsed),
    });
    setFeedbackStale(answerRef.current.trim() !== content);
  };

  const requestHint = async (level: number) => {
    const data = await askTutor(
      "Đang tìm gợi ý…",
      "hint",
      { level },
      "Không lấy được gợi ý, em thử lại nhé.",
    );
    if (!data) return;
    addEntry({
      kind: "hint",
      level: data.hint.level,
      content: data.hint.content,
    });
  };

  const chatWithAI = async (message: string) => {
    const history = entries
      .flatMap((entry) =>
        entry.kind === "student" || entry.kind === "tutor"
          ? [{ role: entry.kind, content: entry.content }]
          : [],
      )
      .slice(-12);
    addEntry({ kind: "student", content: message });
    const data = await askTutor(
      "Thầy/cô đang suy nghĩ…",
      "chat",
      { message, history },
      "Thầy/cô đang bận, em thử lại sau nhé.",
    );
    if (data) addEntry({ kind: "tutor", content: String(data.answer ?? "") });
  };

  const saveProgress = async () => {
    setError(null);
    setMessage(null);
    setBusy(true);
    await run("Đang lưu tiến độ…", undefined, async () => {
      try {
        const failure = await persistAnswer(answer.trim());
        setAlertSaveError(failure !== null);
        if (!failure) setMessage("Đã lưu tiến độ!");
      } finally {
        setBusy(false);
      }
    });
  };

  const submitWork = async () => {
    setError(null);
    setMessage(null);
    if (
      !(await confirmDialog({
        title: "Nộp bài?",
        message: "Sau khi nộp, em không thể sửa bài nữa.",
        confirmLabel: "Nộp bài",
      }))
    ) {
      return;
    }
    setBusy(true);
    await run("Đang nộp bài…", "Lưu lần cuối rồi nộp", async () => {
      try {
        const failure = await persistAnswer(answer.trim());
        setAlertSaveError(failure !== null);
        if (failure) return;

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
      } catch {
        setError("Không nộp được bài, em thử lại nhé.");
      } finally {
        setBusy(false);
      }
    });
  };

  const startWork = () => {
    setStarted(true);
    window.scrollTo({ top: 0 });
  };

  if (!started) {
    return (
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
        <section className="rounded-3xl border border-blue-100 bg-white px-5 py-6 shadow-sm sm:px-7">
          <span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-700">
            {assignment.status === "published" ? "Chưa làm" : "Đã đóng"}
          </span>
          <div className="mt-4">
            <ProblemContent assignment={assignment} large />
          </div>
        </section>
        <div className="flex flex-wrap items-center gap-3">
          {assignment.status === "published" ? (
            <button
              type="button"
              onClick={startWork}
              className="rounded-2xl bg-blue-600 px-6 py-3 text-sm font-semibold text-white hover:bg-blue-700"
            >
              Bắt đầu làm bài →
            </button>
          ) : (
            <p className="text-sm text-blue-700">
              Bài tập này đã đóng, em không thể làm bài nữa.
            </p>
          )}
          <Link
            href="/me"
            className="rounded-2xl border border-blue-200 bg-white px-5 py-3 text-sm font-semibold text-blue-700 hover:bg-blue-50"
          >
            Quay lại
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 pb-24 lg:pb-0">
      <button
        type="button"
        onClick={() => setProblemOpen(true)}
        className="sticky top-[61px] z-20 flex w-full items-center gap-3 rounded-2xl border border-blue-100 bg-white/95 px-4 py-3 text-left shadow-sm backdrop-blur lg:hidden"
      >
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold text-blue-950">
            <MathText text={assignment.name} />
          </span>
          <span className="mt-0.5 block line-clamp-2 text-xs text-blue-700">
            <MathText text={assignment.content} />
          </span>
        </span>
        <span className="shrink-0 text-xs font-semibold text-blue-600">
          Xem đề ›
        </span>
      </button>

      <div className="grid gap-4 lg:h-[calc(100dvh_-_7.5rem)] lg:min-h-[26rem] lg:grid-cols-[0.85fr_1.5fr_1fr] lg:grid-rows-[minmax(0,1fr)]">
        <section
          aria-label="Đề bài"
          className="hidden min-h-0 flex-col rounded-3xl border border-blue-100 bg-white px-4 py-4 shadow-sm lg:flex"
        >
          <h2 className="flex-none text-base font-semibold text-blue-950">
            Đề bài
          </h2>
          <div className="mt-3 min-h-0 flex-1 overflow-y-auto">
            <p className="text-xs font-medium text-blue-900">
              <MathText text={assignment.name} />
            </p>
            <div className="mt-3">
              <ProblemContent assignment={assignment} />
            </div>
          </div>
        </section>

        <section
          aria-label="Bài làm"
          className="flex min-h-0 flex-col rounded-3xl border border-blue-100 bg-white shadow-sm"
        >
          <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5">
            <h2 className="text-xl font-semibold text-blue-950">Bài làm</h2>

            <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
              <span className="rounded-full bg-blue-50 px-2.5 py-1 font-medium text-blue-700">
                {STATUS_LABELS[readOnly ? assignment.submissionStatus : submissionStatus]}
              </span>
              <span className="text-blue-500">Học sinh: {studentName}</span>
              {!readOnly ? (
                <span
                  role="status"
                  className={saveError ? "text-red-600" : "text-blue-500"}
                >
                  {saveError
                    ? saveError.retryable
                      ? "Chưa lưu được, đang tự thử lại…"
                      : saveError.message
                    : dirty
                      ? "Chưa lưu…"
                      : savedAt
                        ? `Đã lưu lúc ${savedAt.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}`
                        : "Bài tự lưu khi em ngừng gõ."}
                </span>
              ) : null}
            </div>

            {readOnly ? (
              <div className="mt-3 rounded-2xl border border-blue-100 bg-blue-50/40 px-4 py-3 text-sm text-blue-800">
                {!submitted
                  ? "Bài tập này đã đóng, em không thể làm tiếp hay nộp bài nữa."
                  : assignment.submittedAt
                    ? `Em đã nộp bài lúc ${new Date(
                        assignment.submittedAt,
                      ).toLocaleString("vi-VN")}.`
                    : "Em đã nộp bài."}{" "}
                Em có thể xem lại đề, bài làm và nhận xét bên dưới.
              </div>
            ) : null}

            <div className="mt-4 flex flex-col gap-2 rounded-2xl border border-blue-100 bg-blue-50/30 px-4 py-3">
              <EditorBoundary
                fallback={
                  <FormulaTextarea
                    value={answer}
                    onChange={updateAnswer}
                    placeholder="Nhập lời giải của em vào đây"
                    rows={6}
                    readOnly={readOnly}
                    errorLine={errorLine}
                  />
                }
              >
                <MathRichEditor
                  value={answer}
                  onChange={updateAnswer}
                  placeholder="Nhập lời giải của em vào đây"
                  ariaLabel="Bài làm của em"
                  rows={6}
                  readOnly={readOnly}
                  errorLine={errorLine}
                />
              </EditorBoundary>
              {!readOnly ? (
                <button
                  type="button"
                  onClick={() => analyzeAnswer()}
                  disabled={tutorPending !== null}
                  className="self-start rounded-2xl border border-blue-200 bg-white px-4 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-50 disabled:opacity-50"
                >
                  {tutorPending ? "Gia sư đang trả lời…" : "Gửi để nhận xét"}
                </button>
              ) : null}
            </div>

            {message ? (
              <p role="status" className="mt-3 text-sm text-green-700">
                {message}
              </p>
            ) : null}
            {shownError ? (
              <p role="alert" className="mt-3 text-sm text-red-600">
                {shownError}
              </p>
            ) : null}
          </div>

          {!readOnly ? (
            <div className="hidden flex-none flex-wrap items-center gap-2 border-t border-blue-100 px-5 py-4 lg:flex">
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
            </div>
          ) : null}
        </section>

        <div
          className={`fixed inset-x-0 bottom-0 z-40 flex h-[80dvh] flex-col rounded-t-3xl border-t border-blue-100 bg-white shadow-2xl transition-transform duration-200 lg:static lg:z-auto lg:h-auto lg:translate-y-0 lg:rounded-3xl lg:border lg:border-blue-100 lg:shadow-sm ${
            tutorOpen ? "translate-y-0" : "invisible translate-y-full lg:visible"
          }`}
        >
          <div className="flex flex-none items-center justify-end border-b border-blue-100 px-4 py-2 lg:hidden">
            <button
              type="button"
              onClick={() => setTutorOpen(false)}
              aria-label="Đóng gia sư"
              className="rounded-full px-3 py-1 text-lg text-blue-500 hover:bg-blue-50"
            >
              ×
            </button>
          </div>
          <div className="min-h-0 flex-1 p-3 lg:p-0">
            <TutorPanel
              entries={entries}
              pending={tutorPending}
              error={tutorError}
              hintsEnabled={assignment.hintsEnabled}
              maxHintLevel={assignment.maxHintLevel}
              readOnly={readOnly}
              onRequestHint={requestHint}
              onChat={chatWithAI}
              chatEnabled={assignment.aiEnabled}
            />
          </div>
        </div>
      </div>

      {tutorOpen ? (
        <div
          className="fixed inset-0 z-30 bg-black/40 lg:hidden"
          onClick={() => setTutorOpen(false)}
          aria-hidden="true"
        />
      ) : null}

      <div className="fixed inset-x-0 bottom-0 z-20 flex items-center gap-2 border-t border-blue-100 bg-white px-4 py-3 lg:hidden">
        <button
          type="button"
          onClick={openTutor}
          className="relative rounded-2xl border border-blue-200 bg-white px-3 py-2.5 text-sm font-semibold text-blue-700 hover:bg-blue-50"
        >
          {tutorPending ? "Đang trả lời…" : "Gia sư AI"}
          {tutorUnread ? (
            <span className="absolute -right-1 -top-2 rounded-full bg-red-600 px-1.5 py-0.5 text-[10px] leading-none text-white">
              Mới
            </span>
          ) : null}
        </button>
        {!readOnly ? (
          <>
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
              className="ml-auto rounded-2xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {busy ? "Đang nộp…" : "Nộp bài"}
            </button>
          </>
        ) : null}
      </div>

      {problemOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Đề bài"
          className="fixed inset-0 z-50 flex flex-col bg-white lg:hidden"
        >
          <div className="flex flex-none items-center justify-between border-b border-blue-100 px-4 py-3">
            <h2 className="text-base font-semibold text-blue-950">Đề bài</h2>
            <button
              type="button"
              onClick={() => setProblemOpen(false)}
              aria-label="Đóng đề bài"
              className="rounded-full px-3 py-1 text-lg text-blue-500 hover:bg-blue-50"
            >
              ×
            </button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
            <p className="text-sm font-medium text-blue-900">
              <MathText text={assignment.name} />
            </p>
            <div className="mt-3">
              <ProblemContent assignment={assignment} large />
            </div>
          </div>
        </div>
      ) : null}

      {loading ? (
        <FullScreenLoading
          label={loading.label}
          description={loading.description}
        />
      ) : null}
    </div>
  );
}
