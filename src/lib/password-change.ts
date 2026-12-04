import { parsePassword, PASSWORD_HINT } from "@/lib/invite";

// Pure rules for "Change password", so they can be tested without Supabase.
export function parsePasswordChange(
  current: FormDataEntryValue | null,
  next: FormDataEntryValue | null,
  again: FormDataEntryValue | null,
): { current: string; next: string } | { error: string } {
  const old = String(current ?? "");
  if (!old) return { error: "Enter your current password." };
  const fresh = parsePassword(next);
  if (!fresh)
    return {
      error: `${PASSWORD_HINT.replace(/\.$/, "")}, and at most 72 bytes.`,
    };
  if (String(again ?? "") !== fresh)
    return { error: "The two new passwords don't match." };
  if (fresh === old)
    return { error: "Choose a password different from the current one." };
  return { current: old, next: fresh };
}
