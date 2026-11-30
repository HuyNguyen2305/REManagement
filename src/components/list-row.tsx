import { Avatar } from "@/components/avatar";

// One person or item per row: avatar, two lines that truncate (full text on hover), optional trailing control.
export function ListRow({
  name,
  title,
  subtitle,
  trailing,
}: {
  name: string;
  title: string;
  subtitle?: React.ReactNode;
  trailing?: React.ReactNode;
}) {
  return (
    <li className="flex items-center gap-3 px-4 py-3">
      <Avatar name={name} />
      <div className="min-w-0 flex-1">
        <p title={title} className="truncate leading-relaxed font-medium">
          {title}
        </p>
        {subtitle && (
          <p className="truncate text-sm leading-relaxed text-muted-foreground">
            {subtitle}
          </p>
        )}
      </div>
      {trailing && <div className="shrink-0">{trailing}</div>}
    </li>
  );
}
