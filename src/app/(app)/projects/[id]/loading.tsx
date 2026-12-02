import { PanelBar, PageFrame, Workspace } from "@/components/workspace";

// Shown at once while a project page loads, so a click answers immediately: the notebook panel with quiet blocks where the content will land.
export default function Loading() {
  const block = "rounded-lg bg-paper-foreground/10 motion-safe:animate-pulse";
  return (
    <PageFrame>
      <Workspace>
        <PanelBar>
          <div className={`${block} h-5 w-32`} />
        </PanelBar>
        <div role="status" aria-label="Loading" className="mt-8">
          <div className={`${block} h-8 w-2/5`} />
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <div key={i}>
                <div className={`${block} mb-2 h-5 w-24`} />
                <div className={`${block} h-48`} />
              </div>
            ))}
          </div>
        </div>
      </Workspace>
    </PageFrame>
  );
}
