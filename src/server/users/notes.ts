"use server";

import { eq } from "drizzle-orm";
import { db } from "@/db";
import { userNotes } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { parseMyNotes } from "@/server/messages/validate";

// My own notes ("" if none yet). Own row only: the id comes from the session.
export async function getMyNotes(): Promise<string> {
  const user = await getCurrentUser();
  const [row] = await db
    .select({ body: userNotes.body })
    .from(userNotes)
    .where(eq(userNotes.userId, user.id));
  return row?.body ?? "";
}

// Save my own notes. The id comes from the session, never from the browser. No Activity row: notes are private and
// belong to no project.
export async function saveMyNotes(raw: string): Promise<{ error?: string }> {
  const user = await getCurrentUser();
  const parsed = parseMyNotes(raw);
  if ("error" in parsed) return parsed;
  await db
    .insert(userNotes)
    .values({ userId: user.id, body: parsed.body })
    .onConflictDoUpdate({
      target: userNotes.userId,
      set: { body: parsed.body, updatedAt: new Date() },
    });
  return {};
}
