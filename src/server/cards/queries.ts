import "server-only";
import { and, asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { cardColumns, cards, users } from "@/db/schema";
import { byColumnOrder } from "@/lib/cards";
import { isUuid } from "@/lib/uuid";

export type BoardCard = {
  id: string;
  title: string;
  authorName: string;
  createdAt: Date;
};
export type BoardColumn = {
  id: string;
  name: string;
  color: string;
  kind: string;
  cards: BoardCard[];
};

// A Card Table's columns in board order (Triage, the added columns, Not now, Done), each with its cards in order.
// Call only after requireMember.
export async function getBoard(toolId: string): Promise<BoardColumn[]> {
  const [columns, rows] = await Promise.all([
    db.select().from(cardColumns).where(eq(cardColumns.toolId, toolId)),
    db
      .select({
        id: cards.id,
        columnId: cards.columnId,
        title: cards.title,
        position: cards.position,
        createdAt: cards.createdAt,
        authorName: users.name,
      })
      .from(cards)
      .innerJoin(users, eq(users.id, cards.createdById))
      .where(eq(cards.toolId, toolId))
      .orderBy(asc(cards.position), asc(cards.createdAt)),
  ]);
  return columns.sort(byColumnOrder).map((c) => ({
    id: c.id,
    name: c.name,
    color: c.color,
    kind: c.kind,
    cards: rows
      .filter((r) => r.columnId === c.id)
      .map(({ id, title, authorName, createdAt }) => ({
        id,
        title,
        authorName,
        createdAt,
      })),
  }));
}

// One card with its column. Null when missing or in another project.
export async function getCard(projectId: string, cardId: string) {
  if (!isUuid(cardId)) return null;
  const [card] = await db
    .select({
      id: cards.id,
      toolId: cards.toolId,
      title: cards.title,
      createdAt: cards.createdAt,
      authorName: users.name,
      columnId: cards.columnId,
      columnName: cardColumns.name,
      columnColor: cardColumns.color,
    })
    .from(cards)
    .innerJoin(users, eq(users.id, cards.createdById))
    .innerJoin(cardColumns, eq(cardColumns.id, cards.columnId))
    .where(and(eq(cards.id, cardId), eq(cards.projectId, projectId)));
  return card ?? null;
}
