import { BackLink } from "@/components/back-link";
import { ListRow } from "@/components/list-row";
import { Button } from "@/components/ui/button";
import { PanelBar, Workspace } from "@/components/workspace";
import { requireAdmin } from "@/server/access";
import { setUserActive } from "@/server/users/actions";
import { listUsers } from "@/server/users/queries";

export default async function UsersPage() {
  const admin = await requireAdmin();
  const users = await listUsers();

  return (
    <main className="mx-auto w-full max-w-3xl">
      <Workspace>
        <PanelBar>
          <BackLink href="/" label="Projects" />
        </PanelBar>
        <h1 className="display-title mt-8 text-2xl sm:text-3xl">Users</h1>

        <ul className="mt-6 divide-y rounded-xl border">
          {users.map((u) => {
            const deactivated = !!u.deactivatedAt;
            return (
              <ListRow
                key={u.id}
                name={u.name}
                title={u.name}
                subtitle={`${u.email}${u.role === "admin" ? " · Admin" : ""}${deactivated ? " · Deactivated" : ""}`}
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
      </Workspace>
    </main>
  );
}
