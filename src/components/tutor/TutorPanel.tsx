"use client";

import { useEffect, useRef, useState } from "react";

import MathText from "@/components/ui/MathText";
import StageNotice from "@/components/ui/StageNotice";
import { ERROR_KIND_LABELS } from "@/lib/errorStats";
import {
  HINT_LEVELS,
  STEP_STATUS_LABELS,
  type StepStatus,
} from "@/types/domain";

export interface TutorFeedbackView {
  stepStatus: StepStatus;
  errorKind: string | null;
  comment: string;
  errorLocation: string | null;
  errorLine?: number | null;
  explanation: string | null;
  guidingQuestion: string | null;
  nextHint: string | null;
  verificationStatus: "verified" | "partial" | "unverified";
}

export type TutorEntry =
  | { kind: "feedback"; feedback: TutorFeedbackView; aiUsed: boolean }
  | { kind: "hint"; level: number; content: string }
  | { kind: "student" | "tutor"; content: string };

const STATUS_STYLES: Record<StepStatus, string> = {
  CORRECT: "border-green-200 bg-green-50 text-green-800",
  PARTIALLY_CORRECT: "border-amber-200 bg-amber-50 text-amber-800",
  INCORRECT: "border-red-200 bg-red-50 text-red-800",
  NEEDS_CLARIFICATION: "border-blue-200 bg-blue-50 text-blue-800",
  NOT_VERIFIED: "border-blue-100 bg-blue-50/60 text-blue-700",
};

function FeedbackCard({
  feedback,
  aiUsed,
}: {
  feedback: TutorFeedbackView;
  aiUsed: boolean;
}) {
  const nextStep = feedback.nextHint ?? feedback.guidingQuestion;
  const extraQuestion = feedback.nextHint ? feedback.guidingQuestion : null;

  return (
    <div className={`rounded-2xl border px-4 py-3 ${STATUS_STYLES[feedback.stepStatus]}`}>
      <p className="text-xs font-medium">Nhận xét</p>
      <div className="mt-1 text-sm leading-relaxed text-blue-950">
        <MathText text={feedback.comment} />
      </div>

      {feedback.errorLocation ? (
        <p className="mt-2 text-sm text-blue-950">
          <strong>Xem lại:</strong> <MathText text={feedback.errorLocation} />
        </p>
      ) : null}

      {nextStep ? (
        <div className="mt-2 text-sm leading-relaxed text-blue-950">
          <strong>Làm gì tiếp:</strong> <MathText text={nextStep} />
        </div>
      ) : null}

      {feedback.errorKind || feedback.explanation || extraQuestion ? (
        <details className="mt-2 text-sm text-blue-950">
          <summary className="cursor-pointer py-1 text-xs font-medium text-blue-700">
            Xem giải thích
          </summary>
          {feedback.errorKind ? (
            <p className="mt-1 text-xs font-medium">
              Loại lỗi: {ERROR_KIND_LABELS[feedback.errorKind] ?? feedback.errorKind}
            </p>
          ) : null}
          {feedback.explanation ? (
            <div className="mt-1 leading-relaxed">
              <MathText text={feedback.explanation} />
            </div>
          ) : null}
          {extraQuestion ? (
            <div className="mt-2 leading-relaxed">
              <MathText text={extraQuestion} />
            </div>
          ) : null}
        </details>
      ) : null}

      <p className="mt-2 text-[11px] text-blue-700">
        {!aiUsed
          ? "Phản hồi từ kiểm chứng toán học (AI chưa được kết nối)."
          : feedback.verificationStatus === "verified"
            ? "Đã kiểm chứng bằng phép tính."
            : "Gia sư có thể nhầm, em tự kiểm tra lại nhé."}
      </p>
    </div>
  );
}

function EntryView({ entry }: { entry: TutorEntry }) {
  if (entry.kind === "feedback") {
    return <FeedbackCard feedback={entry.feedback} aiUsed={entry.aiUsed} />;
  }
  if (entry.kind === "hint") {
    return (
      <div className="rounded-2xl border border-green-200 bg-green-50 px-4 py-3">
        <p className="text-xs font-medium text-green-700">
          {HINT_LEVELS.find((hint) => hint.level === entry.level)?.label ??
            `Gợi ý cấp ${entry.level}`}
        </p>
        <div className="mt-1 text-sm leading-relaxed text-green-900">
          <MathText text={entry.content} />
        </div>
      </div>
    );
  }
  return (
    <div
      className={`max-w-[85%] rounded-2xl px-3 py-2 text-sm leading-relaxed ${
        entry.kind === "student"
          ? "self-end bg-blue-600 text-white"
          : "self-start border border-blue-100 bg-white text-blue-950"
      }`}
    >
      <MathText text={entry.content} />
    </div>
  );
}

function entryKey(entry: TutorEntry, index: number, entries: TutorEntry[]): string {
  if (entry.kind === "hint") return `hint-${entry.level}`;
  const hintsBefore = entries
    .slice(0, index)
    .filter((other) => other.kind === "hint").length;
  return `message-${index - hintsBefore}`;
}

