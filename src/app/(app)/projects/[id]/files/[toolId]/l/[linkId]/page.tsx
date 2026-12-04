import { BookmarkToggle } from "@/components/bookmark-toggle";
import { isBookmarked } from "@/server/bookmarks/queries";
import { ExternalLink, Trash2 } from "lucide-react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { BackLink } from "@/components/back-link";
import { DriveLinkIcon } from "@/components/files/drive-link-icon";
import { Popover } from "@/components/popover";
import { CopyLink, MenuDots } from "@/components/tool-menu";
import { MENU_ITEM, MENU_PANEL, MENU_TRIGGER } from "@/components/menu-styles";
import { buttonVariants } from "@/components/ui/button";
import { PageFrame, PanelBar, Workspace } from "@/components/workspace";
import { formatDay } from "@/lib/format";
import { driveKind } from "@/lib/links";
import { Boosts } from "@/components/boosts";
import { requireTool } from "@/server/access";
import { getDriveLink } from "@/server/files/queries";
import { trashItem } from "@/server/files/trash";

// One Google link, like Basecamp's: title, who linked it and when, the big icon, "View on Google" and the notes.
export default async function DriveLinkPage({
  params,
}: {
  params: Promise<{ id: string; toolId: string; linkId: string }>;
}) {
  const { id, toolId, linkId } = await params;
  const { user, project, tool } = await requireTool(id, toolId, "files");
  const link = await getDriveLink(project.id, linkId);
  if (!link || link.toolId !== tool.id) notFound();

  const bookmarked = await isBookmarked(user.id, "link", link.id);
  const kind = driveKind(link.kind);
  const base = `/projects/${project.id}/files/${tool.id}`;
  const back = `${base}${link.folderId ? `/${link.folderId}` : ""}`;
  async function trash() {
    "use server";
    await trashItem(project.id, "link", link!.id);
    redirect(back);
  }

  return (
    <PageFrame>
      <Workspace>
        <PanelBar>
          <BackLink href={back} label={tool.name} />
          <div className="flex items-center gap-1">
            <BookmarkToggle
              projectId={project.id}
              kind="link"
              itemId={link.id}
              initial={bookmarked}
            />
            <Link
              href={`${base}/l/${link.id}/edit`}
              className="inline-flex min-h-11 items-center rounded-md px-3 text-sm text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 sm:min-h-9"
            >
              Edit
            </Link>
            <Popover
              label="Link menu"
              trigger={<MenuDots />}
              triggerClassName={MENU_TRIGGER}
              panelClassName={MENU_PANEL}
            >
              <CopyLink />
              <form action={trash}>
                <button
                  type="submit"
                  className={`${MENU_ITEM} text-destructive`}
                >
                  <Trash2 aria-hidden className="absolute left-3 size-4" />
                  Put in the trash
                </button>
              </form>
            </Popover>
          </div>
        </PanelBar>

        <h1 className="display-title mt-8 text-2xl break-words sm:text-3xl">
          {link.title}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {link.authorName} on {formatDay(link.createdAt)} ·{" "}
          {kind?.name ?? "Link"}
        </p>

        <div className="mt-8 flex flex-col items-center gap-4">
          <DriveLinkIcon kind={link.kind} className="size-24" />
          <a
            href={link.url}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonVariants({ variant: "outline" })}
          >
            {kind?.group === "google"
              ? "View on Google"
              : kind?.group === "meet"
                ? "Open in Google Meet"
                : "Open link"}
            <ExternalLink aria-hidden />
          </a>
        </div>

        {link.notes && (
          <p className="mt-8 max-w-2xl whitespace-pre-line break-words">
            {link.notes}
          </p>
        )}
        <Boosts
          projectId={project.id}
          type="link"
          id={link.id}
          viewerId={user.id}
          className="mt-8"
        />
      </Workspace>
    </PageFrame>
  );
}
