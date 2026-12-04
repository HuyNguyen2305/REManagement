import { AppNav } from "@/components/app-nav";
import { BottomBar } from "@/components/bottom-bar";
import { getCurrentUser } from "@/lib/auth";
import { listProjects } from "@/server/projects/queries";

// Everything behind sign-in: fixed top bar and bottom bar around the page. Public pages (sign-in, invite) sit outside this group.
export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();
  const projects = await listProjects(user);
  return (
    <div
      id="app-ground"
      className="app-ground min-h-dvh"
      style={{ "--hue": user.bgHue } as React.CSSProperties}
    >
      <AppNav projects={projects} />
      <div className="page-under pt-14">{children}</div>
      <BottomBar
        name={user.name}
        hue={user.bgHue}
        jobTitle={user.jobTitle}
        email={user.email}
      />
    </div>
  );
}
