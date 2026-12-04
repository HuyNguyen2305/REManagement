// The few emojis the team uses at work, in groups. Plain Unicode, so they store and show like any other text.
export const EMOJI_GROUPS = [
  {
    name: "Faces",
    emojis: [
      "😀",
      "😂",
      "😊",
      "😍",
      "🥰",
      "😉",
      "😎",
      "🤔",
      "😅",
      "😭",
      "😢",
      "😡",
      "😴",
      "🤯",
    ],
  },
  {
    name: "Hands",
    emojis: ["🙏", "👍", "👎", "👏", "🙌", "💪", "👌", "✌️", "🤝", "🤞", "👋"],
  },
  {
    name: "Work",
    emojis: [
      "💼",
      "📝",
      "📋",
      "📊",
      "📈",
      "📉",
      "📁",
      "📅",
      "⏰",
      "⏳",
      "📞",
      "✉️",
      "🔔",
      "💻",
      "📎",
      "📌",
    ],
  },
  {
    name: "Status",
    emojis: [
      "✅",
      "❌",
      "⚠️",
      "❓",
      "❗",
      "🆗",
      "🔴",
      "🟡",
      "🟢",
      "⭐",
      "💯",
      "👀",
    ],
  },
  {
    name: "Lighting and building",
    emojis: [
      "💡",
      "🔦",
      "🔆",
      "🏗️",
      "🛠️",
      "🔧",
      "🔌",
      "🎨",
      "📐",
      "✏️",
      "🏠",
      "🛋️",
    ],
  },
  {
    name: "Celebrate and fun",
    emojis: ["🎉", "🎊", "🚀", "🏆", "🔥", "✨", "❤️", "🎁", "☕", "🍕"],
  },
] as const;

// `text` put in place of the selection [start, end) of `value`, with the caret after it. Null when the result would be longer
// than the box's limit (`max`, in the same units as maxLength), so the box never ends up over its limit.
export function insertAt(
  value: string,
  start: number,
  end: number,
  text: string,
  max?: number,
): { value: string; caret: number } | null {
  const next = value.slice(0, start) + text + value.slice(end);
  if (max !== undefined && next.length > max) return null;
  return { value: next, caret: start + text.length };
}

// Puts `emoji` into a textarea at its cursor (or over its selection) and keeps focus. Does nothing when it would pass the box's
// maxLength. It types the emoji through the browser (insertText) so Ctrl+Z still undoes just the emoji; where the browser refuses,
// it sets the value by hand (no undo) and tells the page the text changed, so a box that grows with its text resizes.
export function putEmoji(box: HTMLTextAreaElement, emoji: string) {
  const max = box.maxLength >= 0 ? box.maxLength : undefined;
  const next = insertAt(
    box.value,
    box.selectionStart,
    box.selectionEnd,
    emoji,
    max,
  );
  if (!next) return;
  box.focus();
  if (document.execCommand("insertText", false, emoji)) return;
  box.value = next.value;
  box.setSelectionRange(next.caret, next.caret);
  box.dispatchEvent(new Event("input", { bubbles: true }));
}
