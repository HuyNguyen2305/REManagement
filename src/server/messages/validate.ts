import sanitizeHtml from "sanitize-html";
import { TEXT_COLOURS } from "@/lib/text-colours";
import { plainText } from "./text";

// Pure rules for message posts, kept apart so they can be tested without a database.
export const TITLE_MAX = 200;
export const BODY_MAX = 50_000; // characters of HTML, after cleaning

// Exactly the palette colours, nothing else (no url(), no expressions).
const COLOUR_ONLY = new RegExp(
  "^(?:" + TEXT_COLOURS.map((c) => c.value).join("|") + ")$",
  "i",
);

// A browser hands a loaded colour back as rgb(185, 28, 28), so a post that is edited and saved again would lose its colours.
// Turn rgb() back into the palette's hex before the style is checked.
const RGB = /rgb\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*\)/gi;
const hex = (n: string) =>
  Math.min(255, Number(n)).toString(16).padStart(2, "0");

// The body is HTML from the browser, so it is untrusted: keep only what the editor can make.
export function cleanBody(html: string) {
  return sanitizeHtml(html, {
    allowedTags: [
      "p",
      "br",
      "strong",
      "em",
      "s",
      "h2",
      "h3",
      "ul",
      "ol",
      "li",
      "blockquote",
      "a",
      "hr",
      "code",
      "pre",
      "span",
      "table",
      "thead",
      "tbody",
      "tr",
      "th",
      "td",
      "img",
    ],
    allowedAttributes: {
      img: ["data-image"], // an id of this app's own picture; no src, so nothing outside can be loaded
      th: ["colspan", "rowspan"],
      td: ["colspan", "rowspan"],
      a: ["href", "rel", "target"], // rel and target are overwritten below
      span: ["style"], // only a colour from the palette survives (allowedStyles)
    },
    allowedStyles: { span: { color: [COLOUR_ONLY] } },
    allowedSchemes: ["http", "https", "mailto"],
    allowProtocolRelative: false,
    exclusiveFilter: (f) =>
      f.tag === "img" && !/^[0-9a-f-]{36}$/.test(f.attribs["data-image"] ?? ""),
    transformTags: {
      span: (tagName, attribs) => ({
        tagName,
        attribs: attribs.style
          ? {
              ...attribs,
              style: attribs.style.replace(
                RGB,
                (_m, r, g, b) => `#${hex(r)}${hex(g)}${hex(b)}`,
              ),
            }
          : attribs,
      }),
      a: sanitizeHtml.simpleTransform("a", {
        rel: "noopener noreferrer nofollow",
        target: "_blank",
      }),
    },
  });
}

// "Post later": a date and time on the team's wall clock (Vietnam, UTC+7) from a datetime-local field, e.g.
// "2026-12-09T09:00". Empty = post now (null). It must lie in the future and within a year.
export function parsePostAt(
  raw: string,
  now = new Date(),
): { postAt: Date | null } | { error: string } {
  if (!raw) return { postAt: null };
  const at = /^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(raw)
    ? new Date(`${raw}:00+07:00`)
    : new Date(NaN);
  if (Number.isNaN(at.getTime()))
    return { error: "Pick a real date and time to post." };
  if (at <= now)
    return {
      error: "Pick a time in the future, or leave it empty to post now.",
    };
  if (at.getTime() - now.getTime() > 366 * 86_400_000)
    return { error: "Pick a time within the next year." };
  return { postAt: at };
}

export function parseMessageInput(
  formData: FormData,
  now = new Date(),
): { title: string; body: string; postAt: Date | null } | { error: string } {
  const title = String(formData.get("title") ?? "")
    .normalize("NFC")
    .replace(/\s+/g, " ")
    .trim();
  const body = cleanBody(String(formData.get("body") ?? "").normalize("NFC"));
  if (!title) return { error: "Give the message a title." };
  if (title.length > TITLE_MAX)
    return { error: `Keep the title under ${TITLE_MAX} characters.` };
  if (!plainText(body)) return { error: "Write something in the message." };
  if (body.length > BODY_MAX) return { error: "That message is too long." };
  const when = parsePostAt(String(formData.get("postAt") ?? "").trim(), now);
  if ("error" in when) return { error: when.error };
  return { title, body, postAt: when.postAt };
}

// My Notes: the same cleaning as a message body. Text-less HTML ("<p></p>") is stored as nothing.
export function parseMyNotes(
  raw: unknown,
): { body: string } | { error: string } {
  const body = cleanBody(String(raw ?? "").normalize("NFC"));
  if (body.length > BODY_MAX) return { error: "Your notes are too long." };
  return { body: plainText(body) ? body : "" };
}

export const CATEGORY_NAME_MAX = 40;

// An emoji is 1 to 8 UTF-16 units and not a letter or digit, so "FYI" or "12" is refused as an emoji.
export function parseCategoryInput(
  formData: FormData,
): { emoji: string; name: string } | { error: string } {
  const emoji = String(formData.get("emoji") ?? "").trim();
  const name = String(formData.get("name") ?? "")
    .normalize("NFC")
    .replace(/\s+/g, " ")
    .trim();
  if (!name) return { error: "Give the category a name." };
  if (name.length > CATEGORY_NAME_MAX)
    return { error: `Keep the name under ${CATEGORY_NAME_MAX} characters.` };
  if (!emoji || emoji.length > 8 || /[\p{L}\p{N}]/u.test(emoji))
    return { error: "Pick one emoji." };
  return { emoji, name };
}
