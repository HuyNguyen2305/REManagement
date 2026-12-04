import { GOOGLE_HOSTS, driveKind, linkService } from "@/lib/links";

const MEET_HOSTS = ["meet.google.com"] as const;

// Pure rules for external links, kept apart so they can be tested without a database.
export const NAME_MAX = 100;
export const URL_MAX = 2000;

// Only web addresses are kept (never javascript: and friends), a missing "https://" is added, and hosts (when given) limit
// where the link may point. The browser's URL parser decides the host, so "docs.google.com@evil.com" is evil.com.
export function parseWebUrl(
  input: string,
  hosts: readonly string[] | null,
): { url: string } | { error: string; wrongHost?: true } {
  let raw = input.trim();
  if (!raw) return { error: "Paste the link." };
  if (raw.length > URL_MAX) return { error: "That link is too long." };
  if (!/^[a-z][a-z\d+.-]*:/i.test(raw)) raw = `https://${raw}`;
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return { error: "That doesn't look like a web address." };
  }
  if (url.protocol !== "https:" && url.protocol !== "http:")
    return { error: "Links must start with http:// or https://." };
  if (hosts && !hosts.includes(url.hostname))
    return { error: "", wrongHost: true };
  return { url: url.href };
}

const cleanTitle = (v: FormDataEntryValue | null) =>
  String(v ?? "")
    .normalize("NFC")
    .replace(/\s+/g, " ")
    .trim();

export function parseLinkInput(
  service: string,
  formData: FormData,
): { name: string; url: string } | { error: string } {
  const def = linkService(service);
  if (!def) return { error: "Pick a service for this link." };
  const name = cleanTitle(formData.get("name"));
  if (!name) return { error: "Give the link a title." };
  if (name.length > NAME_MAX)
    return { error: `Keep the title under ${NAME_MAX} characters.` };
  const parsed = parseWebUrl(String(formData.get("url") ?? ""), def.hosts);
  if ("error" in parsed)
    return {
      error: parsed.wrongHost
        ? `That isn't a ${def.name} link. It should start with https://${def.hosts![0]}/.`
        : parsed.error,
    };
  return { name, url: parsed.url };
}

export const NOTES_MAX = 5000;

// A link in Docs & Files: kind (Doc, Sheet, Slide, Drive, Meet or External), title, address and plain notes.
// Google kinds need a Google address, Meet needs meet.google.com, External takes any web address.
export function parseDriveLinkInput(
  formData: FormData,
):
  | { kind: string; title: string; url: string; notes: string }
  | { error: string } {
  const kind = driveKind(String(formData.get("kind") ?? ""));
  if (!kind) return { error: "Pick what kind of document this is." };
  const title = cleanTitle(formData.get("title"));
  if (!title) return { error: "Give the link a title." };
  if (title.length > NAME_MAX)
    return { error: `Keep the title under ${NAME_MAX} characters.` };
  const notes = String(formData.get("notes") ?? "")
    .normalize("NFC")
    .trim();
  if (notes.length > NOTES_MAX) return { error: "Those notes are too long." };
  const meet = kind.group === "meet";
  const parsed = parseWebUrl(
    String(formData.get("url") ?? ""),
    kind.group === "external" ? null : meet ? MEET_HOSTS : GOOGLE_HOSTS,
  );
  if ("error" in parsed)
    return {
      error: parsed.wrongHost
        ? meet
          ? "That isn't a Google Meet link. It should start with https://meet.google.com/."
          : "That isn't a Google link. It should start with https://docs.google.com/ or https://drive.google.com/."
        : parsed.error,
    };
  return { kind: kind.id, title, url: parsed.url, notes };
}
