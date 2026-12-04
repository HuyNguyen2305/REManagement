"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { users } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { parseProfile } from "@/lib/profile";

export type ProfileState = { error?: string; ok?: boolean };

// Change your own name and job title. The id comes from the session, never from the form, so nobody can edit another person.
// No Activity row: Activity belongs to a project, and a name belongs to none.
export async function updateProfile(
  _prev: ProfileState,
  formData: FormData,
): Promise<ProfileState> {
  const user = await getCurrentUser();
  const parsed = parseProfile(formData.get("name"), formData.get("jobTitle"));
  if ("error" in parsed) return parsed;
  await db
    .update(users)
    .set({ name: parsed.name, jobTitle: parsed.jobTitle })
    .where(eq(users.id, user.id));
  revalidatePath("/", "layout"); // the name shows on the bottom bar, posts and lists
  return { ok: true };
}
