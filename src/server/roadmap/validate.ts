import { isEffort, isStatus, YEAR_MAX, YEAR_MIN, yearOk } from "@/lib/roadmap";
import { isUuid } from "@/lib/uuid";
import { isRealDay } from "@/server/todos/validate";

// Pure rules for objectives and key results, kept apart so they can be tested without a database.
export const TITLE_MAX = 200;
export const DESCRIPTION_MAX = 2000;

const clean = (v: FormDataEntryValue | null) =>
  String(v ?? "")
    .normalize("NFC")
    .trim();

type Common = {
  title: string;
  status: string;
  ownerId: string | null;
  startOn: string | null;
  endOn: string | null;
};

function parseCommon(formData: FormData): Common | { error: string } {
  const title = clean(formData.get("title")).replace(/\s+/g, " ");
  const status = clean(formData.get("status")) || "not_started";
  const owner = clean(formData.get("owner"));
  const startOn = clean(formData.get("startOn"));
  const endOn = clean(formData.get("endOn"));
  if (!title) return { error: "Give it a title." };
  if (title.length > TITLE_MAX)
    return { error: `Keep the title under ${TITLE_MAX} characters.` };
  if (!isStatus(status)) return { error: "Pick one of the statuses." };
  if (owner && !isUuid(owner))
    return { error: "Pick someone on this project." };
  if ((startOn && !isRealDay(startOn)) || (endOn && !isRealDay(endOn)))
    return { error: "That date isn't valid." };
  if ((startOn && !yearOk(startOn)) || (endOn && !yearOk(endOn)))
    return { error: `Pick a year between ${YEAR_MIN} and ${YEAR_MAX}.` };
  if (startOn && endOn && endOn < startOn)
    return { error: "The end can't be before the start." };
  return {
    title,
    status,
    ownerId: owner || null,
    startOn: startOn || null,
    endOn: endOn || null,
  };
}

export function parseObjective(
  formData: FormData,
): (Common & { description: string }) | { error: string } {
  const common = parseCommon(formData);
  if ("error" in common) return common;
  const description = clean(formData.get("description"));
  if (description.length > DESCRIPTION_MAX)
    return {
      error: `Keep the description under ${DESCRIPTION_MAX} characters.`,
    };
  return { ...common, description };
}

export function parseKeyResult(
  formData: FormData,
): (Common & { effort: string | null }) | { error: string } {
  const common = parseCommon(formData);
  if ("error" in common) return common;
  const effort = clean(formData.get("effort"));
  if (effort && !isEffort(effort)) return { error: "Effort is S, M or L." };
  return { ...common, effort: effort || null };
}
