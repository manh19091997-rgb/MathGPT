"use client";

"use client";

import { useState } from "react";

import MathText from "@/components/ui/MathText";
import StageNotice from "@/components/ui/StageNotice";
import {
  HINT_LEVELS,
  STEP_STATUS_LABELS,
  type StepStatus,
} from "@/types/domain";

/** Phản hồi gia sư hiển thị cho học sinh. */
export interface TutorFeedbackView {
  stepStatus: StepStatus;
  errorKind: string | null;
  comment: string;
  errorLocation: string | null;
  explanation: string | null;
  guidingQuestion: string | null;
  nextHint: string | null;
  verificationStatus: "verified" | "partial" | "unverified";
}

/** Nhãn loại lỗi tiếng Việt. */
const ERROR_KIND_LABELS: Record<string, string> = {
  CONCEPT_ERROR: "Sai kiến thức",
  FORMULA_ERROR: "Sai công thức",
  METHOD_ERROR: "Sai phương pháp",
  ALGEBRA_ERROR: "Sai biến đổi đại số",
  CALCULATION_ERROR: "Sai tính toán",
  CONDITION_ERROR: "Sai/thiếu điều kiện",
  PRESENTATION_ERROR: "Sai trình bày",
  INCOMPLETE: "Bài làm chưa hoàn chỉnh",
};

const STATUS_STYLES: Record<StepStatus, string> = {
  CORRECT: "border-green-200 bg-green-50 text-green-800",
  PARTIALLY_CORRECT: "border-amber-200 bg-amber-50 text-amber-800",
  INCORRECT: "border-red-200 bg-red-50 text-red-800",
  NEEDS_CLARIFICATION: "border-blue-200 bg-blue-50 text-blue-800",
  NOT_VERIFIED: "border-blue-100 bg-blue-50/60 text-blue-700",
};

interface TutorPanelProps {
  /** Phản hồi gần nhất cho bước vừa gửi. */
  feedback: TutorFeedbackView | null;
  /** true nếu phản hồi do AI tạo (false = từ kiểm chứng toán học). */
  aiUsed: boolean;
  /** Đang chờ AI phản hồi. */
  loading: boolean;
  /** Thông báo lỗi từ thao tác gia sư. */
  error: string | null;
  /** Gợi ý giáo viên cho phép dùng. */
  hintsEnabled: boolean;
  maxHintLevel: number;
  /** Bài đã nộp — ẩn các thao tác. */
  readOnly: boolean;
  /** Gửi bước để AI phân tích (bước cuối cùng). */
  onAnalyzeLatestStep: () => void;
  /** Xin gợi ý cấp N. */
  onRequestHint: (level: number) => void;
  /** Nội dung gợi ý vừa nhận (nếu có). */
  hintResponse: { level: number; content: string } | null;
  /** Chat hỏi đáp trực tiếp với AI. */
  onChat: (
    message: string,
    history: Array<{ role: "student" | "tutor"; content: string }>,
  ) => Promise<string>;
  /** Cho phép chat (tùy chọn cấu hình của giáo viên). */
  chatEnabled: boolean;
}

/** Một tin nhắn trong khung chat với gia sư. */
interface ChatEntry {
  role: "student" | "tutor";
  content: string;
}

/**
 * Khu vực C – Gia sư AI (Phần VI.3 / VII – đặc tả).
 *
 * Hiển thị: trạng thái bước giải, nhận xét, vị trí lỗi, loại lỗi,
 * giải thích, câu hỏi dẫn dắt, gợi ý tiếp theo, trạng thái kiểm chứng
 * — và bốn nút gợi ý bốn cấp (tôn trọng quyền do giáo viên thiết lập).
 */
