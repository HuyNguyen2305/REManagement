import { Avatar } from "@/components/avatar";
import { shortName } from "@/lib/format";

// Small avatar chips with short names ("Cheryl W."), like Basecamp's to-do rows.
export function Assignees({
  people,
}: {
  people: { id: string; name: string }[];
}) {
  return (
    <>
      {people.map((p) => (
        <span
          key={p.id}
          title={p.name}
          className="inline-flex items-center gap-1 text-sm text-muted-foreground"
        >
          <Avatar name={p.name} className="size-5 text-[0.55rem]" />
          {shortName(p.name)}
        </span>
      ))}
    </>
  );
}
