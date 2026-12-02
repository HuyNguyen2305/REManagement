import { linkService } from "@/lib/links";

// Pure rules for external links, kept apart so they can be tested without a database.
export const NAME_MAX = 100;
export const URL_MAX = 2000;

// Only web addresses are kept (never javascript: and friends), a missing "https://" is added, and a Google service
// only takes a Google address. The browser's URL parser decides the host, so "docs.google.com@evil.com" is evil.com.
export function parseLinkInput(
  service: string,
  formData: FormData,
): { name: string; url: string } | { error: string } {
  const def = linkService(service);
  if (!def) return { error: "Pick a service for this link." };
  const name = String(formData.get("name") ?? "")
    .normalize("NFC")
    .replace(/\s+/g, " ")
    .trim();
  let raw = String(formData.get("url") ?? "").trim();
  if (!name) return { error: "Give the link a title." };
  if (name.length > NAME_MAX)
    return { error: `Keep the title under ${NAME_MAX} characters.` };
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
  if (def.hosts && !(def.hosts as readonly string[]).includes(url.hostname))
    return {
      error: `That isn't a ${def.name} link. It should start with https://${def.hosts[0]}/.`,
    };
  return { name, url: url.href };
}
