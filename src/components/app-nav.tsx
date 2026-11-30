import Link from "next/link";
import { NavSearch } from "./nav-search";
import { Wordmark } from "./wordmark";

// Flat paper bar across the top: wordmark left, project search in the middle. Links live in the bottom bar.
export function AppNav({
  projects,
}: {
  projects: { id: string; name: string }[];
}) {
  return (
    <header className="fixed inset-x-0 top-0 z-50 border-b border-paper-foreground/15 bg-paper pt-[env(safe-area-inset-top)] text-paper-foreground">
      <nav
        aria-label="Main"
        className="mx-auto flex h-14 max-w-6xl items-center gap-3 px-4 sm:gap-6 sm:px-8"
      >
        <Link
          href="/"
          className="inline-flex min-h-11 shrink-0 items-center rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <Wordmark />
        </Link>
        <NavSearch
          projects={projects}
          className="min-w-0 flex-1 sm:mx-auto sm:max-w-md"
        />
      </nav>
    </header>
  );
}
