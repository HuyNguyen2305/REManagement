import Link from "next/link";

type Item = {
  id: string;
  summary: string;
  createdAt: Date;
  actorName: string;
  projectId: string;
  projectName: string;
};

// Newest first. showProject adds the project name (home feed); inside a project it would repeat itself.
export function ActivityList({
  items,
  showProject,
}: {
  items: Item[];
  showProject?: boolean;
}) {
  return (
    <ul className="divide-y rounded-xl border">
      {items.map((a) => (
        <li key={a.id} className="px-4 py-3 text-sm leading-relaxed">
          <p className="break-words">
            <span className="font-medium">{a.actorName}</span> {a.summary}
          </p>
          <p className="mt-0.5 flex min-w-0 gap-2 text-xs text-muted-foreground">
            <time dateTime={a.createdAt.toISOString()} className="shrink-0">
              {a.createdAt.toLocaleDateString("en-GB", {
                day: "numeric",
                month: "short",
              })}
            </time>
            {showProject && (
              <Link
                href={`/projects/${a.projectId}`}
                title={a.projectName}
                className="truncate underline-offset-2 hover:underline"
              >
                {a.projectName}
              </Link>
            )}
          </p>
        </li>
      ))}
    </ul>
  );
}
