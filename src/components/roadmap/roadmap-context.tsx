"use client";

import { ChevronsDownUp, ChevronsUpDown, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { createContext, useContext, useState, useTransition } from "react";
import { ItemDialog, type ItemValues } from "@/components/roadmap/item-dialog";
import { LinksDialog } from "@/components/roadmap/links-dialog";
import { TOOLBAR_NEW } from "@/components/toolbar";
import { ZOOMS, type Zoom } from "@/lib/roadmap-timeline";
import { cn } from "@/lib/utils";
import {
  createKeyResult,
  createObjective,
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

type Roadmap = {
  newObjective: () => void;
  editObjective: (o: ObjectiveRow) => void;
  newKeyResult: (objectiveId: string) => void;
  editKeyResult: (k: KeyResultRow) => void;
  openLinks: (keyResultId: string) => void;
  // Runs a server action, shows its error (if any) and refreshes the page.
  run: (job: () => Promise<{ error?: string }>) => void;
  error: string;
  collapsed: Set<string>;
  toggle: (objectiveId: string) => void;
  setAllCollapsed: (collapsed: boolean) => void;
  objectiveIds: string[];
  // The Timeline's zoom, and a counter its Today button bumps so the chart scrolls to today.
  zoom: Zoom;
  setZoom: (zoom: Zoom) => void;
  todayTick: number;
  goToday: () => void;
};

const Ctx = createContext<Roadmap | null>(null);
export function useRoadmap() {
  const r = useContext(Ctx);
  if (!r) throw new Error("useRoadmap outside RoadmapProvider");
  return r;
}

// Shared by the Objectives and Timeline views: dialogs, folded objectives, zoom, last error.
export function RoadmapProvider({
  projectId,
  toolId,
  members,
  objectives,
  addOpen = false,
  children,
}: {
  projectId: string;
  toolId: string;
  members: Person[];
  objectives: ObjectiveRow[];
  addOpen?: boolean; // a project card's "Add an objective" link opens the page with the dialog open
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [dialog, setDialog] = useState<Dialog>(
    addOpen ? { type: "new-objective" } : null,
  );
  const [error, setError] = useState("");
  const [linksFor, setLinksFor] = useState<string | null>(null); // a key result id; its links come from the saved data
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [zoom, setZoom] = useState<Zoom>("month");
  const [todayTick, setTodayTick] = useState(0);
  const [, start] = useTransition();
  const objectiveIds = objectives.map((o) => o.id);

  const api: Roadmap = {
    newObjective: () => setDialog({ type: "new-objective" }),
    editObjective: (objective) =>
      setDialog({ type: "edit-objective", objective }),
    newKeyResult: (objectiveId) => setDialog({ type: "new-kr", objectiveId }),
    editKeyResult: (kr) => setDialog({ type: "edit-kr", kr }),
    openLinks: setLinksFor,
    run: (job) =>
      start(async () => {
        setError((await job()).error ?? "");
        router.refresh();
      }),
    error,
    collapsed,
    toggle: (id) =>
      setCollapsed((c) => {
        const next = new Set(c);
        if (!next.delete(id)) next.add(id);
        return next;
      }),
    setAllCollapsed: (all) => setCollapsed(new Set(all ? objectiveIds : [])),
    objectiveIds,
    zoom,
    setZoom,
    todayTick,
    goToday: () => setTodayTick((n) => n + 1),
  };

  // Values and action for the dialog that is open.
  let values: ItemValues | undefined;
  let heading = "New objective";
  let kind: "objective" | "key result" = "objective";
  let action: Parameters<typeof ItemDialog>[0]["action"] = createObjective.bind(
    null,
    projectId,
    toolId,
  );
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

  return (
    <Ctx.Provider value={api}>
      {children}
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
        heading={heading}
        action={action}
        members={members}
        initial={values}
        commentsHref={
          dialog?.type === "edit-objective"
            ? `/projects/${projectId}/roadmap/${toolId}/o/${dialog.objective.id}`
            : undefined
        }
        open={dialog !== null}
        onClose={() => setDialog(null)}
      />
    </Ctx.Provider>
  );
}

export function NewObjectiveButton() {
  const { newObjective } = useRoadmap();
  return (
    <button type="button" onClick={newObjective} className={TOOLBAR_NEW}>
      <Plus aria-hidden className="size-4" />
      New objective
    </button>
  );
}

// Folds or unfolds every objective of the Objectives view.
export function CollapseAllButton() {
  const { collapsed, objectiveIds, setAllCollapsed } = useRoadmap();
  if (objectiveIds.length === 0) return null;
  const all = objectiveIds.every((id) => collapsed.has(id));
  const Icon = all ? ChevronsUpDown : ChevronsDownUp;
  return (
    <button
      type="button"
      onClick={() => setAllCollapsed(!all)}
      className="inline-flex h-9 min-h-0 items-center gap-1.5 rounded-lg border border-input bg-card px-3 text-sm font-medium outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 max-sm:h-11"
    >
      <Icon aria-hidden className="size-4" />
      {all ? "Expand all" : "Collapse all"}
    </button>
  );
}

// The Timeline's toolbar: Week | Month | Quarter, and a button that scrolls the chart to today.
export function TimelineControls() {
  const { zoom, setZoom, goToday } = useRoadmap();
  return (
    <>
      <span className="ml-auto" />
      <div
        role="group"
        aria-label="Zoom"
        className="flex items-center rounded-lg border bg-card"
      >
        {ZOOMS.map((z) => (
          <button
            key={z.id}
            type="button"
            aria-pressed={zoom === z.id}
            onClick={() => setZoom(z.id)}
            className={cn(
              "flex h-9 items-center px-3 text-sm outline-none first:rounded-l-lg last:rounded-r-lg focus-visible:ring-3 focus-visible:ring-ring/50 max-sm:h-11",
              zoom === z.id
                ? "bg-card font-semibold"
                : "bg-muted/60 text-muted-foreground hover:text-foreground",
            )}
          >
            {z.name}
          </button>
        ))}
      </div>
      <button
        type="button"
        onClick={goToday}
        className="inline-flex h-9 min-h-0 items-center rounded-lg border border-input bg-card px-3 text-sm font-medium outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 max-sm:h-11"
      >
        Today
      </button>
    </>
  );
}
