"use client";

import { Plus } from "lucide-react";
import { useActionState, useState } from "react";
import { Popover } from "@/components/popover";
import { TOOLBAR_NEW } from "@/components/toolbar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { createList, type TodoState } from "@/server/todos/actions";
import { LIST_DESCRIPTION_MAX, LIST_NAME_MAX } from "@/server/todos/validate";

// The blue "+ New list" button: a name and an optional description in a small popover.
export function NewListMenu({
  projectId,
  toolId,
  defaultOpen,
}: {
  projectId: string;
  toolId: string;
  defaultOpen?: boolean;
}) {
  // A new key closes the popover and clears it, but only once a list was made; a rejected name keeps it open.
  const [made, setMade] = useState(0);
  const [state, action, pending] = useActionState<TodoState, FormData>(
    async (prev, formData) => {
      const result = await createList(projectId, toolId, prev, formData);
      if (result.ok) setMade((n) => n + 1);
      return result;
    },
    {},
  );

  return (
    <Popover
      key={made}
      defaultOpen={made === 0 && defaultOpen}
      closeOnSubmit={false}
      label="New list"
      trigger={
        <>
          <Plus aria-hidden className="size-4" />
          <span className="text-sm font-semibold">New list</span>
        </>
      }
      triggerClassName={TOOLBAR_NEW}
      panelClassName="left-0 w-[min(20rem,calc(100vw-2rem))]"
    >
      <form action={action} className="flex flex-col gap-2">
        <Input
          name="name"
          required
          data-autofocus
          maxLength={LIST_NAME_MAX}
          autoComplete="off"
          aria-label="List name"
          placeholder="List name"
          aria-invalid={!!state.error}
          aria-describedby={state.error ? "list-error" : undefined}
          className="h-11 sm:h-9"
        />
        <Textarea
          name="description"
          maxLength={LIST_DESCRIPTION_MAX}
          aria-label="Description (optional)"
          placeholder="Description (optional)"
        />
        {state.error && (
          <p id="list-error" role="alert" className="text-sm text-destructive">
            {state.error}
          </p>
        )}
        <Button type="submit" disabled={pending} className="max-sm:h-11">
          Create
        </Button>
      </form>
    </Popover>
  );
}
