import "server-only";
import { asc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import {
  cardColumns,
  cards,
  events,
  keyResults,
  objectives,
  roadmapLinks,
  todoLists,
  todos,
  users,
} from "@/db/schema";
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
