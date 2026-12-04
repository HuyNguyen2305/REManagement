import { ActivityTimeline } from "@/components/activity-list";
import { EmptyState } from "@/components/empty-state";
import { getCurrentUser } from "@/lib/auth";
import { listActivity } from "@/server/projects/queries";

// The latest 100 things that happened in the projects I can see, newest first, a day at a time.
export async function MyActivityContent() {
  const user = await getCurrentUser();
  const items = await listActivity(user, { limit: 100 });
  return (
    <>
      <h1 className="display-title pt-10 text-2xl sm:text-3xl">My Activity</h1>
      <div className="mt-6">
        {items.length === 0 ? (
          <EmptyState title="Nothing has happened yet" />
        ) : (
          <ActivityTimeline items={items} />
        )}
      </div>
    </>
  );
}
