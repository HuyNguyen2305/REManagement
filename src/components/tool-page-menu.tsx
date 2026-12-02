import { ToolPageMenuClient } from "@/components/tool-page-menu-client";
import { getCurrentUser } from "@/lib/auth";

// Server side only to learn whether the viewer is an Admin (getCurrentUser is cached per request, so this costs nothing extra).
export async function ToolPageMenu({
  projectId,
  tool,
}: {
  projectId: string;
  tool: { id: string; name: string };
}) {
  const user = await getCurrentUser();
  return (
    <ToolPageMenuClient
      projectId={projectId}
      tool={tool}
      isAdmin={user.role === "admin"}
    />
  );
}
