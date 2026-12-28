/* Robot Studio service worker (made by Yathin Pedamallu): works offline once opened.
   Always asks the network first and skips the browser's HTTP cache, so a new version shows up on the next load;
   the cache is only used offline. Yathin AI, Google sign-in and robots on your network are never cached. */
const VERSION = "rs-2026-12-28-14";
const CACHE = "yathin-robot-studio-" + VERSION;
const SHELL = ["./", "index.html", "manifest.webmanifest", "icon-192.png", "icon-512.png", "icon-maskable-512.png", "icon.svg", "gemini-logo.png", "antigravity-logo.svg",
  "blockly/blockly_compressed.js", "blockly/blocks_compressed.js", "blockly/javascript_compressed.js", "blockly/python_compressed.js", "blockly/en.js",
  "blockly/media/sprites.png", "blockly/media/sprites.svg", "blockly/media/click.mp3", "blockly/media/delete.mp3", "blockly/media/disconnect.mp3",
  "blockly/media/dropdown-arrow.svg", "blockly/media/delete-icon.svg", "blockly/media/foldout-icon.svg", "blockly/media/resize-handle.svg", "blockly/media/1x1.gif",
  "blockly/media/handopen.cur", "blockly/media/handclosed.cur", "blockly/media/handdelete.cur"];
self.addEventListener("install", e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => Promise.all(SHELL.map(u => fetch(u, { cache: "no-store" }).then(r => r.ok && c.put(u, r)).catch(() => { }))))) });
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("yathin-robot-studio-") && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim())
    .then(() => self.clients.matchAll({ type: "window" })).then(cs => cs.forEach(c => c.postMessage({ type: "yrs-updated", version: VERSION }))));
});
self.addEventListener("message", e => { if (e.data === "yrs-version" && e.source) e.source.postMessage({ type: "yrs-version", version: VERSION }) });
self.addEventListener("fetch", e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== "GET" || u.origin !== location.origin) return;
  if (!u.pathname.startsWith("/yathinai/robot/studio/") && !u.pathname.startsWith("/yathinai/yai-signin.js") && u.pathname !== "/looops-feedback.js") return;
  e.respondWith(fetch(r, { cache: "no-cache" }).then(res => { if (res.ok) { const c = res.clone(); caches.open(CACHE).then(k => k.put(r, c)) } return res })
    .catch(() => caches.match(r, { ignoreSearch: true }).then(m => m || (r.mode === "navigate" ? caches.match("index.html") : Response.error()))));
});
