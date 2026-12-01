"use client";

import { Plus } from "lucide-react";
import { useState } from "react";
import { TodoForm } from "@/components/todos/todo-form";
import { createTodo } from "@/server/todos/actions";

// "Add a to-do" under a list: a link-style button that opens the form in place.
export function AddTodo({
  projectId,
  listId,
  members,
}: {
  projectId: string;
  listId: string;
  members: { id: string; name: string }[];
}) {
  const [open, setOpen] = useState(false);
  if (!open)
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="-ml-2 inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-sm font-medium text-primary outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <Plus aria-hidden className="size-4" />
        Add a to-do
      </button>
    );
  return (
    <div className="my-3 rounded-xl border bg-card p-4">
      <TodoForm
        members={members}
        action={createTodo.bind(null, projectId, listId)}
        submitLabel="Add this to-do"
        onDone={() => setOpen(false)}
        onCancel={() => setOpen(false)}
      />
    </div>
  );
}
