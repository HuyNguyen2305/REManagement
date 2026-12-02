// The services an external link can point at. Google first, because that is what the team uses; "link" takes any site.
// hosts: the only websites a link of that service may open (null = any).
export const LINK_SERVICES = [
  {
    id: "google-drive",
    name: "Google Drive",
    hosts: ["drive.google.com"],
    placeholder: "https://drive.google.com/drive/folders/…",
  },
  {
    id: "google-docs",
    name: "Google Docs",
    hosts: ["docs.google.com"],
    placeholder: "https://docs.google.com/document/d/…",
  },
  {
    id: "google-sheets",
    name: "Google Sheets",
    hosts: ["docs.google.com"],
    placeholder: "https://docs.google.com/spreadsheets/d/…",
  },
  {
    id: "google-slides",
    name: "Google Slides",
    hosts: ["docs.google.com"],
    placeholder: "https://docs.google.com/presentation/d/…",
  },
  {
    id: "link",
    name: "External Service",
    hosts: null,
    placeholder: "https://…",
  },
] as const;

export type LinkService = (typeof LINK_SERVICES)[number]["id"];

export const linkService = (id: string) =>
  LINK_SERVICES.find((s) => s.id === id);

// The kinds of Google link inside Docs & Files (Basecamp's Doc / Sheet / Slide / Other). Each shows the icon of a service above.
export const DRIVE_KINDS = [
  { id: "doc", label: "Doc", service: "google-docs", name: "Google Doc" },
  {
    id: "sheet",
    label: "Sheet",
    service: "google-sheets",
    name: "Google Sheet",
  },
  {
    id: "slide",
    label: "Slide",
    service: "google-slides",
    name: "Google Slides",
  },
  {
    id: "other",
    label: "Other",
    service: "google-drive",
    name: "Google Drive",
  },
] as const;

export type DriveKind = (typeof DRIVE_KINDS)[number]["id"];

export const driveKind = (id: string) => DRIVE_KINDS.find((k) => k.id === id);

// Where a Google link may point, whatever its kind (a Sheet or Slide lives on docs.google.com, a Drive file on drive.google.com).
export const GOOGLE_HOSTS = ["docs.google.com", "drive.google.com"] as const;
