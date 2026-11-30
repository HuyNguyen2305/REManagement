// Fixed bar along the bottom, like Basecamp's. Empty for now: My Tasks, My Events and the like arrive with their steps.
export function BottomBar() {
  return (
    <footer
      aria-hidden
      className="fixed inset-x-0 bottom-0 z-40 h-14 border-t border-paper-foreground/15 bg-paper pb-[env(safe-area-inset-bottom)]"
    />
  );
}
