"use client";

import { Menu } from "lucide-react";
import { usePathname } from "next/navigation";

// Native <details>, but remounted on every route change so it closes after you tap a link (the nav itself stays mounted).
export function MobileMenu({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  return (
    <details key={pathname} className="sm:hidden">
      <summary
        aria-label="Menu"
        className="flex min-h-11 min-w-11 cursor-pointer list-none items-center justify-center rounded-md outline-none transition-[background-color,scale] duration-150 ease-out hover:bg-paper-foreground/10 focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-95 motion-reduce:transition-none [&::-webkit-details-marker]:hidden"
      >
        <Menu aria-hidden className="size-5" />
      </summary>
      <div className="absolute inset-x-0 top-full mt-2 flex flex-col rounded-lg border border-paper-foreground/15 bg-paper p-1 text-paper-foreground shadow-md">
        {children}
      </div>
    </details>
  );
}
