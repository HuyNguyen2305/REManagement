"use client";

import { Plus, X } from "lucide-react";
import { useRouter } from "next/navigation";
import {
  useActionState,
  useEffect,
  useRef,
  useState,
  useTransition,
} from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { REPEATS, REPEAT_LABEL, type Repeat } from "@/lib/calendar";
import { submitKeeping } from "@/lib/submit-keeping";
import {
  createEvent,
  updateEvent,
  type EventState,
} from "@/server/events/actions";
import { NOTES_MAX, TITLE_MAX } from "@/server/events/validate";

type Person = { id: string; name: string };
type EventValues = {
  id?: string;
  title: string;
  startOn: string;
  endOn: string;
  startTime: string | null;
  endTime: string | null;
  notes: string;
  link: string | null;
  circled: boolean;
  repeat: Repeat | null;
  repeatUntil: string | null;
  participantIds: string[];
};

// Basecamp's event form as a modal: name, start -> end, All day, people, Notes, "Post this event" / Cancel.
// Dates and times are the team's wall clock (Vietnam).
export function EventDialog({
  projectId,
  toolId,
  members,
  values,
  trigger,
  triggerClassName,
  defaultOpen,
}: {
  projectId: string;
  toolId: string;
  members: Person[];
  values: EventValues; // defaults for a new event, or the event being edited (it has an id)
  trigger: React.ReactNode;
  triggerClassName: string;
  defaultOpen?: boolean; // open on first render (the project card's "Add an event" link)
}) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const editing = !!values.id;
  const [open, setOpen] = useState(0); // a new key each time it opens resets every field
  const [allDay, setAllDay] = useState(values.startTime === null && editing);
  const [people, setPeople] = useState(values.participantIds);
  const [repeat, setRepeat] = useState(values.repeat ?? "");
  const [notesOpen, setNotesOpen] = useState(!!values.notes);

  useEffect(() => {
    if (defaultOpen && !dialog.current?.open) dialog.current?.showModal();
  }, [defaultOpen]);

  const [, start] = useTransition();
  const [state, action, pending] = useActionState<EventState, FormData>(
    async (prev, formData) => {
      const result = await (editing
        ? updateEvent(projectId, values.id!, prev, formData)
        : createEvent(projectId, toolId, prev, formData));
      if (result.ok) {
        dialog.current?.close();
        router.refresh();
      }
      return result;
    },
    {},
  );

  // The error of a closed attempt is not shown again when the dialog reopens: each result is a new object.
  const [seen, setSeen] = useState<EventState | null>(null);
  const error = state !== seen ? state.error : undefined;
  const byId = new Map(members.map((m) => [m.id, m.name]));
  const field =
    "h-11 rounded-lg border border-input bg-transparent px-2.5 text-base outline-none focus-visible:border-ring sm:h-9 sm:text-sm";

  return (
    <>
      <button
        type="button"
        className={triggerClassName}
        onClick={() => {
          setOpen((n) => n + 1);
          setSeen(state);
          setAllDay(values.startTime === null && editing);
          setPeople(values.participantIds);
          setRepeat(values.repeat ?? "");
          dialog.current?.showModal();
        }}
      >
        {trigger}
      </button>
      <dialog
        ref={dialog}
        aria-label={editing ? "Edit event" : "New event"}
        className="m-auto w-[min(34rem,calc(100vw-1.5rem))] rounded-2xl border bg-card p-5 text-card-foreground shadow-xl backdrop:bg-black/40"
      >
        <form
          key={open}
          onSubmit={submitKeeping(action, start)}
          className="flex flex-col gap-4"
        >
          <div className="flex items-start gap-2">
            <Input
              name="title"
              required
              maxLength={TITLE_MAX}
              defaultValue={values.title}
              autoComplete="off"
              autoFocus
              aria-label="Event name"
              placeholder="Type the name of the event…"
              className="h-12 flex-1 text-lg font-semibold"
            />
            <button
              type="button"
              aria-label="Close"
              onClick={() => dialog.current?.close()}
              className="flex size-11 items-center justify-center rounded-full outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <X aria-hidden className="size-5" />
            </button>
          </div>

          <div className="grid grid-cols-[1fr_auto_1fr] items-start gap-2 rounded-xl border p-3 max-sm:grid-cols-1">
            <div className="flex min-w-0 flex-col gap-2">
              <input
                type="date"
                name="startOn"
                required
                defaultValue={values.startOn}
                aria-label="Start date"
                className={field}
              />
              {!allDay && (
                <input
                  type="time"
                  name="startTime"
                  required
                  defaultValue={values.startTime ?? "09:00"}
                  aria-label="Start time"
                  className={field}
                />
              )}
            </div>
            <span
              aria-hidden
              className="self-center text-muted-foreground max-sm:hidden"
            >
              →
            </span>
            <div className="flex min-w-0 flex-col gap-2">
              <input
                type="date"
                name="endOn"
                required
                defaultValue={values.endOn}
                aria-label="End date"
                className={field}
              />
              {!allDay && (
                <input
                  type="time"
                  name="endTime"
                  required
                  defaultValue={values.endTime ?? "09:30"}
                  aria-label="End time"
                  className={field}
                />
              )}
            </div>
            <label className="col-span-full flex min-h-11 items-center justify-center gap-2 text-sm">
              <input
                type="checkbox"
                name="allDay"
                role="switch"
                checked={allDay}
                onChange={(e) => setAllDay(e.target.checked)}
                className="size-4"
              />
              All day
              <span className="ml-auto text-xs text-muted-foreground">
                Time zone: Vietnam (UTC+7)
              </span>
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm text-muted-foreground">With</span>
            {people.map((id) => (
              <span
                key={id}
                className="inline-flex min-h-8 items-center gap-1 rounded-full bg-muted pl-3 text-sm"
              >
                {byId.get(id) ?? "Someone"}
                <input type="hidden" name="participant" value={id} />
                <button
                  type="button"
                  aria-label={`Remove ${byId.get(id) ?? "person"}`}
                  onClick={() => setPeople(people.filter((p) => p !== id))}
                  className="flex size-8 items-center justify-center rounded-full outline-none hover:bg-foreground/10 focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  <X aria-hidden className="size-3.5" />
                </button>
              </span>
            ))}
            {members.some((m) => !people.includes(m.id)) && (
              <select
                aria-label="Add a person"
                value=""
                onChange={(e) =>
                  e.target.value && setPeople([...people, e.target.value])
                }
                className={`${field} w-40`}
              >
                <option value="">+ Add a person</option>
                {members
                  .filter((m) => !people.includes(m.id))
                  .map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
              </select>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              name="repeat"
              aria-label="Repeat"
              value={repeat}
              onChange={(e) => setRepeat(e.target.value as Repeat | "")}
              className={`${field} w-44`}
            >
              <option value="">Does not repeat</option>
              {REPEATS.map((r) => (
                <option key={r} value={r}>
                  {REPEAT_LABEL[r]}
                </option>
              ))}
            </select>
            {repeat && (
              <label className="flex items-center gap-2 text-sm">
                Until
                <input
                  type="date"
                  name="repeatUntil"
                  defaultValue={values.repeatUntil ?? ""}
                  aria-label="Repeat until (optional)"
                  className={field}
                />
              </label>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Input
              name="link"
              inputMode="url"
              maxLength={2000}
              defaultValue={values.link ?? ""}
              autoComplete="off"
              aria-label="Link"
              placeholder="Link (a meeting room, a document)…"
              className="min-w-0 flex-1"
            />
            <label className="flex min-h-11 items-center gap-2 text-sm sm:min-h-9">
              <input
                type="checkbox"
                name="circled"
                role="switch"
                defaultChecked={values.circled}
                className="size-4"
              />
              Circle event
            </label>
          </div>

          {notesOpen ? (
            <Textarea
              name="notes"
              defaultValue={values.notes}
              maxLength={NOTES_MAX}
              rows={4}
              aria-label="Notes"
              placeholder="Add extra details…"
            />
          ) : (
            <div>
              <button
                type="button"
                onClick={() => setNotesOpen(true)}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border px-3 text-sm outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 sm:min-h-9"
              >
                <Plus aria-hidden className="size-3.5" />
                Notes
              </button>
            </div>
          )}

          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <div className="flex gap-2">
            <Button type="submit" disabled={pending} className="max-sm:h-11">
              {pending
                ? "Saving…"
                : editing
                  ? "Save changes"
                  : "Post this event"}
            </Button>
            <Button
              type="button"
              variant="secondary"
              onClick={() => dialog.current?.close()}
              className="max-sm:h-11"
            >
              Cancel
            </Button>
          </div>
        </form>
      </dialog>
    </>
  );
}
