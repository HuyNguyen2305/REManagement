import Link from "next/link";
import { ChevronLeft } from "lucide-react";

// "Where am I, how do I get out": the one return link of the app, at the top of every inner page. Underlines on hover.
export function BackLink({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      className="-ml-2 inline-flex min-h-11 items-center gap-1 rounded-lg px-2 text-sm text-muted-foreground outline-none hover:text-foreground hover:underline hover:underline-offset-4 focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <ChevronLeft aria-hidden className="size-4" />
      {label}
    </Link>
  );
}
