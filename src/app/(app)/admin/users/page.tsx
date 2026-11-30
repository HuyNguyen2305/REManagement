import { BackLink } from "@/components/back-link";
import { Button } from "@/components/ui/button";
import { requireAdmin } from "@/server/access";
import { setUserActive } from "@/server/users/actions";
import { listUsers } from "@/server/users/queries";

export default async function UsersPage() {
  const admin = await requireAdmin();
  const users = await listUsers();

  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-8">
      <BackLink href="/" label="Projects" />
      <h1 className="display-title mt-4 text-2xl font-semibold sm:text-3xl">
        Users
      </h1>
      <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
        Deactivated people can&apos;t sign in. Their content stays.
      </p>

      <ul className="mt-6 divide-y rounded-xl border">
        {users.map((u) => {
          const deactivated = !!u.deactivatedAt;
          return (
            <li
              key={u.id}
              className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
            >
              <div className="min-w-0 flex-1 basis-48">
                <p
                  title={u.name}
                  className="truncate leading-relaxed font-medium"
                >
                  {u.name}
                </p>
                <p
                  title={u.email}
                  className="truncate text-sm leading-relaxed text-muted-foreground"
                >
                  {u.email}
                </p>
                <p className="text-xs text-muted-foreground">
                  {u.role === "admin" ? "Admin" : "Member"}
                  {deactivated && " · Deactivated"}
                </p>
              </div>
              {u.id !== admin.id && (
                <form action={setUserActive.bind(null, u.id, deactivated)}>
                  <Button
                    type="submit"
                    variant="outline"
                    className="max-sm:h-11"
                  >
                    {deactivated ? "Reactivate" : "Deactivate"}
                  </Button>
                </form>
              )}
            </li>
          );
        })}
      </ul>
    </main>
  );
}
