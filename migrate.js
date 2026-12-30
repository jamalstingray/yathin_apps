/* Yathin Looops moved from yathinlooops.pages.dev to yathinlooops.com. Browser storage belongs to one address,
   so the pages.dev hand-off page (functions/_middleware.js) carries your saved stuff over once in the link:
   #yl-migrate=<base64url JSON of localStorage>. Here each key is copied ONLY if this address doesn't have it yet
   (nothing already saved on yathinlooops.com is ever replaced), then the link is cleaned up.
   Pages load this file only when the link has #yl-migrate=, and before their own scripts read storage. */
(function () {
  var m = /^#yl-migrate=([A-Za-z0-9_-]*)(?:&yl-h=(.*))?$/.exec(location.hash);
  if (!m) return;
  var keep = m[2] ? "#" + decodeURIComponent(m[2]) : "";
  try {
    var b = m[1].replace(/-/g, "+").replace(/_/g, "/"); while (b.length % 4) b += "=";
    var o = JSON.parse(decodeURIComponent(escape(atob(b)))), L = window.localStorage, n = 0;
    if (o && typeof o === "object") for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k) && typeof o[k] === "string" && L.getItem(k) === null) { try { L.setItem(k, o[k]); n++ } catch (e) { } }
    try { L.setItem("yl-migrated", String(Date.now())) } catch (e) { }
    window.ylMigrated = n;
  } catch (e) { }
  try { history.replaceState(history.state, "", location.pathname + location.search + keep) } catch (e) { location.hash = keep }
})();
