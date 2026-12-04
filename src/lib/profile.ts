export const PROFILE_NAME_MAX = 100; // the same limit as when an Admin adds the person
export const JOB_TITLE_MAX = 80;

// One line: Vietnamese letters stay in one form (NFC), any run of spaces or line breaks becomes one space, invisible
// characters (zero-width spaces and the like) go, the ends are trimmed. A name of only invisible characters is empty.
const oneLine = (v: FormDataEntryValue | null) =>
  String(v ?? "")
    .normalize("NFC")
    .replace(/\s+/g, " ")
    .replace(/[\p{Cc}\p{Cf}]/gu, "")
    .trim();

// Pure rules for My Profile, so they can be tested without a database. An empty job title clears it (null).
export function parseProfile(
  name: FormDataEntryValue | null,
  jobTitle: FormDataEntryValue | null,
): { name: string; jobTitle: string | null } | { error: string } {
  const n = oneLine(name);
  if (!n) return { error: "Enter your name." };
  if (n.length > PROFILE_NAME_MAX)
    return { error: `Keep your name under ${PROFILE_NAME_MAX} characters.` };
  const t = oneLine(jobTitle);
  if (t.length > JOB_TITLE_MAX)
    return { error: `Keep the job title under ${JOB_TITLE_MAX} characters.` };
  return { name: n, jobTitle: t || null };
}
