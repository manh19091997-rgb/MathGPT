"use client";

import { ContentEditable } from "@lexical/react/LexicalContentEditable";
import { LexicalComposer } from "@lexical/react/LexicalComposer";
import { LexicalErrorBoundary } from "@lexical/react/LexicalErrorBoundary";
import { HistoryPlugin } from "@lexical/react/LexicalHistoryPlugin";
import { OnChangePlugin } from "@lexical/react/LexicalOnChangePlugin";
import { RichTextPlugin } from "@lexical/react/LexicalRichTextPlugin";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import {
  $createParagraphNode,
  $createTextNode,
  $getNodeByKey,
  $getRoot,
  $getSelection,
  $isParagraphNode,
  $isRangeSelection,
  $nodesOfType,
  DecoratorNode,
  type EditorState,
  type NodeKey,
} from "lexical";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { FormulaComposer } from "@/components/ui/FormulaTextarea";
import MathText, { renderMathText } from "@/components/ui/MathText";
import { clampEditorValue, EDITOR_VALUE_LIMIT, parseToSegments } from "@/lib/mathEditor";

const EMPTY_CHIP_HTML =
  '<span class="inline-block rounded-md border border-dashed border-blue-300 px-1.5 py-0.5 text-xs text-blue-400">∑</span>';

interface MathEditorUi {
  editingKey: NodeKey | null;
  onEdit: (key: NodeKey) => void;
  onLatex: (latex: string) => void;
  onClose: () => void;
}

const MathEditorUiContext = createContext<MathEditorUi | null>(null);

