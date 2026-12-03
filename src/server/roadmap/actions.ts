"use server";

import { and, asc, eq, max } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { keyResults, objectives } from "@/db/schema";
import { isStatus, shift } from "@/lib/roadmap";
import { isUuid } from "@/lib/uuid";
import { requireMember, toolGate } from "@/server/access";
import { logActivity } from "@/server/activity";
import { allMembers } from "@/server/members";
import { inActiveTool } from "@/server/tool-lookup";
import { parseKeyResult, parseObjective } from "./validate";

export type RoadmapState = { error?: string; ok?: boolean };

const GONE = "That objective or key result no longer exists.";
const refresh = (projectId: string) =>
  revalidatePath(`/projects/${projectId}`, "layout");
const WHO = "Pick someone who is on this project.";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

// Owners come from the browser, so they must be members of this project. Returns the message to show, or null.
async function ownerError(tx: Tx, projectId: string, ownerId: string | null) {
  return ownerId && !(await allMembers(tx, projectId, [ownerId])) ? WHO : null;
}

// A key result reaching Done is logged, like completing a to-do.
const logDone = (
  tx: Tx,
  projectId: string,
  actorId: string,
  keyResultId: string,
  title: string,
) =>
  logActivity(tx, {
    projectId,
    actorId,
    verb: "completed",
    subjectType: "key_result",
    subjectId: keyResultId,
    summary: `completed the key result ${title}`,
  });

// Any member (or Admin) can work the roadmap. Owners must be members: ids come from the browser.
export async function createObjective(
  projectId: string,
  toolId: string,
  _prev: RoadmapState,
  formData: FormData,
): Promise<RoadmapState> {
  const gate = await toolGate(projectId, toolId, "roadmap");
  if (!gate) return { error: GONE };
  const parsed = parseObjective(formData);
  if ("error" in parsed) return parsed;
  const error = await db.transaction(async (tx) => {
    const bad = await ownerError(tx, projectId, parsed.ownerId);
    if (bad) return bad;
    const [last] = await tx
      .select({ at: max(objectives.position) })
      .from(objectives)
      .where(eq(objectives.toolId, toolId));
    const [row] = await tx
      .insert(objectives)
      .values({
        ...parsed,
        projectId,
        toolId,
        position: (last?.at ?? -1) + 1,
        createdById: gate.user.id,
      })
      .returning({ id: objectives.id });
    await logActivity(tx, {
      projectId,
      actorId: gate.user.id,
      verb: "added",
      subjectType: "objective",
      subjectId: row.id,
      summary: `added the objective ${parsed.title}`,
    });
    return null;
  });
  if (error) return { error };
  refresh(projectId);
  return { ok: true };
}

export async function updateObjective(
  projectId: string,
  objectiveId: string,
  _prev: RoadmapState,
  formData: FormData,
): Promise<RoadmapState> {
  await requireMember(projectId);
  if (!isUuid(objectiveId)) return { error: GONE };
  const parsed = parseObjective(formData);
  if ("error" in parsed) return parsed;
  const error = await db.transaction(async (tx) => {
    const bad = await ownerError(tx, projectId, parsed.ownerId);
    if (bad) return bad;
    const [row] = await tx
      .update(objectives)
      .set(parsed)
      .where(
        and(
          eq(objectives.id, objectiveId),
          eq(objectives.projectId, projectId),
          inActiveTool(objectives.toolId),
        ),
      )
      .returning({ id: objectives.id });
    return row ? null : GONE;
  });
  if (error) return { error };
  refresh(projectId);
  return { ok: true };
}

