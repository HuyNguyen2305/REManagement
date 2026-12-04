import "server-only";
import { and, asc, eq, inArray, isNull, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  cardColumns,
  cards,
  events,
  keyResults,
  objectiveComments,
  objectives,
  projectTools,
  roadmapLinks,
  todoLists,
  todos,
  users,
} from "@/db/schema";
import { isUuid } from "@/lib/uuid";
import { todayDay } from "@/lib/format";
import { isEventDone, type LinkKind } from "@/lib/roadmap";

export type LinkRow = {
  id: string;
  kind: LinkKind;
  title: string;
  done: boolean;
  href: string;
};
export type KeyResultRow = {
  id: string;
  title: string;
  status: string;
  ownerId: string | null;
  ownerName: string | null;
  startOn: string | null;
  endOn: string | null;
  effort: string | null;
  links: LinkRow[];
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
  comments: number;
  keyResults: KeyResultRow[];
};

// A Roadmap tool's objectives in order, each with its key results in order. Call only after requireMember.
export async function listObjectives(
  projectId: string,
  toolId: string,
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
      comments: sql<number>`(select count(*) from objective_comments c where c.objective_id = ${objectives.id})::int`,
    })
    .from(objectives)
    .leftJoin(users, eq(users.id, objectives.ownerId))
    .where(eq(objectives.toolId, toolId))
    .orderBy(asc(objectives.position), asc(objectives.createdAt))
    .limit(500);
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
  const links = await listLinks(
    projectId,
    krs.map((k) => k.id),
  );
  return rows.map((o) => ({
    ...o,
    keyResults: krs
      .filter((k) => k.objectiveId === o.id)
      .map((k) => ({ ...k, links: links.get(k.id) ?? [] })),
  }));
}

// The links of these key results with what each item says now (title, done) and where it lives. One query per kind.
async function listLinks(projectId: string, keyResultIds: string[]) {
  const out = new Map<string, LinkRow[]>();
  if (keyResultIds.length === 0) return out;
  const today = todayDay();
  const base = `/projects/${projectId}`;
  const add = (keyResultId: string, row: LinkRow) =>
    out.set(keyResultId, [...(out.get(keyResultId) ?? []), row]);
  const [todoRows, cardRows, eventRows] = await Promise.all([
    db
      .select({
        id: roadmapLinks.id,
        keyResultId: roadmapLinks.keyResultId,
        itemId: todos.id,
        title: todos.title,
        doneAt: todos.completedAt,
        toolId: todoLists.toolId,
        at: roadmapLinks.createdAt,
      })
      .from(roadmapLinks)
      .innerJoin(todos, eq(todos.id, roadmapLinks.todoId))
      .innerJoin(todoLists, eq(todoLists.id, todos.listId))
      .where(inArray(roadmapLinks.keyResultId, keyResultIds)),
    db
      .select({
        id: roadmapLinks.id,
        keyResultId: roadmapLinks.keyResultId,
        itemId: cards.id,
        title: cards.title,
        column: cardColumns.kind,
        toolId: cards.toolId,
        at: roadmapLinks.createdAt,
      })
      .from(roadmapLinks)
      .innerJoin(cards, eq(cards.id, roadmapLinks.cardId))
      .innerJoin(cardColumns, eq(cardColumns.id, cards.columnId))
      .where(inArray(roadmapLinks.keyResultId, keyResultIds)),
    db
      .select({
        id: roadmapLinks.id,
        keyResultId: roadmapLinks.keyResultId,
        itemId: events.id,
        title: events.title,
        endOn: events.endOn,
        toolId: events.toolId,
        at: roadmapLinks.createdAt,
      })
      .from(roadmapLinks)
      .innerJoin(events, eq(events.id, roadmapLinks.eventId))
      .where(inArray(roadmapLinks.keyResultId, keyResultIds)),
  ]);
  const all = [
    ...todoRows.map((r) => ({
      at: r.at,
      keyResultId: r.keyResultId,
      row: {
        id: r.id,
        kind: "todo" as const,
        title: r.title,
        done: !!r.doneAt,
        href: `${base}/todos/${r.toolId}/${r.itemId}`,
      },
    })),
    ...cardRows.map((r) => ({
      at: r.at,
      keyResultId: r.keyResultId,
      row: {
        id: r.id,
        kind: "card" as const,
        title: r.title,
        done: r.column === "done",
        href: `${base}/cards/${r.toolId}/c/${r.itemId}`,
      },
    })),
    ...eventRows.map((r) => ({
      at: r.at,
      keyResultId: r.keyResultId,
      row: {
        id: r.id,
        kind: "event" as const,
        title: r.title,
        done: isEventDone(r.endOn, today),
        href: `${base}/schedule/${r.toolId}/${r.itemId}`,
      },
    })),
  ].sort((a, b) => a.at.getTime() - b.at.getTime());
  for (const l of all) add(l.keyResultId, l.row);
  return out;
}

