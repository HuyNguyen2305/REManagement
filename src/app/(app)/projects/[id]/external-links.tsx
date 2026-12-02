import Link from "next/link";
import { LinkDialog } from "@/components/links/link-dialog";
import { LinkIcon } from "@/components/links/link-icon";

type Item = { id: string; service: string; name: string; url: string };

const SMALL_BUTTON =
  "inline-flex h-6 items-center rounded-lg border border-foreground/25 bg-card px-2 text-xs outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 max-sm:h-11 max-sm:px-3 max-sm:text-sm";

// Basecamp's row under the tool grid: heading plus a small "Add a link" button, then one short card per link.
// The whole card opens the link in a new tab (stretched link); Edit sits above it and shows on hover.
export function ExternalLinks({
  projectId,
  links,
}: {
  projectId: string;
  links: Item[];
}) {
  return (
    <section aria-labelledby="external-links" className="mt-10">
      <div className="mb-2 flex min-h-9 items-center gap-3">
        <h2 id="external-links" className="display-title text-lg text-primary">
          External links
        </h2>
        <Link
          href={`/projects/${projectId}/links/new`}
          className={SMALL_BUTTON}
        >
          Add a link
        </Link>
      </div>
      <ul className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
        {links.map((l) => (
          <li
            key={l.id}
            className="group relative flex min-h-[4.5rem] min-w-0 items-center gap-3 rounded-xl border bg-card p-3 transition-[border-color,translate] duration-150 ease-out hover:-translate-y-0.5 hover:border-foreground/60 motion-reduce:transition-none"
          >
            <a
              href={l.url}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`${l.name} (opens in a new tab)`}
              className="absolute inset-0 rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            />
            <LinkIcon
              service={l.service}
              className="size-11 rounded-lg border bg-background"
            />
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold">{l.name}</span>
              <span className="block truncate text-xs text-muted-foreground underline underline-offset-2">
                {l.url}
              </span>
            </span>
            <span className="absolute top-1.5 right-1.5 z-10 opacity-0 transition-opacity duration-150 group-focus-within:opacity-100 group-hover:opacity-100 max-sm:opacity-100 [@media(hover:none)]:opacity-100 motion-reduce:transition-none">
              <LinkDialog
                projectId={projectId}
                service={l.service}
                link={l}
                trigger="Edit"
                triggerClassName={SMALL_BUTTON}
              />
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
