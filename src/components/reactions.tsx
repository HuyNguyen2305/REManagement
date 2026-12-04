"use client";

import { Plus, Rocket } from "lucide-react";
import { useState, useTransition } from "react";
import { Avatar } from "@/components/avatar";
import { Popover } from "@/components/popover";
import { EMOJI_GROUPS } from "@/lib/emoji";
import { type Boost, QUICK_EMOJIS } from "@/lib/reactions";
import { useOpenUp } from "@/lib/use-open-up";
import { cn } from "@/lib/utils";
import { toggleReaction } from "@/server/reactions/actions";

// Basecamp's boosts: one pill per boost (the person's avatar and their emoji), then a rocket that opens a quick row of emojis
// and a "…" for the whole picker. Click your own pill to take it back.
// `pillsOnly` (a chat line) shows just the pills: boosting there goes through the line's "..." menu.
export function Reactions({
  projectId,
  type,
  id,
  viewerId,
  items,
  pillsOnly = false,
  className,
}: {
  projectId: string;
  type: string;
  id: string;
  viewerId: string;
  items: Boost[];
  pillsOnly?: boolean;
  className?: string;
}) {
  const [busy, start] = useTransition();
  const [up, decide] = useOpenUp(340);
  const [more, setMore] = useState(false);
  const toggle = (emoji: string) => {
    setMore(false);
    start(async () => {
      await toggleReaction(projectId, type, id, emoji);
    });
  };
  const mineOf = (emoji: string) =>
    items.some((b) => b.userId === viewerId && b.emoji === emoji);

  return (
    <div
      className={cn(
        "flex flex-wrap items-center gap-1.5 transition-opacity",
        busy && "opacity-60",
        className,
      )}
    >
      {items.map((b) =>
        b.userId === viewerId ? (
          <button
            key={`${b.userId}${b.emoji}`}
            type="button"
            onClick={() => toggle(b.emoji)}
            aria-label={`Take back your ${b.emoji}`}
            title="Your boost: click to take it back"
            className={PILL}
          >
            <Avatar name={b.name} className="size-6 text-[0.55rem]" />
            <span className="text-base leading-none">{b.emoji}</span>
          </button>
        ) : (
          <span
            key={`${b.userId}${b.emoji}`}
            title={`${b.name} boosted with ${b.emoji}`}
            className={cn(PILL, "cursor-default")}
          >
            <Avatar name={b.name} className="size-6 text-[0.55rem]" />
            <span className="text-base leading-none">{b.emoji}</span>
          </span>
        ),
      )}
      {!pillsOnly && (
        <span onClickCapture={decide} className="inline-flex">
          <Popover
            label="Boost"
            trigger={<Rocket aria-hidden className="size-4" />}
            triggerClassName={cn(
              "size-9 justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground group-open/pop:bg-muted group-open/pop:text-foreground max-sm:size-11",
            )}
            panelClassName={cn(
              "left-0 w-[22rem] max-w-[calc(100vw-2rem)] p-2",
              up
                ? "bottom-full mt-0 mb-2 origin-bottom-left"
                : "origin-top-left",
            )}
          >
            <div className="flex items-center gap-0.5">
              {QUICK_EMOJIS.map((e) => (
                <button
                  key={e}
                  type="button"
                  data-close
                  aria-label={mineOf(e) ? `Take back ${e}` : `Boost with ${e}`}
                  aria-pressed={mineOf(e)}
                  onClick={() => toggle(e)}
                  className={cn(
                    "flex size-10 items-center justify-center rounded-md text-xl outline-none hover:bg-muted focus-visible:bg-muted sm:size-9",
                    mineOf(e) && "bg-muted",
                  )}
                >
                  {e}
                </button>
              ))}
              <button
                type="button"
                aria-label="More emojis"
                aria-expanded={more}
                onClick={() => setMore((m) => !m)}
                className="flex size-10 items-center justify-center rounded-md text-muted-foreground outline-none hover:bg-muted focus-visible:bg-muted sm:size-9"
              >
                <Plus aria-hidden className="size-5" />
              </button>
            </div>
            {more && (
              <div className="mt-1 max-h-56 overflow-y-auto border-t pt-1">
                {EMOJI_GROUPS.map((g) => (
                  <div key={g.name} role="group" aria-label={g.name}>
                    <p className="px-1 pt-1 pb-0.5 text-xs text-muted-foreground">
                      {g.name}
                    </p>
                    <div className="grid grid-cols-7">
                      {g.emojis.map((e) => (
                        <button
                          key={e}
                          type="button"
                          data-close
                          aria-label={
                            mineOf(e) ? `Take back ${e}` : `Boost with ${e}`
                          }
                          onClick={() => toggle(e)}
                          className={cn(
                            "flex size-10 items-center justify-center rounded-md text-xl outline-none hover:bg-muted focus-visible:bg-muted sm:size-9",
                            mineOf(e) && "bg-muted",
                          )}
                        >
                          {e}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Popover>
        </span>
      )}
    </div>
  );
}

const PILL =
  "inline-flex h-7 items-center gap-1 rounded-full bg-muted py-0.5 pr-2 pl-0.5 outline-none focus-visible:ring-3 focus-visible:ring-ring/50";
