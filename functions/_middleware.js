// Send visitors of yathinlooops.pages.dev to the main address https://yathinlooops.com (same path).
// Skips: requests coming through the yathinlooops.com proxy (x-yl-proxy), preview deploys, and pages that
// installed apps still open on pages.dev (Focus Shield extension, Cue Prism / desktop sign-in).
// Plain 301 only. (The 2026-12-30 storage hand-off page was removed: Google Safe Browsing flagged it.)
const KEEP = [/^\/focusshield(\/|$)/, /^\/yathinai\/prism-signin/, /^\/yathinai\/app-signin/];
export async function onRequest(ctx) {
  const req = ctx.request, u = new URL(req.url);
  if (u.hostname === "yathinlooops.pages.dev" && !req.headers.get("x-yl-proxy") &&
      (req.method === "GET" || req.method === "HEAD") && !KEEP.some(r => r.test(u.pathname))) {
    return new Response(null, { status: 301, headers: { "Location": "https://yathinlooops.com" + u.pathname + u.search, "Cache-Control": "public, max-age=3600" } });
  }
  return ctx.next();
}