export async function deleteObjective(
  projectId: string,
  objectiveId: string,
): Promise<RoadmapState> {
  const { user } = await requireMember(projectId);
  if (!isUuid(objectiveId)) return { error: GONE };
  const found = await db.transaction(async (tx) => {
    const [row] = await tx
      .delete(objectives)
      .where(
        and(
          eq(objectives.id, objectiveId),
          eq(objectives.projectId, projectId),
          inActiveTool(objectives.toolId),
        ),
      )
      .returning({ title: objectives.title });
    if (!row) return false;
    await logActivity(tx, {
      projectId,
      actorId: user.id,
      verb: "deleted",
      subjectType: "objective",
      subjectId: objectiveId,
      summary: `deleted the objective ${row.title}`,
    });
    return true;
  });
  if (!found) return { error: GONE };
  refresh(projectId);
  return { ok: true };
}

// Up or down one place among the objectives of the same tool.
export async function moveObjective(
  projectId: string,
  objectiveId: string,
  direction: "up" | "down",
): Promise<RoadmapState> {
  await requireMember(projectId);
  if (!isUuid(objectiveId)) return { error: GONE };
  const ok = await db.transaction(async (tx) => {
    const [me] = await tx
      .select({ toolId: objectives.toolId })
      .from(objectives)
      .where(
        and(
          eq(objectives.id, objectiveId),
          eq(objectives.projectId, projectId),
          inActiveTool(objectives.toolId),
        ),
      );
    if (!me) return false;
    const rows = await tx
      .select({ id: objectives.id, position: objectives.position })
      .from(objectives)
      .where(eq(objectives.toolId, me.toolId))
      .orderBy(asc(objectives.position), asc(objectives.createdAt))
      .for("update");
    const ids = shift(
      rows.map((r) => r.id),
      objectiveId,
      direction,
    );
    for (const [position, id] of ids.entries())
      if (rows.find((r) => r.id === id)?.position !== position)
        await tx
          .update(objectives)
          .set({ position })
          .where(eq(objectives.id, id));
    return true;
  });
  if (!ok) return { error: GONE };
  refresh(projectId);
  return { ok: true };
}

export async function createKeyResult(
  projectId: string,
  objectiveId: string,
  _prev: RoadmapState,
  formData: FormData,
): Promise<RoadmapState> {
  const { user } = await requireMember(projectId);
  if (!isUuid(objectiveId)) return { error: GONE };
  const parsed = parseKeyResult(formData);
  if ("error" in parsed) return parsed;
  const error = await db.transaction(async (tx) => {
    const [objective] = await tx
      .select({ toolId: objectives.toolId, title: objectives.title })
      .from(objectives)
      .where(
        and(
          eq(objectives.id, objectiveId),
          eq(objectives.projectId, projectId),
          inActiveTool(objectives.toolId),
        ),
      );
    if (!objective) return GONE;
    const bad = await ownerError(tx, projectId, parsed.ownerId);
    if (bad) return bad;
    const [last] = await tx
      .select({ at: max(keyResults.position) })
      .from(keyResults)
      .where(eq(keyResults.objectiveId, objectiveId));
    const [row] = await tx
      .insert(keyResults)
      .values({
        ...parsed,
        projectId,
        toolId: objective.toolId,
        objectiveId,
        position: (last?.at ?? -1) + 1,
      })
      .returning({ id: keyResults.id });
    await logActivity(tx, {
      projectId,
      actorId: user.id,
      verb: "added",
      subjectType: "key_result",
      subjectId: row.id,
      summary: `added the key result ${parsed.title} to ${objective.title}`,
    });
    return null;
  });
  if (error) return { error };
  refresh(projectId);
  return { ok: true };
}

