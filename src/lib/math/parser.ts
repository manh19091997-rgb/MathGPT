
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

export function rToString(r: Rational): string {
  return r.d === 1 ? String(r.n) : `${r.n}/${r.d}`;
}

export function rToNumber(r: Rational): number {
  return r.n / r.d;
}


type TokenType = "num" | "var" | "op" | "lp" | "rp" | "eq";

interface Token {
  type: TokenType;
  value: string;
}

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

    if ((ch >= "a" && ch <= "z") || (ch >= "A" && ch <= "Z")) {
      tokens.push({ type: "var", value: ch.toLowerCase() });
      i += 1;
      continue;
    }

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


export interface LinearExpr {
  a: Rational;
  b: Rational;
}

const ZERO = makeRational(0);
const ONE = makeRational(1);

type Node =
  | { kind: "const"; value: Rational }
  | { kind: "var"; name: string }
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
      return { kind: "var", name: token.value };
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

function toLinear(node: Node): LinearExpr {
  switch (node.kind) {
    case "const":
      return { a: ZERO, b: node.value };
    case "var":
      if (node.name !== "x") throw new Error("Chỉ hỗ trợ biến x");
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

export function parseLinear(input: string): LinearExpr | null {
  try {
    const tokens = tokenize(input);
    if (tokens.length === 0) return null;
    return toLinear(new Parser(tokens).parse());
  } catch {
    return null;
  }
}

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


export interface LinearEquation {
  left: LinearExpr;
  right: LinearExpr;
}

export function parseLinearEquation(input: string): LinearEquation | null {
  const parts = input.split("=");
  if (parts.length !== 2) return null;
  const left = parseLinear(parts[0]);
  const right = parseLinear(parts[1]);
  if (!left || !right) return null;
  return { left, right };
}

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

export function substituteAndCheck(
  equation: LinearEquation,
  value: Rational,
): boolean {
  const evaluate = (side: LinearExpr) => rAdd(rMul(side.a, value), side.b);
  return rEqual(evaluate(equation.left), evaluate(equation.right));
}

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

export function expressionsEquivalent(
  first: LinearExpr,
  second: LinearExpr,
): boolean {
  return rEqual(first.a, second.a) && rEqual(first.b, second.b);
}


export interface Lin {
  c: Record<string, Rational>;
  k: Rational;
}

const MINUS_ONE = makeRational(-1);

function linScale(a: Lin, s: Rational): Lin {
  const c: Record<string, Rational> = {};
  for (const [name, v] of Object.entries(a.c)) c[name] = rMul(v, s);
  return { c, k: rMul(a.k, s) };
}

function linAdd(a: Lin, b: Lin): Lin {
  const c = { ...a.c };
  for (const [name, v] of Object.entries(b.c)) {
    c[name] = rAdd(c[name] ?? ZERO, v);
  }
  return { c, k: rAdd(a.k, b.k) };
}

function linSub(a: Lin, b: Lin): Lin {
  return linAdd(a, linScale(b, MINUS_ONE));
}

function linFromNode(node: Node): Lin {
  switch (node.kind) {
    case "const":
      return { c: {}, k: node.value };
    case "var":
      return { c: { [node.name]: ONE }, k: ZERO };
    case "neg":
      return linScale(linFromNode(node.node), MINUS_ONE);
    case "add":
      return linAdd(linFromNode(node.left), linFromNode(node.right));
    case "sub":
      return linSub(linFromNode(node.left), linFromNode(node.right));
    case "mul": {
      const l = linFromNode(node.left);
      const r = linFromNode(node.right);
      const lConst = Object.keys(l.c).length === 0;
      const rConst = Object.keys(r.c).length === 0;
      if (lConst) return linScale(r, l.k);
      if (rConst) return linScale(l, r.k);
      throw new Error("Chỉ hỗ trợ nhân hằng số với biểu thức tuyến tính");
    }
    case "div": {
      const l = linFromNode(node.left);
      const r = linFromNode(node.right);
      if (Object.keys(r.c).length !== 0) {
        throw new Error("Chỉ hỗ trợ chia cho hằng số");
      }
      return linScale(l, rDiv(ONE, r.k));
    }
    case "pow": {
      const base = linFromNode(node.base);
      const exp = linFromNode(node.exp);
      if (Object.keys(base.c).length !== 0 || Object.keys(exp.c).length !== 0) {
        throw new Error("Chưa hỗ trợ lũy thừa của biến");
      }
      const expValue = exp.k.n / exp.k.d;
      if (!Number.isInteger(expValue)) {
        throw new Error("Chỉ hỗ trợ lũy thừa số nguyên");
      }
      let result = ONE;
      for (let i = 0; i < Math.abs(expValue); i += 1) {
        result = rMul(result, base.k);
      }
      if (expValue < 0) result = rDiv(ONE, result);
      return { c: {}, k: result };
    }
    default:
      throw new Error("Biểu thức không hỗ trợ");
  }
}

export function parseLin(input: string): Lin | null {
  try {
    const tokens = tokenize(input);
    if (tokens.length === 0) return null;
    return linFromNode(new Parser(tokens).parse());
  } catch {
    return null;
  }
}

export function parseEquationLin(input: string): Lin | null {
  const parts = input.split("=");
  if (parts.length !== 2) return null;
  const left = parseLin(parts[0]);
  const right = parseLin(parts[1]);
  if (!left || !right) return null;
  return linSub(left, right);
}

export function linExpressionsEquivalent(a: Lin, b: Lin): boolean {
  const names = new Set([...Object.keys(a.c), ...Object.keys(b.c)]);
  for (const name of names) {
    if (!rEqual(a.c[name] ?? ZERO, b.c[name] ?? ZERO)) return false;
  }
  return rEqual(a.k, b.k);
}

export function linEquationsEquivalent(a: Lin, b: Lin): boolean {
  const names = [
    ...new Set([...Object.keys(a.c), ...Object.keys(b.c)]),
  ];
  const av = names.map((n) => a.c[n] ?? ZERO);
  const bv = names.map((n) => b.c[n] ?? ZERO);
  av.push(a.k);
  bv.push(b.k);
  const aZero = av.every((v) => rEqual(v, ZERO));
  const bZero = bv.every((v) => rEqual(v, ZERO));
  if (aZero || bZero) return aZero && bZero;
  const i = bv.findIndex((v) => !rEqual(v, ZERO));
  const lambda = rDiv(av[i], bv[i]);
  if (rEqual(lambda, ZERO)) return false;
  return av.every((v, j) => rEqual(v, rMul(lambda, bv[j])));
}

export type SystemSolution =
  | { sol: Record<string, Rational> }
  | { sol: null; reason: "no_solution" | "infinite" | "unsupported" };

function rankRows(rows: Rational[][]): number {
  const nonzero = rows.filter((row) =>
    row.every((v) => rEqual(v, ZERO)) === false,
  );
  if (nonzero.length < 2) return nonzero.length;
  const [a, b] = nonzero;
  let proportional = true;
  for (let i = 0; i < a.length && proportional; i += 1) {
    for (let j = 0; j < a.length; j += 1) {
      if (!rEqual(rMul(a[i], b[j]), rMul(a[j], b[i]))) {
        proportional = false;
        break;
      }
    }
  }
  return proportional ? 1 : 2;
}

export function solveLinearSystem(eqs: Lin[]): SystemSolution {
  if (eqs.length !== 2) return { sol: null, reason: "unsupported" };
  const names = [...new Set(eqs.flatMap((e) => Object.keys(e.c)))];
  if (names.length !== 2) return { sol: null, reason: "unsupported" };
  const [n1, n2] = names;
  const a1 = eqs[0].c[n1] ?? ZERO;
  const b1 = eqs[0].c[n2] ?? ZERO;
  const a2 = eqs[1].c[n1] ?? ZERO;
  const b2 = eqs[1].c[n2] ?? ZERO;
  const r1 = linScale(eqs[0], MINUS_ONE).k;
  const r2 = linScale(eqs[1], MINUS_ONE).k;
  const det = rSub(rMul(a1, b2), rMul(a2, b1));
  if (!rEqual(det, ZERO)) {
    const x = rDiv(rSub(rMul(r1, b2), rMul(r2, b1)), det);
    const y = rDiv(rSub(rMul(a1, r2), rMul(a2, r1)), det);
    return { sol: { [n1]: x, [n2]: y } };
  }
  const rankA = rankRows([
    [a1, b1],
    [a2, b2],
  ]);
  const rankAug = rankRows([
    [a1, b1, r1],
    [a2, b2, r2],
  ]);
  return rankA === rankAug
    ? { sol: null, reason: "infinite" }
    : { sol: null, reason: "no_solution" };
}


function collapseSigns(t: string): string {
  const m = /^([-+]+)(.*)$/.exec(t.trim());
  if (!m) return t.trim();
  const neg = (m[1].match(/-/g) ?? []).length % 2 === 1;
  return neg ? `-${m[2]}` : m[2];
}

function signedToRational(t: string): Rational | null {
  return toRational(collapseSigns(t)) ?? evaluateArithmetic(t);
}

function toRational(t: string): Rational | null {
  const s = t.replace(/\s/g, "");
  const frac = s.match(/^(-?\d+(?:\.\d+)?)\/(\d+(?:\.\d+)?)$/);
  if (frac) {
    const num = toRational(frac[1]);
    const den = Number(frac[2]);
    if (!num || !den) return null;
    return rDiv(num, makeRational(den));
  }
  const comma = s.match(/^(-?\d+),(\d+)$/);
  if (comma) {
    const neg = comma[1].startsWith("-");
    const den = 10 ** comma[2].length;
    const num = Math.abs(Number(comma[1])) * den + Number(comma[2]);
    return makeRational(neg ? -num : num, den);
  }
  const dot = s.match(/^(-?\d+)\.(\d+)$/);
  if (dot) {
    const neg = dot[1].startsWith("-");
    const den = 10 ** dot[2].length;
    const num = Math.abs(Number(dot[1])) * den + Number(dot[2]);
    return makeRational(neg ? -num : num, den);
  }
  if (/^-?\d+$/.test(s)) return makeRational(Number(s));
  return null;
}

export function parseAnswerValues(
  text: string,
  keys?: string[],
): { values: Record<string, Rational>; ambiguous: boolean } | null {
  const values: Record<string, Rational> = {};
  const chainRe = /((?<![0-9A-Za-z])[a-zA-Z]\w*\s*=)[^=,;\n]+=/g;
  for (let prev = ""; prev !== text; ) {
    prev = text;
    text = text.replace(chainRe, "$1");
  }
  const namedRe =
    /(?<![0-9A-Za-z])([a-zA-Z]\w*)\s*(?:=|bằng|:)\s*([-+]*\s*(?:\d+(?:[.,]\d+)?|\(\s*[-+]*\d+(?:[.,]\d+)?\s*\))(?:\s*\/\s*\d+)?)(?!\d|[.,]\d|\s*\/\s*\d|\s*(?:[-+*/×÷:^]|\\cdot|\\times)\s*[\w(\\])/g;
  const rest: string[] = [];
  let last = 0;
  let namedCount = 0;
  let m: RegExpExecArray | null;
  while ((m = namedRe.exec(text)) !== null) {
    const key = m[1].toLowerCase();
    const value = signedToRational(m[2]);
    if (value && /^[a-z]$/.test(key)) {
      values[key] = value;
      namedCount += 1;
    }
    rest.push(text.slice(last, m.index));
    last = m.index + m[0].length;
  }
  rest.push(text.slice(last));

  const namedComplete =
    namedCount > 0 &&
    (!keys || keys.every((k) => k in values));
  if (namedComplete) return { values, ambiguous: false };
  if (!keys || keys.length === 0) {
    return namedCount > 0 ? { values, ambiguous: false } : null;
  }

  const remainder = rest
    .join(" ")
    .replace(/\b(?:tổ|nhóm|ý|câu|lần)\s*\d+\b/gi, " ");
  const restKeys = keys.filter((k) => !(k in values));
  const nums: Rational[] = [];
  for (const nm of remainder.matchAll(
    /[-+]*\d+(?:[.,]\d+)?(?:\s*\/\s*\d+)?/g,
  )) {
    const v = signedToRational(nm[0]);
    if (v) nums.push(v);
  }
  if (nums.length !== restKeys.length) {
    return { values, ambiguous: true };
  }
  restKeys.forEach((k, i) => {
    values[k] = nums[i];
  });
  return { values, ambiguous: namedCount === 0 && keys.length > 1 };
}


export interface Conditions {
  integer?: boolean;
  positive?: boolean;
  min?: number;
  max?: number;
}

export function meetsConditions(
  value: Rational | number,
  c: Conditions,
): boolean {
  const rat = typeof value === "number" ? null : value;
  const n = rat ? rat.n / rat.d : (value as number);
  const isInt = rat ? rat.d === 1 : Number.isInteger(value as number);
  if (!Number.isFinite(n)) return false;
  if (c.integer && !isInt) return false;
  if (c.positive && !(n > 0)) return false;
  if (c.min !== undefined && n < c.min) return false;
  if (c.max !== undefined && n > c.max) return false;
  return true;
}
