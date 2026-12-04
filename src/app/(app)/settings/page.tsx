import { ChevronRight, KeyRound, User } from "lucide-react";
import Link from "next/link";
import { BackLink } from "@/components/back-link";
import { PageFrame, PanelBar, Workspace } from "@/components/workspace";
import { getCurrentUser } from "@/lib/auth";

const LINKS = [
  {
    href: "/settings/profile",
    label: "My Profile",
    note: "Your name and job title.",
    Icon: User,
  },
  {
    href: "/settings/password",
    label: "Change password",
    note: "Use a password only you know.",
    Icon: KeyRound,
  },
];

// Basecamp's "Account & Settings": one short list. Profile, Preferences and the rest are added here, one page each.
export default async function SettingsPage() {
  const user = await getCurrentUser();
  return (
    <PageFrame>
      <Workspace>
        <PanelBar>
          <BackLink href="/" label="Projects" />
        </PanelBar>
        <h1 className="display-title mt-8 text-2xl sm:text-3xl">
          Account &amp; Settings
        </h1>
        <p className="mt-2 text-sm break-words text-muted-foreground">
          Signed in as {user.name} · {user.email}
        </p>
        <ul className="mt-6 divide-y rounded-xl border">
          {LINKS.map(({ href, label, note, Icon }) => (
            <li key={href}>
              <Link
                href={href}
                className="flex min-h-14 items-center gap-3 px-4 py-2 outline-none hover:bg-muted focus-visible:bg-muted"
              >
                <Icon
                  aria-hidden
                  className="size-5 shrink-0 text-muted-foreground"
                />
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">{label}</span>
                  <span className="block text-sm text-muted-foreground">
                    {note}
                  </span>
                </span>
                <ChevronRight
                  aria-hidden
                  className="size-4 text-muted-foreground"
                />
              </Link>
            </li>
          ))}
        </ul>
      </Workspace>
    </PageFrame>
  );
}