function MathInlineView({
  latex,
  display,
  nodeKey,
}: {
  latex: string;
  display: boolean;
  nodeKey: NodeKey;
}) {
  const ui = useContext(MathEditorUiContext);

  if (ui && ui.editingKey === nodeKey) {
    return (
      <span contentEditable={false} className="mx-0.5 inline-block align-middle">
        <span
          className="inline-block min-w-48 rounded-2xl border border-blue-300 bg-blue-50/40 p-1"
          onKeyDown={(event) => {
            if (event.key === "Escape") ui.onClose();
          }}
        >
          <FormulaComposer
            initialLatex={latex}
            onLatex={(value) => ui.onLatex(value)}
          />
        </span>
      </span>
    );
  }

  const html = latex
    ? renderMathText(display ? `$$${latex}$$` : `$${latex}$`)
    : EMPTY_CHIP_HTML;
  return (
    <span
      contentEditable={false}
      className="mx-0.5 inline-block cursor-pointer rounded px-1 align-middle hover:bg-blue-100"
      onClick={(event) => {
        event.preventDefault();
        ui?.onEdit(nodeKey);
      }}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

interface SerializedMathInline {
  type: string;
  version: number;
  latex: string;
  display: boolean;
}

type SerializedMathInput = Record<string, unknown> & Partial<SerializedMathInline>;

class MathInlineNode extends DecoratorNode<React.JSX.Element> {
  __latex: string;
  __display: boolean;

  static getType() {
    return "math-inline";
  }

  static clone(node: MathInlineNode) {
    return new MathInlineNode(node.__latex, node.__display, node.__key);
  }

  static importJSON(json: SerializedMathInput) {
    return new MathInlineNode(
      String(json.latex ?? ""),
      Boolean(json.display),
    ).updateFromJSON(json as Parameters<MathInlineNode["updateFromJSON"]>[0]);
  }

  constructor(latex: string, display = false, key?: NodeKey) {
    super(key);
    this.__latex = latex;
    this.__display = display;
  }

  exportJSON(): SerializedMathInline {
    return {
      ...super.exportJSON(),
      type: "math-inline",
      latex: this.__latex,
      display: this.__display,
    };
  }

  createDOM(): HTMLElement {
    return document.createElement("span");
  }

  updateDOM(): boolean {
    return false;
  }

  isInline(): boolean {
    return true;
  }

  decorate(): React.JSX.Element {
    return (
      <MathInlineView
        latex={this.__latex}
        display={this.__display}
        nodeKey={this.__key}
      />
    );
  }

  setLatex(latex: string) {
    const self = this.getWritable();
    self.__latex = latex;
  }

  getLatex(): string {
    return this.getLatest().__latex;
  }

  getDisplay(): boolean {
    return this.getLatest().__display;
  }
}

function buildFromValue(value: string) {
  const root = $getRoot();
  root.clear();
  let paragraph = $createParagraphNode();
  root.append(paragraph);
  for (const segment of parseToSegments(value)) {
    if (segment.type === "math") {
      paragraph.append(new MathInlineNode(segment.content, segment.display));
      continue;
    }
    const lines = segment.content.split("\n");
    lines.forEach((line, index) => {
      if (index > 0) {
        paragraph = $createParagraphNode();
        root.append(paragraph);
      }
      if (line) paragraph.append($createTextNode(line));
    });
  }
}

function serializeState(state: EditorState): string {
  return state.read(() => {
    const lines: string[] = [];
    for (const child of $getRoot().getChildren()) {
      if ($isParagraphNode(child)) {
        let line = "";
        for (const node of child.getChildren()) {
          if (node instanceof MathInlineNode) {
            const latex = node.getLatex();
            if (latex) {
              line += node.getDisplay() ? `$$${latex}$$` : `$${latex}$`;
            }
          } else {
            line += node.getTextContent();
          }
        }
        lines.push(line);
      } else {
        lines.push(child.getTextContent());
      }
    }
    return lines.join("\n");
  });
}

interface MathRichEditorProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  ariaLabel?: string;
  rows?: number;
  readOnly?: boolean;
  errorLine?: number | null;
  onPaste?: (event: React.ClipboardEvent<HTMLDivElement>) => void;
}

function EditorBody({
  value,
  onChange,
  placeholder = "Nhập nội dung vào đây…",
  ariaLabel,
  rows = 4,
  errorLine,
  onPaste,
}: MathRichEditorProps) {
  const [editor] = useLexicalComposerContext();
  const valueRef = useRef(value);
  const onChangeRef = useRef(onChange);
  const lastEmitted = useRef(value);
  const [editingKey, setEditingKey] = useState<NodeKey | null>(null);
  const editingKeyRef = useRef<NodeKey | null>(null);

  useEffect(() => {
    valueRef.current = value;
    onChangeRef.current = onChange;
    editingKeyRef.current = editingKey;
  }, [value, onChange, editingKey]);

  useEffect(() => {
    const applyHighlight = () => {
      const root = editor.getRootElement();
      if (!root) return;
      const paragraphs = root.querySelectorAll("p");
      paragraphs.forEach((p) =>
        p.classList.remove("ring-2", "ring-red-400", "rounded-lg"),
      );
      if (errorLine == null || errorLine < 1) return;
      const lines = serializeState(editor.getEditorState()).split("\n");
      if (errorLine > lines.length) return;
      const target = lines[errorLine - 1].trim().slice(0, 24);
      if (!target) return;
      const match = Array.from(paragraphs).find((p) =>
        p.textContent?.includes(target),
      );
      (match ?? paragraphs[errorLine - 1])?.classList.add(
        "ring-2",
        "ring-red-400",
        "rounded-lg",
      );
    };
    applyHighlight();
    return editor.registerUpdateListener(applyHighlight);
  }, [editor, errorLine]);

  useEffect(() => {
    if (value === lastEmitted.current) return;
    lastEmitted.current = value;
    editor.update(() => buildFromValue(value), { tag: "history-merge" });
  }, [value, editor]);

  const handleChange = useCallback((state: EditorState) => {
    const next = clampEditorValue(serializeState(state));
    lastEmitted.current = next;
    if (next !== valueRef.current) onChangeRef.current(next);
  }, []);

  const handleLatex = useCallback(
    (latex: string) => {
      const key = editingKeyRef.current;
      if (!key) return;
      editor.update(() => {
        const node = $getNodeByKey(key);
        if (node instanceof MathInlineNode) node.setLatex(latex);
      });
    },
    [editor],
  );

  const closeEditing = useCallback(() => {
    const key = editingKeyRef.current;
    if (!key) return;
    setEditingKey(null);
    editor.update(() => {
      const node = $getNodeByKey(key);
      if (node instanceof MathInlineNode && !node.getLatex().trim()) {
        node.remove();
      }
    });
    editor.focus();
  }, [editor]);

  useEffect(() => {
    if (!editingKey) return;
    const onMouseDown = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (!target || typeof target.closest !== "function") return;
      // Bấm vào bàn phím ảo hoặc math-field đang sửa → giữ nguyên.
      if (target.closest(".ML__keyboard, math-field")) return;
      closeEditing();
    };
    document.addEventListener("mousedown", onMouseDown);
    return () => document.removeEventListener("mousedown", onMouseDown);
  }, [editingKey, closeEditing]);

  useEffect(() => {
    if (!editingKey) return;
    let disposed = false;
    let detach: (() => void) | null = null;
    const attach = () => {
      const keyboard = (
        window as unknown as { mathVirtualKeyboard?: EventTarget }
      ).mathVirtualKeyboard;
      if (!keyboard || detach) return;
      const onToggle = () => {
        const element = document.body.querySelector(".ML__keyboard");
        const visible = element?.classList.contains("is-visible") ?? false;
        if (!visible) closeEditing();
      };
      keyboard.addEventListener("virtual-keyboard-toggle", onToggle);
      detach = () => keyboard.removeEventListener("virtual-keyboard-toggle", onToggle);
    };
    attach();
    // mathlive có thể chưa load khi effect chạy (mathVirtualKeyboard chưa tồn tại) — attach lại sau khi module sẵn sàng.
    if (!detach) {
      import("mathlive").then(() => {
        if (!disposed) attach();
      });
    }
    return () => {
      disposed = true;
      detach?.();
    };
  }, [editingKey, closeEditing]);

  const insertFormula = useCallback(() => {
    let key = "";
    editor.update(() => {
      const selection = $getSelection();
      if (!$isRangeSelection(selection)) $getRoot().selectEnd();
      const active = $getSelection();
      if (!$isRangeSelection(active)) return;
      active.insertNodes([new MathInlineNode("", false)]);
      const nodes = $nodesOfType(MathInlineNode);
      key = nodes.length ? nodes[nodes.length - 1].getKey() : "";
    });
    if (key) setEditingKey(key);
  }, [editor]);

  const insertParsedText = useCallback(
    (text: string) => {
      editor.update(() => {
        const selection = $getSelection();
        if (!$isRangeSelection(selection)) return;
        for (const segment of parseToSegments(text)) {
          if (segment.type === "math") {
            selection.insertNodes([
              new MathInlineNode(segment.content, segment.display),
            ]);
          } else {
            const lines = segment.content.split("\n");
            lines.forEach((line, index) => {
              if (index > 0) selection.insertParagraph();
              if (line) selection.insertText(line);
            });
          }
        }
      });
    },
    [editor],
  );

  const handlePasteEvent = useCallback(
    (event: React.ClipboardEvent<HTMLDivElement>) => {
      const items = event.clipboardData?.items;
      if (items) {
        for (const item of Array.from(items)) {
          if (item.type.startsWith("image/")) {
            onPaste?.(event);
            return;
          }
        }
      }
      const text = event.clipboardData?.getData("text/plain") ?? "";
      if (text.includes("$")) {
        event.preventDefault();
        event.stopPropagation();
        insertParsedText(text);
      }
    },
    [onPaste, insertParsedText],
  );

  const uiValue = useMemo<MathEditorUi>(
    () => ({
      editingKey,
      onEdit: (key) => setEditingKey(key),
      onLatex: handleLatex,
      onClose: closeEditing,
    }),
    [editingKey, handleLatex, closeEditing],
  );

  return (
    <MathEditorUiContext.Provider value={uiValue}>
      <div className="flex flex-col gap-2">
        <div className="relative rounded-2xl border border-blue-200 bg-white focus-within:border-blue-400">
          <RichTextPlugin
            contentEditable={
              <ContentEditable
                className="block w-full px-4 py-3 text-base leading-7 text-blue-950 outline-none"
                style={{ minHeight: `${rows * 1.75 + 1.5}rem` }}
                aria-label={ariaLabel}
                aria-placeholder={placeholder}
                placeholder={
                  <span className="pointer-events-none absolute left-4 top-3 text-blue-400">
                    {placeholder}
                  </span>
                }
                onPasteCapture={handlePasteEvent}
              />
            }
            placeholder={null}
            ErrorBoundary={LexicalErrorBoundary}
          />
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={insertFormula}
            className="rounded-full border border-blue-200 bg-white px-3 py-1 text-xs font-semibold text-blue-700 hover:bg-blue-50"
          >
            ∑ Công thức
          </button>
          <span className="text-[11px] text-blue-400">
            Bấm vào công thức trong bài để sửa trực tiếp.
          </span>
          {value.length > 7000 ? (
            <span
              className={`ml-auto text-[11px] ${
                value.length >= EDITOR_VALUE_LIMIT
                  ? "font-semibold text-red-500"
                  : "text-blue-400"
              }`}
            >
              {value.length}/{EDITOR_VALUE_LIMIT}
            </span>
          ) : null}
        </div>
      </div>

      <HistoryPlugin />
      <OnChangePlugin onChange={handleChange} />
    </MathEditorUiContext.Provider>
  );
}

export default function MathRichEditor(props: MathRichEditorProps) {
  if (props.readOnly) {
    return (
      <div className="w-full rounded-2xl border border-blue-100 bg-blue-50/40 px-4 py-3 text-base leading-7 text-blue-950">
        <MathText text={props.value || "(trống)"} />
      </div>
    );
  }
  return <EditorShell {...props} />;
}

function EditorShell(props: MathRichEditorProps) {
  const initialRef = useRef(props.value);
  const initialConfig = useMemo(
    () => ({
      namespace: "math-rich-editor",
      nodes: [MathInlineNode],
      onError: (error: Error) => console.error(error),
      editorState: () => {
        buildFromValue(initialRef.current);
      },
    }),
    [],
  );

  return (
    <LexicalComposer initialConfig={initialConfig}>
      <EditorBody {...props} />
    </LexicalComposer>
  );
}
