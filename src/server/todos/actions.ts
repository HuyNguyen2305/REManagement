"use server";

import { and, eq, inArray, isNull, sql, type AnyColumn } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import {
  memberships,
  todoAssignees,
  todoComments,
  todoLists,
  todos,
} from "@/db/schema";
import { parseComment } from "@/lib/comment";
import { isUuid } from "@/lib/uuid";
import { requireMember, toolGate } from "@/server/access";
import { inActiveTool } from "@/server/tool-lookup";
import { logActivity } from "@/server/activity";
import type { CommentState } from "@/server/files/comments";
import { parseListInput, parseTodoInput } from "./validate";

export type TodoState = { error?: string; ok?: boolean };

const GONE = "That list or to-do no longer exists.";
const refresh = (projectId: string) =>
  revalidatePath(`/projects/${projectId}`, "layout");

// Gate for every action here: a member. Actions on an existing to-do also need its tool still on the home screen.
async function gate(projectId: string) {
  return (await requireMember(projectId)).user;
}

// SQL for "this to-do sits in a list whose tool is not removed".
const inActiveList = (listIdColumn: AnyColumn) =>
  sql`exists (select 1 from todo_lists l join project_tools pt on pt.id = l.tool_id where l.id = ${listIdColumn} and pt.removed_at is null)`;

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

export async function createList(
  projectId: string,
  toolId: string,
  _prev: TodoState,
  formData: FormData,
): Promise<TodoState> {
  const tool = await toolGate(projectId, toolId, "todos");
  if (!tool) return { error: GONE };
  const user = tool.user;
  const parsed = parseListInput(formData);
  if ("error" in parsed) return parsed;

  await db.transaction(async (tx) => {
    const [list] = await tx
      .insert(todoLists)
      .values({
        projectId,
        toolId,
        name: parsed.name,
        description: parsed.description,
        createdById: user.id,
      })
      .returning({ id: todoLists.id });
    await logActivity(tx, {
      projectId,
      actorId: user.id,
      verb: "added",
      subjectType: "todolist",
      subjectId: list.id,
      summary: `added the to-do list ${parsed.name}`,
    });
  });
  refresh(projectId);
  return { ok: true };
}

export async function createTodo(
  projectId: string,
  listId: string,
  _prev: TodoState,
  formData: FormData,
): Promise<TodoState> {
  const user = await gate(projectId);
  if (!user || !isUuid(listId)) return { error: GONE };
  const parsed = parseTodoInput(formData);
  if ("error" in parsed) return parsed;

  const error = await db.transaction(async (tx) => {
    const [list] = await tx
      .select({ id: todoLists.id })
      .from(todoLists)
      .where(
        and(
          eq(todoLists.id, listId),
          eq(todoLists.projectId, projectId),
          inActiveTool(todoLists.toolId),
        ),
      );
    if (!list) return GONE;
    if (!(await allMembers(tx, projectId, parsed.assigneeIds)))
      return "Pick people who are on this project.";
    const [todo] = await tx
      .insert(todos)
      .values({
        listId,
        projectId,
        title: parsed.title,
        notes: parsed.notes,
        dueOn: parsed.dueOn,
        createdById: user.id,
      })
      .returning({ id: todos.id });
    if (parsed.assigneeIds.length)
      await tx
        .insert(todoAssignees)
        .values(
          parsed.assigneeIds.map((userId) => ({ todoId: todo.id, userId })),
        );
    await logActivity(tx, {
      projectId,
      actorId: user.id,
      verb: "added",
      subjectType: "todo",
      subjectId: todo.id,
      summary: `added a to-do: ${parsed.title}`,
    });
    return null;
  });
  if (error) return { error };
  refresh(projectId);
  return { ok: true };
}

export async function updateTodo(
  projectId: string,
  todoId: string,
  _prev: TodoState,
  formData: FormData,
): Promise<TodoState> {
  const user = await gate(projectId);
  if (!user || !isUuid(todoId)) return { error: GONE };
  const parsed = parseTodoInput(formData);
  if ("error" in parsed) return parsed;

  const error = await db.transaction(async (tx) => {
    if (!(await allMembers(tx, projectId, parsed.assigneeIds)))
      return "Pick people who are on this project.";
    const [todo] = await tx
      .update(todos)
      .set({
        title: parsed.title,
        notes: parsed.notes,
        dueOn: parsed.dueOn,
      })
      .where(
        and(
          eq(todos.id, todoId),
          eq(todos.projectId, projectId),
          inActiveList(todos.listId),
        ),
      )
      .returning({ id: todos.id });
    if (!todo) return GONE;
    await tx.delete(todoAssignees).where(eq(todoAssignees.todoId, todoId));
    if (parsed.assigneeIds.length)
      await tx
        .insert(todoAssignees)
        .values(parsed.assigneeIds.map((userId) => ({ todoId, userId })));
    return null;
  });
  if (error) return { error };
  refresh(projectId);
  return { ok: true };
}

// Complete or reopen. Completing writes an Activity row; reopening leaves no trace, like Basecamp.
export async function setTodoDone(
  projectId: string,
  todoId: string,
  done: boolean,
): Promise<TodoState> {
  const user = await gate(projectId);
  if (!user || !isUuid(todoId)) return { error: GONE };
  const ok = await db.transaction(async (tx) => {
    const [todo] = await tx
      .update(todos)
      .set(
        done
          ? { completedAt: new Date(), completedById: user.id }
          : { completedAt: null, completedById: null },
      )
      .where(
        and(
          eq(todos.id, todoId),
          eq(todos.projectId, projectId),
          inActiveList(todos.listId),
          // Completing only touches an open to-do, so a second click or tab changes nothing and logs nothing.
          done ? isNull(todos.completedAt) : undefined,
        ),
      )
      .returning({ title: todos.title });
    if (!todo) {
      const [exists] = await tx
        .select({ id: todos.id })
        .from(todos)
        .where(
          and(
            eq(todos.id, todoId),
            eq(todos.projectId, projectId),
            inActiveList(todos.listId),
          ),
        );
      return !!exists;
    }
    if (done)
      await logActivity(tx, {
        projectId,
        actorId: user.id,
        verb: "completed",
        subjectType: "todo",
        subjectId: todoId,
        summary: `completed a to-do: ${todo.title}`,
      });
    return true;
  });
  if (!ok) return { error: GONE };
  refresh(projectId);
  return { ok: true };
}

export async function addTodoComment(
  projectId: string,
  todoId: string,
  prev: CommentState,
  formData: FormData,
): Promise<CommentState> {
  const user = await gate(projectId);
  if (!user || !isUuid(todoId)) return { error: GONE };
  const parsed = parseComment(formData.get("body"));
  if ("error" in parsed) return parsed;
  const ok = await db.transaction(async (tx) => {
    const [todo] = await tx
      .select({ title: todos.title })
      .from(todos)
      .where(
        and(
          eq(todos.id, todoId),
          eq(todos.projectId, projectId),
          inActiveList(todos.listId),
        ),
      );
    if (!todo) return false;
    await tx
      .insert(todoComments)
      .values({ todoId, authorId: user.id, body: parsed.body });
    await logActivity(tx, {
      projectId,
      actorId: user.id,
      verb: "commented",
      subjectType: "todo",
      subjectId: todoId,
      summary: `commented on ${todo.title}`,
    });
    return true;
  });
  if (!ok) return { error: GONE };
  refresh(projectId);
  return { posted: (prev.posted ?? 0) + 1 }; // a new value each time, so the form can clear itself
}
