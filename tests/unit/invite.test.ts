import { expect, test } from "vitest";
import {
  hashToken,
  INVITE_DAYS,
  inviteExpiry,
  inviteProblem,
  newToken,
  parseEmail,
  parsePassword,
} from "@/lib/invite";

const now = new Date("2026-12-01T00:00:00Z");
const future = new Date("2026-12-02T00:00:00Z");
const past = new Date("2026-11-30T00:00:00Z");

test("a fresh invite is usable", () => {
  expect(
    inviteProblem({ acceptedAt: null, expiresAt: future }, now),
  ).toBeNull();
});

test("a used invite is refused, even if not expired", () => {
  expect(inviteProblem({ acceptedAt: past, expiresAt: future }, now)).toBe(
    "used",
  );
});

test("an expired invite is refused, including at the exact expiry", () => {
  expect(inviteProblem({ acceptedAt: null, expiresAt: past }, now)).toBe(
    "expired",
  );
  expect(inviteProblem({ acceptedAt: null, expiresAt: now }, now)).toBe(
    "expired",
  );
});

test("invites last INVITE_DAYS", () => {
  expect(inviteExpiry(now).getTime() - now.getTime()).toBe(
    INVITE_DAYS * 86_400_000,
  );
});

test("tokens are unique and hash to a stable 64-char hex", () => {
  expect(newToken()).not.toBe(newToken());
  expect(hashToken("abc")).toBe(hashToken("abc"));
  expect(hashToken("abc")).toMatch(/^[0-9a-f]{64}$/);
  expect(hashToken("abc")).not.toBe(hashToken("abd"));
});

test("emails are trimmed and lower-cased; junk is rejected", () => {
  expect(parseEmail("  Me@Example.COM ")).toBe("me@example.com");
  expect(parseEmail("nope")).toBeNull();
  expect(parseEmail(null)).toBeNull();
});

test("parsePassword needs 8 characters and at most 72 bytes", () => {
  expect(parsePassword("1234567")).toBeNull();
  expect(parsePassword("12345678")).toBe("12345678");
  expect(parsePassword("a".repeat(73))).toBeNull();
  expect(parsePassword("ệ".repeat(25))).toBeNull(); // 75 bytes
  expect(parsePassword(null)).toBeNull();
});
