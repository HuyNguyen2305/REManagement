"use client";

import { useActionState, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { JOB_TITLE_MAX, PROFILE_NAME_MAX } from "@/lib/profile";
import { submitKeeping } from "@/lib/submit-keeping";
import { updateProfile, type ProfileState } from "@/server/users/profile";

export function ProfileForm({
  name,
  jobTitle,
  email,
}: {
  name: string;
  jobTitle: string;
  email: string;
}) {
  const [busy, start] = useTransition();
  const [edited, setEdited] = useState(false); // "Saved." is hidden once the person edits again
  const [state, action, pending] = useActionState<ProfileState, FormData>(
    async (prev, formData) => {
      const result = await updateProfile(prev, formData);
      setEdited(false);
      return result;
    },
    {},
  );
  return (
    <form
      onChange={() => setEdited(true)}
      onSubmit={submitKeeping(action, start)}
      className="mt-3 flex flex-col gap-4"
    >
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="profile-name">Name</Label>
        <Input
          id="profile-name"
          name="name"
          defaultValue={name}
          maxLength={PROFILE_NAME_MAX}
          autoComplete="name"
          required
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="profile-title">Job title</Label>
        <Input
          id="profile-title"
          name="jobTitle"
          defaultValue={jobTitle}
          maxLength={JOB_TITLE_MAX}
          autoComplete="organization-title"
          placeholder="Lighting designer"
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="profile-email">Email</Label>
        <Input
          id="profile-email"
          value={email}
          readOnly
          aria-describedby="email-note"
        />
        <p id="email-note" className="text-sm text-muted-foreground">
          Your email is how you sign in. Ask an Admin if it needs to change.
        </p>
      </div>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <Button
          type="submit"
          disabled={pending || busy}
          className="max-sm:h-11"
        >
          {pending || busy ? "Saving…" : "Save"}
        </Button>
        <p role="status" className="text-sm text-muted-foreground">
          {state.ok && !edited && "Saved."}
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
