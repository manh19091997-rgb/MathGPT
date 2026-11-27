import { describe, expect, it } from "vitest";

import { rateLimit } from "@/lib/rateLimit";

describe("Chống lạm dụng (rate limiting)", () => {
  it("cho phép trong giới hạn", () => {
    for (let i = 0; i < 5; i += 1) {
      expect(rateLimit("test-allow", 5, 60_000).ok).toBe(true);
    }
  });

  it("chặn khi vượt giới hạn", () => {
    for (let i = 0; i < 3; i += 1) {
      rateLimit("test-block", 3, 60_000);
    }
    const result = rateLimit("test-block", 3, 60_000);
    expect(result.ok).toBe(false);
    expect(result.retryAfterSeconds).toBeGreaterThan(0);
  });

  it("các khóa khác nhau không ảnh hưởng nhau", () => {
    rateLimit("test-key-a", 1, 60_000);
    expect(rateLimit("test-key-a", 1, 60_000).ok).toBe(false);
    expect(rateLimit("test-key-b", 1, 60_000).ok).toBe(true);
  });
});
