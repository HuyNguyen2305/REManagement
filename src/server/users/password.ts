"use server";

import { getCurrentUser } from "@/lib/auth";
import { parsePasswordChange } from "@/lib/password-change";
import { createClient } from "@/lib/supabase/server";

export type PasswordState = { error?: string; ok?: boolean };

// Change your own password. The current one is checked first, so a left-open screen can't be used to take the account over.
// Any signed-in person (the check is on the session, not on a project).
export async function changePassword(
  _prev: PasswordState,
  formData: FormData,
): Promise<PasswordState> {
  const user = await getCurrentUser();
  const parsed = parsePasswordChange(
    formData.get("current"),
    formData.get("next"),
    formData.get("again"),
  );
  if ("error" in parsed) return parsed;

  const supabase = await createClient();
  const { error: wrong } = await supabase.auth.signInWithPassword({
    email: user.email,
    password: parsed.current,
  });
  // Only a real "wrong password" says so; a limit, a network error or an outage must not make someone think theirs is wrong.
  if (wrong?.code === "invalid_credentials")
    return { error: "That isn't your current password." };
  if (wrong) return { error: "Could not check your password. Try again." };
  const { error } = await supabase.auth.updateUser({ password: parsed.next });
  if (error) return { error: "The password could not be changed. Try again." };
  // A session left on another device must not outlive the old password.
  await supabase.auth.signOut({ scope: "others" });
  return { ok: true };
}
