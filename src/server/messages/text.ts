import sanitizeHtml from "sanitize-html";

// A post's body as plain text, for list and card previews.
export const plainText = (html: string) =>
  sanitizeHtml(html.replace(/<\/(p|li|h2|h3|blockquote|pre)>/g, " "), {
    allowedTags: [],
    allowedAttributes: {},
  })
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&") // last, so "&amp;lt;" stays "&lt;"
    .replace(/&nbsp;|&#160;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
