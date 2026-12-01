import { norm, numsIn } from "@/lib/ai/leak";

export interface WrongResultContext {
  expectedAnswer: string;
  referenceSolution: string;
  questionContent: string;
}

export function wrongResult(
  said: string,
  ctx: WrongResultContext,
): string[] {
  if (!numsIn(ctx.expectedAnswer).length) return [];
  const valid = new Set(
    numsIn(
      JSON.stringify([
        ctx.expectedAnswer,
        ctx.referenceSolution,
        ctx.questionContent,
      ]),
    ),
  );

  const res: string[] = [];
  for (const line of said.split(/\n+|;|,(?!\d)|\s+và\s+/)) {
    if (!line.includes("=") && !/^[\s\d.]*$/.test(line)) continue;
    const tail = line.includes("=")
      ? line.slice(line.lastIndexOf("=") + 1)
      : line;
    for (const m of norm(tail).matchAll(
      /(?<![\w.])(\d+(?:\.\d+)?)(?![\w])/g,
    )) {
      res.push(m[1]);
    }
  }
  return res.length && res.every((n) => !valid.has(n))
    ? [...new Set(res)]
    : [];
}
