import "server-only";
import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  todoAssignees,
  todoComments,
  todoLists,
  todos,
  users,
} from "@/db/schema";
import { isUuid } from "@/lib/uuid";

type Person = { id: string; name: string };

// Everything the To-dos page shows: each list (oldest first) with its to-dos (oldest first) and their assignees.
// Call only after requireMember.
export async function listTodoLists(projectId: string) {
  const lists = await db
    .select({
      id: todoLists.id,
      name: todoLists.name,
      description: todoLists.description,
    })
    .from(todoLists)
    .where(eq(todoLists.projectId, projectId))
    .orderBy(asc(todoLists.createdAt));
  const items = await db
    .select({
      id: todos.id,
      listId: todos.listId,
      title: todos.title,
      hasNotes: todos.notes,
      dueOn: todos.dueOn,
      completedAt: todos.completedAt,
      commentCount: sql<number>`(select count(*) from todo_comments c where c.todo_id = "todos"."id")::int`,
    })
    .from(todos)
    .where(eq(todos.projectId, projectId))
    .orderBy(asc(todos.createdAt));
  const people = items.length
    ? await db
        .select({
          todoId: todoAssignees.todoId,
          id: users.id,
          name: users.name,
        })
        .from(todoAssignees)
        .innerJoin(users, eq(users.id, todoAssignees.userId))
        .where(
          inArray(
            todoAssignees.todoId,
            items.map((t) => t.id),
          ),
        )
        .orderBy(asc(users.name))
    : [];
  const byTodo = new Map<string, Person[]>();
  for (const p of people)
    byTodo.set(p.todoId, [
      ...(byTodo.get(p.todoId) ?? []),
      { id: p.id, name: p.name },
    ]);
  return lists.map((l) => {
    const all = items
      .filter((t) => t.listId === l.id)
      .map(({ hasNotes, ...t }) => ({
        ...t,
        hasNotes: hasNotes.length > 0,
        assignees: byTodo.get(t.id) ?? [],
      }));
    return {
      ...l,
      todos: all.filter((t) => !t.completedAt),
      // Newest completion first, like Basecamp's "N completed" fold.
      completed: all
        .filter((t) => t.completedAt)
        .sort((a, b) => +b.completedAt! - +a.completedAt!),
    };
  });
}

// One to-do for its own page. Null when missing or in another project.
export async function getTodo(projectId: string, todoId: string) {
  if (!isUuid(todoId)) return null;
  const [todo] = await db
    .select({
      id: todos.id,
      title: todos.title,
      notes: todos.notes,
      dueOn: todos.dueOn,
      completedAt: todos.completedAt,
      completedById: todos.completedById,
      createdAt: todos.createdAt,
      listName: todoLists.name,
      authorName: users.name,
    })
    .from(todos)
    .innerJoin(todoLists, eq(todoLists.id, todos.listId))
    .innerJoin(users, eq(users.id, todos.createdById))
    .where(and(eq(todos.id, todoId), eq(todos.projectId, projectId)));
  if (!todo) return null;
  const assignees = await db
    .select({ id: users.id, name: users.name })
    .from(todoAssignees)
    .innerJoin(users, eq(users.id, todoAssignees.userId))
    .where(eq(todoAssignees.todoId, todo.id))
    .orderBy(asc(users.name));
  const [done] = todo.completedById
    ? await db
        .select({ name: users.name })
        .from(users)
        .where(eq(users.id, todo.completedById))
    : [];
  const comments = await db
    .select({
      id: todoComments.id,
      body: todoComments.body,
      createdAt: todoComments.createdAt,
      authorName: users.name,
    })
    .from(todoComments)
    .innerJoin(users, eq(users.id, todoComments.authorId))
    .where(eq(todoComments.todoId, todo.id))
    .orderBy(asc(todoComments.createdAt));
  return { ...todo, assignees, completedByName: done?.name ?? null, comments };
}
