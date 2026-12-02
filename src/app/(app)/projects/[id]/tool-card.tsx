import Link from "next/link";
import { CalendarPreview } from "@/components/events/calendar-preview";
import {
  FilesPreview,
  type PreviewTile,
} from "@/components/files/files-preview";
import { MessagesPreview } from "@/components/messages/messages-preview";
import { TodosPreview } from "@/components/todos/todos-preview";
import { addDays, weekStart } from "@/lib/calendar";
import { todayDay } from "@/lib/format";
import { previewKey, previewKind } from "@/lib/preview";
import { signPreviews } from "@/lib/storage";
import { toolHref, type ProjectTool } from "@/lib/tools";
import { listEvents } from "@/server/events/queries";
import { getFolderView } from "@/server/files/queries";
import { listLatestMessages } from "@/server/messages/queries";
import { plainText } from "@/server/messages/text";
import { listTodoPreview } from "@/server/todos/queries";

// What a card shows depends on the kind of tool; each kind loads only its own tool's data.
async function Preview({ tool }: { tool: ProjectTool }) {
  switch (tool.kind) {
    case "files": {
      // The top level of this tool, 9 tiles: folders first, then files; images get their picture.
      const root = await getFolderView(tool.id, null, { fileLimit: 9 });
      const shown = root
        ? [
            ...root.subfolders.map((f) => ({ folder: f })),
            ...root.files.map((f) => ({ file: f })),
          ].slice(0, 9)
        : [];
      const thumbs = await signPreviews(
        shown.flatMap((s) =>
          "file" in s && previewKind(s.file.mimeType) === "image"
            ? [previewKey(s.file)]
            : [],
        ),
      ).catch(() => new Map<string, string>());
      const tiles: PreviewTile[] = shown.map((s) =>
        "folder" in s
          ? { kind: "folder", id: s.folder.id, name: s.folder.name }
          : {
              kind: "file",
              id: s.file.id,
              name: s.file.name,
              mimeType: s.file.mimeType,
              url: thumbs.get(previewKey(s.file)),
            },
      );
      return <FilesPreview tiles={tiles} />;
    }
    case "todos":
      return <TodosPreview lists={await listTodoPreview(tool.id)} />;
    case "messages": {
      const posts = await listLatestMessages(tool.id, 3);
      return (
        <MessagesPreview
          posts={posts.map((p) => ({
            id: p.id,
            title: p.title,
            authorName: p.authorName,
            excerpt: plainText(p.body).slice(0, 160),
          }))}
        />
      );
    }
    case "schedule": {
      const today = todayDay();
      const events = await listEvents(
        tool.id,
        weekStart(`${today.slice(0, 8)}01`),
        addDays(today, 90),
      );
      return <CalendarPreview today={today} events={events} />;
    }
  }
}

// One tool on the project home: its name above a live preview. The whole card opens the tool (stretched link);
// renaming and removing live inside the tool (its "…" menu) and on the Customize page, so the home stays quiet.
export function ToolCard({
  projectId,
  tool,
}: {
  projectId: string;
  tool: ProjectTool;
}) {
  const href = toolHref(projectId, tool);
  return (
    <li className="group relative min-w-0 transition-[translate,scale] duration-150 ease-out hover:-translate-y-0.5 active:scale-[0.985] motion-reduce:transition-none">
      <Link
        href={href}
        aria-label={`Open ${tool.name}`}
        className="absolute inset-0 rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      />
      <h2 className="display-title mb-2 flex min-h-9 items-center truncate text-lg text-primary">
        {tool.name}
      </h2>
      <Preview tool={tool} />
    </li>
  );
}
