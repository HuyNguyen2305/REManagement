import { BackLink } from "@/components/back-link";
import { PageFrame, PanelBar, Workspace } from "@/components/workspace";
import { getCurrentUser } from "@/lib/auth";
import { ProfileForm } from "./profile-form";

export default async function ProfilePage() {
  const user = await getCurrentUser();
  return (
    <PageFrame>
      <Workspace>
        <PanelBar>
          <BackLink href="/settings" label="Account & Settings" />
        </PanelBar>
        <h1 className="display-title mt-8 text-2xl sm:text-3xl">My Profile</h1>
        <ProfileForm
          name={user.name}
          jobTitle={user.jobTitle ?? ""}
          email={user.email}
        />
      </Workspace>
    </PageFrame>
  );
}