interface TutorPanelProps {
  entries: TutorEntry[];
  pending: string | null;
  error: string | null;
  hintsEnabled: boolean;
  maxHintLevel: number;
  readOnly: boolean;
  onRequestHint: (level: number) => void;
  onChat: (message: string) => void;
  chatEnabled: boolean;
}

export default function TutorPanel({
  entries,
  pending,
  error,
  hintsEnabled,
  maxHintLevel,
  readOnly,
  onRequestHint,
  onChat,
  chatEnabled,
}: TutorPanelProps) {
  const [chatInput, setChatInput] = useState("");
  const timelineRef = useRef<HTMLDivElement>(null);
  const latestFeedback = [...entries]
    .reverse()
    .find((entry) => entry.kind === "feedback");

  useEffect(() => {
    const timeline = timelineRef.current;
    const newest = timeline?.lastElementChild;
    if (!timeline || !(newest instanceof HTMLElement)) return;
    timeline.scrollTop = newest.offsetTop;
  }, [entries, pending, error]);

  const sendChat = () => {
    const message = chatInput.trim();
    if (message.length === 0 || pending) return;
    setChatInput("");
    onChat(message);
  };

  return (
    <section
      aria-label="Gia sư AI"
      className="flex h-full flex-col gap-3 rounded-3xl border border-blue-100 bg-white px-5 py-5 shadow-sm"
    >
      <div className="flex flex-none items-center justify-between gap-2">
        <h2 className="text-lg font-semibold text-blue-950">Gia sư AI</h2>
        {latestFeedback ? (
          <span
            className={`rounded-full border px-2.5 py-1 text-xs font-medium ${STATUS_STYLES[latestFeedback.feedback.stepStatus]}`}
          >
            {STEP_STATUS_LABELS[latestFeedback.feedback.stepStatus]}
          </span>
        ) : null}
      </div>

      <div
        ref={timelineRef}
        role="log"
        className="relative flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto"
      >
        {entries.length === 0 && !pending && !error ? (
          <StageNotice>
            {readOnly ? (
              <>
                Em không thể gửi nhận xét mới nữa — nhận xét AI (nếu
                em đã gửi trước đó) hiển thị ngay tại đây.
              </>
            ) : (
              <>
                Gia sư sẽ nhận xét khi em bấm <strong>Gửi để nhận xét</strong>{" "}
                ở khu vực Bài làm. Em cũng có thể xin gợi ý hoặc hỏi trực tiếp
                bên dưới. AI chỉ hướng dẫn — không làm thay em.
              </>
            )}
          </StageNotice>
        ) : null}

        {entries.map((entry, index) => (
          <EntryView key={entryKey(entry, index, entries)} entry={entry} />
        ))}

        {pending ? (
          <p className="rounded-2xl border border-blue-100 bg-blue-50/40 px-4 py-3 text-sm text-blue-700">
            {pending}
          </p>
        ) : null}

        {error ? (
          <p role="alert" className="text-sm text-red-600">
            {error}
          </p>
        ) : null}
      </div>

      {!readOnly ? (
        <div className="flex flex-none flex-col gap-2 border-t border-blue-100 pt-3">
          <p className="text-xs font-medium text-blue-900">Xin gợi ý</p>
          <div className="grid grid-cols-2 gap-1.5">
            {HINT_LEVELS.map((hint) => {
              const allowed = hintsEnabled && hint.level <= maxHintLevel;
              const title = allowed
                ? `${hint.label}: ${hint.description}`
                : `${hint.label}: giáo viên chưa cho phép`;
              return (
                <button
                  key={hint.level}
                  type="button"
                  disabled={!allowed || pending !== null}
                  onClick={() => onRequestHint(hint.level)}
                  title={title}
                  aria-label={title}
                  className={`min-h-10 rounded-2xl border px-3 py-1 text-left text-xs font-medium transition-colors lg:min-h-8 ${
                    allowed
                      ? "border-blue-200 bg-white text-blue-700 hover:bg-blue-50 disabled:opacity-50"
                      : "cursor-not-allowed border-blue-100 bg-blue-50/60 text-blue-300"
                  }`}
                >
                  {hint.label.replace("Cấp ", "").replace(" –", ".")}
                  {allowed ? null : " 🔒"}
                </button>
              );
            })}
          </div>

          {chatEnabled ? (
            <div className="flex items-end gap-2">
              <textarea
                value={chatInput}
                onChange={(event) => setChatInput(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    sendChat();
                  }
                }}
                placeholder="Hỏi thầy/cô AI, vd: Vì sao em sai?"
                aria-label="Câu hỏi cho thầy/cô AI"
                rows={2}
                maxLength={1000}
                className="flex-1 resize-none rounded-2xl border border-blue-200 bg-white px-3 py-2 text-sm text-blue-950 placeholder:text-blue-400 focus:border-blue-400 focus:outline-none"
              />
              <button
                type="button"
                onClick={sendChat}
                disabled={pending !== null || chatInput.trim().length === 0}
                className="rounded-2xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
              >
                Gửi
              </button>
            </div>
          ) : (
            <p className="text-xs text-blue-500">
              Giáo viên chưa bật hỏi đáp AI cho bài tập này.
            </p>
          )}
        </div>
      ) : null}
    </section>
  );
}
