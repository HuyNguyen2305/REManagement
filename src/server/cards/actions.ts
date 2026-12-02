"use server";

import { and, desc, eq, inArray, max, sql, type AnyColumn } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import {
  cardAssignees,
  cardColumns,
  cardComments,
  cards,
  cardSteps,
  memberships,
} from "@/db/schema";
import { parseComment } from "@/lib/comment";
import { isColumnColor, placeAt } from "@/lib/cards";
import { isUuid } from "@/lib/uuid";
import { requireMember, toolGate } from "@/server/access";
import { logActivity } from "@/server/activity";
import { inActiveTool } from "@/server/tool-lookup";
import type { CommentState } from "@/server/files/comments";
import {
  parseCardInput,
  parseCardTitle,
  parseColumnName,
  parseStepInput,
} from "./validate";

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
      )
      .for("update"); // a card being added to it waits, so the check below cannot miss it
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
      .where(and(eq(cardColumns.id, columnId), eq(cardColumns.toolId, toolId)))
      .for("share"); // waits for a delete of this column in progress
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
      .select({ name: cardColumns.name, held: cardColumns.onHoldEnabled })
      .from(cardColumns)
      .where(
        and(eq(cardColumns.id, columnId), eq(cardColumns.toolId, card.toolId)),
      )
      .for("update");
    if (!col) return COLUMN_GONE;
    // The order the board shows: with On hold enabled, cards on hold come last.
    const rows = (
      await tx
        .select({
          id: cards.id,
          position: cards.position,
          onHold: cards.onHold,
        })
        .from(cards)
        .where(eq(cards.columnId, columnId))
        .orderBy(cards.position, desc(cards.createdAt))
    ).sort((a, b) => (col.held ? Number(a.onHold) - Number(b.onHold) : 0));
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
          .set(
            card.columnId === columnId
              ? { position }
              : { columnId, position, onHold: false, movedAt: new Date() },
          )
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

