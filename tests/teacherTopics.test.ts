import { beforeEach, describe, expect, it, vi } from "vitest";

import { topicNameSchema } from "@/lib/validation/schemas";

interface Result {
  single?: unknown;
  list?: unknown;
}

const state = vi.hoisted(() => ({
  results: {} as Record<string, Result>,
  calls: [] as string[],
}));

vi.mock("@/lib/supabase/server", () => ({
  createServiceClient: () => ({
    from(table: string) {
      const builder: Record<string, unknown> = {};
      for (const method of [
        "select",
        "eq",
        "in",
        "order",
        "insert",
        "upsert",
        "update",
        "delete",
      ]) {
        builder[method] = () => {
          state.calls.push(`${table}.${method}`);
          return builder;
        };
      }
      builder.maybeSingle = async () => ({
        data: state.results[table]?.single ?? null,
      });
      builder.then = (resolve: (value: unknown) => void) =>
        resolve({ data: state.results[table]?.list ?? [], error: null, count: 1 });
      return builder;
    },
    rpc: async (name: string) => {
      state.calls.push(`rpc.${name}`);
      return { data: true, error: null };
    },
  }),
}));

import {
  isTopicAllowedForClass,
  listTopicsForTeacher,
  renameTopicForTeacher,
} from "@/lib/db/topics";

beforeEach(() => {
  state.results = {};
  state.calls = [];
});

describe("topicNameSchema", () => {
  it("cắt khoảng trắng thừa và chặn tên Khác không phân biệt hoa thường", () => {
    expect(topicNameSchema.parse("  Tam   giác ")).toBe("Tam giác");
    expect(topicNameSchema.safeParse("khác").success).toBe(false);
    expect(topicNameSchema.safeParse("   ").success).toBe(false);
    expect(topicNameSchema.safeParse("a".repeat(101)).success).toBe(false);
  });
});

describe("isTopicAllowedForClass", () => {
  it("cho phép rỗng, Khác và dạng giữ nguyên mà không cần tra DB", async () => {
    expect(await isTopicAllowedForClass("t", "c", "")).toBe(true);
    expect(await isTopicAllowedForClass("t", "c", "Khác")).toBe(true);
    expect(await isTopicAllowedForClass("t", "c", "Cũ", "Cũ")).toBe(true);
    expect(state.calls).toEqual([]);
  });

  it("từ chối khi lớp không thuộc giáo viên", async () => {
    expect(await isTopicAllowedForClass("t", "c", "Lạ")).toBe(false);
  });

  it("chấp nhận dạng có trong danh sách của khối lớp", async () => {
    state.results.classes = { single: { grade: 9 } };
    expect(await isTopicAllowedForClass("t", "c", "Có")).toBe(true);
  });
});

describe("seed dạng bài mặc định", () => {
  it("chỉ seed khi chưa đánh dấu đã seed", async () => {
    state.results.teacher_profiles = { single: { topics_seeded: false } };
    await listTopicsForTeacher("t", 9);
    expect(state.calls).toContain("teacher_topics.upsert");
    expect(state.calls).toContain("teacher_profiles.update");

    state.calls = [];
    state.results.teacher_profiles = { single: { topics_seeded: true } };
    await listTopicsForTeacher("t", 9);
    expect(state.calls).not.toContain("teacher_topics.upsert");
  });
});

describe("đổi tên dạng bài", () => {
  it("đi qua một hàm SQL duy nhất để bảng dạng bài và bài tập cùng đổi", async () => {
    expect(await renameTopicForTeacher("t", "id", "Mới")).toEqual({ ok: true });
    expect(state.calls).toEqual(["rpc.rename_teacher_topic"]);
  });
});
