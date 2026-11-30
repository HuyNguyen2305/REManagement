import Link from "next/link";
import { signOut } from "@/server/auth/sign-out";
import { NavSearch } from "./nav-search";
import { Wordmark } from "./wordmark";

// No bar, like Basecamp: wordmark at the far left, project search in the middle, Sign out at the far right, all on the ground.
export function AppNav({
  projects,
}: {
  projects: { id: string; name: string }[];
}) {
  return (
    <header className="absolute inset-x-0 top-0 z-30 h-14">
      <nav
        aria-label="Main"
        className="grid h-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 px-4 sm:grid-cols-[1fr_minmax(0,24rem)_1fr]"
      >
        <Link
          href="/"
          className="inline-flex min-h-11 items-center justify-self-start rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <Wordmark />
        </Link>
        <NavSearch projects={projects} />
        <form action={signOut} className="justify-self-end">
          <button
            type="submit"
            className="inline-flex min-h-11 items-center rounded-lg bg-paper px-3 text-sm font-semibold text-paper-foreground shadow-sm outline-none transition-[background-color,scale] duration-150 ease-out hover:bg-paper/80 focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.97] motion-reduce:transition-none"
          >
            Sign out
          </button>
        </form>
      </nav>
    </header>
  );
}
