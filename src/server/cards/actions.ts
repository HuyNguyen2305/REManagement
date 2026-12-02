"use server";

import { and, desc, eq, max } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { cardColumns, cards } from "@/db/schema";
import { isColumnColor, placeAt } from "@/lib/cards";
import { isUuid } from "@/lib/uuid";
import { requireMember, toolGate } from "@/server/access";
import { logActivity } from "@/server/activity";
import { inActiveTool } from "@/server/tool-lookup";
import { parseCardTitle, parseColumnName } from "./validate";

export type CardState = { error?: string; ok?: boolean };

const GONE = "That card no longer exists.";
const COLUMN_GONE = "That column no longer exists.";
const refresh = (projectId: string) =>
  revalidatePath(`/projects/${projectId}`, "layout");

// Any member (or Admin) can work the board. The columns a person adds sit after the others they added and before Not now and Done.
export async function createColumn(
  projectId: string,
  toolId: string,
  _prev: CardState,
  formData: FormData,
): Promise<CardState> {
  const gate = await toolGate(projectId, toolId, "cards");
  if (!gate) return { error: COLUMN_GONE };
  const parsed = parseColumnName(formData.get("name"));
  if ("error" in parsed) return parsed;
  await db.transaction(async (tx) => {
    const [last] = await tx
      .select({ at: max(cardColumns.position) })
      .from(cardColumns)
      .where(
        and(eq(cardColumns.toolId, toolId), eq(cardColumns.kind, "column")),
      );
    const [col] = await tx
      .insert(cardColumns)
      .values({
        projectId,
        toolId,
        name: parsed.name,
        kind: "column",
        position: (last?.at ?? -1) + 1,
      })
      .returning({ id: cardColumns.id });
    await logActivity(tx, {
      projectId,
      actorId: gate.user.id,
      verb: "added",
      subjectType: "card_column",
      subjectId: col.id,
      summary: `added the column ${parsed.name}`,
    });
  });
  refresh(projectId);
  return { ok: true };
}

export async function renameColumn(
  projectId: string,
  columnId: string,
  _prev: CardState,
  formData: FormData,
): Promise<CardState> {
  await requireMember(projectId);
  if (!isUuid(columnId)) return { error: COLUMN_GONE };
  const parsed = parseColumnName(formData.get("name"));
  if ("error" in parsed) return parsed;
  const [row] = await db
    .update(cardColumns)
    .set({ name: parsed.name })
    .where(
      and(
        eq(cardColumns.id, columnId),
        eq(cardColumns.projectId, projectId),
        inActiveTool(cardColumns.toolId),
      ),
    )
    .returning({ id: cardColumns.id });
  if (!row) return { error: COLUMN_GONE };
  refresh(projectId);
  return { ok: true };
}

export async function setColumnColor(
  projectId: string,
  columnId: string,
  color: string,
): Promise<CardState> {
  await requireMember(projectId);
  if (!isUuid(columnId) || !isColumnColor(color)) return { error: COLUMN_GONE };
  const [row] = await db
    .update(cardColumns)
    .set({ color })
    .where(
      and(
        eq(cardColumns.id, columnId),
        eq(cardColumns.projectId, projectId),
        inActiveTool(cardColumns.toolId),
      ),
    )
    .returning({ id: cardColumns.id });
  if (!row) return { error: COLUMN_GONE };
  refresh(projectId);
  return { ok: true };
}

// Drag a column to a new place among the columns people added (index counts those only; Triage, Not now and Done stay put).
export async function moveColumn(
  projectId: string,
  columnId: string,
  index: number,
): Promise<CardState> {
  await requireMember(projectId);
  if (!isUuid(columnId)) return { error: COLUMN_GONE };
  const ok = await db.transaction(async (tx) => {
    const [col] = await tx
      .select({ toolId: cardColumns.toolId, kind: cardColumns.kind })
      .from(cardColumns)
      .where(
        and(
          eq(cardColumns.id, columnId),
          eq(cardColumns.projectId, projectId),
          inActiveTool(cardColumns.toolId),
        ),
      );
    if (col?.kind !== "column") return false;
    const rows = await tx
      .select({ id: cardColumns.id, position: cardColumns.position })
      .from(cardColumns)
      .where(
        and(eq(cardColumns.toolId, col.toolId), eq(cardColumns.kind, "column")),
      )
      .orderBy(cardColumns.position, cardColumns.id)
      .for("update");
    const ids = placeAt(
      rows.map((r) => r.id),
      columnId,
      index,
    );
    for (const [position, id] of ids.entries())
      if (rows.find((r) => r.id === id)?.position !== position)
        await tx
          .update(cardColumns)
          .set({ position })
          .where(eq(cardColumns.id, id));
    return true;
  });
  if (!ok) return { error: COLUMN_GONE };
  refresh(projectId);
  return { ok: true };
}

