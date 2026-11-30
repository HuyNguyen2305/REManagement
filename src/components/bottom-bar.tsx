import { LogOut } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { HueSlider } from "@/components/hue-slider";
import { Popover } from "@/components/popover";
import { signOut } from "@/server/auth/sign-out";

// Fixed bar along the bottom, like Basecamp's. The account menu sits at the left (settings, sign out); the centre stays empty until My Tasks and the like exist.
export function BottomBar({ name, hue }: { name: string; hue: number }) {
  return (
    <footer className="fixed inset-x-0 bottom-0 z-40 h-14 border-t border-paper-foreground/15 bg-paper pb-[env(safe-area-inset-bottom)] text-paper-foreground">
      <div className="flex h-full items-center px-4">
        <Popover
          label={`Account: ${name}`}
          trigger={<Avatar name={name} className="size-8" />}
          triggerClassName="min-w-11 justify-center rounded-full hover:opacity-80"
          panelClassName="bottom-full left-0 mt-0 mb-2 w-[min(18rem,calc(100vw-2rem))] p-3"
        >
          <p title={name} className="truncate px-1 font-semibold">
            {name}
          </p>
          <div className="mt-2 px-1">
            <HueSlider initial={hue} />
          </div>
          <form action={signOut} className="mt-1">
            <button
              type="submit"
              className="flex min-h-11 w-full items-center gap-2 rounded-md px-1 text-left text-sm font-medium outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <LogOut aria-hidden className="size-4" />
              Sign out
            </button>
          </form>
        </Popover>
      </div>
    </footer>
  );
}
