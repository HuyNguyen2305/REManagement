"use client";

import { ArrowDown, ArrowUp, Check, Link2, Pencil, Plus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Avatar } from "@/components/avatar";
import { DeleteItem } from "@/components/delete-item";
import { FilterBox } from "@/components/files/filter-box";
import { Popover } from "@/components/popover";
import { ItemDialog, type ItemValues } from "@/components/roadmap/item-dialog";
import { LinksDialog } from "@/components/roadmap/links-dialog";
import { StatusChip } from "@/components/roadmap/status-chip";
import {
  MENU_ITEM,
  MENU_PANEL,
  MENU_TRIGGER,
  MenuDots,
} from "@/components/tool-menu";
import { TOOLBAR_NEW } from "@/components/toolbar";
import { EFFORTS, LINK_LABEL, progress, STATUSES } from "@/lib/roadmap";
import { formatDueYear } from "@/lib/format";
import { cn } from "@/lib/utils";
import {
  createKeyResult,
  createObjective,
  deleteKeyResult,
  deleteObjective,
  moveKeyResult,
  moveObjective,
  setKeyResultStatus,
  updateKeyResult,
  updateObjective,
} from "@/server/roadmap/actions";
import type { KeyResultRow, ObjectiveRow } from "@/server/roadmap/queries";

type Person = { id: string; name: string };
// What the one shared dialog is doing right now.
type Dialog =
  | { type: "new-objective" }
  | { type: "edit-objective"; objective: ObjectiveRow }
  | { type: "new-kr"; objectiveId: string }
  | { type: "edit-kr"; kr: KeyResultRow }
  | null;

const dates = (a: string | null, b: string | null) =>
  a && b
    ? `${formatDueYear(a)} – ${formatDueYear(b)}`
    : a
      ? `From ${formatDueYear(a)}`
      : b
        ? `Until ${formatDueYear(b)}`
        : null;

