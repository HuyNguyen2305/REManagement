"use client";

import { Trash2 } from "lucide-react";
import { PendingButton } from "@/components/pending-button";
import { Popover } from "@/components/popover";
import { Button, buttonVariants } from "@/components/ui/button";
import { setToolOn } from "@/server/projects/tools";

// The small trash icon on a tool card (shown on hover). Two steps: it only hides the tool, and Customize tools turns it back on.
export function RemoveToolButton({
  projectId,
  toolId,
  name,
}: {
  projectId: string;
  toolId: string;
  name: string;
}) {
  return (
    <Popover
      label={`Remove ${name}`}
      trigger={<Trash2 aria-hidden className="size-3.5" />}
      triggerClassName="size-6 min-h-0 justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-destructive max-sm:size-11"
      panelClassName="right-0 bottom-full mb-2 mt-0 w-64 origin-bottom-right"
    >
      <form
        action={setToolOn.bind(null, projectId, toolId, false)}
        className="flex flex-col gap-2"
      >
        <p className="text-sm">
          Remove {name} from this project? Its content is kept. Customize tools
          turns it back on.
        </p>
        <PendingButton
          className={`${buttonVariants({ variant: "destructive" })} max-sm:h-11`}
        >
          Yes, remove
        </PendingButton>
        <Button
          type="button"
          variant="secondary"
          data-close
          className="max-sm:h-11"
        >
          Never mind
        </Button>
      </form>
    </Popover>
  );
}
