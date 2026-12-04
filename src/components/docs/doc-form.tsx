"use client";

import { useRouter } from "next/navigation";
import { useActionState, useState, useTransition } from "react";
import { RichEditor } from "@/components/messages/rich-editor";
import { Button } from "@/components/ui/button";
import { uploadDocImage } from "@/lib/upload-client";
import { Input } from "@/components/ui/input";
import {
  deleteDraft,
  discardDraft,
  type DocState,
} from "@/server/docs/actions";
import { TITLE_MAX } from "@/server/messages/validate";

// The doc editor. A draft has "Save draft" and "Post this document"; a posted doc has "Save changes".
// "Never mind" throws away a blank new draft, and otherwise just goes back. A draft with saved work is only deleted by
// "Delete draft", after a confirm.
export function DocForm({
  action,
  projectId,
  docId,
  initial,
  posted,
  docHref,
  backHref,
}: {
  action: (prev: DocState, formData: FormData) => Promise<DocState>;
  projectId: string;
  docId: string;
  initial: { title: string; body: string };
  posted: boolean;
  docHref: string; // the doc's page, where a post or a save ends up
  backHref: string; // the folder a discarded draft goes back to
}) {
  const router = useRouter();
  const [body, setBody] = useState(initial.body);
  const [saved, setSaved] = useState(false);
  const [confirming, setConfirming] = useState(false);
  // A draft with saved work gets "Delete draft"; a first "Save draft" makes a blank one count too.
  const [hadWork, setHadWork] = useState(
    !posted && (!!initial.title || !!initial.body),
  );
  const [, start] = useTransition();
  const [leaving, leave] = useTransition();
  const [state, formAction, pending] = useActionState<DocState, FormData>(
    async (prev, formData) => {
      const result = await action(prev, formData);
      if (result.ok) {
        if (posted || formData.get("intent") === "post") router.push(docHref);
        else {
          setSaved(true);
          setHadWork(true);
        }
      }
      return result;
    },
    {},
  );

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        setSaved(false);
        // The button that was pressed says whether this is a draft save or a post.
        const submitter = (e.nativeEvent as SubmitEvent).submitter;
        const formData = new FormData(e.currentTarget, submitter);
        start(() => formAction(formData));
      }}
      className="mt-6 flex flex-col gap-4"
    >
      <Input
        name="title"
        maxLength={TITLE_MAX}
        defaultValue={initial.title}
        autoComplete="off"
        aria-label="Title"
        placeholder="Type a title…"
        onChange={() => setSaved(false)}
        aria-invalid={!!state.error}
        className="h-12 text-lg font-semibold sm:h-12"
      />
      <RichEditor
        label="Doc"
        tables
        uploadImage={(file) => uploadDocImage(projectId, docId, file)}
        initial={initial.body}
        onChange={(html) => {
          setBody(html);
          setSaved(false);
        }}
      />
      <input type="hidden" name="body" value={body} />
      {state.error && (
        <p role="alert" className="text-sm text-destructive">
          {state.error}
        </p>
      )}
      {saved && !state.error && (
        <p role="status" className="text-sm text-muted-foreground">
          Draft saved.
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button
          type="submit"
          name="intent"
          value="post"
          disabled={pending || leaving}
          className="max-sm:h-11"
        >
          {pending ? "Saving…" : posted ? "Save changes" : "Post this document"}
        </Button>
        {!posted && (
          <Button
            type="submit"
            name="intent"
            value="draft"
            variant="outline"
            disabled={pending || leaving}
            className="max-sm:h-11"
          >
            Save draft
          </Button>
        )}
        <Button
          type="button"
          variant="secondary"
          disabled={pending || leaving}
          onClick={() =>
            leave(async () => {
              if (!posted && !hadWork) await discardDraft(projectId, docId);
              router.push(posted ? docHref : backHref);
            })
          }
          className="max-sm:h-11"
        >
          Never mind
        </Button>
        {hadWork &&
          (confirming ? (
            <span className="flex items-center gap-2" role="alert">
              <span className="text-sm">Delete this draft for good?</span>
              <Button
                type="button"
                variant="destructive"
                disabled={pending || leaving}
                onClick={() =>
                  leave(async () => {
                    await deleteDraft(projectId, docId);
                    router.push(backHref);
                  })
                }
                className="max-sm:h-11"
              >
                Delete
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={() => setConfirming(false)}
                className="max-sm:h-11"
              >
                Keep
              </Button>
            </span>
          ) : (
            <Button
              type="button"
              variant="ghost"
              onClick={() => setConfirming(true)}
              className="text-destructive max-sm:h-11"
            >
              Delete draft
            </Button>
          ))}
      </div>
    </form>
  );
}
