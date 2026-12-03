import {
  CalendarDays,
  Columns3,
  FolderOpen,
  ListTodo,
  MessageCircle,
  MessageCircleQuestion,
  MessagesSquare,
  Target,
  type LucideIcon,
} from "lucide-react";
import type { ToolKind } from "@/lib/tools";

const ICONS: Record<ToolKind, LucideIcon> = {
  files: FolderOpen,
  todos: ListTodo,
  messages: MessagesSquare,
  schedule: CalendarDays,
  chat: MessageCircle,
  cards: Columns3,
  roadmap: Target,
  checkins: MessageCircleQuestion,
};

export function ToolIcon({
  id,
  className,
}: {
  id: ToolKind;
  className?: string;
}) {
  const Icon = ICONS[id];
  return <Icon aria-hidden className={className} />;
}
