import Link from "next/link";
import { NavSearch } from "./nav-search";
import { Wordmark } from "./wordmark";

// No bar, like Basecamp: wordmark and project search float on the page ground. Links live in the bottom bar.
export function AppNav({
  projects,
}: {
  projects: { id: string; name: string }[];
}) {
  return (
    <header className="absolute inset-x-0 top-0 z-30 h-14">
      <nav
        aria-label="Main"
        className="mx-auto flex h-full max-w-6xl items-center gap-3 px-4 sm:gap-6 sm:px-8"
      >
        <Link
          href="/"
          className="inline-flex min-h-11 shrink-0 items-center rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <Wordmark />
        </Link>
        <NavSearch
          projects={projects}
          className="min-w-0 flex-1 sm:mx-auto sm:max-w-sm"
        />
      </nav>
    </header>
  );
}
