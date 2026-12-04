import { LogOut, Palette, Settings } from "lucide-react";
import Link from "next/link";
import { Avatar } from "@/components/avatar";
import { HueSlider } from "@/components/hue-slider";
import { Popover } from "@/components/popover";
import { signOut } from "@/server/auth/sign-out";

const ROW =
  "flex min-h-10 w-full items-center gap-3 rounded-md px-2 text-left text-sm outline-none";

// Fixed 48px bar along the bottom, like Basecamp's. The avatar at the left opens the account menu (background colour, Account & Settings, log out); the rest stays empty until My Tasks and the like exist.
export function BottomBar({ name, hue }: { name: string; hue: number }) {
  return (
    <footer className="fixed inset-x-0 bottom-0 z-40 h-12 border-t border-paper-foreground/20 bg-paper pb-[env(safe-area-inset-bottom)] text-paper-foreground">
      <div className="flex h-full items-center px-2.5">
        <Popover
          label={`Account: ${name}`}
          trigger={<Avatar name={name} className="size-8" />}
          triggerClassName="min-h-8 rounded-full hover:opacity-80"
          panelClassName="bottom-full -left-1 mt-0 mb-3 w-[270px] origin-bottom-left p-2"
        >
          <div className={ROW}>
            <Palette aria-hidden className="size-4 shrink-0" />
            <HueSlider initial={hue} />
          </div>
          <Link
            href="/settings"
            className={`${ROW} font-medium hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50`}
          >
            <Settings aria-hidden className="size-4 shrink-0" />
            Account &amp; Settings
          </Link>
          <form action={signOut}>
            <button
              type="submit"
              className={`${ROW} font-medium hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50`}
            >
              <LogOut aria-hidden className="size-4 shrink-0" />
              Log out
            </button>
          </form>
        </Popover>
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
