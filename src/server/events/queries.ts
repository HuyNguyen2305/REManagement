import "server-only";
import {
  and,
  asc,
  eq,
  gte,
  inArray,
  isNotNull,
  isNull,
  lte,
  or,
} from "drizzle-orm";
import { db } from "@/db";
import {
  eventComments,
  eventParticipants,
  events,
  projectTools,
  projects,
  users,
} from "@/db/schema";
import { addDays, occurrences } from "@/lib/calendar";
import { isUuid } from "@/lib/uuid";
import { memberOf } from "@/server/projects/queries";

type Person = { id: string; name: string };

async function withPeople<T extends { id: string }>(rows: T[]) {
  const people = rows.length
    ? await db
        .select({
          eventId: eventParticipants.eventId,
          id: users.id,
          name: users.name,
        })
        .from(eventParticipants)
        .innerJoin(users, eq(users.id, eventParticipants.userId))
        .where(
          inArray(
            eventParticipants.eventId,
            rows.map((r) => r.id),
          ),
        )
        .orderBy(asc(users.name))
    : [];
  const by = new Map<string, Person[]>();
  for (const p of people)
    by.set(p.eventId, [
      ...(by.get(p.eventId) ?? []),
      { id: p.id, name: p.name },
    ]);
  return rows.map((r) => ({ ...r, participants: by.get(r.id) ?? [] }));
}

const columns = {
  id: events.id,
  toolId: events.toolId,
  title: events.title,
  startOn: events.startOn,
  endOn: events.endOn,
  startTime: events.startTime,
  endTime: events.endTime,
  link: events.link,
  circled: events.circled,
  repeat: events.repeat,
  repeatUntil: events.repeatUntil,
  notes: events.notes,
};

// A repeating event is one row; this gives it one entry per run that touches from..to (key tells runs apart).
function expand<
  T extends {
    id: string;
    title: string;
    startOn: string;
    endOn: string;
    startTime: string | null;
    repeat: Parameters<typeof occurrences>[0]["repeat"];
    repeatUntil: string | null;
  },
>(rows: T[], from: string, to: string, first = false) {
  return rows
    .flatMap((r) =>
      occurrences(r, from, to, first).map((o) => ({
        ...r,
        ...o,
        key: `${r.id}:${o.startOn}`,
      })),
    )
    .sort(
      (a, b) =>
        a.startOn.localeCompare(b.startOn) ||
        (a.startTime ?? "").localeCompare(b.startTime ?? "") || // all-day first
        a.title.localeCompare(b.title),
    );
}

// Rows that can touch from..to: they end after it starts, or they repeat and have not stopped repeating.
const reaches = (from: string) =>
  or(
    gte(events.endOn, from),
    and(
      isNotNull(events.repeat),
      or(isNull(events.repeatUntil), gte(events.repeatUntil, from)),
    ),
  );

// Events that touch the days from..to (both included), in time order. Call only after requireMember.
export async function listEvents(toolId: string, from: string, to: string) {
  const rows = await db
    .select(columns)
    .from(events)
    .where(
      and(eq(events.toolId, toolId), lte(events.startOn, to), reaches(from)),
    );
  return withPeople(expand(rows, from, to));
}

export async function getEvent(projectId: string, eventId: string) {
  if (!isUuid(eventId)) return null;
  const rows = await db
    .select({ ...columns, authorName: users.name })
    .from(events)
    .innerJoin(users, eq(users.id, events.createdById))
    .where(and(eq(events.id, eventId), eq(events.projectId, projectId)));
  const event = (await withPeople(rows))[0];
  if (!event) return null;
  const comments = await db
    .select({
      id: eventComments.id,
      body: eventComments.body,
      createdAt: eventComments.createdAt,
      authorName: users.name,
    })
    .from(eventComments)
    .innerJoin(users, eq(users.id, eventComments.authorId))
    .where(eq(eventComments.eventId, eventId))
    .orderBy(asc(eventComments.createdAt));
  return { ...event, comments };
}

// My Events: events that end today or later in the open projects I belong to (an Admin: every open project),
// soonest first, at most 100. A Calendar that was switched off hides its events.
export async function listMyEvents(
  viewer: Parameters<typeof memberOf>[0],
  today: string,
) {
  const rows = await db
    .select({
      ...columns,
      projectId: projects.id,
      projectName: projects.name,
    })
    .from(events)
    .innerJoin(projects, eq(projects.id, events.projectId))
    .innerJoin(projectTools, eq(projectTools.id, events.toolId))
    .where(
      and(
        reaches(today),
        isNull(projects.archivedAt),
        isNull(projectTools.removedAt),
        viewer.role === "admin" ? undefined : memberOf(viewer),
      ),
    );
  // A repeat shows once, at its next run (a year ahead is far enough).
  return expand(rows, today, addDays(today, 365), true).slice(0, 100);
}
