
export function jsonError(status: number, code: string, message: string) {
  return Response.json({ error: { code, message } }, { status });
}

export function jsonOk(data: unknown, status = 200) {
  return Response.json(data, { status });
}

export function serverTimer() {
  const start = performance.now();
  let last = start;
  const parts: string[] = [];
  return {
    mark(name: string) {
      const now = performance.now();
      parts.push(`${name};dur=${Math.round(now - last)}`);
      last = now;
    },
    header() {
      return [...parts, `total;dur=${Math.round(performance.now() - start)}`].join(", ");
    },
  };
}

export type ServerTimer = ReturnType<typeof serverTimer>;

export function clientKey(request: Request, prefix: string): string {
  const forwarded = request.headers.get("x-forwarded-for");
  const ip = forwarded?.split(",")[0]?.trim() || "unknown";
  return `${prefix}:${ip}`;
}
