// The team is in Vietnam. Format every date in one zone, so the server (UTC on Vercel) and the browser show the same day and time.
const TZ = "Asia/Ho_Chi_Minh";

const fmt = (options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en-GB", { timeZone: TZ, ...options });

const shortDate = fmt({ day: "numeric", month: "short" });
const longDay = fmt({
  weekday: "long",
  day: "numeric",
  month: "long",
});
const time = fmt({ hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

export const formatShortDate = (d: Date) => shortDate.format(d);
export const formatDay = (d: Date) => longDay.format(d);
export const formatTime = (d: Date) => time.format(d);

export function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 ** 2) return `${Math.round(bytes / 1024)} KB`;
  if (bytes < 1024 ** 3) return `${(bytes / 1024 ** 2).toFixed(1)} MB`;
  return `${(bytes / 1024 ** 3).toFixed(1)} GB`;
}
