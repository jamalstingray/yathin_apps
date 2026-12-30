/* Site from Scratch service worker (made by Yathin Pedamallu): works offline once opened.
   Network first (skipping the browser's HTTP cache), so a new version shows up on the next load; the cache is only used offline.
   Published sites (/sitefromscratch/s/<id>) load the site page (site/) and fetch the site itself from the network.
   Language runtimes come from free CDNs and are cached by the browser itself; Yathin AI and Google are never cached here. */
const VERSION = "sfs-2026-12-30-10";
const CACHE = "site-from-scratch-" + VERSION;
const SHELL = ["./", "index.html", "site/", "app.css", "app.js", "langs.js", "preview.js", "runner.js", "store.js", "modes.js", "robot-mode.js", "board-mode.js", "bot-mode.js", "data-mode.js", "arduino-stub.js", "modes.css", "xrun-worker.js", "ai-helper.js", "ai-helper.css",
  "manifest.webmanifest", "icon.svg", "icon-192.png", "icon-512.png", "gemini-logo.png", "vendor/cm6.js",
  "vendor/sandrun/index.js", "vendor/sandrun/runner.js", "vendor/sandrun/frame.js", "vendor/sandrun/worker.js", "vendor/sandrun/languages.js", "vendor/sandrun/snapshot.js", "vendor/sandrun/version.js", "vendor/sandrun/runtimes/sucrase.js"];
self.addEventListener("install", e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => Promise.all(SHELL.map(u => fetch(u, { cache: "no-store" }).then(r => r.ok && c.put(u, r)).catch(() => { }))))) });
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("site-from-scratch-") && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== "GET" || u.origin !== location.origin) return;
  const shared = ["/yathinai/robot/studio/robot-link.js", "/yathinai/robot/studio/robots.js", "/yathinai/robot/studio/firmware.js", "/looops-feedback.js", "/ya-key.js", "/ya-safe.js", "/yathinai/yai-signin.js", "/yathinai/yathinai_icon.png"];
  if (!u.pathname.startsWith("/sitefromscratch/") && !shared.includes(u.pathname)) return;
  e.respondWith(fetch(r, { cache: "no-cache" }).then(res => { if (res.ok) { const c = res.clone(); caches.open(CACHE).then(k => k.put(r, c)) } return res })
    .catch(() => caches.match(r, { ignoreSearch: true }).then(m => m || (r.mode === "navigate" ? caches.match(/\/sitefromscratch\/(s|site)\//.test(u.pathname) ? "site/" : "index.html") : Response.error()))));
});
