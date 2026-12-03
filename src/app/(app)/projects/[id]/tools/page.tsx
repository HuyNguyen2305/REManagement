import { Plus } from "lucide-react";
import { BackLink } from "@/components/back-link";
import { DeleteToolLink } from "@/components/delete-tool-link";
import { RenameName } from "@/components/files/rename-name";
import { PendingButton } from "@/components/pending-button";
import { ToolIcon } from "@/components/tool-icon";
import { PanelBar, PageFrame, Workspace } from "@/components/workspace";
import { TOOLS } from "@/lib/tools";
import { cn } from "@/lib/utils";
import { requireMember } from "@/server/access";
import { listTools } from "@/server/projects/queries";
import { addTool, setToolOn } from "@/server/projects/tools";

// Basecamp's "Customize this project": every tool of the project with its name and an On/Off switch, and a way to
// add another one, of any kind: a project can hold several Files tools, each with its own name and content.
export default async function CustomizeToolsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { project, user } = await requireMember(id);
  const tools = await listTools(project.id);

  return (
    <PageFrame>
      <Workspace>
        <PanelBar>
          <BackLink href={`/projects/${project.id}`} label={project.name} />
        </PanelBar>
        <h1 className="display-title mt-8 text-2xl sm:text-3xl">
          Customize this project
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Rename a tool, switch it off to hide it (its content is kept), or add
          another one. Admins can also delete a tool for good. Two Files tools
          can be called Drawings and Contracts.
        </p>

        {tools.length > 0 && (
          <ul className="mt-6 divide-y rounded-xl border">
            {tools.map((t) => {
              const on = !t.removedAt;
              return (
                <li key={t.id} className="flex items-center gap-3 px-4 py-3">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-muted">
                    <ToolIcon id={t.kind} className="size-4" />
                  </span>
                  <div className="min-w-0 flex-1 font-medium break-words">
                    <RenameName
                      kind="tool"
                      projectId={project.id}
                      id={t.id}
                      name={t.name}
                    />
                  </div>
                  {user.role === "admin" && (
                    <DeleteToolLink
                      projectId={project.id}
                      tool={{ id: t.id, name: t.name }}
                    />
                  )}
                  <form action={setToolOn.bind(null, project.id, t.id, !on)}>
                    <button
                      type="submit"
                      role="switch"
                      aria-checked={on}
                      aria-label={t.name}
                      className="flex min-h-11 min-w-11 items-center justify-center rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                    >
                      <span
                        className={cn(
                          "flex h-7 w-14 items-center rounded-full px-1 text-xs font-medium transition-colors duration-150 motion-reduce:transition-none",
                          on
                            ? "justify-start bg-primary text-primary-foreground"
                            : "justify-end border-2 border-foreground/40 bg-muted text-muted-foreground",
                        )}
                      >
                        {on ? "On" : "Off"}
                      </span>
                    </button>
                  </form>
                </li>
              );
            })}
          </ul>
        )}

        <h2 className="mt-10 text-lg font-semibold">Add another tool</h2>
        <ul className="mt-3 divide-y rounded-xl border">
          {TOOLS.map((t) => (
            <li key={t.id} className="flex items-center gap-3 px-4 py-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-muted">
                <ToolIcon id={t.id} className="size-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-medium">{t.name}</p>
                <p className="text-sm text-muted-foreground">{t.description}</p>
              </div>
              <form action={addTool.bind(null, project.id, t.id)}>
                <PendingButton className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border px-3 text-sm font-medium outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50 sm:min-h-9">
                  <Plus aria-hidden className="size-4" />
                  Add
                </PendingButton>
              </form>
            </li>
          ))}
        </ul>
      </Workspace>
    </PageFrame>
  );
}
