/** Only ever send people to a page on this site, never to a link someone planted in the URL. */
export function safeNext(next: unknown, fallback = "/dashboard") {
  if (typeof next !== "string" || !next.startsWith("/")) return fallback;
  try {
    const url = new URL(next, "http://site.invalid");
    // "/..//evil.test" tidies up into "//evil.test", so check the result as well as the input.
    return url.host === "site.invalid" && !url.pathname.startsWith("//") ? url.pathname + url.search : fallback;
  } catch {
    return fallback;
  }
}
