"use client";

import { useEffect, useRef, useState } from "react";

import MathText from "@/components/ui/MathText";
import {
  nextBlockId,
  parseBlocks,
  serializeBlocks,
  type EditorBlock,
} from "@/lib/mathEditor";

import "mathlive/static.css";

/**
 * Trình soạn thảo toán WYSIWYG dựa trên thư viện MathLive
 * (trải nghiệm như MathType / Microsoft Word Equation).
 *
 * - KHÔNG cần biết LaTeX: bấm nút → thấy công thức hiển thị thật;
 *   phân số hiện 2 ô trống, căn thức có ô bên trong, số mũ có ô nhập;
 *   Tab / mũi tên / Backspace / Delete di chuyển và sửa tự nhiên.
 * - Văn bản tiếng Việt và nhiều công thức xen kẽ trong cùng nội dung.
 * - Hai chế độ: TRỰC QUAN (mặc định) và LaTeX — đồng bộ hai chiều.
 * - Hoàn tác / làm lại / xóa công thức.
 * - Giá trị trao đổi với phần còn lại của hệ thống vẫn là
 *   văn bản + $...$ (không làm mất dữ liệu câu hỏi đã lưu).
 */

// ===================== Các nhóm công thức =====================

interface ToolItem {
  label: string;
  insert: string;
  title: string;
}

interface ToolGroup {
  title: string;
  advanced?: boolean;
  items: ToolItem[];
}

const TOOL_GROUPS: ToolGroup[] = [
  {
    title: "Số học",
    items: [
      { label: "a/b", insert: "\\frac{\\placeholder{}}{\\placeholder{}}", title: "Phân số" },
      { label: "+", insert: "+", title: "Cộng" },
      { label: "−", insert: "-", title: "Trừ" },
      { label: "×", insert: "\\times", title: "Nhân" },
      { label: "÷", insert: "\\div", title: "Chia" },
    ],
  },
  {
    title: "Đại số",
    items: [
      { label: "x²", insert: "x^{\\placeholder{}}", title: "Số mũ" },
      { label: "x₂", insert: "x_{\\placeholder{}}", title: "Chỉ số dưới" },
      { label: "√", insert: "\\sqrt{\\placeholder{}}", title: "Căn bậc hai" },
      { label: "ⁿ√", insert: "\\sqrt[\\placeholder{}]{\\placeholder{}}", title: "Căn bậc n" },
      { label: "|x|", insert: "\\left|\\placeholder{}\\right|", title: "Giá trị tuyệt đối" },
    ],
  },
  {
    title: "Quan hệ",
    items: [
      { label: "=", insert: "=", title: "Bằng" },
      { label: "<", insert: "<", title: "Nhỏ hơn" },
      { label: ">", insert: ">", title: "Lớn hơn" },
      { label: "≤", insert: "\\leq", title: "Nhỏ hơn hoặc bằng" },
      { label: "≥", insert: "\\geq", title: "Lớn hơn hoặc bằng" },
      { label: "≠", insert: "\\neq", title: "Khác" },
      { label: "≈", insert: "\\approx", title: "Xấp xỉ" },
    ],
  },
  {
    title: "Hình học",
    items: [
      { label: "∠", insert: "\\angle", title: "Góc" },
      { label: "△", insert: "\\triangle", title: "Tam giác" },
      { label: "°", insert: "^{\\circ}", title: "Độ" },
      { label: "∥", insert: "\\parallel", title: "Song song" },
      { label: "⊥", insert: "\\perp", title: "Vuông góc" },
    ],
  },
  {
    title: "Phương trình",
    items: [
      {
        label: "Hệ PT",
        insert: "\\begin{cases}\\placeholder{} \\\\ \\placeholder{}\\end{cases}",
        title: "Hệ phương trình",
      },
      { label: "( … )", insert: "\\left(\\placeholder{}\\right)", title: "Ngoặc tròn" },
      {
        label: "Nhiều dòng",
        insert: "\\begin{aligned}\\placeholder{} & = \\placeholder{} \\\\ & = \\placeholder{}\\end{aligned}",
        title: "Phương trình nhiều dòng",
      },
    ],
  },
  {
    title: "Toán nâng cao",
    advanced: true,
    items: [
      {
        label: "∫",
        insert: "\\int_{\\placeholder{}}^{\\placeholder{}} \\placeholder{} \\, d\\placeholder{}",
        title: "Tích phân",
      },
      {
        label: "d/dx",
        insert: "\\frac{d}{d\\placeholder{}}\\left(\\placeholder{}\\right)",
        title: "Đạo hàm",
      },
      {
        label: "lim",
        insert: "\\lim_{\\placeholder{} \\to \\placeholder{}} \\placeholder{}",
        title: "Giới hạn",
      },
      {
        label: "Σ",
        insert: "\\sum_{\\placeholder{}}^{\\placeholder{}} \\placeholder{}",
        title: "Tổng",
      },
      { label: "v⃗", insert: "\\vec{\\placeholder{}}", title: "Vectơ" },
      {
        label: "log",
        insert: "\\log_{\\placeholder{}}\\left(\\placeholder{}\\right)",
        title: "Logarit",
      },
      {
        label: "sin",
        insert: "\\sin\\left(\\placeholder{}\\right)",
        title: "Hàm sin",
      },
      {
        label: "cos",
        insert: "\\cos\\left(\\placeholder{}\\right)",
        title: "Hàm cos",
      },
      {
        label: "tan",
        insert: "\\tan\\left(\\placeholder{}\\right)",
        title: "Hàm tan",
      },
    ],
  },
  {
    title: "Chữ Hy Lạp",
    advanced: true,
    items: [
      { label: "α", insert: "\\alpha", title: "Alpha" },
      { label: "β", insert: "\\beta", title: "Beta" },
      { label: "γ", insert: "\\gamma", title: "Gamma" },
      { label: "θ", insert: "\\theta", title: "Theta" },
      { label: "λ", insert: "\\lambda", title: "Lambda" },
      { label: "μ", insert: "\\mu", title: "Mu" },
      { label: "π", insert: "\\pi", title: "Pi" },
      { label: "φ", insert: "\\phi", title: "Phi" },
      { label: "ω", insert: "\\omega", title: "Omega" },
    ],
  },
];

