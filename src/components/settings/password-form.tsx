"use client";

import { useActionState, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PASSWORD_HINT } from "@/lib/invite";
import { submitKeeping } from "@/lib/submit-keeping";
import { changePassword, type PasswordState } from "@/server/users/password";

export function PasswordForm() {
  const [busy, start] = useTransition();
  const [round, setRound] = useState(0); // a new number after a change, so the three fields clear (only then)
  const [edited, setEdited] = useState(false); // "changed" is hidden once the person starts typing again
  const [state, action, pending] = useActionState<PasswordState, FormData>(
    async (prev, formData) => {
      const result = await changePassword(prev, formData);
      setEdited(false);
      if (result.ok) setRound((n) => n + 1);
      return result;
    },
    {},
  );
  return (
    <form
      key={round}
      onChange={() => setEdited(true)}
      onSubmit={submitKeeping(action, start)}
      className="mt-3 flex flex-col gap-4"
    >
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="current">Current password</Label>
        <Input
          id="current"
          name="current"
          type="password"
          autoComplete="current-password"
          required
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="next">New password</Label>
        <Input
          id="next"
          name="next"
          type="password"
          autoComplete="new-password"
          minLength={8}
          required
          aria-describedby="next-hint"
        />
        <p id="next-hint" className="text-sm text-muted-foreground">
          {PASSWORD_HINT}
        </p>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="again">New password again</Label>
        <Input
          id="again"
          name="again"
          type="password"
          autoComplete="new-password"
          minLength={8}
          required
        />
      </div>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <Button
          type="submit"
          disabled={pending || busy}
          className="max-sm:h-11"
        >
          {pending || busy ? "Saving…" : "Change password"}
        </Button>
        <p role="status" className="text-sm text-muted-foreground">
          {state.ok && !edited && "Your password is changed."}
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
