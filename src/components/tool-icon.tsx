import {
  CalendarDays,
  FolderOpen,
  ListTodo,
  MessagesSquare,
  type LucideIcon,
} from "lucide-react";
import type { ToolId } from "@/lib/tools";

const ICONS: Record<ToolId, LucideIcon> = {
  files: FolderOpen,
  todos: ListTodo,
  messages: MessagesSquare,
  schedule: CalendarDays,
};

export function ToolIcon({
  id,
  className,
}: {
  id: ToolId;
  className?: string;
}) {
  const Icon = ICONS[id];
  return <Icon aria-hidden className={className} />;
}