// ===================== Trường công thức MathLive =====================

interface MathFieldElement extends HTMLElement {
  setValue(value: string, options?: { format?: string }): void;
  getValue(format?: string): string;
  insert(content: string, options?: { format?: string }): boolean;
  executeCommand(command: string | [string, ...unknown[]]): boolean;
  hasFocus(): boolean;
  mathVirtualKeyboardPolicy?: string;
}

interface MathFieldProps {
  latex: string;
  onChange: (latex: string) => void;
  onFocusField: () => void;
  /** Đăng ký trường MathLive vào map của trình soạn thảo để chèn công thức vào ô đang mở. */
  registerRef?: (field: MathFieldElement | null) => void;
}

function MathField({ latex, onChange, onFocusField, registerRef }: MathFieldProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const fieldRef = useRef<MathFieldElement | null>(null);
  const onChangeRef = useRef(onChange);
  const registerRefRef = useRef(registerRef);
  const isSyncingRef = useRef(false);

  useEffect(() => {
    onChangeRef.current = onChange;
    registerRefRef.current = registerRef;
  });

  // Tạo trường MathLive một lần duy nhất cho mỗi khối công thức.
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const field = document.createElement("math-field") as MathFieldElement;
    field.style.width = "100%";
    field.style.minHeight = "2.75rem";
    field.mathVirtualKeyboardPolicy = "auto";
    isSyncingRef.current = true;
    field.setValue(latex, { format: "latex" });
    field.addEventListener("input", () => {
      if (isSyncingRef.current) {
        // Lệnh đồng bộ từ bên ngoài (setValue) — không phải chỉnh sửa của người dùng.
        isSyncingRef.current = false;
        return;
      }
      onChangeRef.current(field.getValue("latex"));
    });
    field.addEventListener("focus", () => onFocusField());
    host.appendChild(field);
    fieldRef.current = field;
    registerRefRef.current?.(field);

    return () => {
      registerRefRef.current?.(null);
      field.remove();
      fieldRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Đồng bộ khi nội dung thay đổi từ bên ngoài (chế độ LaTeX, hoàn tác...).
  useEffect(() => {
    const field = fieldRef.current;
    if (field && field.getValue("latex") !== latex) {
      isSyncingRef.current = true;
      field.setValue(latex, { format: "latex" });
    }
  }, [latex]);

  return <div ref={hostRef} className="w-full" />;
}

// ===================== Trình soạn thảo chính =====================

interface MathEditorProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  rows?: number;
  readOnly?: boolean;
  onPaste?: (event: React.ClipboardEvent<HTMLDivElement>) => void;
}

