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
import { Workspace } from "@/components/workspace";
import { getCurrentUser } from "@/lib/auth";
import {
  listActivity,
  listMembersByProject,
  listProjects,
} from "@/server/projects/queries";

const TAP = "max-sm:h-11 max-sm:px-4"; // 44px touch targets on phones

// Basecamp-style home: pill buttons on the left, one tall notebook panel of project cards in the middle, recent activity on the right. Side columns are equal so the panel stays centred.
export default async function Home() {
  const user = await getCurrentUser();
  const projects = await listProjects(user);
  const [members, activity] = await Promise.all([
    listMembersByProject(projects.map((p) => p.id)),
    listActivity(user, { limit: 12 }),
  ]);

  return (
    <main className="mx-auto w-full px-4 sm:px-8">
      <div className="grid gap-x-10 lg:grid-cols-[minmax(0,1fr)_460px_minmax(0,1fr)]">
        <aside className="flex flex-col gap-4 py-8 lg:items-end">
          <h1 className="display-title text-lg lg:text-right">Projects</h1>
          <div className="flex flex-wrap gap-2 lg:flex-col lg:items-end">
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
                Users
              </Link>
            )}
          </div>
        </aside>

        <Workspace className="min-w-0 px-3 pt-4 sm:px-3">
          <section aria-label="Projects">
            {projects.length === 0 ? (
              <EmptyState title="No projects yet" />
            ) : (
              <ul className="flex flex-col gap-2">
                {projects.map((p) => (
                  <li key={p.id} className="min-w-0">
                    <Link
                      href={`/projects/${p.id}`}
                      className="group block h-full rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                    >
                      {/* Lift on mouse hover (Tailwind gates hover: to real hover devices), press on touch. */}
                      <Card className="h-full min-h-[173px] justify-between transition-[translate,scale,background-color] duration-200 ease-out group-hover:-translate-y-0.5 group-hover:bg-muted group-active:scale-[0.98] motion-reduce:transition-none motion-reduce:group-hover:translate-y-0">
                        <CardHeader>
                          <CardTitle className="text-xl font-semibold break-words">
                            {p.name}
                          </CardTitle>
                          {p.description && (
                            <CardDescription className="line-clamp-3 break-words leading-relaxed">
                              {p.description}
                            </CardDescription>
                          )}
                        </CardHeader>
                        <CardFooter className="border-t-0 bg-transparent">
                          <AvatarStack people={members.get(p.id) ?? []} />
                        </CardFooter>
                      </Card>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </Workspace>

        <section
          aria-labelledby="recent"
          className="min-w-0 max-w-[22rem] py-8"
        >
          <h2 id="recent" className="display-title mb-3 text-sm">
            Recent activity
          </h2>
          {activity.length === 0 ? (
            <EmptyState title="Nothing yet" />
          ) : (
            <ActivityList items={activity} />
          )}
        </section>
      </div>
    </main>
  );
}
