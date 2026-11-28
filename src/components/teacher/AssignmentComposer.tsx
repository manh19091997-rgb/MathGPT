"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

import ImageField from "@/components/teacher/ImageField";
import MathText from "@/components/ui/MathText";
import MathToolbar from "@/components/ui/MathToolbar";
import StageNotice from "@/components/ui/StageNotice";
import { createLocalId } from "@/lib/localId";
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
    expectedSteps: "",
    checkMethod: "",
    hints: { 1: "", 2: "", 3: "", 4: "" },
    problemImagePath: null,
    solutionImagePath: null,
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

interface ClassOption {
  id: string;
  name: string;
  grade: number;
}

interface AssignmentComposerProps {
  /** Các lớp của giáo viên để chọn "lớp áp dụng". */
  classes: readonly ClassOption[];
  /** Khi sửa bài tập: ID bài tập và dữ liệu hiện có. */
  assignmentId?: string;
  initial?: {
    name: string;
    description: string;
    topic: string;
    startAt: string | null;
    dueAt: string | null;
    maxScore: number;
    support: SupportConfig;
    questions: QuestionDraft[];
    className: string;
    referenceMaterials?: Array<{ filename: string; text: string }>;
  };
}

/** Đổi ISO → giá trị cho ô datetime-local. */
function isoToLocalInput(iso: string | null): string {
  if (!iso) return "";
  const date = new Date(iso);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/**
 * Trình soạn thảo bài tập — hoạt động thật (Giai đoạn 3–9):
 * nhập liệu, thêm / xóa câu hỏi, dán ảnh trực tiếp (Ctrl+V),
 * xem trước, lưu bản nháp, duyệt và xuất bản, SỬA bài tập đã tạo.
 *
 * AI không tham gia tạo nội dung tự động — nút "AI tạo bản nháp"
 * và các tính năng AI đọc ảnh/tạo lời giải giúp giáo viên soạn nhanh,
 * giáo viên luôn là người duyệt cuối cùng.
 */
export default function AssignmentComposer({
  classes,
  assignmentId,
  initial,
}: AssignmentComposerProps) {
  const router = useRouter();
  const isEditing = Boolean(assignmentId);
  const [classId, setClassId] = useState(
    initial ? (classes.find((c) => c.name === initial.className)?.id ?? classes[0]?.id ?? "") : (classes[0]?.id ?? ""),
  );
  const [name, setName] = useState(initial?.name ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [topic, setTopic] = useState(initial?.topic ?? "");
  const [startAt, setStartAt] = useState(isoToLocalInput(initial?.startAt ?? null));
  const [dueAt, setDueAt] = useState(isoToLocalInput(initial?.dueAt ?? null));
  const [maxScore, setMaxScore] = useState(initial?.maxScore ?? 10);
  const [support, setSupport] = useState<SupportConfig>(
    initial?.support ?? createDefaultSupport(),
  );
  const [questions, setQuestions] = useState<QuestionDraft[]>(() =>
    initial?.questions && initial.questions.length > 0
      ? initial.questions
      : [createEmptyQuestion()],
  );
  const [showPreview, setShowPreview] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [aiMessage, setAiMessage] = useState<{
    qid: string;
    text: string;
  } | null>(null);
  const [materials, setMaterials] = useState<
    Array<{ filename: string; text: string }>
  >(initial?.referenceMaterials ?? []);
  const [materialBusy, setMaterialBusy] = useState(false);
  const [materialError, setMaterialError] = useState<string | null>(null);
  const contentRefs = useRef<Record<string, HTMLTextAreaElement | null>>({});

  /** Tải tài liệu tham khảo (PDF/ảnh) — AI trích xuất văn bản để tự học. */
  const uploadMaterial = async (file: File | undefined) => {
    if (!file) return;
    setMaterialError(null);
    setMaterialBusy(true);
    try {
      const form = new FormData();
      form.append("image", file);
      const uploadResponse = await fetch("/api/teacher/uploads", {
        method: "POST",
        body: form,
      });
      const uploadData = await uploadResponse.json().catch(() => null);
      if (!uploadResponse.ok) {
        setMaterialError(uploadData?.error?.message ?? "Không tải được tài liệu.");
        return;
      }
      const extractResponse = await fetch("/api/teacher/ai/extract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ path: uploadData.path, mode: "material" }),
      });
      const extractData = await extractResponse.json().catch(() => null);
      if (!extractResponse.ok) {
        setMaterialError(
          extractData?.error?.message ?? "AI không đọc được tài liệu này.",
        );
        return;
      }
      setMaterials((previous) => [
        ...previous.slice(0, 9),
        { filename: file.name, text: String(extractData.text ?? "") },
      ]);
    } catch {
      setMaterialError("Không tải được tài liệu, vui lòng thử lại.");
    } finally {
      setMaterialBusy(false);
    }
  };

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
    const next = createEmptyQuestion();
    setQuestions((previous) => [...previous, next]);
  };

  /** Dán ảnh trực tiếp (Ctrl+V) vào ô đề bài — tự tải lên và gắn vào câu hỏi. */
  const handlePasteImage = async (
    questionId: string,
    event: React.ClipboardEvent,
  ) => {
    const items = event.clipboardData?.items;
    if (!items) return;
    for (const item of Array.from(items)) {
      if (item.type.startsWith("image/")) {
        const file = item.getAsFile();
        if (!file) continue;
        event.preventDefault();
        setAiMessage({ qid: questionId, text: "Đang tải ảnh vừa dán…" });
        try {
          const form = new FormData();
          form.append("image", file);
          const response = await fetch("/api/teacher/uploads", {
            method: "POST",
            body: form,
          });
          const data = await response.json().catch(() => null);
          if (!response.ok) {
            setAiMessage({
              qid: questionId,
              text: data?.error?.message ?? "Không tải được ảnh vừa dán.",
            });
            return;
          }
          updateQuestion(questionId, { problemImagePath: data.path });
          setAiMessage({
            qid: questionId,
            text: "Đã dán ảnh vào đề bài! Bấm \"AI đọc ảnh đề bài\" nếu muốn AI tự điền.",
          });
        } catch {
          setAiMessage({ qid: questionId, text: "Không tải được ảnh vừa dán." });
        }
        return;
      }
    }
  };

  const removeQuestion = (id: string) => {
    setQuestions((previous) =>
      previous.length > 1 ? previous.filter((q) => q.id !== id) : previous,
    );
  };

  /** AI đọc ảnh đề bài → điền đề bài + gợi ý + lời giải mẫu. */
  const readProblemImage = async (questionId: string, path: string) => {
    const response = await fetch("/api/teacher/ai/extract", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ path, mode: "problem" }),
    });
    const data = await response.json().catch(() => null);
    if (!response.ok) {
      throw new Error(data?.error?.message ?? "AI không đọc được ảnh.");
    }
    const p = data.problem;
    updateQuestion(questionId, {
      content: p.content,
      expectedAnswer: p.expectedAnswer,
      referenceSolution: p.referenceSolution,
      expectedSteps: p.expectedSteps,
      commonMistakes: p.commonMistakes,
      hints: { 1: p.hints[1], 2: p.hints[2], 3: p.hints[3], 4: p.hints[4] },
    });
  };

  /** AI đọc ảnh lời giải có sẵn → chuẩn hóa lời giải tham khảo. */
  const readSolutionImage = async (questionId: string, path: string) => {
    const question = questions.find((q) => q.id === questionId);
    const response = await fetch("/api/teacher/ai/extract", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        path,
        mode: "solution",
        problemContent: question?.content ?? "",
      }),
    });
    const data = await response.json().catch(() => null);
    if (!response.ok) {
      throw new Error(data?.error?.message ?? "AI không đọc được ảnh.");
    }
    updateQuestion(questionId, {
      referenceSolution: data.solution.referenceSolution,
      expectedSteps: data.solution.expectedSteps,
      expectedAnswer: data.solution.expectedAnswer,
    });
  };

  /** AI tạo lời giải tự động (bản nháp) cho câu hỏi. */
  const generateSolution = async (questionId: string) => {
    const question = questions.find((q) => q.id === questionId);
    if (!question || question.content.trim().length === 0) {
      throw new Error("Cần nhập đề bài trước khi tạo lời giải.");
    }
    const response = await fetch("/api/teacher/ai/solution", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        content: question.content,
        grade: classes.find((c) => c.id === classId)?.grade,
        topic: topic.trim() || undefined,
      }),
    });
    const data = await response.json().catch(() => null);
    if (!response.ok) {
      throw new Error(data?.error?.message ?? "AI không tạo được lời giải.");
    }
    const s = data.solution;
    updateQuestion(questionId, {
      expectedAnswer: s.expectedAnswer,
      referenceSolution: s.referenceSolution,
      expectedSteps: s.expectedSteps,
      gradingGuide: s.gradingGuide,
      commonMistakes: s.commonMistakes,
      hints: { 1: s.hints[1], 2: s.hints[2], 3: s.hints[3], 4: s.hints[4] },
    });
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
    const filledQuestions = questions.filter((q) => q.content.trim().length > 0);
    if (filledQuestions.length === 0) {
      setError("Bài tập cần ít nhất một câu hỏi có nội dung.");
      return;
    }

    setBusy(true);
    try {
      const payload = {
        name: name.trim(),
        description: description.trim() || undefined,
        topic: topic.trim() || undefined,
        startAt: startAt ? new Date(startAt).toISOString() : null,
        dueAt: dueAt ? new Date(dueAt).toISOString() : null,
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
        questions: filledQuestions.map((q) => ({
          id: q.dbId,
          content: q.content.trim(),
          type: q.type,
          maxScore: q.maxScore,
          expectedAnswer: q.expectedAnswer.trim() || undefined,
          referenceSolution: q.referenceSolution.trim() || undefined,
          gradingGuide: q.gradingGuide.trim() || undefined,
          commonMistakes: q.commonMistakes.trim() || undefined,
          expectedSteps: q.expectedSteps.trim() || undefined,
          checkMethod: q.checkMethod.trim() || undefined,
          hints: {
            1: q.hints[1]?.trim() || undefined,
            2: q.hints[2]?.trim() || undefined,
            3: q.hints[3]?.trim() || undefined,
            4: q.hints[4]?.trim() || undefined,
          },
          problemImagePath: q.problemImagePath ?? undefined,
          solutionImagePath: q.solutionImagePath ?? undefined,
        })),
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
        setError(data?.error?.message ?? "Không lưu được bài tập, vui lòng thử lại.");
        return;
      }

      router.push(
        `/assignments/${isEditing ? assignmentId : data.assignment.id}`,
      );
      router.refresh();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <StageNotice>
        <strong>Đã hoạt động:</strong> nhập liệu, thêm / xóa câu hỏi, xem trước,
        lưu bản nháp, duyệt và xuất bản. <strong>Chờ Giai đoạn 5:</strong> nút
        AI tạo bản nháp.
      </StageNotice>

      {/* ===== Thông tin bài tập ===== */}
      <section className="flex flex-col gap-4 rounded-3xl border border-blue-100 bg-white px-6 py-6 shadow-sm">
        <h2 className="text-lg font-semibold text-blue-950">Thông tin bài tập</h2>

        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-blue-900">Lớp áp dụng</span>
          <select
            value={classId}
            onChange={(event) => setClassId(event.target.value)}
            className="rounded-2xl border border-blue-200 bg-blue-50/50 px-4 py-2.5 text-sm text-blue-950 focus:border-blue-400 focus:bg-white focus:outline-none"
          >
            {classes.map((klass) => (
              <option key={klass.id} value={klass.id}>
                {klass.name} (Khối {klass.grade})
              </option>
            ))}
          </select>
        </label>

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
            maxLength={4000}
            className="resize-y rounded-2xl border border-blue-200 bg-blue-50/50 px-4 py-2.5 text-sm text-blue-950 placeholder:text-blue-400 focus:border-blue-400 focus:bg-white focus:outline-none"
          />
        </label>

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
              max={1000}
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

      {/* ===== Tài liệu tham khảo (AI tự học) ===== */}
      <section className="flex flex-col gap-3 rounded-3xl border border-blue-100 bg-white px-6 py-5 shadow-sm">
        <h2 className="text-lg font-semibold text-blue-950">
          Tài liệu tham khảo cho AI
        </h2>
        <p className="text-sm text-blue-700">
          Tải lên sách giáo khoa, giáo án, phương pháp giải... (PDF hoặc ảnh).
          AI sẽ &ldquo;đọc&rdquo; các tài liệu này và căn cứ vào đó khi nhận
          xét, hướng dẫn học sinh.
        </p>

        <div className="flex flex-wrap items-center gap-2">
          <input
            id="material-input"
            type="file"
            accept="image/png,image/jpeg,image/webp,application/pdf"
            className="hidden"
            onChange={(event) => {
              uploadMaterial(event.target.files?.[0]);
              event.target.value = "";
            }}
          />
          <button
            type="button"
            onClick={() => document.getElementById("material-input")?.click()}
            disabled={materialBusy || materials.length >= 10}
            className="rounded-full border border-blue-200 bg-white px-4 py-1.5 text-sm font-medium text-blue-700 hover:bg-blue-50 disabled:opacity-50"
          >
            {materialBusy ? "AI đang đọc tài liệu…" : "+ Tải tài liệu lên"}
          </button>
          <span className="text-xs text-blue-500">
            Tối đa 10 tài liệu
          </span>
        </div>

        {materialError ? (
          <p role="alert" className="text-sm text-red-600">
            {materialError}
          </p>
        ) : null}

        {materials.length > 0 ? (
          <ul className="flex flex-col gap-2">
            {materials.map((material, index) => (
              <li
                key={`${material.filename}-${index}`}
                className="flex items-start justify-between gap-3 rounded-2xl border border-blue-100 bg-blue-50/40 px-4 py-2.5"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-blue-950">
                    📚 {material.filename}
                  </p>
                  <p className="mt-0.5 line-clamp-2 text-xs text-blue-600">
                    {material.text.slice(0, 160)}
                    {material.text.length > 160 ? "…" : ""}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setMaterials((previous) =>
                      previous.filter((_, i) => i !== index),
                    )
                  }
                  className="shrink-0 rounded-full border border-red-200 bg-white px-3 py-1 text-xs font-medium text-red-600 hover:bg-red-50"
                >
                  Xóa
                </button>
              </li>
            ))}
          </ul>
        ) : null}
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
              <h3 className="font-semibold text-blue-950">Câu {index + 1}</h3>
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
              <MathToolbar
                getTarget={() => contentRefs.current[question.id] ?? null}
                previewText={question.content}
              />
              <textarea
                value={question.content}
                onChange={(event) =>
                  updateQuestion(question.id, { content: event.target.value })
                }
                onPaste={(event) => handlePasteImage(question.id, event)}
                ref={(element) => {
                  contentRefs.current[question.id] = element;
                }}
                placeholder="Nhập đề bài vào đây — hoặc dán ảnh (Ctrl+V) trực tiếp vào ô này"
                rows={3}
                maxLength={8000}
                className="resize-y rounded-2xl border border-blue-200 bg-blue-50/50 px-4 py-2.5 text-sm text-blue-950 placeholder:text-blue-400 focus:border-blue-400 focus:bg-white focus:outline-none"
              />
              <span className="text-xs text-blue-500">
                💡 Dùng bảng công thức phía trên, hoặc viết công thức giữa hai
                dấu <code>$...$</code> — ví dụ <MathText text="$3x + 5 = 20$" />.
                Xuống dòng bằng Enter.
              </span>
            </label>

            <ImageField
              label="Ảnh đề bài (sách vở, ảnh chụp)"
              path={question.problemImagePath}
              onChange={(path) =>
                updateQuestion(question.id, { problemImagePath: path })
              }
              aiButton={{
                label: "AI đọc ảnh đề bài",
                onClick: (path) => readProblemImage(question.id, path),
              }}
            />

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

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={async () => {
                  setAiMessage(null);
                  try {
                    await generateSolution(question.id);
                    setAiMessage({
                      qid: question.id,
                      text: "AI đã tạo lời giải mẫu — thầy cô xem lại và chỉnh sửa nhé!",
                    });
                  } catch (error) {
                    setAiMessage({
                      qid: question.id,
                      text:
                        error instanceof Error
                          ? error.message
                          : "AI không tạo được lời giải.",
                    });
                  }
                }}
                className="rounded-full bg-blue-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
              >
                ✨ AI tạo lời giải tự động
              </button>
              <span className="text-xs text-blue-500">
                AI chỉ tạo bản nháp — thầy cô xem, sửa rồi lưu.
              </span>
            </div>
            {aiMessage && aiMessage.qid === question.id ? (
              <p role="status" className="text-xs text-blue-700">
                {aiMessage.text}
              </p>
            ) : null}

            <ImageField
              label="Ảnh lời giải có sẵn (AI sẽ đọc và chuẩn hóa)"
              path={question.solutionImagePath}
              onChange={(path) =>
                updateQuestion(question.id, { solutionImagePath: path })
              }
              aiButton={{
                label: "AI đọc ảnh lời giải",
                onClick: (path) => readSolutionImage(question.id, path),
              }}
            />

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
                maxLength={8000}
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
                Các bước giải mong đợi
              </span>
              <textarea
                value={question.expectedSteps}
                onChange={(event) =>
                  updateQuestion(question.id, {
                    expectedSteps: event.target.value,
                  })
                }
                placeholder="Mỗi bước một dòng, ví dụ:&#10;Chuyển 5 sang vế phải&#10;Chia hai vế cho 3"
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

            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-medium text-blue-900">
                Phương pháp kiểm tra kết quả
              </span>
              <textarea
                value={question.checkMethod}
                onChange={(event) =>
                  updateQuestion(question.id, {
                    checkMethod: event.target.value,
                  })
                }
                placeholder="Ví dụ: Thay nghiệm x = 5 vào phương trình: 3.5 + 5 = 20 ✓"
                rows={2}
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
        <button
          type="button"
          disabled
          title="Sẽ kích hoạt từ Giai đoạn 5"
          className="cursor-not-allowed rounded-2xl bg-blue-200 px-5 py-2.5 text-sm font-semibold text-blue-400"
        >
          AI tạo bản nháp (Giai đoạn 5)
        </button>
        {error ? (
          <p role="alert" className="w-full text-sm text-red-600">
            {error}
          </p>
        ) : null}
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
            Lớp áp dụng:{" "}
            {classes.find((c) => c.id === classId)?.name ?? "(chưa chọn)"} · Chủ
            đề: {topic || "(chưa nhập)"} · Tổng điểm: {maxScore}
          </p>
          {questions
            .filter((q) => q.content.trim().length > 0)
            .map((question, index) => (
              <div
                key={question.id}
                className="rounded-2xl border border-blue-100 bg-white px-4 py-4"
              >
                <p className="text-sm font-medium text-blue-950">
                  Câu {index + 1} ({question.maxScore} điểm): {question.content}
                </p>
                <p className="mt-1 text-xs text-blue-500">
                  Gợi ý cao nhất được phép: cấp{" "}
                  {support.hintsEnabled
                    ? support.maxHintLevel
                    : "0 (tắt gợi ý)"}
                </p>
              </div>
            ))}
        </section>
      ) : null}
    </div>
  );
}
