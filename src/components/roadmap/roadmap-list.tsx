"use client";

import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronDown,
  Link2,
  Pencil,
  Plus,
} from "lucide-react";
import Link from "next/link";
import { Avatar } from "@/components/avatar";
import { DeleteItem } from "@/components/delete-item";
import { EmptyState } from "@/components/empty-state";
import { Popover } from "@/components/popover";
import { useRoadmap } from "@/components/roadmap/roadmap-context";
import { StatusIcon } from "@/components/roadmap/status-icon";
import {
  MENU_ITEM,
  MENU_PANEL,
  MENU_TRIGGER,
  MenuDots,
} from "@/components/tool-menu";
import {
  datesText,
  keyResultShare,
  LINK_LABEL,
  progress,
  statusOf,
  STATUSES,
} from "@/lib/roadmap";
import { cn } from "@/lib/utils";
import {
  deleteKeyResult,
  deleteObjective,
  moveKeyResult,
  moveObjective,
  setKeyResultStatus,
} from "@/server/roadmap/actions";
import type { KeyResultRow, ObjectiveRow } from "@/server/roadmap/queries";

// One row, as a grid on a wide screen (icon, title, status, owner and dates, progress, links, menu) and wrapping lines on a narrow one.
const ROW =
  "group/row relative -mx-2.5 flex flex-wrap items-center gap-x-3.5 gap-y-1 rounded-xl px-2.5 transition-colors hover:bg-foreground/[0.04] focus-within:bg-foreground/[0.04] lg:grid lg:grid-cols-[22px_minmax(0,1fr)_120px_212px_180px_72px_34px]";
// The "..." menu button shows on hover or focus; a touch screen has no hover, so it always shows there.
const MENU_SHOWN =
  "max-lg:order-1 opacity-0 transition-opacity duration-150 group-focus-within/row:opacity-100 group-hover/row:opacity-100 has-[details[open]]:opacity-100 max-lg:opacity-100 [@media(hover:none)]:opacity-100 motion-reduce:transition-none";
// On a narrow screen the title line ends after the menu; this forces the rest onto the next line.
const BREAK = "order-2 basis-full lg:hidden";
const REST = "max-lg:order-3";

function Meter({ share, status }: { share: number; status: string }) {
  return (
    <span
      aria-hidden
      className="h-1.5 min-w-10 flex-1 overflow-hidden rounded-full bg-foreground/10"
    >
      <span
        className={cn(
          "block h-full rounded-full transition-[width] duration-200 motion-reduce:transition-none",
          statusOf(status).deep,
        )}
        style={{ width: `${share * 100}%` }}
      />
    </span>
  );
}

function Owner({ name, text }: { name: string | null; text: string | null }) {
  return (
    <span
      className={cn(
        REST,
        "flex min-w-0 items-center gap-2 text-xs text-muted-foreground",
      )}
    >
      {name && (
        <>
          <Avatar name={name} className="size-6 text-[0.6rem]" />
          <span className="sr-only">{name}</span>
        </>
      )}
      {text && <span className="truncate">{text}</span>}
    </span>
  );
}

