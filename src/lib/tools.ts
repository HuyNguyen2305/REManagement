// The tools a project can turn on (phase 1). A new project has none: it starts blank, like Basecamp's "Customize tools".
export const TOOLS = [
  {
    id: "files",
    name: "Files",
    description: "Store docs, files and images.",
  },
  {
    id: "todos",
    name: "To-dos",
    description: "Make lists, assign tasks, get things done.",
  },
  {
    id: "messages",
    name: "Message board",
    description: "Post announcements and keep things on topic.",
  },
  {
    id: "schedule",
    name: "Schedule",
    description: "Events and due dates on one calendar.",
  },
] as const;

export type ToolId = (typeof TOOLS)[number]["id"];

export const isToolId = (value: unknown): value is ToolId =>
  TOOLS.some((t) => t.id === value);

export const toolById = (id: string) => TOOLS.find((t) => t.id === id);
