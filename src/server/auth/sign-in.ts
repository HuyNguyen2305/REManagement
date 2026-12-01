"use server";

import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { users } from "@/db/schema";
import { parseEmail } from "@/lib/invite";
import { createClient } from "@/lib/supabase/server";

export type SignInState = { error?: string };

export async function signIn(
  _prev: SignInState,
  formData: FormData,
): Promise<SignInState> {
  const email = parseEmail(formData.get("email"));
  const password = String(formData.get("password") ?? "");
  if (!email || !password) return { error: "Enter your email and password." };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });
  // One answer for a wrong password and an unknown email, so the form can't be used to find accounts.
  if (error || !data.user) return { error: "Wrong email or password." };

  const row = await db.query.users.findFirst({
    where: eq(users.id, data.user.id),
  });
  if (row?.deactivatedAt) {
    await supabase.auth.signOut();
    redirect("/sign-in?error=deactivated");
  }
  redirect("/");
}
