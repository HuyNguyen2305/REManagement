import { BODY_MAX, cleanBody, TITLE_MAX } from "@/server/messages/validate";
import { plainText } from "@/server/messages/text";

// Pure rules for docs (same cleaning as message posts). A draft may be empty; posting needs a title and some text.
export function parseDocInput(
  formData: FormData,
  post: boolean,
): { title: string; body: string } | { error: string } {
  const title = String(formData.get("title") ?? "")
    .normalize("NFC")
    .replace(/\s+/g, " ")
    .trim();
  const body = cleanBody(String(formData.get("body") ?? "").normalize("NFC"));
  if (title.length > TITLE_MAX)
    return { error: `Keep the title under ${TITLE_MAX} characters.` };
  if (body.length > BODY_MAX) return { error: "That doc is too long." };
  if (post && !title) return { error: "Give the doc a title." };
  // A picture counts as content, so a doc of one picture is not blank.
  const blank = !plainText(body) && !body.includes("<img ");
  if (post && blank) return { error: "Write something in the doc." };
  // Text-less HTML ("<p> </p>") is stored as nothing, so "title = '' and body = ''" is exactly "a blank draft".
  return { title, body: blank ? "" : body };
}
