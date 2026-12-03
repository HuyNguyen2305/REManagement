import { BackLink } from "@/components/back-link";
import { CategoryRow } from "@/components/messages/category-row";
import { PanelBar, PageFrame, Workspace } from "@/components/workspace";
import { requireTool } from "@/server/access";
import { listCategories } from "@/server/messages/queries";

export default async function CategoriesPage({
  params,
}: {
  params: Promise<{ id: string; toolId: string }>;
}) {
  const { id, toolId } = await params;
  const { project, tool } = await requireTool(id, toolId, "messages");
  const categories = await listCategories(tool.id);

  return (
    <PageFrame>
      <Workspace>
        <PanelBar>
          <BackLink
            href={`/projects/${project.id}/messages/${tool.id}`}
            label={tool.name}
          />
        </PanelBar>
        <h1 className="display-title mt-8 text-2xl sm:text-3xl">
          Edit categories
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Deleting a category keeps its messages; they just lose the label.
        </p>
        <ul className="mt-6 border-t">
          {categories.map((c) => (
            <CategoryRow
              key={c.id}
              projectId={project.id}
              toolId={tool.id}
              category={c}
            />
          ))}
          <CategoryRow projectId={project.id} toolId={tool.id} />
        </ul>
      </Workspace>
    </PageFrame>
  );
}
