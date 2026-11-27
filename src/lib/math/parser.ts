/**
 * Bộ phân tích và tính toán biểu thức toán học AN TOÀN —
 * KHÔNG dùng eval() hay thực thi mã tùy ý từ dữ liệu học sinh
 * (Phần VIII – đặc tả). Chỉ hỗ trợ ngữ pháp toán học đã định nghĩa:
 * số, biến x, + − × ÷ ^, ngoặc đơn, nhân ngầm (2x, 2(x + 1)).
 *
 * Kết quả tính bằng số hữu tỉ (tử / mẫu) để chính xác tuyệt đối
 * với phân số.
 */

/** Số hữu tỉ: tử / mẫu (mẫu > 0, đã rút gọn). */
export interface Rational {
  n: number;
  d: number;
}

function gcd(a: number, b: number): number {
  while (b !== 0) {
    [a, b] = [b, a % b];
  }
  return a === 0 ? 1 : Math.abs(a);
}

export function makeRational(n: number, d = 1): Rational {
  if (d === 0) throw new Error("Mẫu số không được bằng 0");
  const sign = d < 0 ? -1 : 1;
  const g = gcd(Math.abs(n), Math.abs(d));
  return { n: (sign * n) / g, d: Math.abs(d) / g };
}

export function rAdd(a: Rational, b: Rational): Rational {
  return makeRational(a.n * b.d + b.n * a.d, a.d * b.d);
}

export function rSub(a: Rational, b: Rational): Rational {
  return makeRational(a.n * b.d - b.n * a.d, a.d * b.d);
}

export function rMul(a: Rational, b: Rational): Rational {
  return makeRational(a.n * b.n, a.d * b.d);
}

export function rDiv(a: Rational, b: Rational): Rational {
  if (b.n === 0) throw new Error("Không chia được cho 0");
  return makeRational(a.n * b.d, a.d * b.n);
}

export function rEqual(a: Rational, b: Rational): boolean {
  return a.n === b.n && a.d === b.d;
}

/** Hiển thị số hữu tỉ (hiện phân số khi mẫu khác 1). */
export function rToString(r: Rational): string {
  return r.d === 1 ? String(r.n) : `${r.n}/${r.d}`;
}

/** Đổi sang số thập phân (chỉ để hiển thị). */
export function rToNumber(r: Rational): number {
  return r.n / r.d;
}

// ===================== Bộ tách từ (tokenizer) =====================

type TokenType = "num" | "var" | "op" | "lp" | "rp" | "eq";

interface Token {
  type: TokenType;
  value: string;
}

/** Chuẩn hóa ký tự thường nhập tay (×, ÷, −, :...). */
function normalize(input: string): string {
  return input
    .replace(/[×·∙]/g, "*")
    .replace(/[÷]/g, "/")
    .replace(/[−–—]/g, "-")
    .trim();
}

function tokenize(input: string): Token[] {
  const src = normalize(input);
  const tokens: Token[] = [];
  let i = 0;

  while (i < src.length) {
    const ch = src[i];

    if (ch === " " || ch === "\t" || ch === "\n") {
      i += 1;
      continue;
    }

    if (ch >= "0" && ch <= "9") {
      let j = i;
      while (
        j < src.length &&
        ((src[j] >= "0" && src[j] <= "9") || src[j] === "." || src[j] === ",")
      ) {
        j += 1;
      }
      tokens.push({ type: "num", value: src.slice(i, j).replace(",", ".") });
      i = j;
      continue;
    }

    // Biến x (cả chữ hoa X).
    if (ch === "x" || ch === "X") {
      tokens.push({ type: "var", value: "x" });
      i += 1;
      continue;
    }

    // Dấu : dùng làm phép chia như trong sách giáo khoa.
    if ("+-*/^:".includes(ch)) {
      tokens.push({ type: "op", value: ch === ":" ? "/" : ch });
      i += 1;
      continue;
    }

    if (ch === "(" || ch === "[") {
      tokens.push({ type: "lp", value: "(" });
      i += 1;
      continue;
    }
    if (ch === ")" || ch === "]") {
      tokens.push({ type: "rp", value: ")" });
      i += 1;
      continue;
    }
    if (ch === "=") {
      tokens.push({ type: "eq", value: "=" });
      i += 1;
      continue;
    }

    throw new Error(`Ký tự không hợp lệ: "${ch}"`);
  }

  return tokens;
}

// ===================== Biểu thức tuyến tính ax + b =====================

/** Biểu thức tuyến tính dạng a·x + b. */
export interface LinearExpr {
  a: Rational;
  b: Rational;
}

