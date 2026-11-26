"use client";

import { useState } from "react";

import GradeSelector from "@/components/ui/GradeSelector";
import StageNotice from "@/components/ui/StageNotice";
import { createLocalId } from "@/lib/localId";
import type { Grade } from "@/types/chat";
import {
  HINT_LEVELS,
  type HintLevel,
  type QuestionDraft,
  type QuestionType,
  type SupportConfig,
} from "@/types/domain";

/** Tạo ID tạm thời cho bản nháp câu hỏi phía trình duyệt. */
function createDraftId(): string {
  return createLocalId("draft");
}

/** Tạo bản nháp câu hỏi rỗng. */
function createEmptyQuestion(): QuestionDraft {
  return {
    id: createDraftId(),
    content: "",
    type: "tu_luan",
    maxScore: 1,
    expectedAnswer: "",
    referenceSolution: "",
    gradingGuide: "",
    commonMistakes: "",
    hints: { 1: "", 2: "", 3: "", 4: "" },
  };
}

/** Cấu hình hỗ trợ mặc định: gợi ý tối đa cấp 2, không tự mở đáp án. */
function createDefaultSupport(): SupportConfig {
  return {
    aiEnabled: true,
    hintsEnabled: true,
    maxHintLevel: 2,
    showSolutionAfterSubmit: false,
    maxAttempts: 3,
    allowEditAfterFeedback: true,
    answerOpenAt: null,
  };
}

const QUESTION_TYPE_LABELS: ReadonlyArray<{
  value: QuestionType;
  label: string;
}> = [
  { value: "tu_luan", label: "Tự luận (trình bày từng bước)" },
  { value: "trac_nghiem", label: "Trắc nghiệm" },
  { value: "dien_dau", label: "Điền đáp số" },
];

/**
 * Trình soạn thảo bài tập (giao diện Giai đoạn 1).
 *
 * Hoạt động thật ngay: nhập liệu, thêm / xóa câu hỏi, kiểm tra hợp lệ,
 * xem trước bài tập ngay trên trang.
 * Chờ Giai đoạn 3: lưu bản nháp, AI tạo bản nháp, duyệt và xuất bản
 * (các nút này bị vô hiệu hóa rõ ràng — không phải nút giả).
 */
