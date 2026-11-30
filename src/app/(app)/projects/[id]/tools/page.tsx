import Link from "next/link";
import { BackLink } from "@/components/back-link";
import { ToolIcon } from "@/components/tool-icon";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { TOOLS } from "@/lib/tools";
import { requireMember } from "@/server/access";
import { setProjectTool } from "@/server/projects/tools";

// Basecamp's "Customize this project": one On/Off switch per tool.
export default async function CustomizeToolsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { project } = await requireMember(id);

  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-8 sm:px-8">
      <BackLink href={`/projects/${project.id}`} label={project.name} />
      <h1 className="display-title mt-4 text-2xl sm:text-3xl">
        Customize this project
      </h1>
      <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
        Decide which tools appear on this project&apos;s home screen.
      </p>

      <ul className="mt-6 divide-y rounded-xl border">
        {TOOLS.map((t) => {
          const on = project.tools.includes(t.id);
          return (
            <li key={t.id} className="flex items-center gap-3 px-4 py-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-muted">
                <ToolIcon id={t.id} className="size-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-medium">{t.name}</p>
                <p className="text-sm leading-snug text-muted-foreground">
                  {t.description}
                </p>
              </div>
              <form action={setProjectTool.bind(null, project.id, t.id, !on)}>
                <button
                  type="submit"
                  role="switch"
                  aria-checked={on}
                  aria-label={t.name}
                  className="flex min-h-11 min-w-11 items-center justify-center rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  <span
                    className={cn(
                      "flex h-7 w-14 items-center rounded-full px-1 text-xs font-medium transition-colors duration-150 motion-reduce:transition-none",
                      on
                        ? "justify-start bg-primary text-primary-foreground"
                        : "justify-end bg-muted text-muted-foreground",
                    )}
                  >
                    {on ? "On" : "Off"}
                  </span>
                </button>
              </form>
            </li>
          );
        })}
      </ul>

      <Link
        href={`/projects/${project.id}`}
        className={buttonVariants({
          size: "lg",
          className: "mt-6 max-sm:h-11",
        })}
      >
        All set, back to the project
      </Link>
    </main>
  );
}
