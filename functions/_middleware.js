// Send visitors of yathinlooops.pages.dev to the main address https://yathinlooops.com (same path).
// Skips: requests coming through the yathinlooops.com proxy, preview deploys, and pages that
// installed apps still open on pages.dev (Focus Shield extension, Cue Prism / desktop sign-in).
// Browser storage belongs to one address, so the FIRST page a person opens on pages.dev gets a tiny
// hand-off page instead of the 301: it packs their saved stuff (localStorage) into the link's #fragment,
// which /migrate.js on yathinlooops.com copies in without replacing anything already there. A cookie
// (yl_moved=1) makes every later visit a plain 301. Files, bots and non-page requests always get the 301.
const KEEP = [/^\/focusshield(\/|$)/, /^\/yathinai\/prism-signin/, /^\/yathinai\/app-signin/];
const BOT = /bot|crawl|spider|slurp|facebookexternalhit|embedly|preview|lighthouse/i;
export async function onRequest(ctx) {
  const req = ctx.request, u = new URL(req.url);
  if (u.hostname === "yathinlooops.pages.dev" && !req.headers.get("x-yl-proxy") &&
      (req.method === "GET" || req.method === "HEAD") && !KEEP.some(r => r.test(u.pathname))) {
    const to = "https://yathinlooops.com" + u.pathname + u.search, h = req.headers;
    const moved = /(?:^|;\s*)yl_moved=1(?:;|$)/.test(h.get("cookie") || "");
    const dest = h.get("sec-fetch-dest"), page = req.method === "GET" && /text\/html/i.test(h.get("accept") || "") &&
      (!dest || dest === "document") && !BOT.test(h.get("user-agent") || "");
    if (page && !moved) return new Response(handoff(to), { status: 200, headers: {
      "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "Vary": "Cookie, Accept",
      "Link": "<" + to + ">; rel=\"canonical\"", "X-Robots-Tag": "noindex", "Referrer-Policy": "no-referrer" } });
    return new Response(null, { status: 301, headers: { "Location": to, "Cache-Control": "public, max-age=3600" } });
  }
  return ctx.next();
}
function handoff(to) {
  const a = to.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;"), j = JSON.stringify(to).replace(/</g, "\\u003c");
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Yathin Looops moved to yathinlooops.com</title><link rel="canonical" href="${a}"><meta name="robots" content="noindex">
<noscript><meta http-equiv="refresh" content="0;url=${a}"></noscript></head>
<body style="font:16px system-ui,sans-serif;text-align:center;padding:40px 16px">Yathin Looops moved to <a href="${a}">yathinlooops.com</a>. Taking you there with your saved stuff…
<script>(function () {
  var to = ${j}, f = "";
  try {
    var L = localStorage, o = {}, n = L.length;
    for (var i = 0; i < n; i++) { var k = L.key(i); if (k !== null) o[k] = L.getItem(k) }
    if (n) { var b = btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\\+/g, "-").replace(/\\//g, "_").replace(/=+$/, "");
      if (b.length <= 1500000) f = "#yl-migrate=" + b + (location.hash.length > 1 ? "&yl-h=" + encodeURIComponent(location.hash.slice(1)) : "") }
  } catch (e) { }
  try { document.cookie = "yl_moved=1; Max-Age=31536000; Path=/; Secure; SameSite=Lax" } catch (e) { }
  location.replace(to + (f || location.hash));
})();</script></body></html>`;
}
