import { Trash2 } from "lucide-react";

// A small icon button that moves a file or folder to the trash. Sits above a row's stretched link (relative z-10).
export function TrashButton({
  action,
  name,
}: {
  action: () => Promise<void>;
  name: string;
}) {
  return (
    <form action={action} className="relative z-10 shrink-0">
      <button
        type="submit"
        aria-label={`Put ${name} in the trash`}
        title="Put in the trash"
        className="flex size-11 items-center justify-center rounded-full text-muted-foreground outline-none hover:bg-background hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 sm:size-9"
      >
        <Trash2 aria-hidden className="size-4" />
      </button>
    </form>
  );
}