export async function updateKeyResult(
  projectId: string,
  keyResultId: string,
  _prev: RoadmapState,
  formData: FormData,
): Promise<RoadmapState> {
  const { user } = await requireMember(projectId);
  if (!isUuid(keyResultId)) return { error: GONE };
  const parsed = parseKeyResult(formData);
  if ("error" in parsed) return parsed;
  const error = await db.transaction(async (tx) => {
    const bad = await ownerError(tx, projectId, parsed.ownerId);
    if (bad) return bad;
    const [before] = await tx
      .select({ status: keyResults.status })
      .from(keyResults)
      .where(
        and(
          eq(keyResults.id, keyResultId),
          eq(keyResults.projectId, projectId),
          inActiveTool(keyResults.toolId),
        ),
      )
      .for("update");
    if (!before) return GONE;
    await tx
      .update(keyResults)
      .set(parsed)
      .where(eq(keyResults.id, keyResultId));
    // Reaching Done (not staying Done) is logged, like completing a to-do.
    if (parsed.status === "done" && before.status !== "done")
      await logDone(tx, projectId, user.id, keyResultId, parsed.title);
    return null;
  });
  if (error) return { error };
  refresh(projectId);
  return { ok: true };
}

// The quick change from the status dropdown on a row. Reaching Done is logged once.
export async function setKeyResultStatus(
  projectId: string,
  keyResultId: string,
  status: string,
): Promise<RoadmapState> {
  const { user } = await requireMember(projectId);
  if (!isUuid(keyResultId) || !isStatus(status)) return { error: GONE };
  const ok = await db.transaction(async (tx) => {
    const [before] = await tx
      .select({ status: keyResults.status, title: keyResults.title })
      .from(keyResults)
      .where(
        and(
          eq(keyResults.id, keyResultId),
          eq(keyResults.projectId, projectId),
          inActiveTool(keyResults.toolId),
        ),
      )
      .for("update");
    if (!before) return false;
    if (before.status === status) return true;
    await tx
      .update(keyResults)
      .set({ status })
      .where(eq(keyResults.id, keyResultId));
    if (status === "done")
      await logDone(tx, projectId, user.id, keyResultId, before.title);
    return true;
  });
  if (!ok) return { error: GONE };
  refresh(projectId);
  return { ok: true };
}

export async function deleteKeyResult(
  projectId: string,
  keyResultId: string,
): Promise<RoadmapState> {
  const { user } = await requireMember(projectId);
  if (!isUuid(keyResultId)) return { error: GONE };
  const found = await db.transaction(async (tx) => {
    const [row] = await tx
      .delete(keyResults)
      .where(
        and(
          eq(keyResults.id, keyResultId),
          eq(keyResults.projectId, projectId),
          inActiveTool(keyResults.toolId),
        ),
      )
      .returning({ title: keyResults.title });
    if (!row) return false;
    await logActivity(tx, {
      projectId,
      actorId: user.id,
      verb: "deleted",
      subjectType: "key_result",
      subjectId: keyResultId,
      summary: `deleted the key result ${row.title}`,
    });
    return true;
  });
  if (!found) return { error: GONE };
  refresh(projectId);
  return { ok: true };
}

export async function moveKeyResult(
  projectId: string,
  keyResultId: string,
  direction: "up" | "down",
): Promise<RoadmapState> {
  await requireMember(projectId);
  if (!isUuid(keyResultId)) return { error: GONE };
  const ok = await db.transaction(async (tx) => {
    const [me] = await tx
      .select({ objectiveId: keyResults.objectiveId })
      .from(keyResults)
      .where(
        and(
          eq(keyResults.id, keyResultId),
          eq(keyResults.projectId, projectId),
          inActiveTool(keyResults.toolId),
        ),
      );
    if (!me) return false;
    const rows = await tx
      .select({ id: keyResults.id, position: keyResults.position })
      .from(keyResults)
      .where(eq(keyResults.objectiveId, me.objectiveId))
      .orderBy(asc(keyResults.position), asc(keyResults.createdAt))
      .for("update");
    const ids = shift(
      rows.map((r) => r.id),
      keyResultId,
      direction,
    );
    for (const [position, id] of ids.entries())
      if (rows.find((r) => r.id === id)?.position !== position)
        await tx
          .update(keyResults)
          .set({ position })
          .where(eq(keyResults.id, id));
    return true;
  });
  if (!ok) return { error: GONE };
  refresh(projectId);
  return { ok: true };
}
