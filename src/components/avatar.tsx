import { initials } from "@/lib/initials";
import { cn } from "@/lib/utils";

// Same name, same colour, so people are recognisable at a glance. Hues stay in the blue-teal range of the brand.
function hue(name: string) {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.codePointAt(0)!) >>> 0;
  return 195 + (h % 70);
}

// Decorative: the name is always shown or labelled next to it.
export function Avatar({
  name,
  className,
}: {
  name: string;
  className?: string;
}) {
  return (
    <span
      aria-hidden
      className={cn(
        "inline-flex size-9 shrink-0 items-center justify-center rounded-full text-xs font-medium text-white select-none",
        className,
      )}
      style={{ backgroundColor: `oklch(0.45 0.11 ${hue(name)})` }}
    >
      {initials(name)}
    </span>
  );
}

export function AvatarStack({
  people,
  max = 5,
  className,
}: {
  people: { id: string; name: string }[];
  max?: number;
  className?: string;
}) {
  const shown = people.slice(0, max);
  const extra = people.length - shown.length;
  return (
    <div
      role="img"
      aria-label={`${people.length} ${people.length === 1 ? "member" : "members"}: ${people.map((p) => p.name).join(", ")}`}
      className="flex items-center"
    >
      {shown.map((p, i) => (
        <Avatar
          key={p.id}
          name={p.name}
          className={cn("size-7 ring-2 ring-card", i > 0 && "-ml-2", className)}
        />
      ))}
      {extra > 0 && (
        <span className="ml-1.5 text-xs text-muted-foreground">+{extra}</span>
      )}
    </div>
  );
}
