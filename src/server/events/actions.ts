"use server";

import { and, eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import {
  eventComments,
  eventParticipants,
  events,
  memberships,
} from "@/db/schema";
import { parseComment } from "@/lib/comment";
import type { CommentState } from "@/server/files/comments";
import { isUuid } from "@/lib/uuid";
import { requireMember, toolGate } from "@/server/access";
import { inActiveTool } from "@/server/tool-lookup";
import { logActivity } from "@/server/activity";
import { parseEventInput, type EventInput } from "./validate";

export type EventState = { error?: string; ok?: boolean; id?: string };

const GONE = "That event no longer exists.";
const refresh = (projectId: string) =>
  revalidatePath(`/projects/${projectId}`, "layout");

// Participants come from the browser: they must all be members of this project.
async function allMembers(projectId: string, ids: string[]) {
  if (ids.length === 0) return true;
  const rows = await db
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

// Everything but the people, which live in their own table.
const fields = (input: EventInput) => ({
  title: input.title,
  startOn: input.startOn,
  endOn: input.endOn,
  startTime: input.startTime,
  endTime: input.endTime,
  notes: input.notes,
  link: input.link,
  circled: input.circled,
  repeat: input.repeat,
  repeatUntil: input.repeatUntil,
});

export async function createEvent(
  projectId: string,
  toolId: string,
  _prev: EventState,
  formData: FormData,
): Promise<EventState> {
  const gate = await toolGate(projectId, toolId, "schedule");
  if (!gate) return { error: GONE };
  const user = gate.user;
  const parsed = parseEventInput(formData);
  if ("error" in parsed) return parsed;
  if (!(await allMembers(projectId, parsed.participantIds)))
    return { error: "Those people are not on this project." };

  const id = await db.transaction(async (tx) => {
    const [row] = await tx
      .insert(events)
      .values({ projectId, toolId, createdById: user.id, ...fields(parsed) })
      .returning({ id: events.id });
    if (parsed.participantIds.length)
      await tx
        .insert(eventParticipants)
        .values(
          parsed.participantIds.map((userId) => ({ eventId: row.id, userId })),
        );
    await logActivity(tx, {
      projectId,
      actorId: user.id,
      verb: "added",
      subjectType: "event",
      subjectId: row.id,
      summary: `scheduled the event ${parsed.title}`,
    });
    return row.id;
  });
  refresh(projectId);
  return { ok: true, id };
}

// Any member can edit or delete an event, like Basecamp.
export async function updateEvent(
  projectId: string,
  eventId: string,
  _prev: EventState,
  formData: FormData,
): Promise<EventState> {
  await requireMember(projectId);
  if (!isUuid(eventId)) return { error: GONE };
  const parsed = parseEventInput(formData);
  if ("error" in parsed) return parsed;
  if (!(await allMembers(projectId, parsed.participantIds)))
    return { error: "Those people are not on this project." };

  const found = await db.transaction(async (tx) => {
    const [row] = await tx
      .update(events)
      .set(fields(parsed))
      .where(
        and(
          eq(events.id, eventId),
          eq(events.projectId, projectId),
          inActiveTool(events.toolId),
        ),
      )
      .returning({ id: events.id });
    if (!row) return false;
    await tx
      .delete(eventParticipants)
      .where(eq(eventParticipants.eventId, eventId));
    if (parsed.participantIds.length)
      await tx
        .insert(eventParticipants)
        .values(parsed.participantIds.map((userId) => ({ eventId, userId })));
    return true;
  });
  if (!found) return { error: GONE };
  refresh(projectId);
  return { ok: true, id: eventId };
}

export async function deleteEvent(
  projectId: string,
  eventId: string,
): Promise<EventState> {
  const { user } = await requireMember(projectId);
  if (!isUuid(eventId)) return { error: GONE };
  const found = await db.transaction(async (tx) => {
    const [row] = await tx
      .delete(events)
      .where(
        and(
          eq(events.id, eventId),
          eq(events.projectId, projectId),
          inActiveTool(events.toolId),
        ),
      )
      .returning({ title: events.title });
    if (!row) return false;
    await logActivity(tx, {
      projectId,
      actorId: user.id,
      verb: "deleted",
      subjectType: "event",
      subjectId: eventId,
      summary: `deleted the event ${row.title}`,
    });
    return true;
  });
  if (!found) return { error: GONE };
  refresh(projectId);
  return { ok: true };
}

export async function addEventComment(
  projectId: string,
  eventId: string,
  prev: CommentState,
  formData: FormData,
): Promise<CommentState> {
  const { user } = await requireMember(projectId);
  if (!isUuid(eventId)) return { error: GONE };
  const parsed = parseComment(formData.get("body"));
  if ("error" in parsed) return parsed;
  const ok = await db.transaction(async (tx) => {
    const [event] = await tx
      .select({ title: events.title })
      .from(events)
      .where(
        and(
          eq(events.id, eventId),
          eq(events.projectId, projectId),
          inActiveTool(events.toolId),
        ),
      );
    if (!event) return false;
    await tx
      .insert(eventComments)
      .values({ eventId, authorId: user.id, body: parsed.body });
    await logActivity(tx, {
      projectId,
      actorId: user.id,
      verb: "commented",
      subjectType: "event",
      subjectId: eventId,
      summary: `commented on ${event.title}`,
    });
    return true;
  });
  if (!ok) return { error: GONE };
  refresh(projectId);
  return { posted: (prev.posted ?? 0) + 1 }; // a new value each time, so the form can clear itself
}
