import { X } from "lucide-react";
import { Workspace } from "@/components/workspace";

// A fixed sheet that rises from the bottom, between the top bar and the footer. It is the same column as the page, sitting on the footer, and rises out from behind it.
// `closing` plays the drop (see globals.css); the owner removes it afterwards.
export function FooterSheet({
  label,
  closing,
  onClose,
  children,
}: {
  label: string;
  closing: boolean;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <>
      {/* Stops at the footer, so the footer buttons and the avatar stay clickable. */}
      <div
        aria-hidden
        onClick={onClose}
        className="pointer-events-auto fixed inset-x-0 top-0 bottom-12 z-30"
      />
      <div className="pointer-events-none fixed inset-x-0 top-16 bottom-12 z-30 flex justify-center [clip-path:inset(-4rem_0_0_0)]">
        <Workspace
          role="region"
          aria-label={label}
          tabIndex={-1}
          // Any link inside the panel leaves it (a link to the page you are already on changes no address to notice).
          onClick={(e) => {
            if ((e.target as HTMLElement).closest("a[href]")) onClose();
          }}
          ref={(el) => el?.focus({ preventScroll: true })} // focus lands in the panel, not on the hidden page
          data-closing={closing || undefined}
          className="footer-sheet outline-none pointer-events-auto relative min-h-0 w-full max-w-[76rem] overflow-y-auto overscroll-contain"
        >
          <button
            type="button"
            onClick={onClose}
            aria-label={`Close ${label}`}
            className="absolute top-4 right-4 inline-flex size-10 items-center justify-center rounded-md outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 sm:right-8"
          >
            <X aria-hidden className="size-5" />
          </button>
          {children}
        </Workspace>
      </div>
    </>
  );
}
