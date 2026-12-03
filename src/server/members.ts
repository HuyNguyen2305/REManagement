import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { memberships } from "@/db/schema";

// Assignees must be members of this project: ids come from the browser.
export async function allMembers(
  tx: Pick<typeof db, "select">,
  projectId: string,
  ids: string[],
) {
  if (ids.length === 0) return true;
  const rows = await tx
    .select({ id: memberships.userId })
    .from(memberships)
    .where(
      and(
        eq(memberships.projectId, projectId),
        inArray(memberships.userId, ids),
      ),
    );
  return rows.length === ids.length;
}
