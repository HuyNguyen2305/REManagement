// The kinds of tool a project can have (phase 1), in the order Basecamp lists them in "Add a tool". A project can have several of one kind, each with its own name and content. A new project has none: it starts blank, like Basecamp's "Customize tools".
export const TOOLS = [
  {
    id: "messages",
    name: "Message board",
    description: "Post announcements and discussions",
  },
  {
    id: "todos",
    name: "To-dos",
    description: "Make lists and assign tasks",
  },
  {
    id: "files",
    name: "Docs and Files",
    description: "Store files, images and PDFs",
  },
  {
    id: "schedule",
    name: "Calendar",
    description: "Add events, milestones and deadlines",
  },
  {
    id: "chat",
    name: "Chat",
    description: "Add a chat room to the project",
  },
  {
    id: "cards",
    name: "Card Table",
    description: "Track work with cards and columns",
  },
  {
    id: "roadmap",
    name: "Roadmap",
    description: "Set goals and track their progress",
  },
  {
    id: "checkins",
    name: "Check-ins",
    description: "Automatically ask recurring questions",
  },
] as const;

export type ToolKind = (typeof TOOLS)[number]["id"];

export const isToolKind = (value: unknown): value is ToolKind =>
  TOOLS.some((t) => t.id === value);

export const toolById = (id: string) => TOOLS.find((t) => t.id === id);

// A tool on a project, as the pages need it: where it lives and what people call it.
export type ProjectTool = {
  id: string;
  kind: ToolKind;
  name: string;
  view?: string; // Docs and Files only: "grid" or "list" (see filesView)
};

// Anything but "list" is the grid, the default.
export const filesView = (v: unknown): "grid" | "list" =>
  v === "list" ? "list" : "grid";
export const toolHref = (
  projectId: string,
  tool: { id: string; kind: string },
) => `/projects/${projectId}/${tool.kind}/${tool.id}`;