export default function TutorPanel({
  feedback,
  aiUsed,
  loading,
  error,
  hintsEnabled,
  maxHintLevel,
  readOnly,
  onAnalyzeLatestStep,
  onRequestHint,
  hintResponse,
  onChat,
  chatEnabled,
}: TutorPanelProps) {
  const [chatLog, setChatLog] = useState<ChatEntry[]>([]);
  const [chatInput, setChatInput] = useState("");
  const [chatBusy, setChatBusy] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);

  const sendChat = async () => {
    const message = chatInput.trim();
    if (message.length === 0 || chatBusy) return;
    setChatError(null);
    setChatBusy(true);
    setChatLog((previous) => [...previous, { role: "student", content: message }]);
    setChatInput("");
    try {
      const answer = await onChat(message, chatLog);
      setChatLog((previous) => [...previous, { role: "tutor", content: answer }]);
    } catch {
      setChatError("Thầy/cô đang bận, em thử lại sau nhé.");
    } finally {
      setChatBusy(false);
    }
  };
  return (
    <section
      aria-label="Gia sư AI"
      className="flex h-full flex-col gap-4 rounded-3xl border border-blue-100 bg-white px-5 py-5 shadow-sm"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-semibold text-blue-950">Gia sư AI</h2>
        <span
          className={`rounded-full border px-2.5 py-1 text-xs font-medium ${
            feedback
              ? STATUS_STYLES[feedback.stepStatus]
              : "border-blue-200 bg-blue-50 text-blue-700"
          }`}
        >
          {feedback
            ? STEP_STATUS_LABELS[feedback.stepStatus]
            : STEP_STATUS_LABELS.NOT_VERIFIED}
        </span>
      </div>

      {loading ? (
        <div className="rounded-2xl border border-blue-100 bg-blue-50/40 px-4 py-3 text-sm text-blue-700">
          Gia sư đang đọc bước của em…
        </div>
      ) : null}

      {error ? (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      ) : null}

      {!feedback && !loading ? (
        <StageNotice>
          Gia sư sẽ nhận xét khi em bấm <strong>Gửi bước để nhận xét</strong>{" "}
          ở khu vực Bài làm. AI chỉ hướng dẫn — không làm thay em.
        </StageNotice>
      ) : null}

      {feedback ? (
        <div className="flex flex-col gap-3">
          <div className="rounded-2xl border border-blue-100 bg-blue-50/40 px-4 py-3">
            <p className="text-xs font-medium text-blue-600">Nhận xét</p>
            <div className="mt-1 text-sm leading-relaxed text-blue-900">
              <MathText text={feedback.comment} />
            </div>
            {!aiUsed ? (
              <p className="mt-1 text-[11px] text-blue-400">
                Phản hồi từ kiểm chứng toán học (AI chưa được kết nối).
              </p>
            ) : null}
          </div>

          {feedback.errorKind ? (
            <div className="rounded-2xl border border-red-100 bg-red-50/50 px-4 py-3">
              <p className="text-xs font-medium text-red-700">
                Loại lỗi: {ERROR_KIND_LABELS[feedback.errorKind] ?? feedback.errorKind}
              </p>
              {feedback.errorLocation ? (
                <p className="mt-1 text-sm text-red-900">
                  Vị trí: {feedback.errorLocation}
                </p>
              ) : null}
              {feedback.explanation ? (
                <p className="mt-1 text-sm text-red-900">{feedback.explanation}</p>
              ) : null}
            </div>
          ) : null}

          {feedback.guidingQuestion ? (
            <div className="rounded-2xl border border-blue-100 bg-blue-50/40 px-4 py-3">
              <p className="text-xs font-medium text-blue-600">Câu hỏi dẫn dắt</p>
              <div className="mt-1 text-sm leading-relaxed text-blue-900">
                <MathText text={feedback.guidingQuestion} />
              </div>
            </div>
          ) : null}

          {feedback.nextHint ? (
            <div className="rounded-2xl border border-blue-100 bg-blue-50/40 px-4 py-3">
              <p className="text-xs font-medium text-blue-600">Gợi ý tiếp theo</p>
              <div className="mt-1 text-sm leading-relaxed text-blue-900">
                <MathText text={feedback.nextHint} />
              </div>
            </div>
          ) : null}

          <div className="rounded-2xl border border-blue-100 bg-blue-50/40 px-4 py-2.5 text-xs text-blue-600">
            Trạng thái kiểm chứng:{" "}
            <strong>
              {feedback.verificationStatus === "verified"
                ? "Đã kiểm chứng"
                : feedback.verificationStatus === "partial"
                  ? "Kiểm chứng một phần"
                  : "Chưa kiểm chứng"}
            </strong>
          </div>
        </div>
      ) : null}

      {/* ===== Yêu cầu phân tích / gợi ý ===== */}
      {!readOnly ? (
        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={onAnalyzeLatestStep}
            disabled={loading}
            className="rounded-2xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {loading ? "Đang phân tích…" : "Gửi bước để nhận xét"}
          </button>

          <p className="mt-1 text-sm font-medium text-blue-900">Yêu cầu gợi ý</p>
          {HINT_LEVELS.map((hint) => {
            const allowed = hintsEnabled && hint.level <= maxHintLevel;
            return (
              <button
                key={hint.level}
                type="button"
                disabled={!allowed || loading}
                onClick={() => onRequestHint(hint.level)}
                title={
                  allowed
                    ? hint.description
                    : "Giáo viên chưa cho phép cấp gợi ý này"
                }
                className={`rounded-2xl border px-4 py-2.5 text-left text-sm font-medium transition-colors ${
                  allowed
                    ? "border-blue-200 bg-white text-blue-700 hover:bg-blue-50"
                    : "cursor-not-allowed border-blue-100 bg-blue-50/60 text-blue-300"
                }`}
              >
                {hint.label}
                <span className="block text-xs font-normal">
                  {allowed ? hint.description : "Chưa được phép"}
                </span>
              </button>
            );
          })}

          {hintResponse ? (
            <div className="rounded-2xl border border-green-200 bg-green-50 px-4 py-3">
              <p className="text-xs font-medium text-green-700">
                Gợi ý cấp {hintResponse.level}
              </p>
              <div className="mt-1 text-sm leading-relaxed text-green-900">
                <MathText text={hintResponse.content} />
              </div>
            </div>
          ) : null}
        </div>
      ) : null}

      {/* ===== Chat hỏi đáp trực tiếp với AI ===== */}
      {!readOnly ? (
        <div className="flex min-h-0 flex-1 flex-col gap-2 border-t border-blue-100 pt-3">
          <p className="text-sm font-medium text-blue-900">
            Hỏi đáp trực tiếp với thầy/cô AI
          </p>

          {chatLog.length > 0 ? (
            <div className="flex max-h-72 flex-col gap-2 overflow-y-auto rounded-2xl border border-blue-100 bg-blue-50/30 px-3 py-3">
              {chatLog.map((entry, index) => (
                <div
                  key={index}
                  className={`max-w-[85%] rounded-2xl px-3 py-2 text-sm leading-relaxed ${
                    entry.role === "student"
                      ? "self-end bg-blue-600 text-white"
                      : "self-start border border-blue-100 bg-white text-blue-950"
                  }`}
                >
                  <MathText text={entry.content} />
                </div>
              ))}
              {chatBusy ? (
                <div className="self-start rounded-2xl border border-blue-100 bg-white px-3 py-2 text-sm text-blue-600">
                  Thầy/cô đang suy nghĩ…
                </div>
              ) : null}
            </div>
          ) : (
            <p className="text-xs text-blue-500">
              Em có thể hỏi trực tiếp: &ldquo;Vì sao em sai?&rdquo;,
              &ldquo;Bước tiếp theo nên làm gì?&rdquo;,
              &ldquo;Giải thích lại quy tắc chuyển vế nhé&rdquo;…
            </p>
          )}

          {chatError ? (
            <p role="alert" className="text-xs text-red-600">
              {chatError}
            </p>
          ) : null}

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
                placeholder="Nhập câu hỏi cho thầy/cô AI…"
                rows={2}
                maxLength={1000}
                className="flex-1 resize-none rounded-2xl border border-blue-200 bg-white px-3 py-2 text-sm text-blue-950 placeholder:text-blue-400 focus:border-blue-400 focus:outline-none"
              />
              <button
                type="button"
                onClick={sendChat}
                disabled={chatBusy || chatInput.trim().length === 0}
                className="rounded-2xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {chatBusy ? "…" : "Gửi"}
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
