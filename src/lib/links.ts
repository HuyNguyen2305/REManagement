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
    id: "google-meet",
    name: "Google Meet",
    hosts: ["meet.google.com"],
    placeholder: "https://meet.google.com/…",
  },
  {
    id: "youtube",
    name: "YouTube",
    hosts: ["youtube.com", "www.youtube.com", "m.youtube.com", "youtu.be"],
    placeholder: "https://www.youtube.com/watch?v=…",
  },
  {
    id: "gamevui",
    name: "GameVui.vn",
    hosts: ["gamevui.vn", "www.gamevui.vn"],
    placeholder: "https://gamevui.vn/…",
  },
  {
    id: "rem-design",
    name: "REM Design",
    hosts: ["rem-design.co", "www.rem-design.co"],
    placeholder: "https://rem-design.co/",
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

// The kinds of link inside Docs & Files: Google Doc / Sheet / Slide / Drive (Basecamp's Doc / Sheet / Slide / Other), a Google
// Meet and any other site. Each shows the icon of a service above. group "google" kinds can be switched among on the form.
export const DRIVE_KINDS = [
  {
    id: "doc",
    label: "Doc",
    service: "google-docs",
    name: "Google Doc",
    group: "google",
  },
  {
    id: "sheet",
    label: "Sheet",
    service: "google-sheets",
    name: "Google Sheet",
    group: "google",
  },
  {
    id: "slide",
    label: "Slide",
    service: "google-slides",
    name: "Google Slides",
    group: "google",
  },
  {
    id: "other",
    label: "Other",
    service: "google-drive",
    name: "Google Drive",
    group: "google",
  },
  {
    id: "meet",
    label: "Meet",
    service: "google-meet",
    name: "Google Meet",
    group: "meet",
  },
  {
    id: "external",
    label: "External link",
    service: "link",
    name: "External link",
    group: "external",
  },
] as const;

export const driveKind = (id: string) => DRIVE_KINDS.find((k) => k.id === id);

// Where a Google link may point, whatever its kind (a Sheet or Slide lives on docs.google.com, a Drive file on drive.google.com).
export const GOOGLE_HOSTS = ["docs.google.com", "drive.google.com"] as const;