// The Objectives view: each objective is a group with its key results under it as hairline rows. Status, progress and dates are on the
// row; Edit, Links, Move and Delete are in the "..." menu (shown on hover); a key result's status changes from its icon.
export function RoadmapList({
  projectId,
  toolId,
  objectives,
  today,
}: {
  projectId: string;
  toolId: string;
  objectives: ObjectiveRow[];
  today: string;
}) {
  const r = useRoadmap();
  const here = `/projects/${projectId}/roadmap/${toolId}`;

  const menu = (
    label: string,
    items: {
      links?: () => void;
      edit: () => void;
      up: () => void;
      down: () => void;
      del: React.ReactNode;
    },
  ) => (
    <span className={cn(MENU_SHOWN, "justify-self-end")}>
      <Popover
        label={label}
        trigger={<MenuDots />}
        triggerClassName={MENU_TRIGGER}
        panelClassName={MENU_PANEL}
      >
        <button
          type="button"
          data-close
          onClick={items.edit}
          className={MENU_ITEM}
        >
          <Pencil aria-hidden className="absolute left-3 size-4" />
          Edit…
        </button>
        {items.links && (
          <button
            type="button"
            data-close
            onClick={items.links}
            className={MENU_ITEM}
          >
            <Link2 aria-hidden className="absolute left-3 size-4" />
            Links…
          </button>
        )}
        <button
          type="button"
          data-close
          onClick={items.up}
          className={MENU_ITEM}
        >
          <ArrowUp aria-hidden className="absolute left-3 size-4" />
          Move up
        </button>
        <button
          type="button"
          data-close
          onClick={items.down}
          className={MENU_ITEM}
        >
          <ArrowDown aria-hidden className="absolute left-3 size-4" />
          Move down
        </button>
        {items.del}
      </Popover>
    </span>
  );

  if (objectives.length === 0)
    return (
      <EmptyState
        title="No objectives yet"
        text="Set a goal, then add the key results that show it is done."
      />
    );

  return (
    <>
      {r.error && (
        <p role="alert" className="mb-3 text-sm text-destructive">
          {r.error}
        </p>
      )}
      <div
        aria-hidden
        className="hidden grid-cols-[22px_minmax(0,1fr)_120px_212px_180px_72px_34px] gap-x-3.5 px-0 pb-1.5 text-[0.7rem] tracking-wide text-muted-foreground uppercase lg:grid"
      >
        <span />
        <span>Objective · key results</span>
        <span>Status</span>
        <span>Owner · dates</span>
        <span>Progress</span>
        <span>Links</span>
        <span />
      </div>
      <ul id="roadmap-objectives" className="border-t">
        {objectives.map((o) => {
          const p = progress(o.keyResults);
          const folded = r.collapsed.has(o.id);
          const status = statusOf(o.status);
          return (
            <li
              key={o.id}
              id={`o-${o.id}`}
              data-name={`${o.title} ${o.keyResults.map((k) => k.title).join(" ")}`}
              className="border-b py-2"
            >
              <div className={cn(ROW, "min-h-14")}>
                <button
                  type="button"
                  aria-expanded={!folded}
                  aria-label={`${folded ? "Show" : "Hide"} key results of ${o.title}`}
                  onClick={() => r.toggle(o.id)}
                  className="flex size-6 items-center justify-center rounded-md text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  <ChevronDown
                    aria-hidden
                    className={cn(
                      "size-4 transition-transform duration-150 motion-reduce:transition-none",
                      folded && "-rotate-90",
                    )}
                  />
                </button>
                <div className="min-w-0 max-lg:flex-1 max-lg:basis-48">
                  <h2 className="text-[0.95rem] leading-snug font-semibold break-words">
                    {o.title}
                  </h2>
                  {o.description && (
                    <p className="mt-0.5 line-clamp-1 text-xs break-words text-muted-foreground">
                      {o.description}
                    </p>
                  )}
                </div>
                <span className={BREAK} />
                <span
                  className={cn(
                    REST,
                    "inline-flex h-7 items-center gap-1.5 justify-self-start rounded-full border bg-card pr-2.5 pl-2 text-xs font-medium whitespace-nowrap",
                  )}
                >
                  <StatusIcon status={o.status} />
                  {status.name}
                </span>
                <Owner
                  name={o.ownerName}
                  text={datesText(o.startOn, o.endOn, today)}
                />
                <span className={cn(REST, "flex items-center gap-2.5")}>
                  <span
                    role="progressbar"
                    aria-label={`${o.title}: key results done`}
                    aria-valuemin={0}
                    aria-valuemax={p.total}
                    aria-valuenow={p.done}
                    className="flex flex-1 items-center"
                  >
                    <Meter share={p.share} status={o.status} />
                  </span>
                  <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                    {p.total ? `${p.percent}% · ${p.done} of ${p.total}` : "—"}
                  </span>
                </span>
                <span className={REST} />
                {menu(`Menu for ${o.title}`, {
                  edit: () => r.editObjective(o),
                  up: () => r.run(() => moveObjective(projectId, o.id, "up")),
                  down: () =>
                    r.run(() => moveObjective(projectId, o.id, "down")),
                  del: (
                    <DeleteItem
                      label="Delete objective"
                      question="Delete this objective and its key results for good?"
                      onDelete={deleteObjective.bind(null, projectId, o.id)}
                      goTo={here}
                    />
                  ),
                })}
              </div>
              {!folded && (
                <>
                  <ul>
                    {o.keyResults.map((k) => (
                      <KeyResult
                        key={k.id}
                        k={k}
                        projectId={projectId}
                        here={here}
                        today={today}
                        menu={menu}
                      />
                    ))}
                  </ul>
                  <button
                    type="button"
                    onClick={() => r.newKeyResult(o.id)}
                    className="mt-0.5 ml-9 inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-sm font-medium text-primary outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 sm:min-h-9"
                  >
                    <Plus aria-hidden className="size-4" />
                    Add a key result
                  </button>
                </>
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}

function KeyResult({
  k,
  projectId,
  here,
  today,
  menu,
}: {
  k: KeyResultRow;
  projectId: string;
  here: string;
  today: string;
  menu: (
    label: string,
    items: {
      links?: () => void;
      edit: () => void;
      up: () => void;
      down: () => void;
      del: React.ReactNode;
    },
  ) => React.ReactNode;
}) {
  const r = useRoadmap();
  const status = statusOf(k.status);
  const share = keyResultShare(k);
  return (
    <li
      id={`k-${k.id}`}
      className={cn(
        ROW,
        "ml-6 min-h-12 border-t border-border/40 first:border-t-0",
      )}
    >
      <span className="flex justify-center">
        <Popover
          label={`Status of ${k.title}: ${status.name}`}
          trigger={<StatusIcon status={k.status} className="size-[1.15rem]" />}
          triggerClassName="min-h-8 min-w-8 justify-center rounded-md hover:bg-foreground/10"
          panelClassName="left-0 w-44 p-1"
        >
          {STATUSES.map((s) => (
            <button
              key={s.id}
              type="button"
              data-close
              aria-current={s.id === k.status ? "true" : undefined}
              onClick={() =>
                r.run(() => setKeyResultStatus(projectId, k.id, s.id))
              }
              className="flex min-h-11 w-full items-center gap-2 rounded-md px-2 text-left text-sm outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 aria-[current]:bg-muted aria-[current]:font-semibold sm:min-h-9"
            >
              <StatusIcon status={s.id} />
              {s.name}
            </button>
          ))}
        </Popover>
      </span>
      <span
        className={cn(
          "min-w-0 py-2 text-[0.85rem] leading-snug break-words max-lg:flex-1 max-lg:basis-48",
          k.status === "done" && "text-muted-foreground line-through",
        )}
      >
        {k.title}
      </span>
      <span className={BREAK} />
      <span className={cn(REST, "text-xs text-muted-foreground")}>
        {status.name}
      </span>
      <Owner name={k.ownerName} text={datesText(k.startOn, k.endOn, today)} />
      <span className={cn(REST, "flex items-center gap-2.5")}>
        <Meter share={share} status={k.status} />
        <span className="w-9 shrink-0 text-right text-xs text-muted-foreground tabular-nums">
          {Math.round(share * 100)}%
        </span>
      </span>
      <span className={REST}>
        {k.links.length > 0 && (
          <Popover
            label={`${k.links.length} linked items of ${k.title}`}
            trigger={
              <span className="text-xs font-semibold text-primary">
                {k.links.length} linked
              </span>
            }
            triggerClassName="min-h-8 rounded-md px-1 hover:bg-foreground/10"
            panelClassName="right-0 w-72 p-1.5 lg:left-0 lg:right-auto"
          >
            <ul>
              {k.links.map((l) => (
                <li key={l.id}>
                  <Link
                    href={l.href}
                    className="flex min-h-11 items-center gap-2 rounded-md px-2 text-sm outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 sm:min-h-9"
                  >
                    {l.done ? (
                      <Check
                        aria-label="Done"
                        className="size-3.5 shrink-0 text-green-700"
                      />
                    ) : (
                      <span className="shrink-0 text-xs text-muted-foreground">
                        {LINK_LABEL[l.kind]}
                      </span>
                    )}
                    <span
                      className={cn(
                        "truncate",
                        l.done && "text-muted-foreground",
                      )}
                    >
                      {l.title}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
            <button
              type="button"
              data-close
              onClick={() => r.openLinks(k.id)}
              className={cn(MENU_ITEM, "mt-1 border-t pl-2 font-medium")}
            >
              Manage links…
            </button>
          </Popover>
        )}
      </span>
      {menu(`Menu for ${k.title}`, {
        links: () => r.openLinks(k.id),
        edit: () => r.editKeyResult(k),
        up: () => r.run(() => moveKeyResult(projectId, k.id, "up")),
        down: () => r.run(() => moveKeyResult(projectId, k.id, "down")),
        del: (
          <DeleteItem
            label="Delete key result"
            question="Delete this key result for good?"
            onDelete={deleteKeyResult.bind(null, projectId, k.id)}
            goTo={here}
          />
        ),
      })}
    </li>
  );
}