// Only a column people added, and only when it is empty (the trash for cards comes with step 22).
export async function deleteColumn(
  projectId: string,
  columnId: string,
): Promise<CardState> {
  const { user } = await requireMember(projectId);
  if (!isUuid(columnId)) return { error: COLUMN_GONE };
  const result = await db.transaction(async (tx) => {
    const [col] = await tx
      .select({ name: cardColumns.name, kind: cardColumns.kind })
      .from(cardColumns)
      .where(
        and(
          eq(cardColumns.id, columnId),
          eq(cardColumns.projectId, projectId),
          inActiveTool(cardColumns.toolId),
        ),
      );
    if (!col) return COLUMN_GONE;
    if (col.kind !== "column")
      return "Triage, Not now and Done stay on the board.";
    const [first] = await tx
      .select({ id: cards.id })
      .from(cards)
      .where(eq(cards.columnId, columnId))
      .limit(1);
    if (first) return "Move or delete this column's cards first.";
    await tx.delete(cardColumns).where(eq(cardColumns.id, columnId));
    await logActivity(tx, {
      projectId,
      actorId: user.id,
      verb: "deleted",
      subjectType: "card_column",
      subjectId: columnId,
      summary: `deleted the column ${col.name}`,
    });
    return null;
  });
  if (result) return { error: result };
  refresh(projectId);
  return { ok: true };
}

// The add-card dialog picks the column (formData "column") and gives the title; the card goes to the end of that column.
export async function createCard(
  projectId: string,
  toolId: string,
  _prev: CardState,
  formData: FormData,
): Promise<CardState> {
  const gate = await toolGate(projectId, toolId, "cards");
  if (!gate) return { error: COLUMN_GONE };
  const parsed = parseCardTitle(formData.get("title"));
  if ("error" in parsed) return parsed;
  const columnId = String(formData.get("column") ?? "");
  if (!isUuid(columnId)) return { error: COLUMN_GONE };
  const found = await db.transaction(async (tx) => {
    const [col] = await tx
      .select({ name: cardColumns.name })
      .from(cardColumns)
      .where(and(eq(cardColumns.id, columnId), eq(cardColumns.toolId, toolId)));
    if (!col) return false;
    const [last] = await tx
      .select({ at: max(cards.position) })
      .from(cards)
      .where(eq(cards.columnId, columnId));
    const [card] = await tx
      .insert(cards)
      .values({
        projectId,
        toolId,
        columnId,
        title: parsed.title,
        position: (last?.at ?? -1) + 1,
        createdById: gate.user.id,
      })
      .returning({ id: cards.id });
    await logActivity(tx, {
      projectId,
      actorId: gate.user.id,
      verb: "added",
      subjectType: "card",
      subjectId: card.id,
      summary: `added the card ${parsed.title} to ${col.name}`,
    });
    return true;
  });
  if (!found) return { error: COLUMN_GONE };
  refresh(projectId);
  return { ok: true };
}

// Drop a card into a column at a place (index counts the column's other cards). Moving to another column is logged.
export async function moveCard(
  projectId: string,
  cardId: string,
  columnId: string,
  index: number,
): Promise<CardState> {
  const { user } = await requireMember(projectId);
  if (!isUuid(cardId) || !isUuid(columnId)) return { error: GONE };
  const result = await db.transaction(async (tx) => {
    const [card] = await tx
      .select({
        toolId: cards.toolId,
        columnId: cards.columnId,
        title: cards.title,
      })
      .from(cards)
      .where(
        and(
          eq(cards.id, cardId),
          eq(cards.projectId, projectId),
          inActiveTool(cards.toolId),
        ),
      );
    if (!card) return GONE;
    // Locking the target column makes two people moving cards into it take turns.
    const [col] = await tx
      .select({ name: cardColumns.name })
      .from(cardColumns)
      .where(
        and(eq(cardColumns.id, columnId), eq(cardColumns.toolId, card.toolId)),
      )
      .for("update");
    if (!col) return COLUMN_GONE;
    const rows = await tx
      .select({ id: cards.id, position: cards.position })
      .from(cards)
      .where(eq(cards.columnId, columnId))
      .orderBy(cards.position, desc(cards.createdAt));
    const ids = placeAt(
      rows.map((r) => r.id),
      cardId,
      index,
    );
    for (const [position, id] of ids.entries()) {
      const was = rows.find((r) => r.id === id);
      if (id === cardId)
        await tx
          .update(cards)
          .set({ columnId, position })
          .where(eq(cards.id, id));
      else if (was?.position !== position)
        await tx.update(cards).set({ position }).where(eq(cards.id, id));
    }
    if (card.columnId !== columnId)
      await logActivity(tx, {
        projectId,
        actorId: user.id,
        verb: "moved",
        subjectType: "card",
        subjectId: cardId,
        summary: `moved the card ${card.title} to ${col.name}`,
      });
    return null;
  });
  if (result) return { error: result };
  refresh(projectId);
  return { ok: true };
}

export async function deleteCard(
  projectId: string,
  cardId: string,
): Promise<CardState> {
  const { user } = await requireMember(projectId);
  if (!isUuid(cardId)) return { error: GONE };
  const found = await db.transaction(async (tx) => {
    const [card] = await tx
      .delete(cards)
      .where(
        and(
          eq(cards.id, cardId),
          eq(cards.projectId, projectId),
          inActiveTool(cards.toolId),
        ),
      )
      .returning({ title: cards.title });
    if (!card) return false;
    await logActivity(tx, {
      projectId,
      actorId: user.id,
      verb: "deleted",
      subjectType: "card",
      subjectId: cardId,
      summary: `deleted the card ${card.title}`,
    });
    return true;
  });
  if (!found) return { error: GONE };
  refresh(projectId);
  return { ok: true };
}
