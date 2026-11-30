"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { acceptInvite, type AcceptState } from "@/server/invites/actions";

export function AcceptForm({
  token,
  projectName,
}: {
  token: string;
  projectName: string;
}) {
  const [state, action, pending] = useActionState<AcceptState>(
    () => acceptInvite(token),
    {},
  );

  if (state.sent)
    return (
      <p role="status" className="mt-6 leading-relaxed">
        You&apos;re in. We sent a sign-in link to{" "}
        <span className="font-medium break-all">{state.email}</span>. Open it to
        reach {projectName}.
      </p>
    );

  return (
    <form action={action} className="mt-6 flex flex-col gap-3">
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