// One objective with its key results and its comments (oldest first). Null when missing or in another project.
export async function getObjective(
  projectId: string,
  toolId: string,
  objectiveId: string,
) {
  if (!isUuid(objectiveId)) return null;
  const [o] = await db
    .select({
      id: objectives.id,
      title: objectives.title,
      description: objectives.description,
      status: objectives.status,
      ownerName: users.name,
      startOn: objectives.startOn,
      endOn: objectives.endOn,
    })
    .from(objectives)
    .leftJoin(users, eq(users.id, objectives.ownerId))
    .where(
      and(
        eq(objectives.id, objectiveId),
        eq(objectives.projectId, projectId),
        eq(objectives.toolId, toolId),
      ),
    );
  if (!o) return null;
  const [keyResultRows, comments] = await Promise.all([
    db
      .select({
        id: keyResults.id,
        title: keyResults.title,
        status: keyResults.status,
      })
      .from(keyResults)
      .where(eq(keyResults.objectiveId, o.id))
      .orderBy(asc(keyResults.position), asc(keyResults.createdAt)),
    db
      .select({
        id: objectiveComments.id,
        body: objectiveComments.body,
        createdAt: objectiveComments.createdAt,
        authorName: users.name,
      })
      .from(objectiveComments)
      .innerJoin(users, eq(users.id, objectiveComments.authorId))
      .where(eq(objectiveComments.objectiveId, o.id))
      .orderBy(asc(objectiveComments.createdAt)),
  ]);
  return { ...o, keyResults: keyResultRows, comments };
}

// The key results a to-do, card or event is linked to, with where each one opens (its objective's page). Roadmaps that were
// switched off are skipped. Call only after requireMember.
export async function listRoadmapOf(
  projectId: string,
  kind: LinkKind,
  itemId: string,
) {
  const column = {
    todo: roadmapLinks.todoId,
    card: roadmapLinks.cardId,
    event: roadmapLinks.eventId,
  }[kind];
  const rows = await db
    .select({
      objectiveId: objectives.id,
      objective: objectives.title,
      keyResult: keyResults.title,
      toolId: roadmapLinks.toolId,
    })
    .from(roadmapLinks)
    .innerJoin(keyResults, eq(keyResults.id, roadmapLinks.keyResultId))
    .innerJoin(objectives, eq(objectives.id, keyResults.objectiveId))
    .innerJoin(projectTools, eq(projectTools.id, roadmapLinks.toolId))
    .where(
      and(
        eq(roadmapLinks.projectId, projectId),
        eq(column, itemId),
        isNull(projectTools.removedAt),
      ),
    )
    .orderBy(asc(roadmapLinks.createdAt));
  return rows.map((r) => ({
    key: `${r.objectiveId}:${r.keyResult}`,
    objective: r.objective,
    keyResult: r.keyResult,
    href: `/projects/${projectId}/roadmap/${r.toolId}/o/${r.objectiveId}`,
  }));
}
