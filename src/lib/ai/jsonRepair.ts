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
