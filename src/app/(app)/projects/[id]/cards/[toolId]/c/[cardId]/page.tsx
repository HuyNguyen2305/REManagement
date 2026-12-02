import { notFound } from "next/navigation";
import { Avatar } from "@/components/avatar";
import { BackLink } from "@/components/back-link";
import { CardColumnSelect } from "@/components/cards/card-column-select";
import { DeleteItem } from "@/components/delete-item";
import { Popover } from "@/components/popover";
import {
  CopyLink,
  MENU_PANEL,
  MENU_TRIGGER,
  MenuDivider,
  MenuDots,
} from "@/components/tool-menu";
import { PanelBar, PageFrame, Workspace } from "@/components/workspace";
import { columnColor } from "@/lib/cards";
import { formatDay } from "@/lib/format";
import { cn } from "@/lib/utils";
import { requireTool } from "@/server/access";
import { deleteCard } from "@/server/cards/actions";
import { getBoard, getCard } from "@/server/cards/queries";

export default async function CardPage({
  params,
}: {
  params: Promise<{ id: string; toolId: string; cardId: string }>;
}) {
  const { id, toolId, cardId } = await params;
  const { project, tool } = await requireTool(id, toolId, "cards");
  const card = await getCard(project.id, cardId);
  if (!card || card.toolId !== tool.id) notFound();
  const columns = await getBoard(tool.id);
  const base = `/projects/${project.id}/cards/${tool.id}`;
  const look = columnColor(card.columnColor);

  return (
    <PageFrame>
      <Workspace>
        <PanelBar>
          <BackLink href={base} label={tool.name} />
          <Popover
            label="Card menu"
            trigger={<MenuDots />}
            triggerClassName={MENU_TRIGGER}
            panelClassName={MENU_PANEL}
          >
            <CopyLink />
            <MenuDivider />
            <DeleteItem
              label="Delete this card"
              question="Delete this card for good?"
              onDelete={async () => {
                "use server";
                return deleteCard(project.id, card.id);
              }}
              goTo={base}
            />
          </Popover>
        </PanelBar>
        <article className="mt-8">
          <h1 className="display-title text-2xl break-words sm:text-3xl">
            {card.title}
          </h1>
          <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
            <Avatar name={card.authorName} className="size-7" />
            <span>
              Added by {card.authorName} on {formatDay(card.createdAt)}
            </span>
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <span className="text-sm font-semibold">Column</span>
            <span
              className={cn(
                "rounded-md border border-t-4 px-2 py-1 text-sm font-medium",
                look.top,
                look.tint,
              )}
            >
              {card.columnName}
            </span>
            <CardColumnSelect
              projectId={project.id}
              cardId={card.id}
              columns={columns.map((c) => ({ id: c.id, name: c.name }))}
            />
          </div>
        </article>
      </Workspace>
    </PageFrame>
  );
}
