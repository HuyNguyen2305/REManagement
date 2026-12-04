"use server";

import { and, asc, desc, eq, max } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import {
  cards,
  events,
  keyResults,
  objectiveComments,
  objectives,
  roadmapLinks,
  todoLists,
  todos,
} from "@/db/schema";
import { parseComment } from "@/lib/comment";
import { placeAt } from "@/lib/cards";
import { foldAccents } from "@/lib/fold-accents";
import { isLinkKind, isStatus, LINK_LABEL, shift } from "@/lib/roadmap";
import { isUuid } from "@/lib/uuid";
import { requireMember, toolGate } from "@/server/access";
import { logActivity } from "@/server/activity";
import type { CommentState } from "@/server/files/comments";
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
// One place up or down (the "..." menu), or to `index` among the others (dragging; counted without it, clamped).
export async function moveObjective(
  projectId: string,
  objectiveId: string,
  to: "up" | "down" | number,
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
    const ids =
      typeof to === "number"
        ? placeAt(
            rows.map((r) => r.id),
            objectiveId,
            to,
          )
        : shift(
            rows.map((r) => r.id),
            objectiveId,
            to,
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

// One place up or down (the "..." menu), or to `index` among the others (dragging; counted without it, clamped).
export async function moveKeyResult(
  projectId: string,
  keyResultId: string,
  to: "up" | "down" | number,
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
    const ids =
      typeof to === "number"
        ? placeAt(
            rows.map((r) => r.id),
            keyResultId,
            to,
          )
        : shift(
            rows.map((r) => r.id),
            keyResultId,
            to,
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

const LINK_GONE = "That item no longer exists.";

// The picker's search: up to 20 to-dos, cards or events of this project, newest first, matching the typed words
// (accents and case ignored). Only items in tools that are still on.
export async function searchLinkTargets(
  projectId: string,
  kind: string,
  query: string,
): Promise<{ id: string; title: string }[]> {
  await requireMember(projectId);
  if (!isLinkKind(kind)) return [];
  const rows =
    kind === "todo"
      ? await db
          .select({ id: todos.id, title: todos.title })
          .from(todos)
          .innerJoin(todoLists, eq(todoLists.id, todos.listId))
          .where(
            and(eq(todos.projectId, projectId), inActiveTool(todoLists.toolId)),
          )
          .orderBy(desc(todos.createdAt))
          .limit(300)
      : kind === "card"
        ? await db
            .select({ id: cards.id, title: cards.title })
            .from(cards)
            .where(
              and(eq(cards.projectId, projectId), inActiveTool(cards.toolId)),
            )
            .orderBy(desc(cards.createdAt))
            .limit(300)
        : await db
            .select({ id: events.id, title: events.title })
            .from(events)
            .where(
              and(eq(events.projectId, projectId), inActiveTool(events.toolId)),
            )
            .orderBy(desc(events.createdAt))
            .limit(300);
  const words = foldAccents(query.trim()).split(/\s+/).filter(Boolean);
  return rows
    .filter((r) => {
      const t = foldAccents(r.title);
      return words.every((w) => t.includes(w));
    })
    .slice(0, 20);
}

// Link a key result to a to-do, card or event of the same project (in a tool that is on). Linking twice is refused.
export async function addLink(
  projectId: string,
  keyResultId: string,
  kind: string,
  targetId: string,
): Promise<RoadmapState> {
  const { user } = await requireMember(projectId);
  if (!isUuid(keyResultId) || !isUuid(targetId) || !isLinkKind(kind))
    return { error: LINK_GONE };
  const error = await db.transaction(async (tx) => {
    const [kr] = await tx
      .select({
        toolId: keyResults.toolId,
        title: keyResults.title,
      })
      .from(keyResults)
      .where(
        and(
          eq(keyResults.id, keyResultId),
          eq(keyResults.projectId, projectId),
          inActiveTool(keyResults.toolId),
        ),
      );
    if (!kr) return GONE;
    const [target] =
      kind === "todo"
        ? await tx
            .select({ title: todos.title })
            .from(todos)
            .innerJoin(todoLists, eq(todoLists.id, todos.listId))
            .where(
              and(
                eq(todos.id, targetId),
                eq(todos.projectId, projectId),
                inActiveTool(todoLists.toolId),
              ),
            )
        : kind === "card"
          ? await tx
              .select({ title: cards.title })
              .from(cards)
              .where(
                and(
                  eq(cards.id, targetId),
                  eq(cards.projectId, projectId),
                  inActiveTool(cards.toolId),
                ),
              )
          : await tx
              .select({ title: events.title })
              .from(events)
              .where(
                and(
                  eq(events.id, targetId),
                  eq(events.projectId, projectId),
                  inActiveTool(events.toolId),
                ),
              );
    if (!target) return LINK_GONE;
    const [row] = await tx
      .insert(roadmapLinks)
      .values({
        projectId,
        toolId: kr.toolId,
        keyResultId,
        todoId: kind === "todo" ? targetId : null,
        cardId: kind === "card" ? targetId : null,
        eventId: kind === "event" ? targetId : null,
        createdById: user.id,
      })
      .onConflictDoNothing()
      .returning({ id: roadmapLinks.id });
    if (!row) return "That is already linked.";
    await logActivity(tx, {
      projectId,
      actorId: user.id,
      verb: "linked",
      subjectType: "key_result",
      subjectId: keyResultId,
      summary: `linked the ${LINK_LABEL[kind].toLowerCase()} ${target.title} to the key result ${kr.title}`,
    });
    return null;
  });
  if (error) return { error };
  refresh(projectId);
  return { ok: true };
}

// Unlinking leaves no Activity row, like reopening a to-do.
export async function removeLink(
  projectId: string,
  linkId: string,
): Promise<RoadmapState> {
  await requireMember(projectId);
  if (!isUuid(linkId)) return { error: LINK_GONE };
  const rows = await db
    .delete(roadmapLinks)
    .where(
      and(
        eq(roadmapLinks.id, linkId),
        eq(roadmapLinks.projectId, projectId),
        inActiveTool(roadmapLinks.toolId),
      ),
    )
    .returning({ id: roadmapLinks.id });
  if (!rows.length) return { error: LINK_GONE };
  refresh(projectId);
  return { ok: true };
}

// Any member (or Admin) can comment on an objective.
export async function addObjectiveComment(
  projectId: string,
  objectiveId: string,
  prev: CommentState,
  formData: FormData,
): Promise<CommentState> {
  const { user } = await requireMember(projectId);
  if (!isUuid(objectiveId)) return { error: GONE };
  const parsed = parseComment(formData.get("body"));
  if ("error" in parsed) return parsed;
  const ok = await db.transaction(async (tx) => {
    const [o] = await tx
      .select({ title: objectives.title })
      .from(objectives)
      .where(
        and(
          eq(objectives.id, objectiveId),
          eq(objectives.projectId, projectId),
          inActiveTool(objectives.toolId),
        ),
      );
    if (!o) return false;
    await tx
      .insert(objectiveComments)
      .values({ objectiveId, authorId: user.id, body: parsed.body });
    await logActivity(tx, {
      projectId,
      actorId: user.id,
      verb: "commented",
      subjectType: "objective",
      subjectId: objectiveId,
      summary: `commented on the objective ${o.title}`,
    });
    return true;
  });
  if (!ok) return { error: GONE };
  refresh(projectId);
  return { posted: (prev.posted ?? 0) + 1 };
}
