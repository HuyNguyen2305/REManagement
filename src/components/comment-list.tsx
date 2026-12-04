import { Avatar } from "@/components/avatar";
import { Reactions } from "@/components/reactions";
import { formatShortDate } from "@/lib/format";
import type { ReactionType } from "@/lib/reactions";
import { listReactions } from "@/server/reactions/queries";

// The comments under a file or a to-do, oldest first. With `boost`, each comment gets its boosts (one query for all of them).
export async function CommentList({
  comments,
  boost,
}: {
  comments: { id: string; authorName: string; createdAt: Date; body: string }[];
  boost?: { projectId: string; type: ReactionType; viewerId: string };
}) {
  if (comments.length === 0) return null;
  const boosts = boost
    ? await listReactions(
        boost.type,
        comments.map((c) => c.id),
      )
    : null;
  return (
    <ul className="mt-3 flex flex-col gap-4">
      {comments.map((c) => (
        <li key={c.id} className="flex gap-3">
          <Avatar name={c.authorName} className="size-8" />
          <div className="min-w-0 flex-1">
            <p className="text-sm">
              <span className="font-semibold">{c.authorName}</span>
              <span className="text-muted-foreground">
                {" "}
                · {formatShortDate(c.createdAt)}
              </span>
            </p>
            <p className="mt-0.5 text-sm leading-relaxed break-words whitespace-pre-wrap">
              {c.body}
            </p>
            {boost && (
              <Reactions
                projectId={boost.projectId}
                type={boost.type}
                id={c.id}
                viewerId={boost.viewerId}
                items={boosts?.get(c.id) ?? []}
                className="mt-1.5"
              />
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}