// Assignees must be members of this project: ids come from the browser.
async function allMembers(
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

// The card form: title, notes, due day and who it is for. One Activity row says it was updated.
export async function updateCard(
  projectId: string,
  cardId: string,
  _prev: CardState,
  formData: FormData,
): Promise<CardState> {
  const { user } = await requireMember(projectId);
  if (!isUuid(cardId)) return { error: GONE };
  const parsed = parseCardInput(formData);
  if ("error" in parsed) return parsed;
  const error = await db.transaction(async (tx) => {
    if (!(await allMembers(tx, projectId, parsed.assigneeIds)))
      return "Pick people who are on this project.";
    const [row] = await tx
      .update(cards)
      .set({ title: parsed.title, notes: parsed.notes, dueOn: parsed.dueOn })
      .where(
        and(
          eq(cards.id, cardId),
          eq(cards.projectId, projectId),
          inActiveTool(cards.toolId),
        ),
      )
      .returning({ id: cards.id });
    if (!row) return GONE;
    await tx.delete(cardAssignees).where(eq(cardAssignees.cardId, cardId));
    if (parsed.assigneeIds.length)
      await tx
        .insert(cardAssignees)
        .values(parsed.assigneeIds.map((userId) => ({ cardId, userId })));
    await logActivity(tx, {
      projectId,
      actorId: user.id,
      verb: "updated",
      subjectType: "card",
      subjectId: cardId,
      summary: `updated the card ${parsed.title}`,
    });
    return null;
  });
  if (error) return { error };
  refresh(projectId);
  return { ok: true };
}

export async function addCardComment(
  projectId: string,
  cardId: string,
  prev: CommentState,
  formData: FormData,
): Promise<CommentState> {
  const { user } = await requireMember(projectId);
  if (!isUuid(cardId)) return { error: GONE };
  const parsed = parseComment(formData.get("body"));
  if ("error" in parsed) return parsed;
  const ok = await db.transaction(async (tx) => {
    const [card] = await tx
      .select({ title: cards.title })
      .from(cards)
      .where(
        and(
          eq(cards.id, cardId),
          eq(cards.projectId, projectId),
          inActiveTool(cards.toolId),
        ),
      );
    if (!card) return false;
    await tx
      .insert(cardComments)
      .values({ cardId, authorId: user.id, body: parsed.body });
    await logActivity(tx, {
      projectId,
      actorId: user.id,
      verb: "commented",
      subjectType: "card",
      subjectId: cardId,
      summary: `commented on ${card.title}`,
    });
    return true;
  });
  if (!ok) return { error: GONE };
  refresh(projectId);
  return { posted: (prev.posted ?? 0) + 1 }; // a new value each time, so the form can clear itself
}

// Put a card on hold or release it. Only in a column that has On hold enabled.
export async function setCardHold(
  projectId: string,
  cardId: string,
  hold: boolean,
): Promise<CardState> {
  const { user } = await requireMember(projectId);
  if (!isUuid(cardId)) return { error: GONE };
  const result = await db.transaction(async (tx) => {
    const [card] = await tx
      .select({
        title: cards.title,
        held: cardColumns.onHoldEnabled,
        columnId: cards.columnId,
      })
      .from(cards)
      .innerJoin(cardColumns, eq(cardColumns.id, cards.columnId))
      .where(
        and(
          eq(cards.id, cardId),
          eq(cards.projectId, projectId),
          inActiveTool(cards.toolId),
        ),
      );
    if (!card) return GONE;
    if (hold && !card.held) return "Turn on On hold for this column first.";
    // Last in the column, so it sits at the end of its group.
    const [last] = await tx
      .select({ at: max(cards.position) })
      .from(cards)
      .where(eq(cards.columnId, card.columnId));
    await tx
      .update(cards)
      .set({ onHold: hold, position: (last?.at ?? -1) + 1 })
      .where(eq(cards.id, cardId));
    await logActivity(tx, {
      projectId,
      actorId: user.id,
      verb: hold ? "paused" : "resumed",
      subjectType: "card",
      subjectId: cardId,
      summary: `${hold ? "put on hold" : "took off hold"} the card ${card.title}`,
    });
    return null;
  });
  if (result) return { error: result };
  refresh(projectId);
  return { ok: true };
}

// Turn the ON HOLD divider on or off for a column. Turning it off releases the cards that were on hold.
export async function setColumnHold(
  projectId: string,
  columnId: string,
  on: boolean,
): Promise<CardState> {
  await requireMember(projectId);
  if (!isUuid(columnId)) return { error: COLUMN_GONE };
  const found = await db.transaction(async (tx) => {
    const [col] = await tx
      .update(cardColumns)
      .set({ onHoldEnabled: on })
      .where(
        and(
          eq(cardColumns.id, columnId),
          eq(cardColumns.projectId, projectId),
          inActiveTool(cardColumns.toolId),
        ),
      )
      .returning({ id: cardColumns.id });
    if (!col) return false;
    if (!on)
      await tx
        .update(cards)
        .set({ onHold: false })
        .where(eq(cards.columnId, columnId));
    return true;
  });
  if (!found) return { error: COLUMN_GONE };
  refresh(projectId);
  return { ok: true };
}

const STEP_GONE = "That subtask no longer exists.";

// SQL for "this subtask's card sits in a tool that is not removed".
const inActiveCard = (cardIdColumn: AnyColumn) =>
  sql`exists (select 1 from cards c join project_tools pt on pt.id = c.tool_id where c.id = ${cardIdColumn} and pt.removed_at is null)`;

export async function addStep(
  projectId: string,
  cardId: string,
  _prev: CardState,
  formData: FormData,
): Promise<CardState> {
  const { user } = await requireMember(projectId);
  if (!isUuid(cardId)) return { error: GONE };
  const parsed = parseStepInput(formData);
  if ("error" in parsed) return parsed;
  const error = await db.transaction(async (tx) => {
    const [card] = await tx
      .select({ title: cards.title })
      .from(cards)
      .where(
        and(
          eq(cards.id, cardId),
          eq(cards.projectId, projectId),
          inActiveTool(cards.toolId),
        ),
      );
    if (!card) return GONE;
    if (
      parsed.assigneeId &&
      !(await allMembers(tx, projectId, [parsed.assigneeId]))
    )
      return "Pick someone who is on this project.";
    const [last] = await tx
      .select({ at: max(cardSteps.position) })
      .from(cardSteps)
      .where(eq(cardSteps.cardId, cardId));
    const [step] = await tx
      .insert(cardSteps)
      .values({
        cardId,
        projectId,
        title: parsed.title,
        assigneeId: parsed.assigneeId,
        dueOn: parsed.dueOn,
        position: (last?.at ?? -1) + 1,
      })
      .returning({ id: cardSteps.id });
    await logActivity(tx, {
      projectId,
      actorId: user.id,
      verb: "added",
      subjectType: "card_step",
      subjectId: step.id,
      summary: `added the subtask ${parsed.title} to ${card.title}`,
    });
    return null;
  });
  if (error) return { error };
  refresh(projectId);
  return { ok: true };
}

export async function updateStep(
  projectId: string,
  stepId: string,
  _prev: CardState,
  formData: FormData,
): Promise<CardState> {
  await requireMember(projectId);
  if (!isUuid(stepId)) return { error: STEP_GONE };
  const parsed = parseStepInput(formData);
  if ("error" in parsed) return parsed;
  const error = await db.transaction(async (tx) => {
    if (
      parsed.assigneeId &&
      !(await allMembers(tx, projectId, [parsed.assigneeId]))
    )
      return "Pick someone who is on this project.";
    const [row] = await tx
      .update(cardSteps)
      .set(parsed)
      .where(
        and(
          eq(cardSteps.id, stepId),
          eq(cardSteps.projectId, projectId),
          inActiveCard(cardSteps.cardId),
        ),
      )
      .returning({ id: cardSteps.id });
    return row ? null : STEP_GONE;
  });
  if (error) return { error };
  refresh(projectId);
  return { ok: true };
}

// Tick or untick. Ticking writes an Activity row; unticking leaves no trace, like Basecamp.
export async function setStepDone(
  projectId: string,
  stepId: string,
  done: boolean,
): Promise<CardState> {
  const { user } = await requireMember(projectId);
  if (!isUuid(stepId)) return { error: STEP_GONE };
  const ok = await db.transaction(async (tx) => {
    const [step] = await tx
      .update(cardSteps)
      .set({ completedAt: done ? new Date() : null })
      .where(
        and(
          eq(cardSteps.id, stepId),
          eq(cardSteps.projectId, projectId),
          inActiveCard(cardSteps.cardId),
        ),
      )
      .returning({ title: cardSteps.title });
    if (!step) return false;
    if (done)
      await logActivity(tx, {
        projectId,
        actorId: user.id,
        verb: "completed",
        subjectType: "card_step",
        subjectId: stepId,
        summary: `completed the subtask ${step.title}`,
      });
    return true;
  });
  if (!ok) return { error: STEP_GONE };
  refresh(projectId);
  return { ok: true };
}

export async function deleteStep(
  projectId: string,
  stepId: string,
): Promise<CardState> {
  await requireMember(projectId);
  if (!isUuid(stepId)) return { error: STEP_GONE };
  const rows = await db
    .delete(cardSteps)
    .where(
      and(
        eq(cardSteps.id, stepId),
        eq(cardSteps.projectId, projectId),
        inActiveCard(cardSteps.cardId),
      ),
    )
    .returning({ id: cardSteps.id });
  if (!rows.length) return { error: STEP_GONE };
  refresh(projectId);
  return { ok: true };
}
