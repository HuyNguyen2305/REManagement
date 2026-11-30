// The tools a project can turn on (phase 1). A new project has none: it starts blank, like Basecamp's "Customize tools".
export const TOOLS = [
  {
    id: "files",
    name: "Files",
  },
  {
    id: "todos",
    name: "To-dos",
  },
  {
    id: "messages",
    name: "Message board",
  },
  {
    id: "schedule",
    name: "Schedule",
  },
] as const;

export type ToolId = (typeof TOOLS)[number]["id"];

export const isToolId = (value: unknown): value is ToolId =>
  TOOLS.some((t) => t.id === value);

export const toolById = (id: string) => TOOLS.find((t) => t.id === id);
