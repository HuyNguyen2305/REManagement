"use client";

import { Smile } from "lucide-react";
import type { RefObject } from "react";
import { Popover } from "@/components/popover";
import { EMOJI_GROUPS, putEmoji } from "@/lib/emoji";
import { useOpenUp } from "@/lib/use-open-up";
import { cn } from "@/lib/utils";

// A smiley that opens a small grid of work emojis and puts the picked one into `target` at the cursor (or over the selection).
// The box stays focused and keeps its limit.
export function EmojiButton({
  target,
  className,
}: {
  target: RefObject<HTMLTextAreaElement | null>;
  className?: string;
}) {
  const [up, decide] = useOpenUp(300);
  return (
    <span onClickCapture={decide} className="inline-flex">
      <Popover
        label="Add an emoji"
        trigger={<Smile aria-hidden className="size-5" />}
        triggerClassName={cn(
          "size-11 justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground group-open/pop:bg-muted group-open/pop:text-foreground sm:size-9",
          className,
        )}
        panelClassName={cn(
          "right-0 max-h-64 w-72 overflow-y-auto p-2",
          up ? "bottom-full mt-0 mb-2 origin-bottom-right" : "origin-top-right",
        )}
      >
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
                  aria-label={e}
                  // Keep the cursor in the box while a button is pressed.
                  onMouseDown={(ev) => ev.preventDefault()}
                  onClick={() => target.current && putEmoji(target.current, e)}
                  className="flex size-10 items-center justify-center rounded-md text-xl outline-none hover:bg-muted focus-visible:bg-muted sm:size-9"
                >
                  {e}
                </button>
              ))}
            </div>
          </div>
        ))}
      </Popover>
    </span>
  );
}
