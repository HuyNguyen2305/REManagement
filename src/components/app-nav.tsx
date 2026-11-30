import Link from "next/link";
import { EmptyState } from "@/components/empty-state";
import { Popover } from "@/components/popover";
import { NavSearch } from "./nav-search";
import { Wordmark } from "./wordmark";

// No bar, like Basecamp: wordmark at the far left, project search in the middle, Notifications at the far right, all on the ground.
export function AppNav({
  projects,
}: {
  projects: { id: string; name: string }[];
}) {
  return (
    <header className="absolute inset-x-0 top-0 z-30 h-14">
      <nav
        aria-label="Main"
        className="grid h-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 px-4 sm:grid-cols-[1fr_minmax(0,300px)_1fr]"
      >
        <Link
          href="/"
          className="inline-flex min-h-11 items-center justify-self-start rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <Wordmark />
        </Link>
        <NavSearch projects={projects} />
        <div className="justify-self-end">
          <Popover
            label="Notifications"
            trigger={
              <>
                <span className="text-sm font-semibold">Notifications</span>
                <span aria-hidden className="size-2 rounded-full bg-primary" />
              </>
            }
            triggerClassName="rounded-lg bg-primary/15 px-3 transition-[background-color,scale] duration-150 ease-out hover:bg-primary/25 active:scale-[0.97] motion-reduce:transition-none"
            panelClassName="right-0 w-[min(18rem,calc(100vw-2rem))]"
          >
            <h2 className="display-title mb-2 text-sm">News for you</h2>
            <EmptyState title="Nothing new" />
          </Popover>
        </div>
      </nav>
    </header>
  );
}
