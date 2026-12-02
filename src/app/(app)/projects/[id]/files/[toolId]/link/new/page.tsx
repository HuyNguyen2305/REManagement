import { notFound } from "next/navigation";
import { BackLink } from "@/components/back-link";
import { DriveLinkForm } from "@/components/files/drive-link-form";
import { PanelBar, PageFrame, Workspace } from "@/components/workspace";
import { isUuid } from "@/lib/uuid";
import { requireTool } from "@/server/access";
import { getFolderView } from "@/server/files/queries";

// Basecamp's "Link a Google Doc" page, reached from "+ New…" > Google Drive. ?in=<folder id> adds the link inside that folder.
export default async function NewDriveLinkPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string; toolId: string }>;
  searchParams: Promise<{ in?: string }>;
}) {
  const { id, toolId } = await params;
  const { in: inFolder } = await searchParams;
  const { project, tool } = await requireTool(id, toolId, "files");
  const folderId = inFolder && isUuid(inFolder) ? inFolder : null;
  if (inFolder && !folderId) notFound();
  const view = await getFolderView(tool.id, folderId);
  if (!view) notFound();
  const here = view.path.at(-1);
  const back = `/projects/${project.id}/files/${tool.id}${here ? `/${here.id}` : ""}`;

  return (
    <PageFrame>
      <Workspace>
        <PanelBar>
          <BackLink href={back} label={here?.name ?? tool.name} />
        </PanelBar>
        <h1 className="display-title mt-8 text-2xl sm:text-3xl">
          Link a Google Doc
        </h1>
        <DriveLinkForm
          projectId={project.id}
          toolId={tool.id}
          folderId={here?.id ?? null}
          back={back}
        />
      </Workspace>
    </PageFrame>
  );
}
