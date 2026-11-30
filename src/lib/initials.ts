const SUFFIX = /^(jr|sr|ii|iii|iv)\.?$/i;
const graphemes = new Intl.Segmenter(undefined, { granularity: "grapheme" });
const firstLetter = (word: string) =>
  graphemes.segment(word)[Symbol.iterator]().next().value?.segment ?? "";

// First + last word, so "Nguyễn Văn An" -> "NA" and "Jo" -> "J". Works on whole characters, so accents and emoji never split.
export function initials(name: string) {
  const words = name
    .normalize("NFC")
    .trim()
    .split(/\s+/)
    .filter((w) => w && !SUFFIX.test(w));
  if (!words.length) return "?";
  const letters =
    words.length === 1
      ? firstLetter(words[0])
      : firstLetter(words[0]) + firstLetter(words[words.length - 1]);
  return letters.toUpperCase();
}