export default function AssignmentComposer() {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [grade, setGrade] = useState<Grade>(6);
  const [topic, setTopic] = useState("");
  const [startAt, setStartAt] = useState("");
  const [dueAt, setDueAt] = useState("");
  const [maxScore, setMaxScore] = useState(10);
  const [support, setSupport] = useState<SupportConfig>(createDefaultSupport);
  const [questions, setQuestions] = useState<QuestionDraft[]>(() => [
    createEmptyQuestion(),
  ]);
  const [showPreview, setShowPreview] = useState(false);

  const updateQuestion = (id: string, patch: Partial<QuestionDraft>) => {
    setQuestions((previous) =>
      previous.map((question) =>
        question.id === id ? { ...question, ...patch } : question,
      ),
    );
  };

  const updateHint = (id: string, level: HintLevel, value: string) => {
    setQuestions((previous) =>
      previous.map((question) =>
        question.id === id
          ? { ...question, hints: { ...question.hints, [level]: value } }
          : question,
      ),
    );
  };

  const addQuestion = () => {
    setQuestions((previous) => [...previous, createEmptyQuestion()]);
  };

  const removeQuestion = (id: string) => {
    setQuestions((previous) =>
      previous.length > 1 ? previous.filter((q) => q.id !== id) : previous,
    );
  };

  return (
    <div className="flex flex-col gap-6">
      <StageNotice>
        <strong>Đã hoạt động:</strong> nhập liệu, thêm / xóa câu hỏi, xem trước
        bài tập. <strong>Chờ Giai đoạn 3:</strong> lưu bản nháp, AI tạo bản nháp,
        duyệt và xuất bản.
      </StageNotice>

      {/* ===== Thông tin bài tập ===== */}
      <section className="flex flex-col gap-4 rounded-3xl border border-blue-100 bg-white px-6 py-6 shadow-sm">
        <h2 className="text-lg font-semibold text-blue-950">Thông tin bài tập</h2>

        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-blue-900">Tên bài tập</span>
          <input
            type="text"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Ví dụ: Phương trình bậc nhất một ẩn – Bài 1"
            maxLength={200}
            className="rounded-2xl border border-blue-200 bg-blue-50/50 px-4 py-2.5 text-sm text-blue-950 placeholder:text-blue-400 focus:border-blue-400 focus:bg-white focus:outline-none"
          />
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-blue-900">Mô tả</span>
          <textarea
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="Hướng dẫn chung cho học sinh..."
            rows={3}
            maxLength={2000}
            className="resize-y rounded-2xl border border-blue-200 bg-blue-50/50 px-4 py-2.5 text-sm text-blue-950 placeholder:text-blue-400 focus:border-blue-400 focus:bg-white focus:outline-none"
          />
        </label>

        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-blue-900">Khối lớp</span>
          <GradeSelector value={grade} onChange={setGrade} />
        </div>

        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-blue-900">Chủ đề</span>
          <input
            type="text"
            value={topic}
            onChange={(event) => setTopic(event.target.value)}
            placeholder="Ví dụ: Đại số – Phương trình bậc nhất"
            maxLength={100}
            className="rounded-2xl border border-blue-200 bg-blue-50/50 px-4 py-2.5 text-sm text-blue-950 placeholder:text-blue-400 focus:border-blue-400 focus:bg-white focus:outline-none"
          />
        </label>

        <div className="grid gap-4 sm:grid-cols-3">
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-medium text-blue-900">
              Thời gian bắt đầu
            </span>
            <input
              type="datetime-local"
              value={startAt}
              onChange={(event) => setStartAt(event.target.value)}
              className="rounded-2xl border border-blue-200 bg-blue-50/50 px-4 py-2.5 text-sm text-blue-950 focus:border-blue-400 focus:bg-white focus:outline-none"
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-medium text-blue-900">Hạn nộp</span>
            <input
              type="datetime-local"
              value={dueAt}
              onChange={(event) => setDueAt(event.target.value)}
              className="rounded-2xl border border-blue-200 bg-blue-50/50 px-4 py-2.5 text-sm text-blue-950 focus:border-blue-400 focus:bg-white focus:outline-none"
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-medium text-blue-900">Tổng điểm</span>
            <input
              type="number"
              value={maxScore}
              min={1}
              max={100}
              onChange={(event) => setMaxScore(Number(event.target.value))}
              className="rounded-2xl border border-blue-200 bg-blue-50/50 px-4 py-2.5 text-sm text-blue-950 focus:border-blue-400 focus:bg-white focus:outline-none"
            />
          </label>
        </div>
      </section>

      {/* ===== Cấu hình hỗ trợ ===== */}
      <section className="flex flex-col gap-4 rounded-3xl border border-blue-100 bg-white px-6 py-6 shadow-sm">
        <h2 className="text-lg font-semibold text-blue-950">
          Cấu hình hỗ trợ AI
        </h2>

        <label className="flex items-center gap-2.5">
          <input
            type="checkbox"
            checked={support.aiEnabled}
            onChange={(event) =>
              setSupport({ ...support, aiEnabled: event.target.checked })
            }
            className="h-4 w-4 accent-blue-600"
          />
          <span className="text-sm text-blue-900">
            Cho phép AI hỗ trợ học sinh trong khi làm bài
          </span>
        </label>

        <label className="flex items-center gap-2.5">
          <input
            type="checkbox"
            checked={support.hintsEnabled}
            onChange={(event) =>
              setSupport({ ...support, hintsEnabled: event.target.checked })
            }
            className="h-4 w-4 accent-blue-600"
          />
          <span className="text-sm text-blue-900">Cho phép gợi ý</span>
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-blue-900">
            Mức gợi ý tối đa
          </span>
          <select
            value={support.maxHintLevel}
            onChange={(event) =>
              setSupport({
                ...support,
                maxHintLevel: Number(event.target.value) as HintLevel,
              })
            }
            className="rounded-2xl border border-blue-200 bg-blue-50/50 px-4 py-2.5 text-sm text-blue-950 focus:border-blue-400 focus:bg-white focus:outline-none"
          >
            {HINT_LEVELS.map((hint) => (
              <option key={hint.level} value={hint.level}>
                {hint.label}
              </option>
            ))}
          </select>
          <span className="text-xs text-blue-500">
            Học sinh không được vượt quá mức gợi ý này.
          </span>
        </label>

        <label className="flex items-center gap-2.5">
          <input
            type="checkbox"
            checked={support.showSolutionAfterSubmit}
            onChange={(event) =>
              setSupport({
                ...support,
                showSolutionAfterSubmit: event.target.checked,
              })
            }
            className="h-4 w-4 accent-blue-600"
          />
          <span className="text-sm text-blue-900">
            Cho xem lời giải sau khi nộp bài
          </span>
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-blue-900">
            Số lần làm lại tối đa
          </span>
          <input
            type="number"
            value={support.maxAttempts}
            min={1}
            max={20}
            onChange={(event) =>
              setSupport({
                ...support,
                maxAttempts: Number(event.target.value),
              })
            }
            className="w-32 rounded-2xl border border-blue-200 bg-blue-50/50 px-4 py-2.5 text-sm text-blue-950 focus:border-blue-400 focus:bg-white focus:outline-none"
          />
        </label>

        <label className="flex items-center gap-2.5">
          <input
            type="checkbox"
            checked={support.allowEditAfterFeedback}
            onChange={(event) =>
              setSupport({
                ...support,
                allowEditAfterFeedback: event.target.checked,
              })
            }
            className="h-4 w-4 accent-blue-600"
          />
          <span className="text-sm text-blue-900">
            Cho phép sửa bài sau khi nhận phản hồi
          </span>
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-blue-900">
            Thời điểm mở đáp án
          </span>
          <input
            type="datetime-local"
            value={support.answerOpenAt ?? ""}
            onChange={(event) =>
              setSupport({
                ...support,
                answerOpenAt: event.target.value || null,
              })
            }
            className="rounded-2xl border border-blue-200 bg-blue-50/50 px-4 py-2.5 text-sm text-blue-950 focus:border-blue-400 focus:bg-white focus:outline-none"
          />
          <span className="text-xs text-blue-500">
            Để trống nếu không tự động mở đáp án.
          </span>
        </label>
      </section>

      {/* ===== Câu hỏi ===== */}
      <section className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-blue-950">
            Câu hỏi ({questions.length})
          </h2>
          <button
            type="button"
            onClick={addQuestion}
            className="rounded-2xl border border-blue-200 bg-white px-4 py-2 text-sm font-semibold text-blue-700 hover:bg-blue-50"
          >
            + Thêm câu hỏi
          </button>
        </div>

        {questions.map((question, index) => (
          <article
            key={question.id}
            className="flex flex-col gap-4 rounded-3xl border border-blue-100 bg-white px-6 py-6 shadow-sm"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-semibold text-blue-950">
                Câu {index + 1}
              </h3>
              <button
                type="button"
                onClick={() => removeQuestion(question.id)}
                disabled={questions.length <= 1}
                className={`rounded-full px-3 py-1 text-xs font-medium ${
                  questions.length <= 1
                    ? "cursor-not-allowed bg-blue-50 text-blue-300"
                    : "bg-red-50 text-red-600 hover:bg-red-100"
                }`}
              >
                Xóa câu hỏi
              </button>
            </div>

            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-medium text-blue-900">
                Nội dung đề bài
              </span>
              <textarea
                value={question.content}
                onChange={(event) =>
                  updateQuestion(question.id, { content: event.target.value })
                }
                placeholder="Ví dụ: Giải phương trình 3x + 5 = 20"
                rows={3}
                maxLength={4000}
                className="resize-y rounded-2xl border border-blue-200 bg-blue-50/50 px-4 py-2.5 text-sm text-blue-950 placeholder:text-blue-400 focus:border-blue-400 focus:bg-white focus:outline-none"
              />
            </label>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="flex flex-col gap-1.5">
                <span className="text-sm font-medium text-blue-900">
                  Loại câu hỏi
                </span>
                <select
                  value={question.type}
                  onChange={(event) =>
                    updateQuestion(question.id, {
                      type: event.target.value as QuestionType,
                    })
                  }
                  className="rounded-2xl border border-blue-200 bg-blue-50/50 px-4 py-2.5 text-sm text-blue-950 focus:border-blue-400 focus:bg-white focus:outline-none"
                >
                  {QUESTION_TYPE_LABELS.map((type) => (
                    <option key={type.value} value={type.value}>
                      {type.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="text-sm font-medium text-blue-900">
                  Điểm tối đa
                </span>
                <input
                  type="number"
                  value={question.maxScore}
                  min={0.5}
                  max={100}
                  step={0.5}
                  onChange={(event) =>
                    updateQuestion(question.id, {
                      maxScore: Number(event.target.value),
                    })
                  }
                  className="rounded-2xl border border-blue-200 bg-blue-50/50 px-4 py-2.5 text-sm text-blue-950 focus:border-blue-400 focus:bg-white focus:outline-none"
                />
              </label>
            </div>

            <div className="rounded-2xl border border-amber-100 bg-amber-50/60 px-4 py-3 text-xs leading-relaxed text-amber-800">
              Các trường bên dưới (đáp án chuẩn, lời giải, hướng dẫn chấm) chỉ
              được lưu phía máy chủ và <strong>không bao giờ</strong> gửi xuống
              trình duyệt của học sinh khi chưa được phép.
            </div>

            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-medium text-blue-900">
                Đáp án chuẩn
              </span>
              <textarea
                value={question.expectedAnswer}
                onChange={(event) =>
                  updateQuestion(question.id, {
                    expectedAnswer: event.target.value,
                  })
                }
                placeholder="Đáp án hoặc kết quả cuối cùng..."
                rows={2}
                maxLength={4000}
                className="resize-y rounded-2xl border border-blue-200 bg-blue-50/50 px-4 py-2.5 text-sm text-blue-950 placeholder:text-blue-400 focus:border-blue-400 focus:bg-white focus:outline-none"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-medium text-blue-900">
                Lời giải tham khảo
              </span>
              <textarea
                value={question.referenceSolution}
                onChange={(event) =>
                  updateQuestion(question.id, {
                    referenceSolution: event.target.value,
                  })
                }
                placeholder="Lời giải chi tiết để đối chiếu khi chấm..."
                rows={3}
                maxLength={8000}
                className="resize-y rounded-2xl border border-blue-200 bg-blue-50/50 px-4 py-2.5 text-sm text-blue-950 placeholder:text-blue-400 focus:border-blue-400 focus:bg-white focus:outline-none"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-medium text-blue-900">
                Hướng dẫn chấm
              </span>
              <textarea
                value={question.gradingGuide}
                onChange={(event) =>
                  updateQuestion(question.id, {
                    gradingGuide: event.target.value,
                  })
                }
                placeholder="Quy tắc tính điểm cho từng bước..."
                rows={3}
                maxLength={8000}
                className="resize-y rounded-2xl border border-blue-200 bg-blue-50/50 px-4 py-2.5 text-sm text-blue-950 placeholder:text-blue-400 focus:border-blue-400 focus:bg-white focus:outline-none"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-medium text-blue-900">
                Các lỗi sai thường gặp
              </span>
              <textarea
                value={question.commonMistakes}
                onChange={(event) =>
                  updateQuestion(question.id, {
                    commonMistakes: event.target.value,
                  })
                }
                placeholder="Ví dụ: Nhầm dấu khi chuyển vế, quên chia cả hai vế..."
                rows={3}
                maxLength={8000}
                className="resize-y rounded-2xl border border-blue-200 bg-blue-50/50 px-4 py-2.5 text-sm text-blue-950 placeholder:text-blue-400 focus:border-blue-400 focus:bg-white focus:outline-none"
              />
            </label>

            <div className="flex flex-col gap-3">
              <span className="text-sm font-medium text-blue-900">
                Gợi ý theo bốn cấp
              </span>
              {HINT_LEVELS.map((hint) => (
                <label key={hint.level} className="flex flex-col gap-1.5">
                  <span className="text-xs font-medium text-blue-700">
                    {hint.label} — {hint.description}
                  </span>
                  <textarea
                    value={question.hints[hint.level]}
                    onChange={(event) =>
                      updateHint(question.id, hint.level, event.target.value)
                    }
                    placeholder={`Nội dung gợi ý ${hint.label.toLowerCase()}...`}
                    rows={2}
                    maxLength={4000}
                    className="resize-y rounded-2xl border border-blue-200 bg-blue-50/50 px-4 py-2.5 text-sm text-blue-950 placeholder:text-blue-400 focus:border-blue-400 focus:bg-white focus:outline-none"
                  />
                </label>
              ))}
            </div>
          </article>
        ))}
      </section>

      {/* ===== Hành động ===== */}
      <section className="flex flex-wrap items-center gap-3 rounded-3xl border border-blue-100 bg-white px-6 py-5 shadow-sm">
        <button
          type="button"
          onClick={() => setShowPreview((previous) => !previous)}
          className="rounded-2xl border border-blue-200 bg-white px-5 py-2.5 text-sm font-semibold text-blue-700 hover:bg-blue-50"
        >
          {showPreview ? "Ẩn xem trước" : "Xem trước bài tập"}
        </button>
        <button
          type="button"
          disabled
          title="Sẽ kích hoạt từ Giai đoạn 3"
          className="cursor-not-allowed rounded-2xl bg-blue-200 px-5 py-2.5 text-sm font-semibold text-blue-400"
        >
          Lưu bản nháp (Giai đoạn 3)
        </button>
        <button
          type="button"
          disabled
          title="Sẽ kích hoạt từ Giai đoạn 3"
          className="cursor-not-allowed rounded-2xl bg-blue-200 px-5 py-2.5 text-sm font-semibold text-blue-400"
        >
          Duyệt và xuất bản (Giai đoạn 3)
        </button>
        <span className="text-xs text-blue-500">
          AI không được tự động giao bài khi giáo viên chưa duyệt.
        </span>
      </section>

      {/* ===== Xem trước ===== */}
      {showPreview ? (
        <section className="flex flex-col gap-4 rounded-3xl border border-blue-200 bg-blue-50/40 px-6 py-6">
          <h2 className="text-lg font-semibold text-blue-950">
            Xem trước bài tập
          </h2>
          <p className="text-sm text-blue-700">
            <strong>{name || "(Chưa đặt tên bài tập)"}</strong>
            {description ? ` — ${description}` : ""}
          </p>
          <p className="text-xs text-blue-500">
            Khối lớp {grade} · Chủ đề: {topic || "(chưa nhập)"} · Tổng điểm:{" "}
            {maxScore}
          </p>
          {questions.map((question, index) => (
            <div
              key={question.id}
              className="rounded-2xl border border-blue-100 bg-white px-4 py-4"
            >
              <p className="text-sm font-medium text-blue-950">
                Câu {index + 1} ({question.maxScore} điểm):{" "}
                {question.content || "(chưa nhập đề bài)"}
              </p>
              <p className="mt-1 text-xs text-blue-500">
                Gợi ý cao nhất được phép: cấp{" "}
                {support.hintsEnabled ? support.maxHintLevel : "0 (tắt gợi ý)"}
              </p>
            </div>
          ))}
        </section>
      ) : null}
    </div>
  );
}
