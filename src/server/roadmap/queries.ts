import "server-only";
import { asc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { keyResults, objectives, users } from "@/db/schema";

export type KeyResultRow = {
  id: string;
  title: string;
  status: string;
  ownerId: string | null;
  ownerName: string | null;
  startOn: string | null;
  endOn: string | null;
  effort: string | null;
};
export type ObjectiveRow = {
  id: string;
  title: string;
  description: string;
  status: string;
  ownerId: string | null;
  ownerName: string | null;
  startOn: string | null;
  endOn: string | null;
  keyResults: KeyResultRow[];
};

// A Roadmap tool's objectives in order, each with its key results in order. Call only after requireMember.
export async function listObjectives(
  toolId: string,
  limit?: number,
): Promise<ObjectiveRow[]> {
  const rows = await db
    .select({
      id: objectives.id,
      title: objectives.title,
      description: objectives.description,
      status: objectives.status,
      ownerId: objectives.ownerId,
      ownerName: users.name,
      startOn: objectives.startOn,
      endOn: objectives.endOn,
    })
    .from(objectives)
    .leftJoin(users, eq(users.id, objectives.ownerId))
    .where(eq(objectives.toolId, toolId))
    .orderBy(asc(objectives.position), asc(objectives.createdAt))
    .limit(limit ?? 500);
  if (rows.length === 0) return [];
  const krs = await db
    .select({
      id: keyResults.id,
      objectiveId: keyResults.objectiveId,
      title: keyResults.title,
      status: keyResults.status,
      ownerId: keyResults.ownerId,
      ownerName: users.name,
      startOn: keyResults.startOn,
      endOn: keyResults.endOn,
      effort: keyResults.effort,
    })
    .from(keyResults)
    .leftJoin(users, eq(users.id, keyResults.ownerId))
    .where(
      inArray(
        keyResults.objectiveId,
        rows.map((r) => r.id),
      ),
    )
    .orderBy(asc(keyResults.position), asc(keyResults.createdAt));
  return rows.map((o) => ({
    ...o,
    keyResults: krs.filter((k) => k.objectiveId === o.id),
  }));
}
