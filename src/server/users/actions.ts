"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { users } from "@/db/schema";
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
