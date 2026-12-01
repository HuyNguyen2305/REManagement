"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { users } from "@/db/schema";
import { parseEmail, parsePassword, PASSWORD_HINT } from "@/lib/invite";
import { createAdminClient } from "@/lib/supabase/admin";
import { isUuid } from "@/lib/uuid";
import { requireAdmin } from "@/server/access";

// Bound in the page: <form action={setUserActive.bind(null, id, false)}>. Their content stays; they just can't sign in.
export async function setUserActive(userId: string, active: boolean) {
  const admin = await requireAdmin();
  if (!isUuid(userId) || userId === admin.id) return; // an Admin can't lock themselves out
  await db
    .update(users)
    .set({ deactivatedAt: active ? null : new Date() })
    .where(eq(users.id, userId));
  revalidatePath("/admin/users");
}

export type AddUserState = { error?: string; added?: string };

// Admin creates the account and hands over the temporary password. No email is sent.
export async function addUser(
  _prev: AddUserState,
  formData: FormData,
): Promise<AddUserState> {
  await requireAdmin();
  const email = parseEmail(formData.get("email"));
  const password = parsePassword(formData.get("password"));
  const name = String(formData.get("name") ?? "").trim();
  if (!name || name.length > 100) return { error: "Enter their name." };
  if (!email) return { error: "Enter a valid email address." };
  if (!password) return { error: `Choose a password. ${PASSWORD_HINT}` };

  const { data, error } = await createAdminClient().auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (error || !data.user) {
    console.error("addUser failed", error?.code, error?.message);
    return {
      error:
        error?.code === "email_exists"
          ? "That email already has an account."
          : "Couldn't create the account. Try again.",
    };
  }
  await db
    .insert(users)
    .values({ id: data.user.id, email, name })
    .onConflictDoNothing({ target: users.id });
  revalidatePath("/admin/users");
  return { added: email };
}
