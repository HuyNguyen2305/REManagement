import { AccountMenu } from "@/components/account-menu";
import { FooterFeatures } from "@/components/footer-features";

// Fixed 48px bar along the bottom, like Basecamp's. The avatar at the left opens the account menu (background colour, Account & Settings, log out); the footer features (My Tasks, My Events, ...) sit in the middle, and scroll sideways on a phone.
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
          className="pointer-events-none absolute inset-y-0 right-0 left-12 flex [scrollbar-width:none] gap-1 overflow-x-auto max-sm:pointer-events-auto sm:inset-x-0 sm:justify-center"
        >
          <FooterFeatures />
        </nav>
      </div>
    </footer>
  );
}
