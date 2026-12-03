import { statusOf } from "@/lib/roadmap";
import { cn } from "@/lib/utils";

// Each status has its own shape as well as its colour, so a status never relies on colour alone.
export function StatusIcon({
  status,
  className,
}: {
  status: string;
  className?: string;
}) {
  const s = statusOf(status);
  const props = {
    "aria-hidden": true,
    viewBox: "0 0 16 16",
    className: cn("size-4 shrink-0", s.ink, className),
  } as const;
  switch (s.id) {
    case "not_started":
      return (
        <svg {...props}>
          <circle
            cx="8"
            cy="8"
            r="5.5"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeDasharray="2.6 2"
          />
        </svg>
      );
    case "on_track":
      return (
        <svg {...props}>
          <circle cx="8" cy="8" r="5.5" fill="currentColor" />
        </svg>
      );
    case "at_risk":
      return (
        <svg {...props}>
          <path d="M8 2.2 14.2 13H1.8z" fill="currentColor" />
          <path
            d="M8 6.4v3.2M8 11.2v.4"
            stroke="#fff"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
        </svg>
      );
    case "blocked":
      return (
        <svg {...props}>
          <circle cx="8" cy="8" r="6" fill="currentColor" />
          <path
            d="M5.2 8h5.6"
            stroke="#fff"
            strokeWidth="1.7"
            strokeLinecap="round"
          />
        </svg>
      );
    case "done":
      return (
        <svg {...props}>
          <circle cx="8" cy="8" r="6" fill="currentColor" />
          <path
            d="m5.2 8.2 1.9 1.9 3.7-3.9"
            fill="none"
            stroke="#fff"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
  }
}
