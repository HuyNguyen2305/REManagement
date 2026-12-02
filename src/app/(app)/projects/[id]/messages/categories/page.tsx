import { notFound } from "next/navigation";
import { BackLink } from "@/components/back-link";
import { CategoryRow } from "@/components/messages/category-row";
import { PanelBar, PageFrame, Workspace } from "@/components/workspace";
import { toolName } from "@/lib/tools";
import { requireMember } from "@/server/access";
import { listCategories } from "@/server/messages/queries";

export default async function CategoriesPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { project } = await requireMember(id);
  if (!project.tools.includes("messages")) notFound();
  const categories = await listCategories(project.id);

  return (
    <PageFrame>
      <Workspace>
        <PanelBar>
          <BackLink
            href={`/projects/${project.id}/messages`}
            label={toolName(project, "messages")}
          />
        </PanelBar>
        <h1 className="display-title mt-8 text-2xl sm:text-3xl">
          Edit categories
        </h1>
        <p className="mt-2 text-muted-foreground">
          Deleting a category keeps its messages; they just lose the label.
        </p>
        <ul className="mt-6 border-t">
          {categories.map((c) => (
            <CategoryRow key={c.id} projectId={project.id} category={c} />
          ))}
          <CategoryRow projectId={project.id} />
        </ul>
      </Workspace>
    </PageFrame>
  );
}