const ZERO = makeRational(0);
const ONE = makeRational(1);

type Node =
  | { kind: "const"; value: Rational }
  | { kind: "var" }
  | { kind: "add"; left: Node; right: Node }
  | { kind: "sub"; left: Node; right: Node }
  | { kind: "mul"; left: Node; right: Node }
  | { kind: "div"; left: Node; right: Node }
  | { kind: "pow"; base: Node; exp: Node }
  | { kind: "neg"; node: Node };

class Parser {
  private pos = 0;
  private tokens: Token[];

  constructor(tokens: Token[]) {
    this.tokens = tokens;
  }

  parse(): Node {
    const node = this.parseExpr();
    if (this.pos < this.tokens.length) {
      throw new Error("Biểu thức có phần thừa ở cuối");
    }
    return node;
  }

  private peek(): Token | undefined {
    return this.tokens[this.pos];
  }

  private parseExpr(): Node {
    let left = this.parseTerm();
    while (
      this.peek()?.type === "op" &&
      (this.peek()!.value === "+" || this.peek()!.value === "-")
    ) {
      const op = this.tokens[this.pos].value;
      this.pos += 1;
      const right = this.parseTerm();
      left =
        op === "+" ? { kind: "add", left, right } : { kind: "sub", left, right };
    }
    return left;
  }

  private parseTerm(): Node {
    let left = this.parseFactor();
    while (true) {
      const token = this.peek();

      if (token?.type === "op" && (token.value === "*" || token.value === "/")) {
        this.pos += 1;
        const right = this.parseFactor();
        left =
          token.value === "*"
            ? { kind: "mul", left, right }
            : { kind: "div", left, right };
        continue;
      }

      // Nhân ngầm: 2x, 2(x + 1), x(x + 1)
      if (token?.type === "lp" || token?.type === "num" || token?.type === "var") {
        const right = this.parseFactor();
        left = { kind: "mul", left, right };
        continue;
      }

      break;
    }
    return left;
  }

  private parseFactor(): Node {
    const token = this.peek();
    if (token?.type === "op" && (token.value === "+" || token.value === "-")) {
      this.pos += 1;
      const node = this.parseFactor();
      return token.value === "-" ? { kind: "neg", node } : node;
    }

    let base = this.parseAtom();
    if (this.peek()?.type === "op" && this.peek()!.value === "^") {
      this.pos += 1;
      // parseFactor để cho phép lũy thừa âm (ví dụ 2^-2).
      const exp = this.parseFactor();
      base = { kind: "pow", base, exp };
    }
    return base;
  }

  private parseAtom(): Node {
    const token = this.peek();
    if (!token) throw new Error("Biểu thức bị thiếu");

    if (token.type === "num") {
      this.pos += 1;
      const decimals = (token.value.split(".")[1] ?? "").length;
      const denom = 10 ** decimals;
      const numer = Math.round(Number(token.value) * denom);
      if (!Number.isFinite(numer)) throw new Error("Số không hợp lệ");
      return { kind: "const", value: makeRational(numer, denom) };
    }

    if (token.type === "var") {
      this.pos += 1;
      return { kind: "var" };
    }

    if (token.type === "lp") {
      this.pos += 1;
      const node = this.parseExpr();
      if (this.peek()?.type !== "rp") throw new Error("Thiếu dấu ngoặc đóng");
      this.pos += 1;
      return node;
    }

    throw new Error(`Biểu thức không hợp lệ tại "${token.value}"`);
  }
}

