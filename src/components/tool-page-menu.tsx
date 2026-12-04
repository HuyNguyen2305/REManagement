import { BookmarkToggle } from "@/components/bookmark-toggle";
import { ToolPageMenuClient } from "@/components/tool-page-menu-client";
import { getCurrentUser } from "@/lib/auth";
import { isBookmarked } from "@/server/bookmarks/queries";

// The top-right of a tool page: the Bookmark button and the "..." menu. Server side to learn whether the viewer is an Admin and whether the tool is bookmarked.
export async function ToolPageMenu({
  projectId,
  tool,
}: {
  projectId: string;
  tool: { id: string; name: string };
}) {
  const user = await getCurrentUser();
  const bookmarked = await isBookmarked(user.id, "tool", tool.id);
  return (
    <div className="flex items-center gap-1">
      <BookmarkToggle
        projectId={projectId}
        kind="tool"
        itemId={tool.id}
        initial={bookmarked}
      />
      <ToolPageMenuClient
        projectId={projectId}
        tool={tool}
        isAdmin={user.role === "admin"}
      />
    </div>
  );
}
