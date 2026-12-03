"use client";

import { X } from "lucide-react";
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
import {
  EVENING,
  FREQUENCIES,
  MORNING,
  shortDay,
  WEEK_ORDER,
  WEEKDAY_NAMES,
  type Frequency,
} from "@/lib/checkins";
import { submitKeeping } from "@/lib/submit-keeping";
import type { CheckinState } from "@/server/checkins/actions";
import { QUESTION_MAX } from "@/server/checkins/validate";

export type QuestionValues = {
  text: string;
  frequency: string;
  weekdays: number[];
  atTime: string;
  askedIds: string[];
};

const NEW: QuestionValues = {
  text: "",
  frequency: "daily",
  weekdays: [1, 2, 3, 4, 5],
  atTime: MORNING,
  askedIds: [],
};
const FIELD =
  "h-11 rounded-lg border border-input bg-transparent px-2.5 text-base outline-none focus-visible:border-ring sm:h-9 sm:text-sm";

// The new-question form, laid out like Basecamp's: the question, how often (daily on chosen days, weekly, every other week,
// monthly on the first), at what time (9:00am, 4:30pm or your own), and who to ask. One dialog for adding and editing.
export function QuestionDialog({
  heading,
  action,
  members,
  initial,
  open,
  onClose,
}: {
  heading: string;
  action: (prev: CheckinState, formData: FormData) => Promise<CheckinState>;
  members: { id: string; name: string }[];
  initial?: QuestionValues;
  open: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [round, setRound] = useState(0); // a new key resets the fields when it opens
  const start0 = initial ?? NEW;
  const [frequency, setFrequency] = useState<Frequency>(
    start0.frequency as Frequency,
  );
  const [when, setWhen] = useState(
    start0.atTime === MORNING
      ? "morning"
      : start0.atTime === EVENING
        ? "evening"
        : "custom",
  );
  const [, start] = useTransition();
  const [state, dispatch, pending] = useActionState<CheckinState, FormData>(
    async (prev, formData) => {
      const result = await action(prev, formData);
      if (result.ok) {
        router.refresh();
        dialog.current?.close();
      }
      return result;
    },
    {},
  );
  const [seen, setSeen] = useState<CheckinState | null>(null);
  const error = state !== seen ? state.error : undefined;

  useEffect(() => {
    const d = dialog.current;
    if (open && d && !d.open) {
      setSeen(state);
      setFrequency(start0.frequency as Frequency);
      setWhen(
        start0.atTime === MORNING
          ? "morning"
          : start0.atTime === EVENING
            ? "evening"
            : "custom",
      );
      setRound((n) => n + 1);
      d.showModal();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only an opening resets the form
  }, [open]);

  const one = start0.weekdays[0] ?? 1;
  const radio = "size-4 accent-primary";
  return (
    <dialog
      ref={dialog}
      aria-label={heading}
      onClose={onClose}
      className="m-auto w-[min(34rem,calc(100vw-1.5rem))] rounded-2xl border bg-card p-5 text-card-foreground shadow-xl backdrop:bg-black/40"
    >
      <form
        key={round}
        onSubmit={submitKeeping(dispatch, start)}
        className="flex flex-col gap-4"
      >
        <div className="flex items-start justify-between gap-2">
          <h2 className="display-title text-xl">{heading}</h2>
          <button
            type="button"
            aria-label="Close"
            onClick={() => dialog.current?.close()}
            className="-mt-1 -mr-2 flex size-11 items-center justify-center rounded-full outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <X aria-hidden className="size-5" />
          </button>
        </div>

        <label className="flex flex-col gap-1 text-sm font-semibold">
          What question do you want to ask?
          <Input
            name="text"
            required
            autoFocus
            maxLength={QUESTION_MAX}
            autoComplete="off"
            defaultValue={start0.text}
            placeholder="Type your question…"
            className="h-11 font-normal sm:h-9"
          />
        </label>

        <fieldset className="flex flex-col gap-2">
          <legend className="text-sm font-semibold">How often?</legend>
          {FREQUENCIES.map((f) => (
            <div key={f.id} className="flex flex-wrap items-center gap-2">
              <label className="flex min-h-11 items-center gap-2 text-sm sm:min-h-9">
                <input
                  type="radio"
                  name="frequency"
                  value={f.id}
                  checked={frequency === f.id}
                  onChange={() => setFrequency(f.id)}
                  className={radio}
                />
                {f.name}
                {f.id === "daily" ? " on…" : "…"}
              </label>
              {f.id === "daily" && frequency === "daily" && (
                <div
                  role="group"
                  aria-label="Days"
                  className="flex flex-wrap gap-1.5"
                >
                  {WEEK_ORDER.map((d) => (
                    <label key={d} className="cursor-pointer">
                      <input
                        type="checkbox"
                        name="day"
                        value={d}
                        defaultChecked={start0.weekdays.includes(d)}
                        className="peer sr-only"
                      />
                      <span className="flex min-h-11 min-w-11 items-center justify-center rounded-full border border-input px-2 text-xs transition-colors peer-checked:border-primary peer-checked:bg-primary peer-checked:text-primary-foreground peer-focus-visible:ring-3 peer-focus-visible:ring-ring/50 sm:min-h-8 sm:min-w-10">
                        {shortDay(d)}
                      </span>
                    </label>
                  ))}
                </div>
              )}
              {f.id !== "daily" && frequency === f.id && (
                <select
                  name="weekday"
                  aria-label="Day of the week"
                  defaultValue={one}
                  className={FIELD}
                >
                  {WEEK_ORDER.map((d) => (
                    <option key={d} value={d}>
                      {WEEKDAY_NAMES[d]}
                    </option>
                  ))}
                </select>
              )}
            </div>
          ))}
        </fieldset>

        <fieldset className="flex flex-col gap-1">
          <legend className="text-sm font-semibold">
            At what time of day?
          </legend>
          <label className="flex min-h-11 items-center gap-2 text-sm sm:min-h-9">
            <input
              type="radio"
              name="when"
              value="morning"
              checked={when === "morning"}
              onChange={() => setWhen("morning")}
              className={radio}
            />
            Beginning of the day (9:00am)
          </label>
          <label className="flex min-h-11 items-center gap-2 text-sm sm:min-h-9">
            <input
              type="radio"
              name="when"
              value="evening"
              checked={when === "evening"}
              onChange={() => setWhen("evening")}
              className={radio}
            />
            End of the day (4:30pm)
          </label>
          <div className="flex min-h-11 items-center gap-2 text-sm sm:min-h-9">
            <label className="flex items-center gap-2">
              <input
                type="radio"
                name="when"
                value="custom"
                checked={when === "custom"}
                onChange={() => setWhen("custom")}
                className={radio}
              />
              Let me pick a time…
            </label>
            {when === "custom" && (
              <Input
                type="time"
                name="customTime"
                aria-label="Time of day"
                required
                defaultValue={
                  start0.atTime === MORNING || start0.atTime === EVENING
                    ? "12:00"
                    : start0.atTime
                }
                className="h-11 w-fit sm:h-9"
              />
            )}
          </div>
        </fieldset>

        <fieldset className="flex flex-col gap-2">
          <legend className="text-sm font-semibold">
            Who do you want to ask?
          </legend>
          <div className="flex flex-wrap gap-2">
            {members.map((m) => (
              <label key={m.id} className="cursor-pointer">
                <input
                  type="checkbox"
                  name="asked"
                  value={m.id}
                  defaultChecked={start0.askedIds.includes(m.id)}
                  className="peer sr-only"
                />
                <span className="flex min-h-11 items-center rounded-full border border-input bg-card px-3 text-sm transition-colors peer-checked:border-primary peer-checked:bg-primary peer-checked:text-primary-foreground peer-focus-visible:ring-3 peer-focus-visible:ring-ring/50 sm:min-h-9">
                  {m.name}
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={pending} className="max-sm:h-11">
            {pending ? "Saving…" : initial ? "Save" : "Start asking"}
          </Button>
          <Button
            type="button"
            variant="secondary"
            onClick={() => dialog.current?.close()}
            className="max-sm:h-11"
          >
            Never mind
          </Button>
        </div>
      </form>
    </dialog>
  );
}