/** Biến đổi node thành biểu thức tuyến tính ax + b. */
function toLinear(node: Node): LinearExpr {
  switch (node.kind) {
    case "const":
      return { a: ZERO, b: node.value };
    case "var":
      return { a: ONE, b: ZERO };
    case "neg": {
      const inner = toLinear(node.node);
      const minusOne = makeRational(-1);
      return { a: rMul(inner.a, minusOne), b: rMul(inner.b, minusOne) };
    }
    case "add": {
      const l = toLinear(node.left);
      const r = toLinear(node.right);
      return { a: rAdd(l.a, r.a), b: rAdd(l.b, r.b) };
    }
    case "sub": {
      const l = toLinear(node.left);
      const r = toLinear(node.right);
      return { a: rSub(l.a, r.a), b: rSub(l.b, r.b) };
    }
    case "mul": {
      const l = toLinear(node.left);
      const r = toLinear(node.right);
      // Chỉ cho phép nhân hằng số với biểu thức tuyến tính.
      if (rEqual(l.a, ZERO)) {
        return { a: rMul(r.a, l.b), b: rMul(r.b, l.b) };
      }
      if (rEqual(r.a, ZERO)) {
        return { a: rMul(l.a, r.b), b: rMul(l.b, r.b) };
      }
      throw new Error("Chỉ hỗ trợ nhân hằng số với biểu thức có x");
    }
    case "div": {
      const l = toLinear(node.left);
      const r = toLinear(node.right);
      if (!rEqual(r.a, ZERO)) {
        throw new Error("Chỉ hỗ trợ chia cho hằng số");
      }
      return { a: rDiv(l.a, r.b), b: rDiv(l.b, r.b) };
    }
    case "pow": {
      const base = toLinear(node.base);
      const exp = toLinear(node.exp);
      if (!rEqual(exp.a, ZERO) || !rEqual(base.a, ZERO)) {
        throw new Error("Chưa hỗ trợ lũy thừa của biến x");
      }
      const expValue = exp.b.n / exp.b.d;
      if (!Number.isInteger(expValue)) {
        throw new Error("Chỉ hỗ trợ lũy thừa số nguyên");
      }
      let result = ONE;
      for (let k = 0; k < Math.abs(expValue); k += 1) {
        result = rMul(result, base.b);
      }
      if (expValue < 0) result = rDiv(ONE, result);
      return { a: ZERO, b: result };
    }
    default:
      throw new Error("Biểu thức không hỗ trợ");
  }
}

/**
 * Phân tích biểu thức tuyến tính (có thể chứa x).
 * Trả về null nếu biểu thức không thuộc dạng được hỗ trợ.
 */
export function parseLinear(input: string): LinearExpr | null {
  try {
    const tokens = tokenize(input);
    if (tokens.length === 0) return null;
    return toLinear(new Parser(tokens).parse());
  } catch {
    return null;
  }
}

/**
 * Tính giá trị biểu thức số học (không chứa x).
 * Trả về null nếu biểu thức không hợp lệ hoặc có chứa biến.
 */
export function evaluateArithmetic(input: string): Rational | null {
  try {
    const tokens = tokenize(input);
    if (tokens.length === 0) return null;
    const linear = toLinear(new Parser(tokens).parse());
    if (!rEqual(linear.a, ZERO)) return null;
    return linear.b;
  } catch {
    return null;
  }
}

// ===================== Phương trình bậc nhất =====================

/** Phương trình bậc nhất: vế trái = vế phải. */
export interface LinearEquation {
  left: LinearExpr;
  right: LinearExpr;
}

/**
 * Phân tích phương trình "a·x + b = c·x + d".
 * Trả về null nếu không phân tích được.
 */
export function parseLinearEquation(input: string): LinearEquation | null {
  const parts = input.split("=");
  if (parts.length !== 2) return null;
  const left = parseLinear(parts[0]);
  const right = parseLinear(parts[1]);
  if (!left || !right) return null;
  return { left, right };
}

/** Giải phương trình bậc nhất một ẩn. */
export function solveLinearEquation(
  equation: LinearEquation,
): { unique: Rational } | { unique: null; reason: "no_solution" | "infinite" } {
  const a = rSub(equation.left.a, equation.right.a);
  const b = rSub(equation.right.b, equation.left.b);

  if (rEqual(a, ZERO)) {
    return rEqual(b, ZERO)
      ? { unique: null, reason: "infinite" }
      : { unique: null, reason: "no_solution" };
  }
  return { unique: rDiv(b, a) };
}

/** Thay nghiệm x = value vào hai vế của phương trình. */
export function substituteAndCheck(
  equation: LinearEquation,
  value: Rational,
): boolean {
  const evaluate = (side: LinearExpr) => rAdd(rMul(side.a, value), side.b);
  return rEqual(evaluate(equation.left), evaluate(equation.right));
}

/** Hai phương trình tuyến tính có cùng tập nghiệm không. */
export function equationsEquivalent(
  first: LinearEquation,
  second: LinearEquation,
): boolean {
  const s1 = solveLinearEquation(first);
  const s2 = solveLinearEquation(second);
  if (s1.unique === null || s2.unique === null) {
    return (
      s1.unique === null &&
      s2.unique === null &&
      s1.reason === s2.reason
    );
  }
  return rEqual(s1.unique, s2.unique);
}

/** So sánh hai biểu thức tuyến tính (a1x + b1 ≡ a2x + b2 với mọi x). */
export function expressionsEquivalent(
  first: LinearExpr,
  second: LinearExpr,
): boolean {
  return rEqual(first.a, second.a) && rEqual(first.b, second.b);
}
