import { makeRational, rDiv, rEqual, type Rational } from "./parser.ts";

export type ExpectedCheck = {
  kind: "match" | "wrong" | "swapped";
  line: string;
};

const ASSIGNMENT = /^([a-z])\s*=\s*(-?\d+(?:[.,]\d+)?)(?:\s*\/\s*(\d+))?$/i;
const LEAD_IN = /^(?:vậy|đáp\s+số|đáp\s+án|kết\s+luận|suy\s+ra|=>|⇒)\s*:?\s*/i;
const AMBIGUOUS_THOUSANDS = /^-?[1-9]\d{0,2}\.\d{3}$/;
const SEPARATOR = /\s*(?:;|,(?!\d)|\svà\s)\s*/i;

function decimal(text: string): Rational {
  const [whole, fraction = ""] = text.replace(",", ".").split(".");
  return makeRational(Number(whole + fraction), 10 ** fraction.length);
}

type Given = Rational & { tolerance: number };

function roundingTolerance(text: string): number {
  const fraction = text.split(/[.,]/)[1];
  return fraction ? 0.5 / 10 ** fraction.length : 0;
}

function isRoundingOf(a: Given, b: Given): boolean {
  const tolerance = Math.max(a.tolerance, b.tolerance);
  return !rEqual(a, b) && Math.abs(a.n / a.d - b.n / b.d) <= tolerance;
}

function assignments(line: string): [string, Given][] | null {
  const parts = line
    .replace(/\$/g, "")
    .trim()
    .replace(LEAD_IN, "")
    .replace(/\.$/, "")
    .split(SEPARATOR);
  const pairs: [string, Given][] = [];
  for (const part of parts) {
    const found = part.trim().match(ASSIGNMENT);
    if (!found || found[3] === "0" || AMBIGUOUS_THOUSANDS.test(found[2])) {
      return null;
    }
    const value = decimal(found[2]);
    pairs.push([
      found[1].toLowerCase(),
      {
        ...(found[3] ? rDiv(value, decimal(found[3])) : value),
        tolerance: found[3] ? 0 : roundingTolerance(found[2]),
      },
    ]);
  }
  return pairs;
}

function uniqueValues(
  pairs: [string, Given][],
): Map<string, Given> | null {
  const values = new Map(pairs);
  return values.size === pairs.length && values.size > 0 ? values : null;
}

export function checkExpectedAnswer(
  lines: readonly string[],
  expectedAnswer: string,
): ExpectedCheck | null {
  const expectedPairs: [string, Given][] = [];
  for (const line of expectedAnswer.split("\n").filter((l) => l.trim())) {
    const pairs = assignments(line);
    if (!pairs) return null;
    expectedPairs.push(...pairs);
  }
  const expected = uniqueValues(expectedPairs);
  if (!expected) return null;

  const givenPairs: [string, Given][] = [];
  for (let i = lines.length - 1; i >= 0; i -= 1) {
    const pairs = assignments(lines[i]);
    if (!pairs) break;
    givenPairs.unshift(...pairs);
  }
  const given = uniqueValues(
    givenPairs.filter(([name]) => expected.has(name)),
  );
  if (!given) return null;

  const line = lines[lines.length - 1];
  const entries = [...given];
  if (entries.every(([name, value]) => rEqual(value, expected.get(name)!))) {
    return given.size === expected.size ? { kind: "match", line } : null;
  }
  if (
    entries.some(([name, value]) => isRoundingOf(value, expected.get(name)!))
  ) {
    return null;
  }
  const isPermutation =
    given.size === expected.size &&
    [...expected.values()].every(
      (value) =>
        entries.filter(([, v]) => rEqual(v, value)).length ===
        [...expected.values()].filter((v) => rEqual(v, value)).length,
    );
  return { kind: isPermutation ? "swapped" : "wrong", line };
}
