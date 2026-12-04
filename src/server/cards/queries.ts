import "server-only";
import { and, asc, eq, inArray, isNull, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  cardAssignees,
  cardColumns,
  cardComments,
  cards,
  cardSteps,
  projectTools,
  users,
} from "@/db/schema";
import { byColumnOrder } from "@/lib/cards";
import { isUuid } from "@/lib/uuid";

export type Person = { id: string; name: string };
export type BoardCard = {
  id: string;
  title: string;
  authorName: string;
  createdAt: Date;
  movedAt: Date;
  dueOn: string | null;
  onHold: boolean;
  assignees: Person[];
  stepsDone: number;
  stepsTotal: number;
  comments: number;
};
export type BoardColumn = {
  id: string;
  name: string;
  color: string;
  kind: string;
  onHoldEnabled: boolean;
  cards: BoardCard[];
};

// The cards of a tool with what a tile shows: people, subtask and comment counts. Call only after requireMember.
async function loadCards(
  where: ReturnType<typeof eq>,
): Promise<(BoardCard & { columnId: string; position: number })[]> {
  const rows = await db
    .select({
      id: cards.id,
      columnId: cards.columnId,
      title: cards.title,
      position: cards.position,
      createdAt: cards.createdAt,
      movedAt: cards.movedAt,
      dueOn: cards.dueOn,
      onHold: cards.onHold,
      authorName: users.name,
    })
    .from(cards)
    .innerJoin(users, eq(users.id, cards.createdById))
    .where(where)
    .orderBy(asc(cards.position), asc(cards.createdAt));
  if (rows.length === 0) return [];
  const ids = rows.map((r) => r.id);
  const [people, steps, comments] = await Promise.all([
    db
      .select({
        cardId: cardAssignees.cardId,
        id: users.id,
        name: users.name,
      })
      .from(cardAssignees)
      .innerJoin(users, eq(users.id, cardAssignees.userId))
      .where(inArray(cardAssignees.cardId, ids)),
    db
      .select({
        cardId: cardSteps.cardId,
        total: sql<number>`count(*)::int`,
        done: sql<number>`count(${cardSteps.completedAt})::int`,
      })
      .from(cardSteps)
      .where(inArray(cardSteps.cardId, ids))
      .groupBy(cardSteps.cardId),
    db
      .select({
        cardId: cardComments.cardId,
        n: sql<number>`count(*)::int`,
      })
      .from(cardComments)
      .where(inArray(cardComments.cardId, ids))
      .groupBy(cardComments.cardId),
  ]);
  return rows.map((r) => ({
    ...r,
    assignees: people
      .filter((p) => p.cardId === r.id)
      .map(({ id, name }) => ({ id, name })),
    stepsTotal: steps.find((s) => s.cardId === r.id)?.total ?? 0,
    stepsDone: steps.find((s) => s.cardId === r.id)?.done ?? 0,
    comments: comments.find((c) => c.cardId === r.id)?.n ?? 0,
  }));
}

// A Card Table's columns in board order (Triage, the added columns, Not now, Done), each with its cards in order.
// With On hold enabled on a column, its held cards come last. Call only after requireMember.
export async function getBoard(toolId: string): Promise<BoardColumn[]> {
  const [columns, all] = await Promise.all([
    db.select().from(cardColumns).where(eq(cardColumns.toolId, toolId)),
    loadCards(eq(cards.toolId, toolId)),
  ]);
  return columns.sort(byColumnOrder).map((c) => {
    const mine = all.filter((x) => x.columnId === c.id);
    const ordered = c.onHoldEnabled
      ? [...mine.filter((x) => !x.onHold), ...mine.filter((x) => x.onHold)]
      : mine;
    return {
      id: c.id,
      name: c.name,
      color: c.color,
      kind: c.kind,
      onHoldEnabled: c.onHoldEnabled,
      cards: ordered,
    };
  });
}

// Every Card Table of the project that is switched on, each with its columns in board order: where a card can be moved or
// copied to. Call only after requireMember.
export async function listCardTargets(projectId: string) {
  const tables = await db
    .select({ id: projectTools.id, name: projectTools.name })
    .from(projectTools)
    .where(
      and(
        eq(projectTools.projectId, projectId),
        eq(projectTools.kind, "cards"),
        isNull(projectTools.removedAt),
      ),
    )
    .orderBy(asc(projectTools.position), asc(projectTools.name));
  if (tables.length === 0) return [];
  const columns = await db
    .select()
    .from(cardColumns)
    .where(
      inArray(
        cardColumns.toolId,
        tables.map((t) => t.id),
      ),
    );
  return tables.map((t) => ({
    ...t,
    columns: columns
      .filter((c) => c.toolId === t.id)
      .sort(byColumnOrder)
      .map((c) => ({ id: c.id, name: c.name })),
  }));
}

// One column (for the Not now and Done pages) with all its cards, newest move first. Null when missing or in another project.
export async function getRail(projectId: string, columnId: string) {
  if (!isUuid(columnId)) return null;
  const [col] = await db
    .select()
    .from(cardColumns)
    .where(
      and(eq(cardColumns.id, columnId), eq(cardColumns.projectId, projectId)),
    );
  if (!col) return null;
  const list = await loadCards(eq(cards.columnId, columnId));
  return {
    column: col,
    cards: list.sort((a, b) => b.movedAt.getTime() - a.movedAt.getTime()),
  };
}

// One card with its column, people, subtasks and comments. Null when missing or in another project.
export async function getCard(projectId: string, cardId: string) {
  if (!isUuid(cardId)) return null;
  const [card] = await db
    .select({
      id: cards.id,
      toolId: cards.toolId,
      title: cards.title,
      notes: cards.notes,
      dueOn: cards.dueOn,
      onHold: cards.onHold,
      commentsClosed: cards.commentsClosed,
      createdAt: cards.createdAt,
      authorName: users.name,
      columnId: cards.columnId,
      columnName: cardColumns.name,
      columnColor: cardColumns.color,
      columnHold: cardColumns.onHoldEnabled,
    })
    .from(cards)
    .innerJoin(users, eq(users.id, cards.createdById))
    .innerJoin(cardColumns, eq(cardColumns.id, cards.columnId))
    .where(and(eq(cards.id, cardId), eq(cards.projectId, projectId)));
  if (!card) return null;
  const [assignees, steps, comments] = await Promise.all([
    db
      .select({ id: users.id, name: users.name })
      .from(cardAssignees)
      .innerJoin(users, eq(users.id, cardAssignees.userId))
      .where(eq(cardAssignees.cardId, cardId)),
    db
      .select({
        id: cardSteps.id,
        title: cardSteps.title,
        dueOn: cardSteps.dueOn,
        completedAt: cardSteps.completedAt,
        assigneeId: cardSteps.assigneeId,
        assigneeName: users.name,
      })
      .from(cardSteps)
      .leftJoin(users, eq(users.id, cardSteps.assigneeId))
      .where(eq(cardSteps.cardId, cardId))
      .orderBy(asc(cardSteps.position), asc(cardSteps.createdAt)),
    db
      .select({
        id: cardComments.id,
        body: cardComments.body,
        createdAt: cardComments.createdAt,
        authorName: users.name,
      })
      .from(cardComments)
      .innerJoin(users, eq(users.id, cardComments.authorId))
      .where(eq(cardComments.cardId, cardId))
      .orderBy(asc(cardComments.createdAt)),
  ]);
  return { ...card, assignees, steps, comments };
}
