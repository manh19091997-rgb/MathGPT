"use client";

import { useEffect, useRef, useState } from "react";

import MathText from "@/components/ui/MathText";

import "mathlive/static.css";
import "mathlive/fonts.css";


interface VirtualKeyboard {
  layouts: unknown[];
  show?: () => void;
  hide?: () => void;
}

interface MathFieldElement extends HTMLElement {
  getValue(): string;
  setValue(latex: string): void;
  focus(): void;
  inlineShortcuts?: Record<string, string>;
  menuItems?: unknown[];
}

interface FormulaTextareaProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  rows?: number;
  readOnly?: boolean;
  showPreview?: boolean;
  errorLine?: number | null;
  ariaLabel?: string;
  onPaste?: (event: React.ClipboardEvent<HTMLTextAreaElement>) => void;
}

export default function FormulaTextarea({
  value,
  onChange,
  placeholder = "Nhập nội dung vào đây…",
  rows = 4,
  readOnly = false,
  showPreview = true,
  errorLine,
  ariaLabel,
  onPaste,
}: FormulaTextareaProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const [composerOpen, setComposerOpen] = useState(false);
  const insertRef = useRef({ prefix: "", suffix: "", latex: "" });
  const lines = value.split("\n");
  const markLine =
    errorLine != null && errorLine >= 1 && errorLine <= lines.length
      ? errorLine
      : null;

  const openComposer = () => {
    if (composerOpen) {
      closeComposer();
      return;
    }
    const el = textareaRef.current;
    const start = el ? el.selectionStart : value.length;
    const end = el ? el.selectionEnd : value.length;
    insertRef.current = {
      prefix: value.slice(0, start),
      suffix: value.slice(end),
      latex: "",
    };
    setComposerOpen(true);
  };

  const closeComposer = () => {
    const { prefix, latex } = insertRef.current;
    setComposerOpen(false);
    requestAnimationFrame(() => {
      const el = textareaRef.current;
      if (!el) return;
      const caret = prefix.length + (latex ? latex.length + 2 : 0);
      el.focus();
      el.setSelectionRange(caret, caret);
    });
  };

  const applyLatex = (latex: string) => {
    const { prefix, suffix } = insertRef.current;
    const clean = latex.replace(
      /\\placeholder(?:\{([^{}]*)\})?/g,
      (_, body: string | undefined) => body ?? "",
    );
    insertRef.current.latex = clean;
    onChange(prefix + (clean ? `$${clean}$` : "") + suffix);
  };

  if (readOnly) {
    return (
      <div className="w-full rounded-2xl border border-blue-100 bg-blue-50/40 px-4 py-3 text-base leading-7 text-blue-950">
        <MathText text={value || "(trống)"} />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="relative">
        <textarea
          ref={textareaRef}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onPaste={onPaste}
          aria-label={ariaLabel}
          onScroll={(event) => {
            if (overlayRef.current) {
              overlayRef.current.style.transform = `translateY(${-event.currentTarget.scrollTop}px)`;
            }
          }}
          onFocus={() => {
            if (composerOpen) setComposerOpen(false);
          }}
          placeholder={placeholder}
          rows={rows}
          wrap={markLine ? "off" : undefined}
          maxLength={8000}
          className="w-full resize-y rounded-2xl border border-blue-200 bg-white px-4 py-3 text-base leading-7 text-blue-950 placeholder:text-blue-400 focus:border-blue-400 focus:outline-none"
        />
        {markLine ? (
          <div
            ref={overlayRef}
            aria-hidden
            className="pointer-events-none absolute inset-0 overflow-hidden py-[13px] pl-1.5 text-base leading-7"
          >
            {lines.map((_, index) => (
              <div key={index} className="flex h-7 items-center">
                {index === markLine - 1 ? (
                  <span className="block h-2 w-2 rounded-full bg-red-500" />
                ) : null}
              </div>
            ))}
          </div>
        ) : null}
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={openComposer}
          aria-expanded={composerOpen}
          className={`rounded-full border px-3 py-1 text-xs font-semibold ${
            composerOpen
              ? "border-blue-400 bg-blue-50 text-blue-700 hover:bg-blue-100"
              : "border-blue-200 bg-white text-blue-700 hover:bg-blue-50"
          }`}
        >
          ∑ Công thức
        </button>
        {composerOpen ? (
          <button
            type="button"
            onClick={closeComposer}
            className="ml-auto rounded-full bg-blue-600 px-4 py-1 text-xs font-semibold text-white hover:bg-blue-700"
          >
            Xong
          </button>
        ) : null}
        <span className="text-[11px] text-blue-400">
          Gõ <code>/</code> tạo phân số, <code>^</code> tạo số mũ,{" "}
          <code>sqrt</code> tạo căn.
        </span>
      </div>

      {composerOpen ? (
        <div
          className="flex flex-col gap-2 rounded-2xl border border-blue-200 bg-blue-50/40 p-2"
          onKeyDown={(event) => event.key === "Escape" && closeComposer()}
        >
          <FormulaComposer onLatex={applyLatex} />
        </div>
      ) : null}

      {showPreview && value.trim() ? (
        <div className="overflow-x-auto rounded-2xl border border-blue-100 bg-blue-50/40 px-4 py-2.5">
          <span className="mb-1 block text-[11px] font-medium text-blue-400">
            Xem trước
          </span>
          <MathText
            text={value}
            className="block break-words text-base leading-7 text-blue-950"
          />
        </div>
      ) : null}
    </div>
  );
}

export function FormulaComposer({
  onLatex,
  initialLatex = "",
}: {
  onLatex: (latex: string) => void;
  initialLatex?: string;
}) {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    let keycapStyle: HTMLStyleElement | null = null;
    const host = hostRef.current;
    if (!host) return;
    import("mathlive").then(({ MathfieldElement }) => {
      if (cancelled) return;
      MathfieldElement.fontsDirectory = null;
      MathfieldElement.soundsDirectory = null as unknown as string;

      const k = (latex: string, cls: string, insert = latex) => ({
        latex,
        insert,
        class: cls,
      });
      const cmp = (l: string, i = l) => k(l, "zn-cmp", i);
      const op = (l: string, i = l) => k(l, "zn-op", i);
      const st = (l: string, i = l) => k(l, "zn-st", i);
      const gap = { class: "separator w5" };
      const gap2 = { class: "separator w20" };
      const keyboard = (
        window as unknown as { mathVirtualKeyboard?: VirtualKeyboard }
      ).mathVirtualKeyboard;
      keycapStyle = document.createElement("style");
      keycapStyle.textContent =
        ".ML__keyboard .zn-cmp,.ML__keyboard .zn-op,.ML__keyboard .zn-st{color:#1e293b}";
      document.head.appendChild(keycapStyle);
      if (keyboard) {
        keyboard.layouts = [
          {
            label: "Toán",
            tooltip: "Bàn phím toán cấp 2",
            rows: [
              [
                cmp("x"), cmp("y"), cmp("a"), cmp("b"), gap,
                "[7]", "[8]", "[9]", gap,
                op("+"), op("-"), gap,
                st("\\frac{#@}{#?}"), st("\\sqrt{#?}"),
              ],
              [
                cmp("<"), cmp(">"), cmp("\\le"), cmp("\\ge"), gap,
                "[4]", "[5]", "[6]", gap,
                op("\\times"), op("\\div"), gap,
                st("#@^2"), st("#@^{#?}"),
              ],
              [
                cmp("\\ne"), cmp("="), cmp("\\pi"), cmp("^\\circ"), gap,
                "[1]", "[2]", "[3]", gap,
                op("("), op(")"), gap,
                {
                  label: "hệ PT",
                  insert: "\\begin{cases}#?\\\\#?\\end{cases}",
                  class: "zn-st small w20",
                  tooltip: "Hệ phương trình",
                },
              ],
              [
                "[left]", "[right]", cmp("\\%"), cmp(","), gap,
                "[0]", "[.]", "[backspace]", gap, gap2, gap, gap2,
                {
                  label: "✕",
                  command: ["hideVirtualKeyboard"],
                  class: "action",
                  width: 1.5,
                  tooltip: "Đóng bàn phím",
                },
              ],
            ],
          },
        ];
      }

      const field = document.createElement("math-field") as MathFieldElement;
      field.style.cssText =
        "display:block;width:100%;font-size:1.5rem;padding:0.5rem;border:1px solid var(--color-border-strong, #888);border-radius:0.75rem;background:#fff;";
      host.appendChild(field);
      const shadowStyle = document.createElement("style");
      shadowStyle.textContent = ".ML__menu-toggle{display:none!important}";
      field.shadowRoot?.appendChild(shadowStyle);
      field.inlineShortcuts = {
        sqrt: "\\sqrt{#?}",
        pi: "\\pi",
        sin: "\\sin",
        cos: "\\cos",
        tan: "\\tan",
        "<=": "\\le",
        ">=": "\\ge",
        "!=": "\\ne",
      };
      field.menuItems = [];
      if (initialLatex) field.setValue(initialLatex);
      const emit = () => onLatex(field.getValue().trim());
      field.addEventListener("input", emit);
      field.focus();
      keyboard?.show?.();
    });

    return () => {
      cancelled = true;
      keycapStyle?.remove();
      host.replaceChildren();
      (
        window as unknown as { mathVirtualKeyboard?: VirtualKeyboard }
      ).mathVirtualKeyboard?.hide?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return <div ref={hostRef} />;
}
