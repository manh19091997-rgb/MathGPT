"use client";

import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import { useState } from "react";

import { confirmDialog } from "@/components/ui/ConfirmDialog";
import { isLongExpectedAnswer } from "@/lib/answerCheck";
import ImageField from "@/components/teacher/ImageField";
import EditorBoundary from "@/components/ui/EditorBoundary";
import FormulaTextarea from "@/components/ui/FormulaTextarea";
import TopicPicker from "@/components/teacher/TopicPicker";
import FullScreenLoading from "@/components/ui/FullScreenLoading";
import MathText from "@/components/ui/MathText";
import {
  HINT_LEVELS,
  type HintLevel,
  type QuestionDraft,
  type QuestionType,
  type SupportConfig,
} from "@/types/domain";

const MathRichEditor = dynamic(() => import("@/components/ui/MathRichEditor"), {
  ssr: false,
});

interface SolutionDraft {
  expectedAnswer: string;
  referenceSolution: string;
  gradingGuide: string;
  commonMistakes: string;
  hints: Record<HintLevel, string>;
}

const EMPTY_SOLUTION_DRAFT: SolutionDraft = {
  expectedAnswer: "",
  referenceSolution: "",
  gradingGuide: "",
  commonMistakes: "",
  hints: { 1: "", 2: "", 3: "", 4: "" },
};

function createEmptyQuestion(): QuestionDraft {
  return {
    content: "",
    type: "tu_luan",
    expectedAnswer: "",
    referenceSolution: "",
    gradingGuide: "",
    commonMistakes: "",
    checkMethod: "",
    hints: { 1: "", 2: "", 3: "", 4: "" },
    problemImagePath: null,
    solutionImagePath: null,
  };
}

function createDefaultSupport(): SupportConfig {
  return {
    aiEnabled: true,
    hintsEnabled: true,
    maxHintLevel: 2,
    showSolutionAfterSubmit: false,
    maxAttempts: 20,
    allowEditAfterFeedback: true,
    answerOpenAt: null,
  };
}

const QUESTION_TYPE_LABELS: ReadonlyArray<{
  value: QuestionType;
  label: string;
}> = [
  { value: "tu_luan", label: "Tự luận (trình bày lời giải)" },
  { value: "trac_nghiem", label: "Trắc nghiệm" },
  { value: "dien_dau", label: "Điền đáp số" },
];

interface ClassOption {
  id: string;
  name: string;
  grade: number;
}

interface AssignmentComposerProps {
  classes: readonly ClassOption[];
  assignmentId?: string;
  initial?: {
    name: string;
    description: string;
    topic: string;
    startAt: string | null;
    maxScore: number;
    support: SupportConfig;
    problem: QuestionDraft;
    classId: string;
    referenceMaterials?: Array<{ filename: string; text: string }>;
  };
}

