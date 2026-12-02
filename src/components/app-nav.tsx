import Link from "next/link";
import { EmptyState } from "@/components/empty-state";
import { Popover } from "@/components/popover";
import { NavSearch } from "./nav-search";
import { Wordmark } from "./wordmark";

// No bar, like Basecamp (from 1024px wide it stays on screen while the page scrolls, in the same row as the panel's sticky top bar; clicks pass through its empty parts): wordmark at the far left, project search in the middle, Notifications at the far right, all on the ground.
export function AppNav({
  projects,
}: {
  projects: { id: string; name: string }[];
}) {
  return (
    <header className="pointer-events-none absolute inset-x-0 top-0 z-30 h-14 lg:fixed">
      <nav
        aria-label="Main"
        className="grid h-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 px-4 sm:grid-cols-[1fr_minmax(0,300px)_1fr]"
      >
        <Link
          href="/"
          className="pointer-events-auto inline-flex min-h-11 items-center justify-self-start rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <Wordmark />
        </Link>
        <NavSearch projects={projects} className="pointer-events-auto" />
        <div className="pointer-events-auto justify-self-end">
          <Popover
            label="Notification"
            trigger={
              <>
                <span className="text-sm font-semibold">Notification</span>
              </>
            }
            triggerClassName="rounded-lg bg-primary/15 px-3 transition-[background-color,scale] duration-150 ease-out hover:bg-primary/25 active:scale-[0.97] motion-reduce:transition-none"
            panelClassName="right-0 w-[min(18rem,calc(100vw-2rem))] origin-top-right"
          >
            <h2 className="display-title mb-2 text-sm">News for you</h2>
            <EmptyState title="Nothing new" />
          </Popover>
        </div>
      </nav>
    </header>
  );
}
