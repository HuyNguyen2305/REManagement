import { Link2 } from "lucide-react";
import Image from "next/image";
import type { LinkService } from "@/lib/links";

// Google's real colours, drawn small. A page icon (Docs, Sheets, Slides) is the page shape plus its own mark.
const PAGE =
  "M12 4h16l10 10v28a2 2 0 0 1-2 2H12a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z";

function Page({
  color,
  children,
}: {
  color: string;
  children: React.ReactNode;
}) {
  return (
    <svg viewBox="0 0 48 48" aria-hidden className="size-full">
      <path d={PAGE} fill={color} />
      <path d="M28 4v10h10z" fill="#000" fillOpacity=".25" />
      {children}
    </svg>
  );
}

// className sizes the box (the icon fills it); an unknown service falls back to the plain link icon.
export function LinkIcon({
  service,
  className,
}: {
  service: string;
  className: string;
}) {
  const id = service as LinkService;
  return (
    <span className={`flex shrink-0 items-center justify-center ${className}`}>
      {id === "google-drive" ? (
        <svg viewBox="0 0 87.3 78" aria-hidden className="size-full p-[8%]">
          <path
            d="m6.6 66.85 3.85 6.65c.8 1.4 1.95 2.5 3.3 3.3l13.75-23.8h-27.5c0 1.55.4 3.1 1.2 4.5z"
            fill="#0066da"
          />
          <path
            d="m43.65 25-13.75-23.8c-1.35.8-2.5 1.9-3.3 3.3l-25.4 44a9.06 9.06 0 0 0-1.2 4.5h27.5z"
            fill="#00ac47"
          />
          <path
            d="m73.55 76.8c1.35-.8 2.5-1.9 3.3-3.3l1.6-2.75 7.65-13.25c.8-1.4 1.2-2.95 1.2-4.5h-27.5l5.85 11.5z"
            fill="#ea4335"
          />
          <path
            d="m43.65 25 13.75-23.8c-1.35-.8-2.9-1.2-4.5-1.2h-18.5c-1.6 0-3.15.45-4.5 1.2z"
            fill="#00832d"
          />
          <path
            d="m59.8 53h-32.3l-13.75 23.8c1.35.8 2.9 1.2 4.5 1.2h50.8c1.6 0 3.15-.45 4.5-1.2z"
            fill="#2684fc"
          />
          <path
            d="m73.4 26.5-12.7-22c-.8-1.4-1.95-2.5-3.3-3.3l-13.75 23.8 16.15 28h27.45c0-1.55-.4-3.1-1.2-4.5z"
            fill="#ffba00"
          />
        </svg>
      ) : id === "google-docs" ? (
        <Page color="#4285f4">
          <path
            d="M17 24h14v2.5H17zm0 6h14v2.5H17zm0 6h9v2.5h-9z"
            fill="#fff"
          />
        </Page>
      ) : id === "google-sheets" ? (
        <Page color="#0f9d58">
          <path d="M17 22h14v14H17z" fill="#fff" />
          <path
            d="M18.5 23.5h4.5v3h-4.5zm6 0h5v3h-5zm-6 4.5h4.5v3h-4.5zm6 0h5v3h-5zm-6 4.5h4.5v2.5h-4.5zm6 0h5v2.5h-5z"
            fill="#0f9d58"
          />
        </Page>
      ) : id === "google-slides" ? (
        <Page color="#f4b400">
          <path d="M16 22h16v14H16z" fill="#fff" />
          <path d="M18.5 24.5h11v9h-11z" fill="#f4b400" />
        </Page>
      ) : id === "google-meet" ? (
        <svg viewBox="0 0 48 48" aria-hidden className="size-full p-[8%]">
          <path d="M6 18h10v12H6z" fill="#ea4335" />
          <path d="M6 30h10v8a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3z" fill="#0066da" />
          <path d="M16 10h14v8H16z" fill="#ffba00" />
          <path d="M16 18h14v12H16z" fill="#00ac47" />
          <path d="M16 30h14v11H16z" fill="#00832d" />
          <path d="M30 20.5 41 12v24l-11-8.5z" fill="#00ac47" />
        </svg>
      ) : id === "youtube" ? (
        <svg viewBox="0 0 48 48" aria-hidden className="size-full p-[6%]">
          <rect x="3" y="10" width="42" height="28" rx="8" fill="#ff0000" />
          <path d="m20 17 11 7-11 7z" fill="#fff" />
        </svg>
      ) : id === "gamevui" ? (
        <Image
          src="/logos/gamevui.jpg"
          alt=""
          width={96}
          height={96}
          className="size-full rounded-lg object-contain"
        />
      ) : id === "rem-design" ? (
        // REMSTUDIO stacked in two rows (REM / STUDIO), so its letters are bigger than the one-line wordmark in a small square.
        <Image
          src="/logos/remstudio-stack.png"
          alt=""
          width={589}
          height={298}
          className="size-full object-contain p-[4%]"
        />
      ) : (
        <Link2 aria-hidden className="size-1/2" />
      )}
    </span>
  );
}
