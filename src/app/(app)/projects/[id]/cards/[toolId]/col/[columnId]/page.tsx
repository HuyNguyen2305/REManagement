import Link from "next/link";
import { notFound } from "next/navigation";
import { Avatar } from "@/components/avatar";
import { BackLink } from "@/components/back-link";
import { EmptyState } from "@/components/empty-state";
import { FilterBox } from "@/components/files/filter-box";
import { PanelBar, PageFrame, Workspace } from "@/components/workspace";
import { columnColor } from "@/lib/cards";
import { dayOf, formatDay, formatShortDate, shortName } from "@/lib/format";
import { cn } from "@/lib/utils";
import { requireTool } from "@/server/access";
import { getRail } from "@/server/cards/queries";

const ITEMS = "rail-cards";

// The page behind the Not now and Done strips: every card in that column, grouped by the day it was moved there.
export default async function RailPage({
  params,
}: {
  params: Promise<{ id: string; toolId: string; columnId: string }>;
}) {
  const { id, toolId, columnId } = await params;
  const { project, tool } = await requireTool(id, toolId, "cards");
  const rail = await getRail(project.id, columnId);
  if (
    !rail ||
    rail.column.toolId !== tool.id ||
    (rail.column.kind !== "not_now" && rail.column.kind !== "done")
  )
    notFound();
  const base = `/projects/${project.id}/cards/${tool.id}`;
  const look = columnColor(rail.column.color);

  const days = new Map<string, typeof rail.cards>();
  for (const card of rail.cards) {
    const key = dayOf(card.movedAt);
    days.set(key, [...(days.get(key) ?? []), card]);
  }

  return (
    <PageFrame>
      <Workspace>
        <PanelBar>
          <BackLink href={base} label={tool.name} />
        </PanelBar>
        <h1 className="display-title mt-8 text-2xl break-words sm:text-3xl">
          {rail.column.name}
        </h1>
        <div className="mt-4">
          <FilterBox target={ITEMS} label="Filter cards" />
        </div>
        {rail.cards.length === 0 ? (
          <EmptyState
            title="Nothing here yet"
            text="Drag a card onto this strip, or use Move to… on a card."
            className="mt-6"
          />
        ) : (
          <div
            id={ITEMS}
            className={cn("mt-6 overflow-hidden rounded-lg border", look.tint)}
          >
            <span aria-hidden className={cn("block h-1", look.bar)} />
            <div className="p-3">
              <p className="mb-2 text-sm font-semibold">
                {rail.cards.length} {rail.cards.length === 1 ? "card" : "cards"}
              </p>
              {[...days].map(([day, list]) => (
                <section key={day} className="mt-3">
                  <h2 className="mb-1 text-center text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    {formatDay(list[0].movedAt)}
                  </h2>
                  <ul className="flex flex-col gap-2">
                    {list.map((card) => (
                      <li
                        key={card.id}
                        data-name={card.title}
                        className="relative flex items-start justify-between gap-3 rounded-md border bg-card p-2.5"
                      >
                        <div className="min-w-0">
                          <Link
                            href={`${base}/c/${card.id}`}
                            className="text-sm font-medium break-words outline-none after:absolute after:inset-0 after:rounded-md focus-visible:after:ring-3 focus-visible:after:ring-ring/50"
                          >
                            {card.title}
                          </Link>
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            By {card.authorName} on{" "}
                            {formatShortDate(card.createdAt)}
                          </p>
                        </div>
                        <div className="flex shrink-0 gap-1">
                          {card.assignees.map((a) => (
                            <span key={a.id} title={shortName(a.name)}>
                              <Avatar
                                name={a.name}
                                className="size-5 text-[0.55rem]"
                              />
                            </span>
                          ))}
                        </div>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          </div>
        )}
      </Workspace>
    </PageFrame>
  );
}
