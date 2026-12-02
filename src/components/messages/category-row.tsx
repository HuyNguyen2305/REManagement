"use client";

import { useActionState, useRef, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { submitKeeping } from "@/lib/submit-keeping";
import {
  createCategory,
  deleteCategory,
  updateCategory,
  type CategoryState,
} from "@/server/messages/actions";
import { CATEGORY_NAME_MAX } from "@/server/messages/validate";

// One category: emoji and name fields with Save and Delete; with no `category` it is the "Add a category" row.
export function CategoryRow({
  projectId,
  toolId,
  category,
}: {
  projectId: string;
  toolId: string;
  category?: { id: string; emoji: string; name: string };
}) {
  const form = useRef<HTMLFormElement>(null);
  const [deleting, start] = useTransition();
  const [state, action, saving] = useActionState<CategoryState, FormData>(
    async (prev, formData) => {
      const result = await (category
        ? updateCategory(projectId, category.id, prev, formData)
        : createCategory(projectId, toolId, prev, formData));
      if (result.ok && !category) form.current?.reset(); // the add row empties only once it worked
      return result;
    },
    {},
  );
  const pending = saving || deleting;

  return (
    <li className="border-b py-3">
      <form
        ref={form}
        onSubmit={submitKeeping(action, start)}
        className="flex flex-wrap items-center gap-2"
      >
        <Input
          name="emoji"
          defaultValue={category?.emoji}
          required
          maxLength={8}
          aria-label="Emoji"
          placeholder="🙂"
          className="h-11 w-16 text-center text-lg sm:h-9"
        />
        <Input
          name="name"
          defaultValue={category?.name}
          required
          maxLength={CATEGORY_NAME_MAX}
          autoComplete="off"
          aria-label="Category name"
          placeholder="Category name"
          className="h-11 min-w-0 flex-1 sm:h-9"
        />
        <Button type="submit" disabled={pending} className="max-sm:h-11">
          {category ? "Save" : "Add"}
        </Button>
        {category && (
          <Button
            type="button"
            disabled={pending}
            onClick={() => start(() => deleteCategory(projectId, category.id))}
            variant="secondary"
            className="max-sm:h-11"
          >
            Delete
          </Button>
        )}
      </form>
      {state.error && (
        <p role="alert" className="mt-1 text-sm text-destructive">
          {state.error}
        </p>
      )}
    </li>
  );
}
