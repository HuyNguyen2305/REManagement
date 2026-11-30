import { AppNav } from "@/components/app-nav";
import { getCurrentUser } from "@/lib/auth";
import { listProjects } from "@/server/projects/queries";

// Everything behind sign-in: the floating nav plus room under it. Public pages (sign-in, invite) sit outside this group.
export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();
  const projects = await listProjects(user);
  return (
    <>
      <AppNav isAdmin={user.role === "admin"} projects={projects} />
      <div className="pt-16">{children}</div>
    </>
  );
}
