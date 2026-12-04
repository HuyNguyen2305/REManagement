"use server";

import { MyActivityContent } from "@/components/my-activity-content";
import { MyEventsContent } from "@/components/my-events-content";
import { MyTasksContent } from "@/components/my-tasks-content";

export type FooterKey = "tasks" | "events" | "activity";

// A footer feature asks for its content each time it opens, so the list is fresh.
export async function loadFooterView(key: FooterKey) {
  if (key === "activity") return <MyActivityContent />;
  if (key === "events") return <MyEventsContent />;
  return <MyTasksContent />;
}
