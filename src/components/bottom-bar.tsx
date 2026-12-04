import Link from "next/link";
import { AccountMenu } from "@/components/account-menu";

// Fixed 48px bar along the bottom, like Basecamp's. The avatar at the left opens the account menu (background colour, Account & Settings, log out); My Tasks sits in the middle.
export function BottomBar({
  name,
  hue,
  jobTitle,
  email,
}: {
  name: string;
  hue: number;
  jobTitle: string | null;
  email: string;
}) {
  return (
    <footer className="fixed inset-x-0 bottom-0 z-40 h-12 border-t border-paper-foreground/20 bg-paper pb-[env(safe-area-inset-bottom)] text-paper-foreground">
      <div className="flex h-full items-center px-2.5">
        <AccountMenu
          name={name}
          hue={hue}
          jobTitle={jobTitle ?? ""}
          email={email}
        />
        <nav
          aria-label="Personal"
          className="pointer-events-none absolute inset-x-0 flex justify-center"
        >
          <Link
            href="/my-tasks"
            className="pointer-events-auto inline-flex min-h-11 items-center rounded-md px-3 text-sm font-medium outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            My Tasks
          </Link>
        </nav>
      </div>
    </footer>
  );
}
