"use client";

import MathText from "@/components/ui/MathText";

interface MathToolbarProps {
  /** Hàm trả về ô nhập liệu để chèn công thức vào. */
  getTarget: () => HTMLTextAreaElement | HTMLInputElement | null;
  /** Nội dung hiện tại của ô — dùng để xem trước. */
  previewText: string;
  /** Nhãn (tùy chọn). */
  label?: string;
}

/** Các nút công thức thường dùng. */
const SYMBOLS: ReadonlyArray<{ label: string; insert: string; title: string }> = [
  { label: "a/b", insert: "\\frac{}{}", title: "Phân số" },
  { label: "√", insert: "\\sqrt{}", title: "Căn bậc hai" },
  { label: "x²", insert: "^{2}", title: "Lũy thừa bậc hai" },
  { label: "xⁿ", insert: "^{}", title: "Lũy thừa bậc n" },
  {
    label: "{ …",
    insert: "\\begin{cases} \\\\ \\end{cases}",
    title: "Hệ phương trình",
  },
  { label: "±", insert: "\\pm", title: "Dấu cộng trừ" },
  { label: "×", insert: "\\times", title: "Phép nhân" },
  { label: "÷", insert: "\\div", title: "Phép chia" },
  { label: "≤", insert: "\\leq", title: "Nhỏ hơn hoặc bằng" },
  { label: "≥", insert: "\\geq", title: "Lớn hơn hoặc bằng" },
  { label: "≠", insert: "\\neq", title: "Khác" },
  { label: "≈", insert: "\\approx", title: "Gần bằng" },
  { label: "π", insert: "\\pi", title: "Số pi" },
  { label: "°", insert: "^{\\circ}", title: "Độ" },
  { label: "∠", insert: "\\angle", title: "Góc" },
  { label: "△", insert: "\\triangle", title: "Tam giác" },
  { label: "→", insert: "\\rightarrow", title: "Mũi tên" },
  { label: "∞", insert: "\\infty", title: "Vô cực" },
];

/**
 * Bảng gõ công thức toán học: bấm để chèn ký hiệu LaTeX vào ô nhập
 * tại vị trí con trỏ, kèm ô xem trước hiển thị thật.
 *
 * Mẹo: viết công thức giữa hai dấu $...$ — bảng này giúp chèn nhanh
 * các ký hiệu khó gõ.
 */
export default function MathToolbar({
  getTarget,
  previewText,
  label = "Gõ công thức",
}: MathToolbarProps) {
  const insert = (snippet: string) => {
    const field = getTarget();
    if (!field) return;

    const value = field.value;
    const start = field.selectionStart ?? value.length;
    const end = field.selectionEnd ?? value.length;
    const before = value.slice(0, start);

    // Nếu con trỏ đang ở TRONG một công thức $...$ thì chèn thẳng;
    // nếu ở ngoài thì tự bọc $...$ để thấy ngay công thức hiển thị.
    const insideMath = ((before.match(/\$/g) ?? []).length % 2) === 1;
    const insertText = insideMath ? snippet : `$${snippet}$`;

    const next = value.slice(0, start) + insertText + value.slice(end);

    // Cập nhật giá trị theo cách React nhận biết được.
    const proto =
      field instanceof HTMLTextAreaElement
        ? HTMLTextAreaElement
        : HTMLInputElement;
    Object.getOwnPropertyDescriptor(proto.prototype, "value")!.set!.call(
      field,
      next,
    );
    field.dispatchEvent(new Event("input", { bubbles: true }));

    // Đặt con trỏ vào trong cặp ngoặc {} đầu tiên (hoặc cuối snippet).
    const braceIndex = insertText.indexOf("{}");
    const cursor =
      braceIndex >= 0
        ? start + braceIndex + 1
        : insideMath
          ? start + insertText.length
          : start + insertText.length - 1;
    field.focus();
    field.setSelectionRange(cursor, cursor);
  };

  return (
    <div className="rounded-2xl border border-blue-100 bg-blue-50/40 px-3 py-2">
      {/* Hiển thị toán thật — đây là cách công thức sẽ xuất hiện */}
      <div className="rounded-xl border border-blue-100 bg-white px-3 py-2">
        <p className="text-[11px] font-medium text-blue-500">
          ✨ Hiển thị cho học sinh thấy:
        </p>
        {previewText.trim().length > 0 ? (
          <div className="mt-1 text-base text-blue-950">
            <MathText text={previewText} />
          </div>
        ) : (
          <p className="mt-1 text-sm italic text-blue-400">
            Em hãy gõ nội dung bên dưới…
          </p>
        )}
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        <span className="text-xs font-medium text-blue-600">{label}:</span>
        {SYMBOLS.map((symbol) => (
          <button
            key={symbol.label}
            type="button"
            title={symbol.title}
            onClick={() => insert(symbol.insert)}
            className="min-w-9 rounded-lg border border-blue-200 bg-white px-2 py-1 text-sm font-medium text-blue-800 hover:border-blue-400 hover:bg-blue-50"
          >
            {symbol.label}
          </button>
        ))}
      </div>
      <p className="mt-2 text-[11px] text-blue-500">
        💡 Bấm nút để chèn công thức — hệ thống tự hiển thị đẹp. Khi đang ở
        trong công thức, các nút chèn thêm ký hiệu vào vị trí con trỏ.
      </p>
    </div>
  );
}
