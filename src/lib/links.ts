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