// The Objectives tab: each objective with its progress and key results; every row has a "…" menu and the status is a dropdown.
export function RoadmapList({
  projectId,
  toolId,
  members,
  objectives,
  addOpen = false,
}: {
  projectId: string;
  toolId: string;
  members: Person[];
  objectives: ObjectiveRow[];
  addOpen?: boolean; // a project card's "Add an objective" link opens the page with the dialog open
}) {
  const router = useRouter();
  const [dialog, setDialog] = useState<Dialog>(
    addOpen ? { type: "new-objective" } : null,
  );
  const [error, setError] = useState("");
  const [linksFor, setLinksFor] = useState<string | null>(null); // a key result id; its links come from the saved data
  const [, start] = useTransition();
  const here = `/projects/${projectId}/roadmap/${toolId}`;

  const run = (job: () => Promise<{ error?: string }>) =>
    start(async () => {
      setError((await job()).error ?? "");
      router.refresh();
    });

  // Values and action for the dialog that is open.
  let values: ItemValues | undefined;
  let heading = "";
  let kind: "objective" | "key result" = "objective";
  let action: Parameters<typeof ItemDialog>[0]["action"] = createObjective.bind(
    null,
    projectId,
    toolId,
  );
  if (dialog?.type === "new-objective") heading = "New objective";
  if (dialog?.type === "edit-objective") {
    heading = "Edit objective";
    values = dialog.objective;
    action = updateObjective.bind(null, projectId, dialog.objective.id);
  }
  if (dialog?.type === "new-kr") {
    heading = "New key result";
    kind = "key result";
    action = createKeyResult.bind(null, projectId, dialog.objectiveId);
  }
  if (dialog?.type === "edit-kr") {
    heading = "Edit key result";
    kind = "key result";
    values = dialog.kr;
    action = updateKeyResult.bind(null, projectId, dialog.kr.id);
  }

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
      <button type="button" data-close onClick={items.up} className={MENU_ITEM}>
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
  );

  return (
    <div className="mt-6 flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setDialog({ type: "new-objective" })}
          className={TOOLBAR_NEW}
        >
          <Plus aria-hidden className="size-4" />
          New objective
        </button>
        <FilterBox target="roadmap-objectives" label="Filter objectives" />
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      {objectives.length === 0 ? (
        <div className="rounded-xl border border-dashed p-6 text-center">
          <p className="font-medium">No objectives yet</p>
          <p className="mt-1 text-muted-foreground">
            Set a goal, then add the key results that show it is done.
          </p>
        </div>
      ) : (
        <ul id="roadmap-objectives" className="flex flex-col gap-4">
          {objectives.map((o) => {
            const p = progress(o.keyResults);
            return (
              <li
                key={o.id}
                id={`o-${o.id}`}
                data-name={`${o.title} ${o.keyResults.map((k) => k.title).join(" ")}`}
                className="rounded-xl border bg-card p-4"
              >
                <div className="flex items-start gap-3">
                  <div className="min-w-0 flex-1">
                    <h2 className="text-lg font-semibold break-words">
                      {o.title}
                    </h2>
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
                      <StatusChip status={o.status} />
                      {o.ownerName && (
                        <span className="inline-flex items-center gap-1.5">
                          <Avatar
                            name={o.ownerName}
                            className="size-5 text-[0.55rem]"
                          />
                          {o.ownerName}
                        </span>
                      )}
                      {dates(o.startOn, o.endOn) && (
                        <span>{dates(o.startOn, o.endOn)}</span>
                      )}
                    </div>
                  </div>
                  {menu(`Menu for ${o.title}`, {
                    edit: () =>
                      setDialog({ type: "edit-objective", objective: o }),
                    up: () => run(() => moveObjective(projectId, o.id, "up")),
                    down: () =>
                      run(() => moveObjective(projectId, o.id, "down")),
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
                {o.description && (
                  <p className="mt-2 text-sm break-words whitespace-pre-wrap">
                    {o.description}
                  </p>
                )}
                <div className="mt-3 flex items-center gap-3">
                  <div
                    role="progressbar"
                    aria-label="Key results done"
                    aria-valuemin={0}
                    aria-valuemax={p.total}
                    aria-valuenow={p.done}
                    className="h-2 flex-1 overflow-hidden rounded-full bg-muted"
                  >
                    <div
                      className="h-full rounded-full bg-primary transition-[width] duration-200 motion-reduce:transition-none"
                      style={{ width: `${p.share * 100}%` }}
                    />
                  </div>
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {p.total
                      ? `${p.percent}% · ${p.done} of ${p.total} key results done`
                      : "No key results"}
                  </span>
                </div>
                <ul className="mt-3 flex flex-col divide-y border-t">
                  {o.keyResults.map((k) => (
                    <li
                      key={k.id}
                      id={`k-${k.id}`}
                      className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2"
                    >
                      <span
                        className={cn(
                          "min-w-0 flex-1 basis-48 break-words",
                          k.status === "done" &&
                            "text-muted-foreground line-through",
                        )}
                      >
                        {k.title}
                      </span>
                      <select
                        aria-label={`Status of ${k.title}`}
                        value={k.status}
                        onChange={(e) =>
                          run(() =>
                            setKeyResultStatus(projectId, k.id, e.target.value),
                          )
                        }
                        className="h-11 rounded-lg border border-input bg-transparent px-2 text-base outline-none focus-visible:border-ring sm:h-8 sm:text-sm"
                      >
                        {STATUSES.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                      {k.ownerName && (
                        <span
                          title={k.ownerName}
                          className="inline-flex items-center"
                        >
                          <Avatar
                            name={k.ownerName}
                            className="size-5 text-[0.55rem]"
                          />
                          <span className="sr-only">{k.ownerName}</span>
                        </span>
                      )}
                      {dates(k.startOn, k.endOn) && (
                        <span className="text-xs text-muted-foreground">
                          {dates(k.startOn, k.endOn)}
                        </span>
                      )}
                      {k.effort && EFFORTS.some((e) => e === k.effort) && (
                        <span className="rounded bg-muted px-1.5 py-0.5 text-xs font-medium">
                          {k.effort}
                        </span>
                      )}
                      {menu(`Menu for ${k.title}`, {
                        links: () => setLinksFor(k.id),
                        edit: () => setDialog({ type: "edit-kr", kr: k }),
                        up: () =>
                          run(() => moveKeyResult(projectId, k.id, "up")),
                        down: () =>
                          run(() => moveKeyResult(projectId, k.id, "down")),
                        del: (
                          <DeleteItem
                            label="Delete key result"
                            question="Delete this key result for good?"
                            onDelete={deleteKeyResult.bind(
                              null,
                              projectId,
                              k.id,
                            )}
                            goTo={here}
                          />
                        ),
                      })}
                      {k.links.length > 0 && (
                        <ul className="flex basis-full flex-wrap gap-1.5 pb-1">
                          {k.links.map((l) => (
                            <li key={l.id}>
                              <Link
                                href={l.href}
                                title={`${LINK_LABEL[l.kind]}: ${l.title}`}
                                className={cn(
                                  "inline-flex max-w-56 items-center gap-1 rounded-full border px-2 py-0.5 text-xs outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50",
                                  l.done && "text-muted-foreground",
                                )}
                              >
                                {l.done ? (
                                  <Check
                                    aria-label="Done"
                                    className="size-3 shrink-0 text-green-600"
                                  />
                                ) : (
                                  <span className="shrink-0 text-muted-foreground">
                                    {LINK_LABEL[l.kind]}
                                  </span>
                                )}
                                <span className="truncate">{l.title}</span>
                              </Link>
                            </li>
                          ))}
                        </ul>
                      )}
                    </li>
                  ))}
                </ul>
                <button
                  type="button"
                  onClick={() =>
                    setDialog({ type: "new-kr", objectiveId: o.id })
                  }
                  className="mt-1 inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-sm text-primary outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 sm:min-h-9"
                >
                  <Plus aria-hidden className="size-4" />
                  Add a key result
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <LinksDialog
        projectId={projectId}
        keyResult={
          objectives
            .flatMap((o) => o.keyResults)
            .find((k) => k.id === linksFor) ?? null
        }
        onClose={() => setLinksFor(null)}
      />
      <ItemDialog
        kind={kind}
        heading={heading || "New objective"}
        action={action}
        members={members}
        initial={values}
        open={dialog !== null}
        onClose={() => setDialog(null)}
      />
    </div>
  );
}
