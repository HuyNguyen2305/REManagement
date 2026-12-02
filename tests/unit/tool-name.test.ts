import { beforeEach, expect, test, vi } from "vitest";
import { parseToolName } from "@/server/projects/validate";

const P = "11111111-1111-4111-8111-111111111111";
const T = "44444444-4444-4444-8444-444444444444";
const mocks = vi.hoisted(() => ({ member: true, updates: 0 }));

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("@/server/access", () => ({
  requireMember: async () => {
    if (!mocks.member) throw new Error("NOT_FOUND");
  },
}));
vi.mock("@/db", () => ({
  db: {
    update: () => ({
      set: () => ({
        where: () => ({
          returning: async () => {
            mocks.updates++;
            return [{ id: T }];
          },
        }),
      }),
    }),
  },
}));

const { renameTool } = await import("@/server/projects/tools");
const form = (name: string) => {
  const f = new FormData();
  f.set("name", name);
  return f;
};

beforeEach(() => {
  mocks.member = true;
  mocks.updates = 0;
});

test("tool names: trimmed, 1 to 40 characters", () => {
  expect(parseToolName("  Bản   vẽ ")).toEqual({ name: "Bản vẽ" });
  expect(parseToolName("   ")).toHaveProperty("error");
  expect(parseToolName("a".repeat(41))).toHaveProperty("error");
  expect(parseToolName("a".repeat(40))).toEqual({ name: "a".repeat(40) });
});

test("renameTool: non-member and a bad tool id change nothing, a member saves", async () => {
  mocks.member = false;
  await expect(renameTool(P, T, {}, form("x"))).rejects.toThrow("NOT_FOUND");
  mocks.member = true;
  expect(await renameTool(P, "nope", {}, form("x"))).toHaveProperty("error");
  expect(await renameTool(P, T, {}, form(" "))).toHaveProperty("error");
  expect(mocks.updates).toBe(0);
  expect(await renameTool(P, T, {}, form("Drawings"))).toEqual({
    ok: true,
  });
  expect(mocks.updates).toBe(1);
});
