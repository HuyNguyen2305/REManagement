import { notFound } from "next/navigation";
import { BackLink } from "@/components/back-link";
import { DocForm } from "@/components/docs/doc-form";
import { PageFrame, PanelBar, Workspace } from "@/components/workspace";
import { requireTool } from "@/server/access";
import { saveDoc } from "@/server/docs/actions";
import { withImageLinks } from "@/server/docs/image-links";
import { getDoc } from "@/server/files/queries";

// The doc editor. Opening "Start a new doc" lands here on an empty draft.
export default async function EditDocPage({
  params,
}: {
  params: Promise<{ id: string; toolId: string; docId: string }>;
}) {
  const { id, toolId, docId } = await params;
  const { user, project, tool } = await requireTool(id, toolId, "files");
  const doc = await getDoc(project.id, docId, user.id);
  if (!doc || doc.toolId !== tool.id) notFound();
  // Posted docs are edited by their author or an Admin; drafts only reach their author (getDoc).
  if (doc.postedAt && doc.authorId !== user.id && user.role !== "admin")
    notFound();

  const base = `/projects/${project.id}/files/${tool.id}`;
  const folder = `${base}${doc.folderId ? `/${doc.folderId}` : ""}`;
  const docHref = `${base}/d/${doc.id}`;

  return (
    <PageFrame>
      <Workspace>
        <PanelBar>
          <BackLink
            href={doc.postedAt ? docHref : folder}
            label={doc.postedAt ? doc.title : tool.name}
          />
        </PanelBar>
        <DocForm
          action={saveDoc.bind(null, project.id, doc.id)}
          projectId={project.id}
          docId={doc.id}
          initial={{
            title: doc.title,
            body: await withImageLinks(doc.id, doc.body),
          }}
          posted={!!doc.postedAt}
          docHref={docHref}
          backHref={folder}
        />
      </Workspace>
    </PageFrame>
  );
}
