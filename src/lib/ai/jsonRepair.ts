/**
 * Model thỉnh thoảng gõ \f (1 backslash) trong JSON thay vì \\frac —
 * JSON.parse hiểu \f là form-feed (0x0C), nuốt cả "f" nên latex mất "\f".
 * Form-feed không bao giờ có chủ đích trong dữ liệu app này → khôi phục "\f".
 */
export function repairFormFeeds<T>(value: T): T {
  if (typeof value === "string") {
    return value.replace(/\u000c/g, "\\f") as T;
  }
  if (Array.isArray(value)) {
    return value.map((item) => repairFormFeeds(item)) as T;
  }
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, repairFormFeeds(item)]),
    ) as T;
  }
  return value;
}

export function partialJsonString(text: string, key: string): string {
  const start = text.match(new RegExp(`"${key}"\\s*:\\s*"`));
  if (!start || start.index === undefined) return "";
  let raw = "";
  for (let i = start.index + start[0].length; i < text.length; i++) {
    const ch = text[i];
    if (ch === '"') break;
    if (ch === "\\") {
      const size = text[i + 1] === "u" ? 6 : 2;
      if (i + size > text.length) break;
      raw += text.slice(i, i + size);
      i += size - 1;
      continue;
    }
    raw += ch;
  }
  try {
    return repairFormFeeds(JSON.parse(`"${raw}"`) as string);
  } catch {
    return "";
  }
}
