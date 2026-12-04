import { File as FileIcon, FileText, Folder, Link2, Undo2 } from "lucide-react";
import { BackLink } from "@/components/back-link";
import { EmptyState } from "@/components/empty-state";
import { PageFrame, PanelBar, Workspace } from "@/components/workspace";
import { formatShortDate, formatSize } from "@/lib/format";
import { requireMember } from "@/server/access";
import { listTrash } from "@/server/files/queries";
import { restoreItem } from "@/server/files/trash";

const TRASH_DAYS = 30;

// Everything put in the trash in this project. Items older than 30 days are purged by a daily job (step 22).
export default async function TrashPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { project } = await requireMember(id);
  const items = await listTrash(project.id);

  return (
    <PageFrame>
      <Workspace>
        <PanelBar>
          <BackLink href={`/projects/${project.id}`} label={project.name} />
        </PanelBar>
        <h1 className="display-title mt-8 text-2xl sm:text-3xl">Trash</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Items stay here for {TRASH_DAYS} days, then they are deleted for good.
        </p>

        <div className="mt-6">
          {items.length === 0 ? (
            <EmptyState title="The trash is empty" />
          ) : (
            <ul className="divide-y rounded-xl border bg-card">
              {items.map((i) => {
                const Icon =
                  i.kind === "folder"
                    ? Folder
                    : i.kind === "link"
                      ? Link2
                      : i.kind === "doc"
                        ? FileText
                        : FileIcon;
                return (
                  <li key={i.id} className="flex items-center gap-3 px-4 py-2">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-muted">
                      <Icon aria-hidden className="size-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p title={i.name} className="truncate font-medium">
                        {i.name}
                      </p>
                      <p className="truncate text-sm text-muted-foreground">
                        {i.size !== null && `${formatSize(i.size)} · `}
                        {i.byName} · {formatShortDate(i.deletedAt)} ·{" "}
                        {i.daysLeft} {i.daysLeft === 1 ? "day" : "days"} left
                      </p>
                    </div>
                    <form
                      action={restoreItem.bind(null, project.id, i.kind, i.id)}
                    >
                      <button
                        type="submit"
                        className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 sm:min-h-9"
                      >
                        <Undo2 aria-hidden className="size-4" />
                        Restore
                      </button>
                    </form>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </Workspace>
    </PageFrame>
  );
}
