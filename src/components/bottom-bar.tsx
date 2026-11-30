import Link from "next/link";
import { Avatar } from "@/components/avatar";
import { signOut } from "@/server/auth/sign-out";

const ITEM =
  "inline-flex min-h-11 items-center rounded-md px-3 text-sm font-medium outline-none transition-[background-color,scale] duration-150 ease-out hover:bg-paper-foreground/10 focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.97] motion-reduce:transition-none";

// Fixed bar along the bottom, always in reach: who you are, where to go, sign out.
export function BottomBar({
  name,
  isAdmin,
}: {
  name: string;
  isAdmin: boolean;
}) {
  return (
    <footer className="fixed inset-x-0 bottom-0 z-40 border-t border-paper-foreground/15 bg-paper pb-[env(safe-area-inset-bottom)] text-paper-foreground">
      <div className="mx-auto grid h-14 max-w-6xl grid-cols-[1fr_auto_1fr] items-center gap-2 px-4 sm:px-8">
        <div className="flex min-w-0 items-center gap-2">
          <Avatar name={name} className="size-8" />
          <span title={name} className="hidden truncate text-sm sm:block">
            {name}
          </span>
        </div>
        <nav aria-label="Footer" className="flex items-center">
          <Link href="/" className={ITEM}>
            Projects
          </Link>
          {isAdmin && (
            <Link href="/admin/users" className={ITEM}>
              Users
            </Link>
          )}
        </nav>
        <form action={signOut} className="justify-self-end">
          <button type="submit" className={ITEM}>
            Sign out
          </button>
        </form>
      </div>
    </footer>
  );
}
