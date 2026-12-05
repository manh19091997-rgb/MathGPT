import { describe, expect, it } from "vitest";

import {
  evalSystem,
  filterErrors,
  resolveEvalError,
  resolveFinalCorrect,
} from "@/lib/ai/evalRules";

/**
 * Chấm thang 10 (không chấm theo tiêu chí): errors không được bịa ngoài danh
 * sách, final_correct phải qua verify (thắng nhận định AI).
 */

describe("filterErrors — chỉ giữ lỗi có trong common_mistakes", () => {
  it("giữ lỗi nằm trong danh sách, bỏ lỗi bịa", () => {
    const common = "- Sai nhân phân phối\n- Quên điều kiện nghiệm";
    expect(
      filterErrors(["Sai nhân phân phối", "Lỗi do trời mưa"], common),
    ).toEqual(["Sai nhân phân phối"]);
  });

  it("so khớp không phân biệt hoa thường, cắt khoảng trắng", () => {
    expect(
      filterErrors(["  sai dấu chuyển vế  "], "Học sinh hay sai dấu chuyển vế"),
    ).toEqual(["sai dấu chuyển vế"]);
  });

  it("danh sách rỗng → không giữ lỗi nào", () => {
    expect(filterErrors(["bất kỳ lỗi gì"], "")).toEqual([]);
  });

  it("bỏ lỗi rỗng và trùng", () => {
    expect(
      filterErrors(["", "  ", "Sai dấu", "Sai dấu", "sai dấu"], "Sai dấu"),
    ).toEqual(["Sai dấu"]);
  });
});

describe("resolveFinalCorrect — verify thắng AI", () => {
  it("verify thấy definiteError → false dù AI nói đúng", () => {
    expect(
      resolveFinalCorrect(true, [{ status: "unverified", definiteError: true }]),
    ).toBe(false);
  });

  it("mọi câu verify verified → true dù AI nói sai", () => {
    expect(
      resolveFinalCorrect(false, [
        { status: "verified", definiteError: false },
        { status: "verified", definiteError: false },
      ]),
    ).toBe(true);
  });

  it("kh đủ cơ sở → giữ nhận định của AI", () => {
    expect(
      resolveFinalCorrect(true, [{ status: "unverified", definiteError: false }]),
    ).toBe(true);
    expect(
      resolveFinalCorrect(false, [{ status: "partial", definiteError: false }]),
    ).toBe(false);
  });

  it("không có verify nào → giữ nhận định AI", () => {
    expect(resolveFinalCorrect(true, [])).toBe(true);
  });
});

describe("evalSystem — prompt chấm thang 10", () => {
  it("dừng chấm ở chỗ sai, phần sau xây trên kết quả sai không tính", () => {
    const p = evalSystem({ content: "Đề", expectedAnswer: "5", commonMistakes: "" });
    expect(p).toContain("thang điểm 0–10");
    expect(p).toContain("chấm đến đúng chỗ đó");
    expect(p).toContain("final_correct = false");
    expect(p).toContain('{"score":n,"final_correct":bool,"errors":[string],"error_kind":string|null,"error_location":string|null}');
    expect(p).not.toContain("Rubric");
  });

  it("giữ rule nhiều cách làm đều đúng", () => {
    const p = evalSystem({ content: "Đề", expectedAnswer: "5", commonMistakes: "" });
    expect(p).toContain("cách khác mà đúng");
  });

  it("kèm lời giải mẫu đúng chuẩn khi có", () => {
    const p = evalSystem({
      content: "Đề",
      expectedAnswer: "x = 15; y = 5",
      commonMistakes: "",
      referenceSolution: "1. Đổi đơn vị và đặt ẩn\n2. Lập hệ phương trình",
      gradingGuide: "Chấm theo từng bước",
    });
    expect(p).toContain("Lời giải mẫu đúng chuẩn");
    expect(p).toContain("1. Đổi đơn vị và đặt ẩn");
    expect(p).toContain("Hướng dẫn chấm của giáo viên: Chấm theo từng bước");
  });

  it("không có lời giải mẫu → ghi (chưa có)", () => {
    const p = evalSystem({ content: "Đề", expectedAnswer: "5", commonMistakes: "" });
    expect(p).toContain("Lời giải mẫu đúng chuẩn của giáo viên (căn cứ chấm tiến trình từng bước; học sinh làm cách khác vẫn đúng nếu đầy đủ): (chưa có)");
  });
});

describe("resolveEvalError", () => {
  const base = {
    kind: "ALGEBRA_ERROR",
    location: " 3x = 25 ",
    finalCorrect: false,
    score: 3,
    answer: "3x = 25\nx = 8",
  };

  it("bài đúng điểm tối đa thì không có lỗi", () => {
    expect(
      resolveEvalError({ ...base, finalCorrect: true, score: 10 }),
    ).toEqual({ errorKind: null, errorLocation: null });
  });

  it("chỉ giữ dòng sai có thật trong bài làm", () => {
    expect(resolveEvalError(base).errorLocation).toBe("3x = 25");
    expect(
      resolveEvalError({ ...base, location: "3x = 99" }).errorLocation,
    ).toBeNull();
  });

  it("INCOMPLETE giữ loại lỗi, bỏ dòng sai", () => {
    expect(resolveEvalError({ ...base, kind: "INCOMPLETE" })).toEqual({
      errorKind: "INCOMPLETE",
      errorLocation: null,
    });
  });
});
