import sanitizeHtml from "sanitize-html";

// Pure rules for message posts, kept apart so they can be tested without a database.
export const TITLE_MAX = 200;
export const BODY_MAX = 50_000; // characters of HTML, after cleaning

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
    ],
    allowedAttributes: { a: ["href", "rel", "target"] }, // rel and target are overwritten below
    allowedSchemes: ["http", "https", "mailto"],
    allowProtocolRelative: false,
    transformTags: {
      a: sanitizeHtml.simpleTransform("a", {
        rel: "noopener noreferrer nofollow",
        target: "_blank",
      }),
    },
  });
}

export function parseMessageInput(
  formData: FormData,
): { title: string; body: string } | { error: string } {
  const title = String(formData.get("title") ?? "")
    .normalize("NFC")
    .replace(/\s+/g, " ")
    .trim();
  const body = cleanBody(String(formData.get("body") ?? "").normalize("NFC"));
  if (!title) return { error: "Give the message a title." };
  if (title.length > TITLE_MAX)
    return { error: `Keep the title under ${TITLE_MAX} characters.` };
  if (!sanitizeHtml(body, { allowedTags: [], allowedAttributes: {} }).trim())
    return { error: "Write something in the message." };
  if (body.length > BODY_MAX) return { error: "That message is too long." };
  return { title, body };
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
