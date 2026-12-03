// One look for every list of things (posts, to-dos, questions): a hairline under each row, a soft tint on hover, no boxes.
// The list has a line on top; each row (an <li>) a line under it. Rows hidden by a Filter box drop out with [hidden].
export const ROW_LIST = "border-t [&>li[hidden]]:hidden";
export const ROW = "border-b";
export const ROW_HOVER = "transition-colors hover:bg-foreground/[0.04]";
// The clickable part of a row: reaches 12px past the text so the tint has room, and the text still lines up with the title above.
export const ROW_LINK = `${ROW_HOVER} -mx-3 flex items-center gap-3 rounded-lg px-3 py-4 outline-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset`;
