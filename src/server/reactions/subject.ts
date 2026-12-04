import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import type { ReactionType } from "@/lib/reactions";

// The project each kind of thing belongs to, found from its id. A comment has no project of its own, so it goes through what it
// is on. Table names are fixed here, never taken from the browser.
const PROJECT_OF: Record<ReactionType, (id: string) => ReturnType<typeof sql>> =
  {
    message: (id) => sql`select project_id from messages where id = ${id}`,
    message_comment: (id) =>
      sql`select m.project_id from message_comments c join messages m on m.id = c.message_id where c.id = ${id}`,
    chat: (id) => sql`select project_id from chat_messages where id = ${id}`,
    file: (id) =>
      sql`select project_id from files where id = ${id} and deleted_at is null`,
    file_comment: (id) =>
      sql`select f.project_id from file_comments c join files f on f.id = c.file_id where c.id = ${id} and f.deleted_at is null`,
    doc: (id) =>
      sql`select project_id from documents where id = ${id} and deleted_at is null and posted_at is not null`,
    doc_comment: (id) =>
      sql`select d.project_id from document_comments c join documents d on d.id = c.document_id where c.id = ${id} and d.deleted_at is null`,
    link: (id) =>
      sql`select project_id from drive_links where id = ${id} and deleted_at is null`,
    todo: (id) => sql`select project_id from todos where id = ${id}`,
    todo_comment: (id) =>
      sql`select t.project_id from todo_comments c join todos t on t.id = c.todo_id where c.id = ${id}`,
    card: (id) => sql`select project_id from cards where id = ${id}`,
    card_comment: (id) =>
      sql`select k.project_id from card_comments c join cards k on k.id = c.card_id where c.id = ${id}`,
    event: (id) => sql`select project_id from events where id = ${id}`,
    event_comment: (id) =>
      sql`select e.project_id from event_comments c join events e on e.id = c.event_id where c.id = ${id}`,
    checkin_answer: (id) =>
      sql`select project_id from checkin_answers where id = ${id}`,
    checkin_answer_reply: (id) =>
      sql`select a.project_id from checkin_answer_replies r join checkin_answers a on a.id = r.answer_id where r.id = ${id}`,
    objective_comment: (id) =>
      sql`select o.project_id from objective_comments c join objectives o on o.id = c.objective_id where c.id = ${id}`,
  };

export async function projectOf(type: ReactionType, id: string) {
  const rows = (await db.execute(PROJECT_OF[type](id))) as unknown as {
    project_id: string;
  }[];
  return rows[0]?.project_id ?? null;
}
