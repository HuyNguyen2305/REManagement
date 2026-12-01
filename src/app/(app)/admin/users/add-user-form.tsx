"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PASSWORD_HINT } from "@/lib/invite";
import { addUser, type AddUserState } from "@/server/users/actions";

export function AddUserForm() {
  const [state, action, pending] = useActionState<AddUserState, FormData>(
    addUser,
    {},
  );

  return (
    <form
      // Remount on success so the fields clear for the next person.
      key={state.added ?? "new"}
      action={action}
      className="mt-6 grid gap-3 rounded-xl border p-4 sm:grid-cols-3"
    >
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="name">Name</Label>
        <Input id="name" name="name" autoComplete="off" required />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="email">Email</Label>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="off"
          required
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="password">Temporary password</Label>
        <Input
          id="password"
          name="password"
          autoComplete="off"
          minLength={8}
          required
        />
      </div>
      <div className="flex flex-col gap-2 sm:col-span-3 sm:flex-row sm:items-center">
        <Button type="submit" disabled={pending} className="max-sm:h-11">
          {pending ? "Adding…" : "Add user"}
        </Button>
        <p className="text-sm text-muted-foreground" role="status">
          {state.added
            ? `Added ${state.added}. Give them the password yourself.`
            : PASSWORD_HINT}
        </p>
        {state.error && (
          <p role="alert" className="text-sm text-destructive">
            {state.error}
          </p>
        )}
      </div>
    </form>
  );
}
