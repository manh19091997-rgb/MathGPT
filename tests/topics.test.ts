import { describe, expect, it } from "vitest";

import {
  aggregateTopics,
  groupWeakStudents,
  topicsForGrade,
} from "@/lib/topics";

const entry = (
  topic: string,
  finalCorrect: boolean,
  hintCount = 0,
  memberId = "an",
) => ({
  memberId,
  memberName: memberId,
  grade: 9,
  topic,
  finalCorrect,
  hintCount,
});

describe("topics", () => {
  it("mỗi khối có mục Khác, khối lạ không có gì", () => {
    expect(topicsForGrade(6).at(-1)).toBe("Khác");
    expect(topicsForGrade(10)).toEqual([]);
  });

  it("dưới 3 bài không xếp trên dạng đủ dữ liệu, bỏ topic gõ tự do", () => {
    const stats = aggregateTopics([
      entry("Căn bậc hai, căn bậc ba", false),
      entry("Hệ phương trình bậc nhất hai ẩn", false, 2),
      entry("Hệ phương trình bậc nhất hai ẩn", true, 1),
      entry("Hệ phương trình bậc nhất hai ẩn", true),
      entry("gõ tự do", false),
    ]);

    expect(stats.map((s) => [s.topic, s.enoughData, s.wrongCount])).toEqual([
      ["Hệ phương trình bậc nhất hai ẩn", true, 1],
      ["Căn bậc hai, căn bậc ba", false, 1],
    ]);
    expect(stats[0].averageHints).toBe(1);
  });

  it("biết dạng nào ai yếu và ai yếu dạng nào", () => {
    const stats = aggregateTopics([
      entry("Căn bậc hai, căn bậc ba", false, 0, "an"),
      entry("Căn bậc hai, căn bậc ba", true, 0, "binh"),
      entry("Hệ phương trình bậc nhất hai ẩn", false, 0, "an"),
    ]);

    expect(
      stats.flatMap((s) => s.weakStudents.map((w) => w.memberId)),
    ).toEqual(["an", "an"]);
    const weak = groupWeakStudents(stats);
    expect(weak.map((w) => [w.memberId, w.topics.length])).toEqual([["an", 2]]);
  });
});
