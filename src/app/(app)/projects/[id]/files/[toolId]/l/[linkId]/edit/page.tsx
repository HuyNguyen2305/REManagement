import { notFound } from "next/navigation";
import { BackLink } from "@/components/back-link";
import { DriveLinkForm } from "@/components/files/drive-link-form";
import { PanelBar, PageFrame, Workspace } from "@/components/workspace";
import { requireTool } from "@/server/access";
import { getDriveLink } from "@/server/files/queries";

export default async function EditDriveLinkPage({
  params,
}: {
  params: Promise<{ id: string; toolId: string; linkId: string }>;
}) {
  const { id, toolId, linkId } = await params;
  const { project, tool } = await requireTool(id, toolId, "files");
  const link = await getDriveLink(project.id, linkId);
  if (!link || link.toolId !== tool.id) notFound();
  const page = `/projects/${project.id}/files/${tool.id}/l/${link.id}`;

  return (
    <PageFrame>
      <Workspace>
        <PanelBar>
          <BackLink href={page} label={link.title} />
        </PanelBar>
        <h1 className="display-title mt-8 text-2xl sm:text-3xl">Edit link</h1>
        <DriveLinkForm
          projectId={project.id}
          toolId={tool.id}
          folderId={link.folderId}
          link={link}
          back={page}
        />
      </Workspace>
    </PageFrame>
  );
}
