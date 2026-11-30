"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createInvite, type InviteState } from "@/server/invites/actions";

export function InviteForm({ projectId }: { projectId: string }) {
  const [state, action, pending] = useActionState<InviteState, FormData>(
    createInvite.bind(null, projectId),
    {},
  );
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(state.link!);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked: the link is in a selectable field below, so copying by hand still works.
    }
  }

  return (
    <div className="mt-4">
      <form action={action} className="flex flex-col gap-2">
        <Label htmlFor="invite-email">Invite by email</Label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Input
            id="invite-email"
            name="email"
            type="email"
            required
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            enterKeyHint="send"
            placeholder="name@company.com"
            className="h-11 sm:h-9 sm:max-w-sm"
            aria-invalid={!!state.error}
            aria-describedby={state.error ? "invite-error" : undefined}
          />
          <Button
            type="submit"
            size="lg"
            disabled={pending}
            className="max-sm:h-11"
          >
            {pending ? "Creating…" : "Create invite link"}
          </Button>
        </div>
        {state.error && (
          <p
            id="invite-error"
            role="alert"
            className="text-sm text-destructive"
          >
            {state.error}
          </p>
        )}
      </form>

      {state.link && (
        <div
          role="status"
          className="mt-4 flex flex-col gap-2 rounded-xl border p-4"
        >
          <p className="text-sm leading-relaxed">
            Send this link to{" "}
            <span className="font-medium break-all">{state.email}</span>. It
            works once and expires in 7 days. It won&apos;t be shown again.
          </p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Input
              readOnly
              value={state.link}
              aria-label="Invite link"
              onFocus={(e) => e.currentTarget.select()}
              className="h-11 sm:h-9"
            />
            <Button
              type="button"
              variant="outline"
              size="lg"
              onClick={copy}
              className="max-sm:h-11"
            >
              {copied ? "Copied" : "Copy link"}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
