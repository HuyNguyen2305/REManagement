"use client";

import { Pencil } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { TodoForm, type TodoFormValues } from "@/components/todos/todo-form";
import { updateTodo } from "@/server/todos/actions";

// The to-do page's Edit button: swaps the details for the same form used to add one.
export function EditTodo({
  projectId,
  todoId,
  members,
  initial,
  children,
}: {
  projectId: string;
  todoId: string;
  members: { id: string; name: string }[];
  initial: TodoFormValues;
  children: React.ReactNode; // the read-only details, shown until Edit is pressed
}) {
  const [editing, setEditing] = useState(false);
  if (editing)
    return (
      <div className="mt-6 rounded-xl border bg-card p-4">
        <TodoForm
          members={members}
          action={updateTodo.bind(null, projectId, todoId)}
          initial={initial}
          submitLabel="Save changes"
          onDone={() => setEditing(false)}
          onCancel={() => setEditing(false)}
        />
      </div>
    );
  return (
    <>
      <div className="mt-4">
        <Button
          type="button"
          variant="outline"
          onClick={() => setEditing(true)}
          className="max-sm:h-11"
        >
          <Pencil aria-hidden />
          Edit
        </Button>
      </div>
      {children}
    </>
  );
}
