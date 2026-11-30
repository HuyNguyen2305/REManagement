import Link from "next/link";
import { Wordmark } from "./wordmark";
import { signOut } from "@/server/auth/sign-out";
import { MobileMenu } from "./mobile-menu";

// Press feedback on pointer-down (scale), hover tint only on real hover devices (Tailwind gates hover:).
const ITEM =
  "inline-flex min-h-11 items-center rounded-md px-3 text-sm outline-none transition-[background-color,scale] duration-150 ease-out hover:bg-foreground/10 focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.97] motion-reduce:transition-none sm:min-h-9";

// Floating pill nav on every signed-in page. Below sm the links fold into a menu.
export function AppNav({ isAdmin }: { isAdmin: boolean }) {
  const links = (
    <>
      <Link href="/" className={ITEM}>
        Projects
      </Link>
      {isAdmin && (
        <Link href="/admin/users" className={ITEM}>
          Users
        </Link>
      )}
      <form action={signOut}>
        <button type="submit" className={`${ITEM} w-full`}>
          Sign out
        </button>
      </form>
    </>
  );

  return (
    <header className="fixed inset-x-0 top-3 z-50 px-4 pt-[env(safe-area-inset-top)]">
      <nav
        aria-label="Main"
        data-glass
        className="relative mx-auto flex max-w-3xl items-center justify-between gap-2 rounded-lg border border-primary/30 bg-primary/15 py-1 pr-2 pl-4 shadow-sm backdrop-blur-md"
      >
        <Link
          href="/"
          className="-ml-1 inline-flex min-h-11 items-center rounded-md px-1 outline-none focus-visible:ring-3 focus-visible:ring-ring/50 sm:min-h-9"
        >
          <Wordmark />
        </Link>
        <div className="hidden items-center gap-1 sm:flex">{links}</div>
        <MobileMenu>{links}</MobileMenu>
      </nav>
    </header>
  );
}
