import Link from "next/link";
import { Plus, Users } from "lucide-react";
import { ActivityList } from "@/components/activity-list";
import { AvatarStack } from "@/components/avatar";
import { EmptyState } from "@/components/empty-state";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getCurrentUser } from "@/lib/auth";
import {
  listActivity,
  listMembersByProject,
  listProjects,
} from "@/server/projects/queries";

const TAP = "max-sm:h-11 max-sm:px-4"; // 44px touch targets on phones

// Basecamp-style home: actions on the left, project cards in the middle, recent activity on the right.
export default async function Home() {
  const user = await getCurrentUser();
  const projects = await listProjects(user);
  const [members, activity] = await Promise.all([
    listMembersByProject(projects.map((p) => p.id)),
    listActivity(user, { limit: 12 }),
  ]);

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-8">
      <div className="grid gap-8 lg:grid-cols-[13rem_minmax(0,1fr)_17rem]">
        <aside className="flex flex-col gap-4">
          <div className="min-w-0">
            <h1 className="display-title text-2xl sm:text-3xl">Projects</h1>
            <p
              title={user.name}
              className="mt-1 truncate text-sm leading-relaxed text-muted-foreground"
            >
              Hello, {user.name}
            </p>
          </div>
          <div className="flex flex-wrap gap-2 lg:flex-col lg:items-stretch">
            <Link
              href="/projects/new"
              className={buttonVariants({ size: "lg", className: TAP })}
            >
              <Plus aria-hidden />
              New project
            </Link>
            {user.role === "admin" && (
              <Link
                href="/admin/users"
                className={buttonVariants({
                  variant: "outline",
                  size: "lg",
                  className: TAP,
                })}
              >
                <Users aria-hidden />
                Manage users
              </Link>
            )}
          </div>
        </aside>

        <section aria-label="Projects" className="min-w-0">
          {projects.length === 0 ? (
            <EmptyState title="No projects yet">
              Start one for your next job, or ask a teammate to invite you to
              theirs.
            </EmptyState>
          ) : (
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
              {projects.map((p) => (
                <li key={p.id} className="min-w-0">
                  <Link
                    href={`/projects/${p.id}`}
                    className="group block h-full rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                  >
                    {/* Lift on mouse hover (Tailwind gates hover: to real hover devices), press on touch. */}
                    <Card className="h-full transition-[translate,scale,background-color] duration-200 ease-out group-hover:-translate-y-0.5 group-hover:bg-muted/40 group-active:scale-[0.98] motion-reduce:transition-none motion-reduce:group-hover:translate-y-0">
                      <CardHeader>
                        <CardTitle className="break-words">{p.name}</CardTitle>
                        {p.description && (
                          <CardDescription className="line-clamp-3 break-words leading-relaxed">
                            {p.description}
                          </CardDescription>
                        )}
                      </CardHeader>
                      <CardFooter>
                        <AvatarStack people={members.get(p.id) ?? []} />
                      </CardFooter>
                    </Card>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="recent" className="min-w-0">
          <h2 id="recent" className="display-title mb-3 text-sm">
            Recent activity
          </h2>
          {activity.length === 0 ? (
            <EmptyState title="Nothing yet">
              Creating, completing and commenting show up here.
            </EmptyState>
          ) : (
            <ActivityList items={activity} showProject />
          )}
        </section>
      </div>
    </main>
  );
}
