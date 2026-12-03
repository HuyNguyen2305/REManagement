import { Plus } from "lucide-react";
import { BackLink } from "@/components/back-link";
import { LinkDialog } from "@/components/links/link-dialog";
import { LinkIcon } from "@/components/links/link-icon";
import { PanelBar, PageFrame, Workspace } from "@/components/workspace";
import { LINK_SERVICES } from "@/lib/links";
import { requireMember } from "@/server/access";

// Basecamp's "Add an external link to another service": one tile per service; a tile opens the link dialog.
// Only Google and a plain link for now (the team's tools); more services are one line each in src/lib/links.ts.
export default async function NewLinkPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { project } = await requireMember(id);

  return (
    <PageFrame>
      <Workspace>
        <PanelBar>
          <BackLink href={`/projects/${project.id}`} label={project.name} />
        </PanelBar>
        <h1 className="display-title mt-8 text-2xl sm:text-3xl">
          Add an external link to another service
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
          If you use other products besides REManagement to work together, you
          can link to them from this project. The links show below the tools.
        </p>
        <ul className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {LINK_SERVICES.map((s) => (
            <li key={s.id}>
              <LinkDialog
                projectId={project.id}
                service={s.id}
                goTo={`/projects/${project.id}`}
                triggerClassName="flex min-h-36 w-full flex-col items-center justify-center gap-2 rounded-xl border bg-card p-3 text-center outline-none transition-[border-color,translate] duration-150 ease-out hover:-translate-y-0.5 hover:border-foreground/60 focus-visible:ring-3 focus-visible:ring-ring/50 motion-reduce:transition-none"
                trigger={
                  <>
                    <LinkIcon service={s.id} className="size-12" />
                    <span className="break-words">{s.name}</span>
                    <span className="inline-flex items-center gap-1 text-sm text-primary">
                      <Plus aria-hidden className="size-3.5" />
                      Add
                    </span>
                  </>
                }
              />
            </li>
          ))}
        </ul>
      </Workspace>
    </PageFrame>
  );
}
