import { Reactions } from "@/components/reactions";
import type { ReactionType } from "@/lib/reactions";
import { listReactions } from "@/server/reactions/queries";

// The boosts under one thing (a post, a file, a card…). Call only on a page that already checked membership.
export async function Boosts({
  projectId,
  type,
  id,
  viewerId,
  className,
}: {
  projectId: string;
  type: ReactionType;
  id: string;
  viewerId: string;
  className?: string;
}) {
  const items = (await listReactions(type, [id])).get(id) ?? [];
  return (
    <Reactions
      projectId={projectId}
      type={type}
      id={id}
      viewerId={viewerId}
      items={items}
      className={className}
    />
  );
}
