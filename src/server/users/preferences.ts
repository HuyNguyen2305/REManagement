"use server";

import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";

// Each person picks the hue of their own background glow. The argument comes from the browser, so check it.
export async function setBackgroundHue(hue: number) {
  const user = await getCurrentUser();
  if (!Number.isInteger(hue) || hue < 0 || hue > 360) return;
  await db.update(users).set({ bgHue: hue }).where(eq(users.id, user.id));
}