function isoToLocalInput(iso: string | null): string {
  if (!iso) return "";
  const date = new Date(iso);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export default function AssignmentComposer({
  classes,
  assignmentId,
  initial,
}: AssignmentComposerProps) {
  const router = useRouter();
  const isEditing = Boolean(assignmentId);
  const [classId, setClassId] = useState(
    initial?.classId ?? classes[0]?.id ?? "",
  );
  const [name, setName] = useState(initial?.name ?? "");
  const [description] = useState(initial?.description ?? "");
  const [topic, setTopic] = useState(initial?.topic ?? "");
  const grade = classes.find((c) => c.id === classId)?.grade;
  const [startAt] = useState(isoToLocalInput(initial?.startAt ?? null));
  const [maxScore] = useState(initial?.maxScore ?? 10);
  const [support] = useState<SupportConfig>(
    initial?.support ?? createDefaultSupport(),
  );
  const [question, setQuestion] = useState<QuestionDraft>(
    () => initial?.problem ?? createEmptyQuestion(),
  );
  const [draft, setDraft] = useState<SolutionDraft | null>(null);
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [aiMessage, setAiMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState<{
    label: string;
    description?: string;
  } | null>(null);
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
  const [materials] = useState<Array<{ filename: string; text: string }>>(
    initial?.referenceMaterials ?? [],
  );

  const updateQuestion = (patch: Partial<QuestionDraft>) => {
    setQuestion((previous) => ({ ...previous, ...patch }));
  };

  const updateHint = (level: HintLevel, value: string) => {
    setQuestion((previous) => ({
      ...previous,
      hints: { ...previous.hints, [level]: value },
    }));
  };

  const makePasteImageHandler =
    (options: {
      loading: string;
      reading: string;
      setPath: (path: string) => void;
      extract: (path: string) => Promise<void>;
      done: string;
      fail: string;
    }) =>
    async (event: React.ClipboardEvent) => {
      const items = event.clipboardData?.items;
      if (!items) return;
      for (const item of Array.from(items)) {
        if (item.type.startsWith("image/")) {
          const file = item.getAsFile();
          if (!file) continue;
          event.preventDefault();
          await run(options.loading, options.reading, async () => {
            try {
              const form = new FormData();
              form.append("image", file);
              const response = await fetch("/api/teacher/uploads", {
                method: "POST",
                body: form,
              });
              const data = await response.json().catch(() => null);
              if (!response.ok) {
                setAiMessage(
                  data?.error?.message ?? "Không tải được ảnh vừa dán.",
                );
                return;
              }
              options.setPath(data.path);
              await options.extract(data.path);
              setAiMessage(options.done);
            } catch (error) {
              setAiMessage(
                error instanceof Error ? error.message : options.fail,
              );
            }
          });
          return;
        }
      }
    };

  const pasteProblemImage = makePasteImageHandler({
    loading: "Đang tải và đọc ảnh vừa dán…",
    reading: "AI đang trích đề bài từ ảnh",
    setPath: (path) => updateQuestion({ problemImagePath: path }),
    extract: (path) => readProblemImage(path),
    done: "Đã trích đề bài từ ảnh — thầy cô xem cột phải rồi chỉnh sửa nhé!",
    fail: "Không đọc được ảnh vừa dán.",
  });

  const pasteSolutionImage = makePasteImageHandler({
    loading: "Đang tải và đọc ảnh lời giải vừa dán…",
    reading: "AI đang trích lời giải từ ảnh",
    setPath: (path) => updateQuestion({ solutionImagePath: path }),
    extract: (path) => readSolutionImage(path),
    done: "Đã trích lời giải và đáp án từ ảnh — thầy cô kiểm tra rồi chỉnh sửa nhé!",
    fail: "Không đọc được ảnh lời giải vừa dán.",
  });

  const readProblemImage = async (path: string) => {
    const response = await fetch("/api/teacher/ai/extract", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ path, mode: "problem", grade }),
    });
    const data = await response.json().catch(() => null);
    if (!response.ok) {
      throw new Error(data?.error?.message ?? "AI không đọc được ảnh.");
    }
    const p = data.problem;
    if (p.content.trim().length === 0) {
      throw new Error("AI không đọc được chữ trong ảnh này — thử ảnh rõ hơn.");
    }
    if (p.topic) setTopic((current) => current || p.topic);
    updateQuestion({
      content: p.content,
      expectedAnswer: p.expectedAnswer,
      referenceSolution: p.referenceSolution,
      commonMistakes: p.commonMistakes,
      hints: { 1: p.hints[1], 2: p.hints[2], 3: p.hints[3], 4: p.hints[4] },
    });
  };

  const readSolutionImage = async (path: string) => {
    const response = await fetch("/api/teacher/ai/extract", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        path,
        mode: "solution",
        problemContent: question.content,
      }),
    });
    const data = await response.json().catch(() => null);
    if (!response.ok) {
      throw new Error(data?.error?.message ?? "AI không đọc được ảnh.");
    }
    updateQuestion({
      referenceSolution: data.solution.referenceSolution,
      expectedAnswer: data.solution.expectedAnswer,
    });
  };

  const fetchSolutionDraft = async (): Promise<void> => {
    if (question.content.trim().length === 0) {
      throw new Error("Cần nhập đề bài trước khi tạo lời giải.");
    }
    const response = await fetch("/api/teacher/ai/solution", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        content: question.content,
        grade,
        topic: topic || undefined,
        stream: true,
      }),
    });
    if (!response.ok || !response.body) {
      const data = await response.json().catch(() => null);
      throw new Error(data?.error?.message ?? "AI không tạo được lời giải.");
    }
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";
      for (const line of lines.filter(Boolean)) {
        const event = JSON.parse(line);
        if (event.error) throw new Error(event.error.message);
        if (event.partial) {
          setDraft({
            ...EMPTY_SOLUTION_DRAFT,
            expectedAnswer: event.partial.expectedAnswer,
            referenceSolution: event.partial.referenceSolution.slice(
              0,
              event.partial.referenceSolution.lastIndexOf("\n") + 1,
            ),
          });
        }
        if (event.solution) {
          const s = event.solution;
          setDraft({
            expectedAnswer: s.expectedAnswer,
            referenceSolution: s.referenceSolution,
            gradingGuide: s.gradingGuide,
            commonMistakes: s.commonMistakes,
            hints: {
              1: s.hints[1],
              2: s.hints[2],
              3: s.hints[3],
              4: s.hints[4],
            },
          });
          return;
        }
      }
    }
    throw new Error("AI không tạo được lời giải.");
  };

  const confirmDraft = () => {
    if (!draft) return;
    updateQuestion({
      expectedAnswer: draft.expectedAnswer,
      referenceSolution: draft.referenceSolution,
      gradingGuide: draft.gradingGuide,
      commonMistakes: draft.commonMistakes,
      hints: draft.hints,
    });
    setDraft(null);
    setAiMessage("Đã ghi lời giải và đáp án vào đề bài.");
  };

  const discardDraft = () => {
    setDraft(null);
    setAiMessage("Đã bỏ bản nháp AI.");
  };

  const solveWithAI = async () => {
    setAiMessage(null);
    setStreaming(true);
    try {
      await fetchSolutionDraft();
      setAiMessage(
        "AI đã giải xong — thầy cô kiểm tra bản nháp ở cột xem trước rồi bấm ✓ Xác nhận.",
      );
    } catch (error) {
      setDraft(null);
      setAiMessage(
        error instanceof Error ? error.message : "AI không tạo được lời giải.",
      );
    } finally {
      setStreaming(false);
    }
  };

  const submit = async (status: "draft" | "published") => {
    setError(null);

    if (!classId) {
      setError("Vui lòng chọn lớp áp dụng.");
      return;
    }
    if (name.trim().length === 0) {
      setError("Vui lòng nhập tên bài tập.");
      return;
    }
    if (question.content.trim().length === 0) {
      setError("Bài tập cần có nội dung đề bài.");
      return;
    }

    if (isLongExpectedAnswer(question.expectedAnswer)) {
      const confirmed = await confirmDialog({
        title: "Đáp án chuẩn đang quá dài",
        message:
          "Ô “Đáp án chuẩn” nên chỉ ghi kết quả cuối (ví dụ x = 3; y = 1). Nếu để cả các bước giải ở đây, AI chấm có thể báo “chưa đủ” cho bài làm đúng và che nhầm số trong gợi ý. Các bước giải nên nằm ở ô “Lời giải tham khảo”.",
        confirmLabel: "Vẫn lưu",
        cancelLabel: "Quay lại sửa",
      });
      if (!confirmed) return;
    }

    setBusy(true);
    await run(
      status === "published" ? "Đang duyệt và xuất bản…" : "Đang lưu bài tập…",
      undefined,
      async () => {
        try {
          const payload = {
            name: name.trim(),
            description: description.trim() || undefined,
            topic: topic || undefined,
            startAt: startAt ? new Date(startAt).toISOString() : null,
            maxScore,
            aiEnabled: support.aiEnabled,
            hintsEnabled: support.hintsEnabled,
            maxHintLevel: support.maxHintLevel,
            showSolutionAfterSubmit: support.showSolutionAfterSubmit,
            maxAttempts: support.maxAttempts,
            allowEditAfterFeedback: support.allowEditAfterFeedback,
            answerOpenAt: support.answerOpenAt
              ? new Date(support.answerOpenAt).toISOString()
              : null,
            referenceMaterials: materials,
            problem: {
              content: question.content.trim(),
              type: question.type,
              expectedAnswer: question.expectedAnswer.trim() || undefined,
              referenceSolution: question.referenceSolution.trim() || undefined,
              gradingGuide: question.gradingGuide.trim() || undefined,
              commonMistakes: question.commonMistakes.trim() || undefined,
              checkMethod: question.checkMethod.trim() || undefined,
              hints: {
                1: question.hints[1]?.trim() || undefined,
                2: question.hints[2]?.trim() || undefined,
                3: question.hints[3]?.trim() || undefined,
                4: question.hints[4]?.trim() || undefined,
              },
              problemImagePath: question.problemImagePath ?? undefined,
              solutionImagePath: question.solutionImagePath ?? undefined,
            },
          };

          const response = isEditing
            ? await fetch(`/api/teacher/assignments/${assignmentId}`, {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload),
              })
            : await fetch("/api/teacher/assignments", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  ...payload,
                  classId,
                  status,
                }),
              });
          const data = await response.json().catch(() => null);

          if (!response.ok) {
            setError(
              data?.error?.message ??
                "Không lưu được bài tập, vui lòng thử lại.",
            );
            return;
          }

          router.push(
            `/assignments/${isEditing ? assignmentId : data.assignment.id}`,
          );
          router.refresh();
        } finally {
          setBusy(false);
        }
      },
    );
  };

  const needsSolution =
    question.content.trim().length > 0 &&
    (!question.expectedAnswer.trim() || !question.referenceSolution.trim());

  return (
    <div className="flex flex-col gap-6">
      {/* ===== Thông tin bài tập ===== */}
      <section className="flex flex-col gap-4 rounded-3xl border border-blue-100 bg-white px-6 py-6 shadow-sm">
        <h2 className="text-lg font-semibold text-blue-950">
          Thông tin bài tập
        </h2>

        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-blue-900">Lớp áp dụng</span>
          <select
            value={classId}
            disabled={isEditing}
            onChange={(event) => {
              setClassId(event.target.value);
              setTopic("");
            }}
            className="rounded-2xl border border-blue-200 bg-blue-50/50 px-4 py-2.5 text-sm text-blue-950 focus:border-blue-400 focus:bg-white focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
          >
            {classes.map((klass) => (
              <option key={klass.id} value={klass.id}>
                {klass.name} (Khối {klass.grade})
              </option>
            ))}
          </select>
        </label>

        <TopicPicker grade={grade} value={topic} onChange={setTopic} />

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
      </section>

      {/* ===== Đề bài ===== */}
      <section className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold text-blue-950">Đề bài</h2>

        <article className="rounded-3xl border border-blue-100 bg-white px-6 py-6 shadow-sm">
          <div className="grid gap-6 lg:grid-cols-2">
            {/* ===== Trái: giáo viên nhập ===== */}
            <div className="flex min-w-0 flex-col gap-4">
              <div className="flex min-w-0 flex-col gap-1.5">
                <span className="text-sm font-medium text-blue-900">
                  Nội dung đề bài
                </span>
                <EditorBoundary
                  fallback={
                    <FormulaTextarea
                      value={question.content}
                      onChange={(content) => updateQuestion({ content })}
                      placeholder="Nhập đề bài vào đây — hoặc dán ảnh (Ctrl+V) trực tiếp vào ô này"
                      rows={4}
                      showPreview={false}
                      ariaLabel="Nội dung đề bài"
                      onPaste={pasteProblemImage}
                    />
                  }
                >
                  <MathRichEditor
                    value={question.content}
                    onChange={(content) => updateQuestion({ content })}
                    placeholder="Nhập đề bài vào đây — hoặc dán ảnh (Ctrl+V) trực tiếp vào ô này"
                    ariaLabel="Nội dung đề bài"
                    rows={4}
                    onPaste={pasteProblemImage}
                  />
                </EditorBoundary>
                <span className="text-xs text-blue-500">
                  💡 Bấm &ldquo;∑ Công thức&rdquo; để chèn phân số, căn, hệ
                  phương trình; bấm vào công thức trong bài để sửa trực tiếp;
                  dán ảnh (Ctrl+V) là AI tự đọc đề bài + lời giải/đáp án nếu ảnh
                  có sẵn.
                </span>
              </div>

              <ImageField
                label="Ảnh đề bài — dán Ctrl+V vào ô “Nội dung đề bài”"
                path={question.problemImagePath}
                onChange={(path) => updateQuestion({ problemImagePath: path })}
                hideUpload
                aiButton={{
                  label: "AI đọc ảnh đề bài",
                  onClick: (path) =>
                    run("AI đang đọc ảnh đề bài…", undefined, () =>
                      readProblemImage(path),
                    ),
                }}
              />

              <div className="flex flex-col gap-1.5">
                <span className="text-sm font-medium text-blue-900">
                  Đáp án chuẩn
                </span>
                <EditorBoundary
                  fallback={
                    <FormulaTextarea
                      value={question.expectedAnswer}
                      onChange={(expectedAnswer) =>
                        updateQuestion({ expectedAnswer })
                      }
                      placeholder="Đáp án hoặc kết quả cuối cùng..."
                      rows={2}
                      showPreview={false}
                      ariaLabel="Đáp án chuẩn"
                    />
                  }
                >
                  <MathRichEditor
                    value={question.expectedAnswer}
                    onChange={(expectedAnswer) =>
                      updateQuestion({ expectedAnswer })
                    }
                    placeholder="Đáp án hoặc kết quả cuối cùng..."
                    ariaLabel="Đáp án chuẩn"
                    rows={2}
                  />
                </EditorBoundary>
                {isLongExpectedAnswer(question.expectedAnswer) ? (
                  <div
                    role="alert"
                    className="flex flex-col gap-2 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-900"
                  >
                    <span>
                      ⚠️ Đáp án này dài như một lời giải. Ô này chỉ nên ghi kết
                      quả cuối (ví dụ x = 3; y = 1), còn các bước giải thì để ở
                      ô “Lời giải tham khảo” — nếu không, AI chấm có thể báo
                      “chưa đủ” cho bài làm đúng.
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        updateQuestion({
                          expectedAnswer: "",
                          referenceSolution: [
                            question.referenceSolution.trim(),
                            question.expectedAnswer.trim(),
                          ]
                            .filter(Boolean)
                            .join("\n"),
                        })
                      }
                      className="self-start rounded-full bg-amber-600 px-3 py-1 font-semibold text-white hover:bg-amber-700"
                    >
                      Chuyển sang Lời giải, rồi nhập kết quả ngắn
                    </button>
                  </div>
                ) : null}
              </div>

              <div className="flex flex-col gap-1.5">
                <span className="text-sm font-medium text-blue-900">
                  Lời giải tham khảo
                </span>
                <EditorBoundary
                  fallback={
                    <FormulaTextarea
                      value={question.referenceSolution}
                      onChange={(referenceSolution) =>
                        updateQuestion({ referenceSolution })
                      }
                      placeholder="Mỗi dòng một phép biến đổi, tự xuống dòng... — hoặc dán ảnh lời giải (Ctrl+V) vào ô này"
                      rows={4}
                      showPreview={false}
                      ariaLabel="Lời giải tham khảo"
                      onPaste={pasteSolutionImage}
                    />
                  }
                >
                  <MathRichEditor
                    value={question.referenceSolution}
                    onChange={(referenceSolution) =>
                      updateQuestion({ referenceSolution })
                    }
                    placeholder="Mỗi dòng một phép biến đổi, tự xuống dòng... — hoặc dán ảnh lời giải (Ctrl+V) vào ô này"
                    ariaLabel="Lời giải tham khảo"
                    rows={4}
                    onPaste={pasteSolutionImage}
                  />
                </EditorBoundary>
                <span className="text-xs text-blue-500">
                  💡 Dán ảnh lời giải (Ctrl+V) vào ô này — AI tự đọc, điền lời
                  giải + đáp án, ảnh hiện ở cột phải.
                </span>
              </div>

              {/* ===== Nâng cao: trường phụ, AI vẫn điền ===== */}
              <details className="rounded-2xl border border-blue-100 bg-blue-50/40 px-4 py-3">
                <summary className="cursor-pointer text-sm font-semibold text-blue-800">
                  ⚙️ Nâng cao (loại câu, gợi ý, hướng dẫn chấm…)
                </summary>
                <div className="mt-4 flex flex-col gap-4">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className="flex flex-col gap-1.5">
                      <span className="text-sm font-medium text-blue-900">
                        Loại câu hỏi
                      </span>
                      <select
                        value={question.type}
                        onChange={(event) =>
                          updateQuestion({
                            type: event.target.value as QuestionType,
                          })
                        }
                        className="rounded-2xl border border-blue-200 bg-white px-4 py-2.5 text-sm text-blue-950 focus:border-blue-400 focus:outline-none"
                      >
                        {QUESTION_TYPE_LABELS.map((type) => (
                          <option key={type.value} value={type.value}>
                            {type.label}
                          </option>
                        ))}
                      </select>
                      <span className="text-xs text-blue-500">
                        Thang điểm cố định 10 cho cả bài.
                      </span>
                    </label>
                  </div>

                  <ImageField
                    label="Ảnh lời giải — dán Ctrl+V vào ô “Lời giải tham khảo”"
                    path={question.solutionImagePath}
                    onChange={(path) =>
                      updateQuestion({ solutionImagePath: path })
                    }
                    hideUpload
                    aiButton={{
                      label: "AI đọc ảnh lời giải",
                      onClick: (path) =>
                        run("AI đang đọc ảnh lời giải…", undefined, () =>
                          readSolutionImage(path),
                        ),
                    }}
                  />

                  <div className="flex flex-col gap-1.5">
                    <span className="text-sm font-medium text-blue-900">
                      Hướng dẫn chấm
                    </span>
                    <EditorBoundary
                      fallback={
                        <FormulaTextarea
                          value={question.gradingGuide}
                          onChange={(gradingGuide) =>
                            updateQuestion({ gradingGuide })
                          }
                          placeholder="Quy tắc tính điểm cho bài làm..."
                          rows={3}
                          showPreview={false}
                          ariaLabel="Hướng dẫn chấm"
                        />
                      }
                    >
                      <MathRichEditor
                        value={question.gradingGuide}
                        onChange={(gradingGuide) =>
                          updateQuestion({ gradingGuide })
                        }
                        placeholder="Quy tắc tính điểm cho bài làm..."
                        ariaLabel="Hướng dẫn chấm"
                        rows={3}
                      />
                    </EditorBoundary>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <span className="text-sm font-medium text-blue-900">
                      Các lỗi sai thường gặp
                    </span>
                    <EditorBoundary
                      fallback={
                        <FormulaTextarea
                          value={question.commonMistakes}
                          onChange={(commonMistakes) =>
                            updateQuestion({ commonMistakes })
                          }
                          placeholder="Ví dụ: Nhầm dấu khi chuyển vế, quên chia cả hai vế..."
                          rows={3}
                          showPreview={false}
                          ariaLabel="Các lỗi sai thường gặp"
                        />
                      }
                    >
                      <MathRichEditor
                        value={question.commonMistakes}
                        onChange={(commonMistakes) =>
                          updateQuestion({ commonMistakes })
                        }
                        placeholder="Ví dụ: Nhầm dấu khi chuyển vế, quên chia cả hai vế..."
                        ariaLabel="Các lỗi sai thường gặp"
                        rows={3}
                      />
                    </EditorBoundary>
                  </div>

                  <div className="flex flex-col gap-3">
                    <span className="text-sm font-medium text-blue-900">
                      Gợi ý theo bốn cấp
                    </span>
                    {HINT_LEVELS.map((hint) => (
                      <div key={hint.level} className="flex flex-col gap-1.5">
                        <span className="text-xs font-medium text-blue-700">
                          {hint.label} — {hint.description}
                        </span>
                        <EditorBoundary
                          fallback={
                            <FormulaTextarea
                              value={question.hints[hint.level]}
                              onChange={(value) =>
                                updateHint(hint.level, value)
                              }
                              placeholder={`Nội dung gợi ý ${hint.label.toLowerCase()}...`}
                              rows={2}
                              showPreview={false}
                              ariaLabel={`Gợi ý ${hint.label}`}
                            />
                          }
                        >
                          <MathRichEditor
                            value={question.hints[hint.level]}
                            onChange={(value) => updateHint(hint.level, value)}
                            placeholder={`Nội dung gợi ý ${hint.label.toLowerCase()}...`}
                            ariaLabel={`Gợi ý ${hint.label}`}
                            rows={2}
                          />
                        </EditorBoundary>
                      </div>
                    ))}
                  </div>
                </div>
              </details>

              <div className="rounded-2xl border border-amber-100 bg-amber-50/60 px-4 py-3 text-xs leading-relaxed text-amber-800">
                ⚠️ Lời giải và đáp án do AI tạo chỉ là{" "}
                <strong>tham khảo</strong> — thầy cô cần kiểm tra, xác nhận và{" "}
                <strong>chịu trách nhiệm</strong> khi lưu.
              </div>

              {aiMessage ? (
                <p role="status" className="text-xs text-blue-700">
                  {aiMessage}
                </p>
              ) : null}
            </div>

            {/* ===== Phải: xem trước đề / lời giải / đáp án ===== */}
            <div className="flex min-w-0 flex-col gap-2 self-start lg:sticky lg:top-20">
              <h4 className="text-sm font-medium text-blue-900">
                📋 Xem trước
              </h4>
              <div className="flex flex-col gap-4 overflow-x-auto rounded-2xl border border-blue-200 bg-blue-50/40 px-4 py-4">
                <section className="flex min-w-0 flex-col gap-1">
                  <span className="text-[11px] font-semibold uppercase tracking-wide text-blue-500">
                    Đề bài
                  </span>
                  {question.content.trim().length > 0 ? (
                    <MathText
                      text={question.content}
                      className="block break-words text-sm leading-6 text-blue-950"
                    />
                  ) : (
                    <p className="text-sm italic text-blue-400">
                      Chưa có đề bài — nhập bên trái hoặc dán ảnh.
                    </p>
                  )}
                  {question.problemImagePath ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={`/api/images/${question.problemImagePath}`}
                      alt="Ảnh đề bài"
                      className="max-h-40 w-auto rounded-xl border border-blue-100"
                    />
                  ) : null}
                </section>

                <section className="flex min-w-0 flex-col gap-1">
                  <span className="text-[11px] font-semibold uppercase tracking-wide text-blue-500">
                    Lời giải
                  </span>
                  {draft ? (
                    <div className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2">
                      <span className="mb-1 inline-block rounded-full bg-amber-200 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                        {streaming
                          ? "AI đang viết lời giải…"
                          : "Bản nháp AI — chưa lưu"}
                      </span>
                      <MathText
                        text={draft.referenceSolution}
                        className="block break-words text-sm leading-6 text-blue-950"
                      />
                    </div>
                  ) : question.referenceSolution.trim().length > 0 ? (
                    <MathText
                      text={question.referenceSolution}
                      className="block break-words text-sm leading-6 text-blue-950"
                    />
                  ) : (
                    <p className="text-sm italic text-blue-400">
                      Chưa có lời giải.
                    </p>
                  )}
                </section>

                <section className="flex min-w-0 flex-col gap-1">
                  <span className="text-[11px] font-semibold uppercase tracking-wide text-blue-500">
                    Đáp án
                  </span>
                  {draft ? (
                    <div className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2">
                      <MathText
                        text={draft.expectedAnswer}
                        className="block break-words text-sm font-semibold leading-6 text-blue-950"
                      />
                    </div>
                  ) : question.expectedAnswer.trim().length > 0 ? (
                    <MathText
                      text={question.expectedAnswer}
                      className="block break-words text-sm font-semibold leading-6 text-blue-950"
                    />
                  ) : (
                    <p className="text-sm italic text-blue-400">
                      Chưa có đáp án.
                    </p>
                  )}
                </section>

                {streaming ? (
                  <p
                    role="status"
                    className="animate-pulse text-xs font-medium text-amber-700"
                  >
                    AI đang giải và kiểm chứng đáp án…
                  </p>
                ) : draft ? (
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={confirmDraft}
                      className="rounded-full bg-emerald-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      ✓ Xác nhận
                    </button>
                    <button
                      type="button"
                      onClick={discardDraft}
                      className="rounded-full border border-red-200 bg-white px-4 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50"
                    >
                      Bỏ bản nháp
                    </button>
                    <button
                      type="button"
                      onClick={() => void solveWithAI()}
                      disabled={!!loading}
                      className="rounded-full border border-blue-200 bg-white px-4 py-1.5 text-xs font-medium text-blue-700 hover:bg-blue-50 disabled:opacity-50"
                    >
                      🔄 Làm lại
                    </button>
                    <span className="w-full text-[11px] text-amber-700">
                      Kiểm tra kỹ rồi mới xác nhận — xác nhận mới ghi vào đề.
                    </span>
                  </div>
                ) : needsSolution ? (
                  <button
                    type="button"
                    onClick={() => void solveWithAI()}
                    disabled={!!loading}
                    className="rounded-full bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                  >
                    ✨ AI giải bài
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => void solveWithAI()}
                    disabled={!!loading}
                    className="rounded-full border border-blue-200 bg-white px-4 py-1.5 text-xs font-medium text-blue-700 hover:bg-blue-50 disabled:opacity-50"
                  >
                    🔄 Làm lại
                  </button>
                )}
              </div>
            </div>
          </div>
        </article>
      </section>

      {/* ===== Hành động (sticky đáy trang) ===== */}
      <section className="sticky bottom-0 z-20 flex flex-wrap items-center gap-3 rounded-3xl border border-blue-100 bg-white/90 px-6 py-4 shadow-[0_-4px_16px_rgba(0,0,0,0.06)] backdrop-blur">
        {isEditing ? (
          <button
            type="button"
            onClick={() => submit("draft")}
            disabled={busy}
            className="rounded-2xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {busy ? "Đang lưu…" : "Lưu thay đổi"}
          </button>
        ) : (
          <>
            <button
              type="button"
              onClick={() => submit("draft")}
              disabled={busy}
              className="rounded-2xl border border-blue-200 bg-white px-5 py-2.5 text-sm font-semibold text-blue-700 hover:bg-blue-50 disabled:opacity-50"
            >
              {busy ? "Đang lưu…" : "Lưu bản nháp"}
            </button>
            <button
              type="button"
              onClick={() => submit("published")}
              disabled={busy}
              className="rounded-2xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {busy ? "Đang xuất bản…" : "Duyệt và xuất bản"}
            </button>
          </>
        )}
        {error ? (
          <p role="alert" className="w-full text-sm text-red-600">
            {error}
          </p>
        ) : null}
      </section>

      {loading ? (
        <FullScreenLoading
          label={loading.label}
          description={loading.description}
        />
      ) : null}
    </div>
  );
}