export default function MathEditor({
  value,
  onChange,
  placeholder = "Nhập nội dung vào đây…",
  rows = 4,
  readOnly = false,
  onPaste,
}: MathEditorProps) {
  const [ready, setReady] = useState(false);
  const [blocks, setBlocks] = useState<EditorBlock[]>(() => parseBlocks(value));
  const [mode, setMode] = useState<"visual" | "latex">("visual");
  const [latexText, setLatexText] = useState(() => serializeBlocks(parseBlocks(value)));
  const [active, setActive] = useState<{ type: "text" | "math"; id: string } | null>(null);

  const pastRef = useRef<EditorBlock[][]>([]);
  const futureRef = useRef<EditorBlock[][]>([]);
  const lastEmitted = useRef(value);
  const textRefs = useRef<Record<string, HTMLTextAreaElement | null>>({});
  const fieldRefs = useRef<Record<string, MathFieldElement | null>>({});
  const mathContainers = useRef<Record<string, HTMLDivElement | null>>({});

  // Nạp thư viện MathLive phía trình duyệt.
  useEffect(() => {
    let cancelled = false;
    import("mathlive").then(({ MathfieldElement }) => {
      if (cancelled) return;
      MathfieldElement.fontsDirectory =
        "https://cdn.jsdelivr.net/npm/mathlive@0.111.4/dist/fonts";
      MathfieldElement.soundsDirectory = null as unknown as string;
      setReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Đồng bộ khi giá trị thay đổi từ bên ngoài (AI tự điền...).
  useEffect(() => {
    if (value !== lastEmitted.current) {
      const parsed = parseBlocks(value);
      setBlocks(parsed);
      setLatexText(value);
    }
  }, [value]);

  /** Ghi nhận thay đổi (có lịch sử hoàn tác) và báo ra ngoài. */
  const commit = (next: EditorBlock[]) => {
    pastRef.current.push(blocks);
    futureRef.current = [];
    setBlocks(next);
    const serialized = serializeBlocks(next);
    lastEmitted.current = serialized;
    setLatexText(serialized);
    onChange(serialized);
  };

  const undo = () => {
    const previous = pastRef.current.pop();
    if (!previous) return;
    futureRef.current.push(blocks);
    setBlocks([...previous]);
    const serialized = serializeBlocks(previous);
    lastEmitted.current = serialized;
    setLatexText(serialized);
    onChange(serialized);
  };

  const redo = () => {
    const next = futureRef.current.pop();
    if (!next) return;
    pastRef.current.push(blocks);
    setBlocks([...next]);
    const serialized = serializeBlocks(next);
    lastEmitted.current = serialized;
    setLatexText(serialized);
    onChange(serialized);
  };

  /** Tìm trường MathLive đang được focus (nếu có). */
  const getFocusedMathField = (): MathFieldElement | null => {
    const el = document.activeElement;
    if (el instanceof HTMLElement) {
      const tag = el.tagName.toLowerCase();
      if (tag === "math-field") {
        return el as unknown as MathFieldElement;
      }
      if (tag === "math-field-host" || tag.endsWith("math-field")) {
        const inner = el.querySelector("math-field");
        if (inner) return inner as unknown as MathFieldElement;
      }
    }
    return null;
  };

  /** Chèn công thức: vào ô đang hoạt động, hoặc tạo khối mới. */
  const insertMath = (insert: string, options?: { createNew?: boolean }) => {
    const createNew = options?.createNew ?? false;
    const activeMathId = active?.type === "math" ? active.id : null;
    const container = activeMathId ? mathContainers.current[activeMathId] : null;
    const activeField = (container?.querySelector("math-field") as MathFieldElement | null) ?? null;
    const targetField = createNew ? null : activeField ?? getFocusedMathField();
    if (targetField) {
      targetField.focus({ preventScroll: true });
      targetField.insert(insert, { format: "latex" });
      return;
    }
    const newBlock: EditorBlock = { id: nextBlockId(), type: "math", latex: insert };
    const next = [...blocks, newBlock];
    commit(next);
    setActive({ type: "math", id: newBlock.id });
  };

  /** Chuyển đoạn văn bản đang chọn thành công thức. */
  const convertSelection = () => {
    if (active?.type !== "text") return;
    const textarea = textRefs.current[active.id];
    if (!textarea) return;
    const start = textarea.selectionStart ?? 0;
    const end = textarea.selectionEnd ?? 0;
    const selected = textarea.value.slice(start, end).trim();
    if (!selected) return;

    const before = textarea.value.slice(0, start);
    const after = textarea.value.slice(end);
    const index = blocks.findIndex((block) => block.id === active.id);
    const parts: EditorBlock[] = [];
    if (before.trim().length > 0) {
      parts.push({ id: nextBlockId(), type: "text", content: before });
    }
    const mathBlock: EditorBlock = {
      id: nextBlockId(),
      type: "math",
      latex: selected,
    };
    parts.push(mathBlock);
    if (after.trim().length > 0) {
      parts.push({ id: nextBlockId(), type: "text", content: after });
    }

    const next = [...blocks];
    next.splice(index, 1, ...parts);
    commit(next);
    setActive({ type: "math", id: mathBlock.id });
  };

  const deleteBlock = (id: string) => {
    const next = blocks.filter((block) => block.id !== id);
    commit(next.length > 0 ? next : [{ id: nextBlockId(), type: "text", content: "" }]);
  };

  // ===== Chế độ chỉ đọc: hiển thị như học sinh thấy =====
  if (readOnly) {
    return (
      <div
        className="w-full rounded-2xl border border-blue-100 bg-blue-50/40 px-4 py-3 text-base leading-7 text-blue-950"
        style={{ minHeight: `${rows * 2}rem` }}
      >
        <MathText text={value} />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      {/* Thanh công cụ */}
      <div className="rounded-2xl border border-blue-100 bg-blue-50/40 px-3 py-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {TOOL_GROUPS.filter((group) => !group.advanced).map((group) => (
            <div key={group.title} className="flex items-center gap-1">
              <span className="text-[11px] font-medium text-blue-500">
                {group.title}:
              </span>
              {group.items.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  title={item.title}
                  onClick={() => insertMath(item.insert)}
                  className="min-w-9 rounded-lg border border-blue-200 bg-white px-2 py-1 text-sm font-medium text-blue-800 hover:border-blue-400 hover:bg-blue-50"
                >
                  {item.label}
                </button>
              ))}
            </div>
          ))}

          {TOOL_GROUPS.filter((group) => group.advanced).map((group) => (
            <details key={group.title} className="group">
              <summary className="cursor-pointer rounded-lg border border-blue-200 bg-white px-2 py-1 text-sm font-medium text-blue-800 hover:bg-blue-50">
                {group.title} ▾
              </summary>
              <div className="absolute z-10 mt-1 flex flex-wrap gap-1 rounded-xl border border-blue-200 bg-white p-2 shadow-lg">
                {group.items.map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    title={item.title}
                    onClick={() => insertMath(item.insert)}
                    className="min-w-9 rounded-lg border border-blue-100 px-2 py-1 text-sm font-medium text-blue-800 hover:bg-blue-50"
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </details>
          ))}
        </div>

        <div className="mt-2 flex flex-wrap items-center gap-2 border-t border-blue-100 pt-2">
          <button
            type="button"
            onClick={undo}
            title="Hoàn tác"
            className="rounded-lg border border-blue-200 bg-white px-2.5 py-1 text-sm text-blue-800 hover:bg-blue-50"
          >
            ↺ Hoàn tác
          </button>
          <button
            type="button"
            onClick={redo}
            title="Làm lại"
            className="rounded-lg border border-blue-200 bg-white px-2.5 py-1 text-sm text-blue-800 hover:bg-blue-50"
          >
            ↻ Làm lại
          </button>
          <button
            type="button"
            onClick={convertSelection}
            title="Chuyển đoạn văn bản đang chọn thành công thức"
            className="rounded-lg border border-blue-200 bg-white px-2.5 py-1 text-sm text-blue-800 hover:bg-blue-50"
          >
            ✨ Chọn chữ → công thức
          </button>

          <div className="ml-auto flex items-center gap-1 rounded-full border border-blue-200 bg-white p-0.5">
            <button
              type="button"
              onClick={() => {
                const parsed = parseBlocks(latexText);
                setBlocks(parsed);
                setMode("visual");
              }}
              className={`rounded-full px-3 py-1 text-xs font-semibold ${
                mode === "visual" ? "bg-blue-600 text-white" : "text-blue-700"
              }`}
            >
              Trực quan
            </button>
            <button
              type="button"
              onClick={() => {
                setLatexText(serializeBlocks(blocks));
                setMode("latex");
              }}
              className={`rounded-full px-3 py-1 text-xs font-semibold ${
                mode === "latex" ? "bg-blue-600 text-white" : "text-blue-700"
              }`}
            >
              LaTeX
            </button>
          </div>
        </div>
      </div>

      {/* ===== Vùng soạn thảo ===== */}
      {mode === "latex" ? (
        <textarea
          value={latexText}
          onChange={(event) => {
            const text = event.target.value;
            setLatexText(text);
            lastEmitted.current = text;
            onChange(text);
          }}
          rows={Math.max(rows, 6)}
          spellCheck={false}
          data-testid="math-editor-latex"
          className="w-full rounded-2xl border border-blue-200 bg-white px-4 py-3 font-mono text-sm leading-6 text-blue-950 focus:border-blue-400 focus:outline-none"
        />
      ) : (
        <div
          onPaste={onPaste}
          className="flex w-full flex-col gap-2 rounded-2xl border border-blue-200 bg-white px-4 py-3"
          style={{ minHeight: `${rows * 2}rem` }}
        >
          {!ready ? (
            <p className="text-sm italic text-blue-400">
              Đang tải bộ soạn thảo công thức…
            </p>
          ) : null}

          {blocks.map((block) =>
            block.type === "text" ? (
              <textarea
                key={block.id}
                value={block.content}
                onChange={(event) => {
                  const next = blocks.map((item) =>
                    item.id === block.id
                      ? { ...item, content: event.target.value }
                      : item,
                  );
                  commit(next);
                }}
                onFocus={() => setActive({ type: "text", id: block.id })}
                placeholder={placeholder}
                rows={Math.max(2, Math.ceil(block.content.length / 60) + 1)}
                className="w-full resize-y rounded-xl border border-transparent px-1 py-1 text-base leading-7 text-blue-950 placeholder:text-blue-400 hover:border-blue-100 focus:border-blue-300 focus:outline-none"
              />
            ) : (
              <div
                key={block.id}
                ref={(element) => {
                  mathContainers.current[block.id] = element;
                }}
                className="group relative rounded-xl border border-blue-100 bg-blue-50/40 px-2 py-2"
              >
                <button
                  type="button"
                  onClick={() => deleteBlock(block.id)}
                  title="Xóa công thức này"
                  className="absolute right-1 top-1 hidden rounded-full border border-red-200 bg-white px-2 py-0.5 text-xs text-red-600 group-hover:block"
                >
                  ✕ Xóa
                </button>
                {ready ? (
                  <MathField
                    latex={block.latex}
                    onChange={(latex) => {
                      const next = blocks.map((item) =>
                        item.id === block.id ? { ...item, latex } : item,
                      );
                      commit(next);
                    }}
                    onFocusField={() => setActive({ type: "math", id: block.id })}
                    registerRef={(field) => {
                      fieldRefs.current[block.id] = field;
                    }}
                  />
                ) : (
                  <p className="text-sm italic text-blue-400">Đang tải…</p>
                )}
              </div>
            ),
          )}

          <button
            type="button"
            onClick={() => insertMath("\\placeholder{}", { createNew: true })}
            className="self-start rounded-full border border-dashed border-blue-300 px-3 py-1 text-xs font-medium text-blue-600 hover:bg-blue-50"
          >
            + Thêm công thức
          </button>
        </div>
      )}
    </div>
  );
}
