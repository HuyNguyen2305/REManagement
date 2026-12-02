"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
  category,
}: {
  projectId: string;
  category?: { id: string; emoji: string; name: string };
}) {
  const [state, action, pending] = useActionState<CategoryState, FormData>(
    category
      ? updateCategory.bind(null, projectId, category.id)
      : createCategory.bind(null, projectId),
    {},
  );

  return (
    <li className="border-b py-3">
      <form
        // A new key after adding clears the add row.
        key={category ? category.id : String(state.ok)}
        action={action}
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
            type="submit"
            formAction={deleteCategory.bind(null, projectId, category.id)}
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
