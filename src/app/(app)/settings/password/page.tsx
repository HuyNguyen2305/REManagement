import { BackLink } from "@/components/back-link";
import { PageFrame, PanelBar, Workspace } from "@/components/workspace";
import { getCurrentUser } from "@/lib/auth";
import { PasswordForm } from "./password-form";

export default async function PasswordPage() {
  await getCurrentUser();
  return (
    <PageFrame>
      <Workspace>
        <PanelBar>
          <BackLink href="/settings" label="Account & Settings" />
        </PanelBar>
        <h1 className="display-title mt-8 text-2xl sm:text-3xl">
          Change password
        </h1>
        <PasswordForm />
      </Workspace>
    </PageFrame>
  );
}
