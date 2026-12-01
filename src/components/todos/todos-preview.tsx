import { Circle } from "lucide-react";
import { cn } from "@/lib/utils";

type PreviewList = {
  id: string;
  name: string;
  todos: { id: string; title: string }[]; // open to-dos only
};

const card =
  "aspect-square overflow-hidden rounded-xl border bg-card transition-[box-shadow,border-color] duration-150 ease-out group-hover:border-foreground/60 group-hover:shadow-md motion-reduce:transition-none";

// The To-dos card on the project page: the first lists with their first to-dos, like Basecamp's card.
export function TodosPreview({ lists }: { lists: PreviewList[] }) {
  const shown = lists.slice(0, 2);
  if (shown.length === 0)
    return (
      <div
        className={cn(
          card,
          "flex items-center justify-center border-dashed p-6 text-center",
        )}
      >
        <p className="font-medium">No to-dos yet</p>
      </div>
    );
  return (
    <div className={cn(card, "flex flex-col gap-4 p-4")}>
      {shown.map((l) => (
        <section key={l.id} className="min-w-0">
          <h3 className="truncate text-sm font-semibold" title={l.name}>
            {l.name}
          </h3>
          <ul className="mt-1.5 flex flex-col gap-1">
            {l.todos.slice(0, 3).map((t) => (
              <li
                key={t.id}
                className="flex items-center gap-2 text-sm text-muted-foreground"
              >
                <Circle aria-hidden className="size-3.5 shrink-0" />
                <span className="truncate" title={t.title}>
                  {t.title}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
