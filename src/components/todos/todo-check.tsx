"use client";

import { Check } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { cn } from "@/lib/utils";
import { setTodoDone } from "@/server/todos/actions";

// The round checkbox in front of a to-do: click to complete it, click again to reopen.
export function TodoCheck({
  projectId,
  todoId,
  title,
  done,
}: {
  projectId: string;
  todoId: string;
  title: string;
  done: boolean;
}) {
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={done}
      aria-label={title}
      disabled={pending}
      onClick={() =>
        start(async () => {
          // An error means the to-do is gone: refresh so it leaves the list instead of the click doing nothing.
          const r = await setTodoDone(projectId, todoId, !done);
          if (r.error) router.refresh();
        })
      }
      // The padding makes a 44px touch target around the 20px circle.
      className="relative z-10 -m-3 flex size-11 shrink-0 items-center justify-center rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-60"
    >
      <span
        className={cn(
          "flex size-5 items-center justify-center rounded-full border-2 transition-colors duration-150 motion-reduce:transition-none",
          done
            ? "border-emerald-600 bg-emerald-600 text-white"
            : "border-foreground/50 hover:border-foreground",
        )}
      >
        {done && <Check aria-hidden className="size-3" strokeWidth={3} />}
      </span>
    </button>
  );
}
