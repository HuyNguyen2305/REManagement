import { BackLink } from "@/components/back-link";
import { ListRow } from "@/components/list-row";
import { Button } from "@/components/ui/button";
import { PanelBar, PageFrame, Workspace } from "@/components/workspace";
import { AddUserForm } from "./add-user-form";
import { SweepPanel } from "./sweep-panel";
import { requireAdmin } from "@/server/access";
import { setUserActive } from "@/server/users/actions";
import { listUsers } from "@/server/users/queries";

export default async function UsersPage() {
  const admin = await requireAdmin();
  const users = await listUsers();

  return (
    <PageFrame>
      <Workspace>
        <PanelBar>
          <BackLink href="/" label="Projects" />
        </PanelBar>
        <h1 className="display-title mt-8 text-2xl sm:text-3xl">Users</h1>

        <AddUserForm />

        <ul className="mt-6 divide-y rounded-xl border">
          {users.map((u) => {
            const deactivated = !!u.deactivatedAt;
            return (
              <ListRow
                key={u.id}
                name={u.name}
                title={u.name}
                subtitle={`${u.jobTitle ? `${u.jobTitle} · ` : ""}${u.email}${u.role === "admin" ? " · Admin" : ""}${deactivated ? " · Deactivated" : ""}`}
                trailing={
                  u.id !== admin.id && (
                    <form action={setUserActive.bind(null, u.id, deactivated)}>
                      <Button
                        type="submit"
                        variant="outline"
                        className="max-sm:h-11"
                      >
                        {deactivated ? "Reactivate" : "Deactivate"}
                      </Button>
                    </form>
                  )
                }
              />
            );
          })}
        </ul>

        <SweepPanel />
      </Workspace>
    </PageFrame>
  );
}
