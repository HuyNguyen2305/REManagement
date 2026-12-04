"use client";

import { useRouter } from "next/navigation";
import { useActionState, useState, useTransition } from "react";
import { DriveLinkIcon } from "@/components/files/drive-link-icon";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { DRIVE_KINDS, driveKind } from "@/lib/links";
import { submitKeeping } from "@/lib/submit-keeping";
import {
  addDriveLink,
  updateDriveLink,
  type DriveLinkState,
} from "@/server/files/links";
import { NAME_MAX, NOTES_MAX, URL_MAX } from "@/server/links/validate";

// Basecamp's "Link a Google Doc" page: a title, the pasted link, what kind of document it is (Doc, Sheet, Slide, Other;
// it picks the icon) and notes. Meet and External links have no kind to pick. Adds a link in `folderId` of the Files tool
// (starting as `initialKind`), or edits `link`. Saved or cancelled, it goes to `back`.
export function DriveLinkForm({
  projectId,
  toolId,
  folderId,
  initialKind,
  link,
  back,
}: {
  projectId: string;
  toolId: string;
  folderId: string | null;
  initialKind?: string;
  link?: {
    id: string;
    kind: string;
    title: string;
    url: string;
    notes: string;
  };
  back: string;
}) {
  const router = useRouter();
  const [kind, setKind] = useState(link?.kind ?? initialKind ?? "doc"); // the icon follows the radio
  const def = driveKind(kind);
  const google = def?.group === "google";
  const [, start] = useTransition();
  const [state, action, pending] = useActionState<DriveLinkState, FormData>(
    async (prev, formData) => {
      const result = await (link
        ? updateDriveLink(projectId, link.id, prev, formData)
        : addDriveLink(projectId, toolId, folderId, prev, formData));
      if (result.ok) router.push(back);
      return result;
    },
    {},
  );

  return (
    <form
      onSubmit={submitKeeping(action, start)}
      className="mt-6 flex max-w-2xl flex-col gap-5"
    >
      <DriveLinkIcon kind={kind} className="size-16" />
      <label className="flex flex-col gap-1 text-sm font-semibold">
        What do you want to call this link?
        <Input
          name="title"
          required
          autoFocus
          maxLength={NAME_MAX}
          autoComplete="off"
          defaultValue={link?.title ?? ""}
          placeholder="Type the title of this…"
          className="h-11 font-normal sm:h-9"
        />
      </label>
      <label className="flex flex-col gap-1 text-sm font-semibold">
        {google
          ? "Paste the Google Drive link here"
          : `Paste the ${def?.name ?? ""} link here`}
        <Input
          name="url"
          type="text"
          inputMode="url"
          required
          maxLength={URL_MAX}
          autoComplete="off"
          defaultValue={link?.url ?? ""}
          placeholder={
            def?.group === "meet"
              ? "e.g. https://meet.google.com/…"
              : google
                ? "e.g. https://docs.google.com/…"
                : "e.g. https://…"
          }
          className="h-11 font-normal sm:h-9"
        />
      </label>
      {!google && <input type="hidden" name="kind" value={kind} />}
      {google && (
        <fieldset className="flex flex-col gap-1">
          <legend className="text-sm font-semibold">
            What kind of document is this?
          </legend>
          <div className="flex flex-wrap gap-x-5">
            {DRIVE_KINDS.filter((k) => k.group === "google").map((k) => (
              <label
                key={k.id}
                className="flex min-h-11 items-center gap-2 text-sm sm:min-h-9"
              >
                <input
                  type="radio"
                  name="kind"
                  value={k.id}
                  checked={kind === k.id}
                  onChange={() => setKind(k.id)}
                  className="size-4"
                />
                {k.label}
              </label>
            ))}
          </div>
        </fieldset>
      )}
      <label className="flex flex-col gap-1 text-sm font-semibold">
        Notes
        <Textarea
          name="notes"
          rows={4}
          maxLength={NOTES_MAX}
          defaultValue={link?.notes ?? ""}
          placeholder="Add any notes here…"
          className="font-normal"
        />
      </label>
      {state.error && (
        <p role="alert" className="text-sm text-destructive">
          {state.error}
        </p>
      )}
      <div className="flex gap-2">
        <Button type="submit" disabled={pending} className="max-sm:h-11">
          {pending ? "Saving…" : link ? "Save changes" : "Post this"}
        </Button>
        <Button
          type="button"
          variant="secondary"
          onClick={() => router.push(back)}
          className="max-sm:h-11"
        >
          Cancel
        </Button>
      </div>
    </form>
  );
}
