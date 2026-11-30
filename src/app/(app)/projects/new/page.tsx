import { BackLink } from "@/components/back-link";
import { Workspace } from "@/components/workspace";
import { getCurrentUser } from "@/lib/auth";
import { NewProjectForm } from "./new-project-form";

export default async function NewProjectPage() {
  await getCurrentUser();
  return (
    <main className="mx-auto w-full max-w-lg px-4 py-8 sm:px-8">
      <BackLink href="/" label="Projects" />
      <Workspace className="mt-2">
        <h1 className="display-title text-2xl sm:text-3xl">New project</h1>
        <NewProjectForm />
      </Workspace>
    </main>
  );
}
