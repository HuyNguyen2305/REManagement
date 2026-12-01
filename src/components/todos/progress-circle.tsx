// A list's progress: a ring filled by done / total, like Basecamp's list icon.
export function ProgressCircle({
  done,
  total,
}: {
  done: number;
  total: number;
}) {
  const r = 8;
  const c = 2 * Math.PI * r;
  const fill = total ? (done / total) * c : 0;
  return (
    <svg
      viewBox="0 0 20 20"
      role="img"
      aria-label={`${done} of ${total} done`}
      className="size-5 shrink-0 -rotate-90"
    >
      <circle
        cx="10"
        cy="10"
        r={r}
        fill="none"
        strokeWidth="3"
        className="stroke-foreground/20"
      />
      <circle
        cx="10"
        cy="10"
        r={r}
        fill="none"
        strokeWidth="3"
        strokeDasharray={`${fill} ${c}`}
        className="stroke-emerald-600"
      />
    </svg>
  );
}
