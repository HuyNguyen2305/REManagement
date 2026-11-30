import { AppNav } from "@/components/app-nav";
import { getCurrentUser } from "@/lib/auth";

// Everything behind sign-in: the floating nav plus room under it. Public pages (sign-in, invite) sit outside this group.
export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();
  return (
    <>
      <AppNav isAdmin={user.role === "admin"} />
      <div className="pt-16">{children}</div>
    </>
  );
}
