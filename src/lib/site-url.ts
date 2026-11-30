// Where the app lives (used in invite links and sign-in emails). Fail loudly rather than build "undefined/invite/...".
export function siteUrl() {
  const url = process.env.NEXT_PUBLIC_SITE_URL;
  if (!url) throw new Error("NEXT_PUBLIC_SITE_URL is not set");
  return url.replace(/\/$/, "");
}
