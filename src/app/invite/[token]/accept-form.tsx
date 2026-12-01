"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PASSWORD_HINT } from "@/lib/invite";
import { acceptInvite, type AcceptState } from "@/server/invites/actions";

export function AcceptForm({
  token,
  needsPassword,
}: {
  token: string;
  needsPassword: boolean;
}) {
  const [state, action, pending] = useActionState<AcceptState, FormData>(
    acceptInvite.bind(null, token),
    {},
  );

  return (
    <form action={action} className="mt-6 flex flex-col gap-3">
      {needsPassword && (
        <>
          <Label htmlFor="password">Choose a password</Label>
          <Input
            id="password"
            name="password"
            type="password"
            autoComplete="new-password"
            minLength={8}
            required
          />
          <p className="text-sm text-muted-foreground">{PASSWORD_HINT}</p>
        </>
      )}
      <Button
        type="submit"
        size="lg"
        disabled={pending}
        className="max-sm:h-11 sm:self-start"
      >
        {pending ? "Joining…" : "Join project"}
      </Button>
      {state.error && (
        <p role="alert" className="text-sm leading-relaxed text-destructive">
          {state.error}
        </p>
      )}
    </form>
  );
}
