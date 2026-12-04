import { Target } from "lucide-react";
import Link from "next/link";
import type { LinkKind } from "@/lib/roadmap";
import { listRoadmapOf } from "@/server/roadmap/queries";

// "Roadmap: Objective › Key result" under a to-do, card or event that a key result links to. Nothing when it is not linked.
export async function RoadmapChips({
  projectId,
  kind,
  itemId,
}: {
  projectId: string;
  kind: LinkKind;
  itemId: string;
}) {
  const links = await listRoadmapOf(projectId, kind, itemId);
  if (links.length === 0) return null;
  return (
    <ul aria-label="Roadmap" className="mt-4 flex flex-wrap gap-2">
      {links.map((l) => (
        <li key={l.key} className="min-w-0">
          <Link
            href={l.href}
            className="inline-flex max-w-full items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 max-sm:min-h-11"
          >
            <Target aria-hidden className="size-3.5 shrink-0" />
            <span className="truncate">
              {l.objective} › {l.keyResult}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
