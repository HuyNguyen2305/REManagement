import { BackLink } from "@/components/back-link";
import { PanelBar, PageFrame, Workspace } from "@/components/workspace";
import { getCurrentUser } from "@/lib/auth";
import { NewProjectForm } from "./new-project-form";

export default async function NewProjectPage() {
  await getCurrentUser();
  return (
    <PageFrame>
      <Workspace>
        <PanelBar>
          <BackLink href="/" label="Projects" />
        </PanelBar>
        <h1 className="display-title mt-8 text-2xl sm:text-3xl">New project</h1>
        <div className="max-w-lg">
          <NewProjectForm />
        </div>
      </Workspace>
    </PageFrame>
  );
}
