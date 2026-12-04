import { beforeEach, expect, test, vi } from "vitest";
import { parsePasswordChange } from "@/lib/password-change";

const mocks = vi.hoisted(() => ({
  signIn: vi.fn(),
  update: vi.fn(),
  signOut: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({
  getCurrentUser: async () => ({ id: "u1", email: "an@example.test" }),
}));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: {
      signInWithPassword: mocks.signIn,
      updateUser: mocks.update,
      signOut: mocks.signOut,
    },
  }),
}));
const { changePassword } = await import("@/server/users/password");

const form = (current: string, next: string, again = next) => {
  const f = new FormData();
  f.set("current", current);
  f.set("next", next);
  f.set("again", again);
  return f;
};

beforeEach(() => {
  mocks.signIn.mockReset().mockResolvedValue({ error: null });
  mocks.update.mockReset().mockResolvedValue({ error: null });
  mocks.signOut.mockReset().mockResolvedValue({ error: null });
});

test("the rules: current needed, 8 to 72 bytes, both new ones equal, not the same as the old", () => {
  expect(
    parsePasswordChange("old-pass-1", "new-pass-22", "new-pass-22"),
  ).toEqual({ current: "old-pass-1", next: "new-pass-22" });
  for (const bad of [
    parsePasswordChange("", "new-pass-22", "new-pass-22"),
    parsePasswordChange("old", "short", "short"),
    parsePasswordChange("old", "x".repeat(73), "x".repeat(73)),
    parsePasswordChange("old", "new-pass-22", "new-pass-23"),
    parsePasswordChange("same-pass-1", "same-pass-1", "same-pass-1"),
    parsePasswordChange(null, null, null),
  ])
    expect(bad).toHaveProperty("error");
  // Vietnamese letters take 2-3 bytes each: 30 of them are over the 72-byte limit
  expect(
    parsePasswordChange("old", "ế".repeat(30), "ế".repeat(30)),
  ).toHaveProperty("error");
});

test("a wrong current password changes nothing", async () => {
  mocks.signIn.mockResolvedValue({
    error: { message: "bad", code: "invalid_credentials" },
  });
  expect(await changePassword({}, form("wrong", "new-pass-22"))).toEqual({
    error: "That isn't your current password.",
  });
  expect(mocks.update).not.toHaveBeenCalled();
});

test("bad input never reaches Supabase", async () => {
  expect(await changePassword({}, form("old-pass-1", "short"))).toHaveProperty(
    "error",
  );
  expect(mocks.signIn).not.toHaveBeenCalled();
  expect(mocks.update).not.toHaveBeenCalled();
});

test("the right current password sets the new one, for this account's email", async () => {
  expect(await changePassword({}, form("old-pass-1", "new-pass-22"))).toEqual({
    ok: true,
  });
  expect(mocks.signIn).toHaveBeenCalledWith({
    email: "an@example.test",
    password: "old-pass-1",
  });
  expect(mocks.update).toHaveBeenCalledWith({ password: "new-pass-22" });
});

test("a failed update is reported", async () => {
  mocks.update.mockResolvedValue({ error: { message: "x" } });
  expect(await changePassword({}, form("old-pass-1", "new-pass-22"))).toEqual({
    error: "The password could not be changed. Try again.",
  });
});

test("another kind of sign-in failure (a limit, an outage) is not called a wrong password", async () => {
  mocks.signIn.mockResolvedValue({
    error: { message: "slow down", code: "over_request_rate_limit" },
  });
  expect(await changePassword({}, form("old-pass-1", "new-pass-22"))).toEqual({
    error: "Could not check your password. Try again.",
  });
  expect(mocks.update).not.toHaveBeenCalled();
});

test("after a change, other sessions are signed out", async () => {
  await changePassword({}, form("old-pass-1", "new-pass-22"));
  expect(mocks.signOut).toHaveBeenCalledWith({ scope: "others" });
});
