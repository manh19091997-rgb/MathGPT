import { describe, expect, it } from "vitest";

import { wrongResult } from "@/lib/ai/wrongResult";

const ctx = {
  expectedAnswer: "Diện tích là 40",
  referenceSolution: "Bước 1: nhân 5 với 8 được 40",
  questionContent: "Hình chữ nhật có chiều dài 5, chiều rộng 8. Tính diện tích.",
};

describe("wrongResult — số kết quả không khớp bài", () => {
  it("kết quả lạ hoàn toàn → báo", () => {
    expect(wrongResult("Diện tích = 97", ctx)).toEqual(["97"]);
  });

  it("số của đáp án / của đề → không báo", () => {
    expect(wrongResult("Diện tích = 40", ctx)).toEqual([]);
    expect(wrongResult("x = 8", ctx)).toEqual([]);
  });

  it("một số khớp, một số lạ → không báo (không chắc)", () => {
    expect(wrongResult("chu vi = 26, diện tích = 40", ctx)).toEqual([]);
  });

  it("dòng chữ không có = và không toàn số → không xét", () => {
    expect(wrongResult("Bước 2: em tính tiếp", ctx)).toEqual([]);
  });

  it("đề không có đáp án số → không báo", () => {
    expect(
      wrongResult("Kết luận: đúng", {
        ...ctx,
        expectedAnswer: "vô nghiệm",
        referenceSolution: "",
      }),
    ).toEqual([]);
  });

  it("nhiều số lạ → báo hết, bỏ trùng", () => {
    expect(wrongResult("chu vi = 97, diện tích = 13", ctx)).toEqual([
      "97",
      "13",
    ]);
  });
});
