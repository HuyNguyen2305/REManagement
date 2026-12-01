import { createHash, randomBytes } from "node:crypto";

export const INVITE_DAYS = 7;

export function parseEmail(value: FormDataEntryValue | null) {
  const email = String(value ?? "")
    .trim()
    .toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null;
}

// Supabase hashes with bcrypt, which ignores everything past 72 bytes.
export function parsePassword(value: FormDataEntryValue | null) {
  const password = String(value ?? "");
  return password.length >= 8 && Buffer.byteLength(password) <= 72
    ? password
    : null;
}

export const PASSWORD_HINT = "Use 8 or more characters.";

export const newToken = () => randomBytes(32).toString("base64url");

// Only the hash is stored, so a database leak doesn't leak working invite links.
export const hashToken = (token: string) =>
  createHash("sha256").update(token).digest("hex");

export const inviteExpiry = (now = new Date()) =>
  new Date(now.getTime() + INVITE_DAYS * 86_400_000);

export function inviteProblem(
  invite: { acceptedAt: Date | null; expiresAt: Date },
  now = new Date(),
) {
  if (invite.acceptedAt) return "used" as const;
  if (invite.expiresAt <= now) return "expired" as const;
  return null;
}

export const INVITE_PROBLEMS = {
  used: "This invite was already used.",
  expired: "This invite has expired. Ask for a new one.",
  invalid: "This invite link isn't valid.",
};
