/* Yathin Looops share bar. No trackers, no third-party scripts: plain share links only.
   Renders into <div data-ylshare></div> if the page has one, otherwise just before the first <footer>. */
(function () {
  if (document.querySelector(".ylshare")) return;
  var c = document.querySelector('link[rel="canonical"]');
  var url = (c && c.href) || location.href.split("#")[0];
  var title = document.title || "Yathin Looops";
  var u = encodeURIComponent(url), t = encodeURIComponent(title);
  var links = [
    ["X", "https://x.com/intent/post?text=" + t + "&url=" + u],
    ["Facebook", "https://www.facebook.com/sharer/sharer.php?u=" + u],
    ["WhatsApp", "https://wa.me/?text=" + t + "%20" + u],
    ["Reddit", "https://www.reddit.com/submit?url=" + u + "&title=" + t],
    ["Email", "mailto:?subject=" + t + "&body=" + t + "%0A" + u]
  ];
  var css = ".ylshare{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:8px;margin:28px auto 8px;padding:0 16px;max-width:900px;font:500 14px/1.2 system-ui,'Segoe UI',Arial,sans-serif;color:inherit}" +
    ".ylshare b{font-weight:600;margin-right:4px;opacity:.7}" +
    ".ylshare a,.ylshare button{display:inline-flex;align-items:center;min-height:36px;padding:0 14px;border-radius:999px;border:1px solid rgba(128,128,128,.35);background:rgba(128,128,128,.08);color:inherit;text-decoration:none;font:inherit;cursor:pointer}" +
    ".ylshare a:hover,.ylshare button:hover{background:rgba(128,128,128,.18)}" +
    ".ylshare a:focus-visible,.ylshare button:focus-visible{outline:2px solid #3b82f6;outline-offset:2px}" +
    ".ylshare.in{margin:6px 0 0;padding:0;gap:6px;font-size:12px}.ylshare.in a,.ylshare.in button{min-height:26px;padding:0 10px}";
  var st = document.createElement("style");
  st.textContent = css;
  document.head.appendChild(st);
  var bar = document.createElement("div");
  bar.className = "ylshare";
  bar.setAttribute("role", "group");
  bar.setAttribute("aria-label", "Share this page");
  var h = '<b>Share</b><button type="button" data-yl="copy">Copy link</button>';
  if (navigator.share && matchMedia("(pointer:coarse)").matches) h += '<button type="button" data-yl="native">Share…</button>';
  links.forEach(function (l) { h += '<a href="' + l[1] + '" target="_blank" rel="noopener noreferrer">' + l[0] + "</a>"; });
  bar.innerHTML = h;
  bar.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("button[data-yl]");
    if (!b) return;
    if (b.dataset.yl === "native") { navigator.share({ title: title, url: url }).catch(function () {}); return; }
    var done = function () { b.textContent = "Link copied"; setTimeout(function () { b.textContent = "Copy link"; }, 2000); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(done, function () { prompt("Copy this link:", url); });
    else prompt("Copy this link:", url);
  });
  var slot = document.querySelector("[data-ylshare]"), f = document.querySelector("footer");
  if (slot) { if (slot.hasAttribute("data-inline")) bar.className += " in"; slot.appendChild(bar); }
  else if (f) f.parentNode.insertBefore(bar, f);
  else document.body.appendChild(bar);
})();
