import "server-only";
import { and, asc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { todoAssignees, todoLists, todos, users } from "@/db/schema";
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
  return lists.map((l) => ({
    ...l,
    todos: items
      .filter((t) => t.listId === l.id)
      .map(({ hasNotes, ...t }) => ({
        ...t,
        hasNotes: hasNotes.length > 0,
        assignees: byTodo.get(t.id) ?? [],
      })),
  }));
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
  return { ...todo, assignees };
}
