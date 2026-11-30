import { beforeEach, expect, test, vi } from "vitest";
import { toolName } from "@/lib/tools";
import { parseToolName } from "@/server/projects/validate";

const P = "11111111-1111-4111-8111-111111111111";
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
        where: async () => {
          mocks.updates++;
        },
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

test("a custom name wins, else the default", () => {
  expect(toolName({ toolNames: { files: "Bản vẽ" } }, "files")).toBe("Bản vẽ");
  expect(toolName({ toolNames: {} }, "files")).toBe("Files");
});

test("tool names: trimmed, 1 to 40 characters", () => {
  expect(parseToolName("  Bản   vẽ ")).toEqual({ name: "Bản vẽ" });
  expect(parseToolName("   ")).toHaveProperty("error");
  expect(parseToolName("a".repeat(41))).toHaveProperty("error");
  expect(parseToolName("a".repeat(40))).toEqual({ name: "a".repeat(40) });
});

test("renameTool: non-member and unknown tool change nothing, a member saves", async () => {
  mocks.member = false;
  await expect(renameTool(P, "files", {}, form("x"))).rejects.toThrow(
    "NOT_FOUND",
  );
  mocks.member = true;
  expect(await renameTool(P, "nope", {}, form("x"))).toHaveProperty("error");
  expect(await renameTool(P, "files", {}, form(" "))).toHaveProperty("error");
  expect(mocks.updates).toBe(0);
  expect(await renameTool(P, "files", {}, form("Drawings"))).toEqual({
    ok: true,
  });
  expect(mocks.updates).toBe(1);
});
