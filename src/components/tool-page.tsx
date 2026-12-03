import { BackLink } from "@/components/back-link";
import { RenameName } from "@/components/files/rename-name";
import { ToolPageMenu } from "@/components/tool-page-menu";
import { PageFrame, PanelBar, Workspace } from "@/components/workspace";

// The one shell of a tool's main page: panel, back link and "..." menu, the tool's name, one toolbar row, then the content.
// Spacing is set here and nowhere else (title 32px under the bar, toolbar 20px under the title, content 24px under the toolbar),
// so every tool page lines up. Pages pass their own toolbar controls and content.
export function ToolPage({
  project,
  tool,
  wide,
  toolbar,
  footer,
  children,
}: {
  project: { id: string; name: string };
  tool: { id: string; name: string };
  wide?: boolean; // for the Roadmap timeline and the Card Table (steps 3 and 5 of the redesign)
  toolbar?: React.ReactNode;
  footer?: React.ReactNode; // stays at the foot of the panel (Chat's composer); the content above it fills the height
  children: React.ReactNode;
}) {
  return (
    <PageFrame wide={wide}>
      <Workspace className={footer ? "flex flex-col" : undefined}>
        <PanelBar>
          <BackLink href={`/projects/${project.id}`} label={project.name} />
          <ToolPageMenu projectId={project.id} tool={tool} />
        </PanelBar>
        <h1 className="display-title mt-8 min-w-0 text-2xl break-words sm:text-3xl">
          <RenameName
            kind="tool"
            projectId={project.id}
            id={tool.id}
            name={tool.name}
          />
        </h1>
        {toolbar && (
          <div className="mt-5 flex flex-wrap items-center gap-2">
            {toolbar}
          </div>
        )}
        <div className={footer ? "mt-6 flex-1" : "mt-6"}>{children}</div>
        {footer}
      </Workspace>
    </PageFrame>
  );
}
