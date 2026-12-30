/* Yathin Looops: Feedback + Report a problem, on every app page.
   One tag per page: <script src="/looops-feedback.js" async></script>
   It shows a small round 💬 button that opens a tiny menu (Feedback / Report a problem). It never sits on top of the page:
     1. A page can give it a place: <span data-looops-fb-slot></span> (e.g. in its top bar). The button goes there.
     2. A page can use its own menu items instead: any element with data-looops-fb="feedback" or data-looops-fb="report"
        opens the form; add data-float="off" to the script tag so no extra button is drawn.
     3. Pages with the shared sticky top bar (#theme-btn) get the button in that bar, next to the theme switch.
     4. A page that scrolls gets it at the very end of the page, like a footer link.
     5. A full-screen app page gets it floating in the first bottom corner with nothing (text, picture, control) under it.
   Optional script attributes: data-app="Name" (else taken from the page title), data-pos="br" (prefer bottom-right), data-float="off".
   Sends to the Yathin AI worker inbox (mode "osfb", src "web"); the worker stores it and emails the owner. No keys here. */
(function () {
  "use strict";
  if (window.__looopsFb) return; window.__looopsFb = 1;
  var W = "https://yathin-ai.yathinlooops.workers.dev", ERR = [], me = document.currentScript;
  function pushErr(s) { try { s = String(s).replace(/\s+/g, " ").slice(0, 300); if (s) { ERR.push(s); if (ERR.length > 20) ERR.shift() } } catch (x) { } }
  addEventListener("error", function (e) {
    if (e && e.message) pushErr(e.message + " @ " + String(e.filename || "").split("/").slice(-2).join("/") + ":" + (e.lineno || 0));
    else if (e && e.target && e.target !== window) pushErr("failed to load: " + String(e.target.src || e.target.href || e.target.tagName).slice(0, 200));
  }, true);
  // errors this script caught plus any the page kept itself (window.EDZ_ERR in Edizor), without repeats
  function allErr() { var out = ERR.slice(); try { (window.EDZ_ERR || []).forEach(function (x) { x = String(x).replace(/\s+/g, " ").slice(0, 300); if (x && !out.some(function (y) { return y.indexOf(x) >= 0 })) out.push(x) }) } catch (x) { } return out.slice(-20) }
  addEventListener("unhandledrejection", function (e) { var r = e && e.reason; pushErr("unhandled promise: " + (r && (r.message || r.stack) || r)) });
  try { var ce = console.error; console.error = function () { try { pushErr("console.error: " + [].map.call(arguments, function (a) { return a && a.message ? a.message : typeof a === "object" ? JSON.stringify(a) : String(a) }).join(" ")) } catch (x) { } return ce.apply(console, arguments) } } catch (x) { }
  if (window.top !== window) return;   // inside a same-site frame (hub preview, OS demo): the outer page has its own button

  var LS = function (k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v) } catch (x) { return null } };
  function kid() { return LS("yai-kid") === "1" || (document.body && (document.body.classList.contains("kid") || document.body.classList.contains("kids"))) }
  function appName() {
    var a = me && me.getAttribute("data-app"); if (a) return a;
    var p = location.pathname.replace(/\/index\.html$/, "/");
    if (p === "/" || p === "") return "Yathin Looops hub";
    var M = { "/os/try/": "Yathin OS demo", "/os/virtualbox/": "Yathin OS VirtualBox", "/os/": "Yathin OS", "/yathinai/": "Yathin AI", "/yathinai-next/": "Yathin AI", "/maker/site/": "Maker website", "/games/": "Game Center" };
    if (M[p]) return M[p];
    var t = (document.title || "").split(/\s+[–—|·-]\s+/)[0].trim();
    return (t || p.split("/").filter(Boolean)[0] || "Yathin Looops").slice(0, 60);
  }
  function pageUrl() {
    try { var u = new URL(location.href); u.hash = ""; var drop = []; u.searchParams.forEach(function (v, k) { if (/^(k|key|token|code|auth|sess|session|sig|pw|pass|password|t)$/i.test(k)) drop.push(k) }); drop.forEach(function (k) { u.searchParams.delete(k) }); return u.toString() } catch (x) { return location.origin + location.pathname }
  }
  function dark() {
    function lum(el) { if (!el) return null; var c = getComputedStyle(el).backgroundColor, m = c && c.match(/[\d.]+/g); if (!m || (m.length > 3 && +m[3] < 0.5)) return null; return (0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]) / 255 }
    var l = lum(document.body); if (l === null) l = lum(document.documentElement);
    if (l === null) return !!(window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches);
    return l < 0.45;
  }
  // client-side limits: 1 send per 20 s, 5 per 10 minutes, 10 per hour (the server also allows 10 an hour per network)
  function okToSend() {
    var now = Date.now(), a = []; try { a = JSON.parse(LS("looops-fb-sent") || "[]").filter(function (t) { return now - t < 36e5 }) } catch (x) { }
    if (a.length && now - a[a.length - 1] < 20e3) return "Please wait a few seconds before sending again.";
    if (a.filter(function (t) { return now - t < 6e5 }).length >= 5 || a.length >= 10) return "You've sent a lot already. Please try again later. Thank you!";
    return "";
  }
  function noteSent() { var now = Date.now(), a = []; try { a = JSON.parse(LS("looops-fb-sent") || "[]").filter(function (t) { return now - t < 36e5 }) } catch (x) { } a.push(now); LS("looops-fb-sent", JSON.stringify(a)) }

  var BTN_CSS = ":host{all:initial;display:inline-flex;vertical-align:middle;font:500 13px/1.3 system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif;color-scheme:light dark}" +
    ":host(.float){position:fixed;z-index:2147483000;left:12px;bottom:12px}" +
    ":host(.foot){display:flex;position:relative;z-index:1;margin:12px 16px calc(16px + env(safe-area-inset-bottom));width:max-content}" +
    "@media print{:host{display:none!important}}" +
    ".ico{all:unset;box-sizing:border-box;cursor:pointer;width:36px;height:36px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:17px;line-height:1;color:var(--fg);background:var(--bg);border:1px solid var(--bd);transition:opacity .15s,transform .1s,background .15s}" +
    ":host(.foot) .ico{opacity:.9}:host(.float) .ico{box-shadow:0 2px 8px rgba(0,0,0,.18);opacity:.85}:host(.float) .ico:hover,:host(.float) .ico:focus-visible{opacity:1}" +
    ":host(.slot) .ico{width:34px;height:34px;font-size:16px;background:transparent;border-color:transparent}:host(.slot) .ico:hover{background:var(--hv)}" +
    ":host(.slot.ondark) .ico{color:#fff}:host(.slot.onlight) .ico{color:#1d1d1f}:host(.slot.onlight) .ico:hover{background:rgba(0,0,0,.08)}:host(.slot.ondark) .ico:hover{background:rgba(255,255,255,.14)}" +
    ".ico:active{transform:scale(.92)}.ico:focus-visible{outline:2px solid #4f7cff;outline-offset:2px}.ico[aria-expanded=true]{opacity:1;background:var(--hv)}";
  var OV_CSS = ":host{all:initial;position:fixed;left:0;top:0;width:0;height:0;z-index:2147483001;font:500 13px/1.3 system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif;color-scheme:light dark}" +
    "@media print{:host{display:none!important}}" +
    "*{box-sizing:border-box;font:inherit}" +
    ".menu{position:fixed;min-width:190px;background:var(--bg);color:var(--fg);border:1px solid var(--bd);border-radius:14px;box-shadow:0 10px 30px rgba(0,0,0,.22);padding:6px;display:flex;flex-direction:column;gap:2px}" +
    ".menu button{all:unset;cursor:pointer;padding:10px 12px;border-radius:10px;font-weight:600;font-size:13.5px;color:var(--fg);display:flex;gap:8px;align-items:center;white-space:nowrap}.menu button:hover,.menu button:focus-visible{background:var(--hv)}" +
    ".panel{position:fixed;width:340px;max-width:calc(100vw - 24px);max-height:calc(100vh - 80px);overflow:auto;background:var(--bg);color:var(--fg);border:1px solid var(--bd);border-radius:16px;box-shadow:0 12px 40px rgba(0,0,0,.28);padding:14px}" +
    ":host(.phone) .panel{left:0!important;right:0!important;top:auto!important;bottom:0!important;width:auto;max-width:none;border-radius:18px 18px 0 0;max-height:85vh;padding:16px 16px calc(16px + env(safe-area-inset-bottom))}" +
    ".hd{display:flex;align-items:center;gap:6px;margin-bottom:10px}.tabs{display:flex;gap:4px;flex:1;background:var(--hv);padding:3px;border-radius:999px}" +
    ".tabs button{all:unset;cursor:pointer;flex:1;text-align:center;padding:6px 8px;border-radius:999px;font-weight:600;font-size:13px;color:var(--mut)}.tabs button[aria-selected=true]{background:var(--bg);color:var(--fg);box-shadow:0 1px 3px rgba(0,0,0,.15)}" +
    ".x{all:unset;cursor:pointer;width:30px;height:30px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:18px;color:var(--mut)}.x:hover{background:var(--hv)}" +
    "label{display:block;font-weight:600;font-size:12.5px;margin:10px 0 4px}.opt{font-weight:400;color:var(--mut)}" +
    "textarea,input[type=email]{width:100%;border:1px solid var(--bd);background:var(--in);color:var(--fg);border-radius:10px;padding:9px 10px;font-size:14px;outline:none}textarea{min-height:96px;resize:vertical}" +
    "textarea:focus,input:focus{border-color:#4f7cff;box-shadow:0 0 0 3px rgba(79,124,255,.2)}" +
    ".stars{display:flex;gap:2px}.stars button{all:unset;cursor:pointer;font-size:24px;line-height:1;padding:2px;color:var(--bd)}.stars button.on{color:#f5b301}.stars button:focus-visible{outline:2px solid #4f7cff;border-radius:4px}" +
    ".cats{display:grid;grid-template-columns:1fr 1fr;gap:6px}.cats button{all:unset;cursor:pointer;border:1px solid var(--bd);border-radius:10px;padding:8px;font-size:12.5px;color:var(--fg);text-align:left}.cats button[aria-pressed=true]{border-color:#4f7cff;background:rgba(79,124,255,.12);font-weight:600}" +
    ".note{font-size:11.5px;color:var(--mut);margin-top:8px}" +
    ".go{all:unset;cursor:pointer;display:block;text-align:center;margin-top:12px;background:#4f7cff;color:#fff;font-weight:700;border-radius:10px;padding:10px}.go[disabled]{opacity:.5;cursor:default}.go.red{background:#e5484d}" +
    ".msg{margin-top:8px;font-size:12.5px;min-height:1em}.msg.err{color:#e5484d}.done{text-align:center;padding:18px 4px}.done b{display:block;font-size:16px;margin:6px 0}" +
    ".hp{position:absolute;left:-9999px;width:1px;height:1px;opacity:0}";

  function init() {
    if (document.getElementById("looops-fb-ov")) return;
    var noFloat = me && me.getAttribute("data-float") === "off";
    // the overlay (menu + form) always lives on <body>, so a sticky / blurred top bar can't clip it
    var ovh = document.createElement("div"); ovh.id = "looops-fb-ov"; ovh.setAttribute("data-nosnippet", "");
    var root = ovh.attachShadow ? ovh.attachShadow({ mode: "open" }) : ovh;
    var st = document.createElement("style"); st.textContent = OV_CSS; root.appendChild(st);
    var wrap = document.createElement("div"); root.appendChild(wrap);
    document.body.appendChild(ovh);
    // the small round button
    var host = null, broot = null, btn = null, where = "";
    function makeBtn() {
      host = document.createElement("span"); host.id = "looops-fb"; host.setAttribute("data-nosnippet", "");
      broot = host.attachShadow ? host.attachShadow({ mode: "open" }) : host;
      var s2 = document.createElement("style"); s2.textContent = BTN_CSS; broot.appendChild(s2);
      btn = document.createElement("button"); btn.className = "ico"; btn.type = "button"; btn.title = "Feedback or report a problem";
      btn.setAttribute("aria-label", "Feedback or report a problem"); btn.setAttribute("aria-haspopup", "menu"); btn.setAttribute("aria-expanded", "false");
      btn.innerHTML = '<span aria-hidden="true">💬</span>'; broot.appendChild(btn);
      btn.onclick = function (e) { e.stopPropagation(); if (menu) closeMenu(); else if (panel) close(); else openMenu() };
    }
    var $ = function (s) { return root.querySelector(s) }, panel = null, menu = null, anchor = null, mode = "feedback", stars = 0, cat = "", sending = false;
    function theme() {
      var d = dark(), v = d ? { bg: "#1d1f24", fg: "#f2f3f5", mut: "#a3a8b3", bd: "#3a3e47", hv: "#2a2d34", in: "#15171b" } : { bg: "#ffffff", fg: "#1b1d22", mut: "#646a75", bd: "#d9dce2", hv: "#f1f2f5", in: "#fafbfc" };
      for (var k in v) { ovh.style.setProperty("--" + k, v[k]); if (host) host.style.setProperty("--" + k, v[k]) }
      if (host && where === "slot") { var p = host.parentElement, l = null; while (p && l === null) { var c = getComputedStyle(p).backgroundColor, m = c && c.match(/[\d.]+/g); if (m && !(m.length > 3 && +m[3] < 0.3)) l = (0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]) / (/^color\(/.test(c) ? 1 : 255); p = p.parentElement } host.classList.toggle("ondark", l !== null && l < 0.45); host.classList.toggle("onlight", l !== null && l >= 0.45) }
    }
    function phone() { var p = innerWidth < 600 || (innerWidth < 900 && !!window.matchMedia && matchMedia("(pointer:coarse)").matches); ovh.classList.toggle("phone", p); return p }
    function shown(el) { if (!el || !el.isConnected) return false; var r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== "hidden" }
    function inView(el) { var r = el.getBoundingClientRect(); return r.width > 0 && r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight }
    function stuck(el) { for (var e = el; e && e !== document.body; e = e.parentElement) { var p = getComputedStyle(e).position; if (p === "fixed" || p === "sticky") return true } return false }
    function crowded(bar) {   // the bar (or a part of it) already scrolls or clips: no room for one more button
      var els = [bar].concat([].slice.call(bar.querySelectorAll("*")));
      for (var i = 0; i < els.length; i++) { var e = els[i]; if (e === host) continue; if (e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).overflowX !== "visible") return true }
      var r = bar.getBoundingClientRect(); return r.left < 0 || r.right > innerWidth;
    }
    // 1) a slot the page gave us, 2) the shared sticky top bar next to its theme switch
    function findSlot() {
      var s = document.querySelectorAll("[data-looops-fb-slot]");
      for (var i = 0; i < s.length; i++) if (shown(s[i]) || !s[i].children.length && shown(s[i].parentElement)) return { el: s[i], mode: "in" };
      var t = document.getElementById("theme-btn");
      if (t && shown(t) && stuck(t) && innerWidth >= 600) { var bar = t.parentElement; if (!crowded(bar)) return { el: t, mode: "before" } }
      return null;
    }
    // 4) floating: a bottom corner with nothing (text, picture, control) under it
    var SPOTS = [[12, 12], [12, 60], [12, 108], [12, 156], [12, 204]], start = me && me.getAttribute("data-pos") === "br";
    function content(el) {
      if (!el || el === host || el === ovh || el === document.body || el === document.documentElement) return false;
      var c = el.closest && el.closest("button,a[href],input,select,textarea,label,summary,[role=button],[role=tab],[role=slider],[onclick],[contenteditable=true],[tabindex]:not([tabindex='-1'])");
      var hit = c || null;
      if (!hit) { var tg = el.tagName; if (/^(IMG|SVG|CANVAS|VIDEO|IFRAME|PRE|CODE|svg|path|text|rect|g|circle)$/.test(tg)) hit = el }
      if (!hit) for (var n = el.firstChild; n; n = n.nextSibling) if (n.nodeType === 3 && n.textContent.trim()) { hit = el; break }
      if (!hit) return false;
      var r = hit.getBoundingClientRect(); if (!c && r.width * r.height > innerWidth * innerHeight * 0.5) return false;   // a page-sized background, not content
      return true;
    }
    function scrolling() { return document.documentElement.scrollHeight > innerHeight + 40 }
    function blocked() {
      var r = host.getBoundingClientRect(), pts = [[r.left + 3, r.top + 3], [r.right - 3, r.top + 3], [r.left + 3, r.bottom - 3], [r.right - 3, r.bottom - 3], [(r.left + r.right) / 2, (r.top + r.bottom) / 2], [r.left - 6, (r.top + r.bottom) / 2], [r.right + 6, (r.top + r.bottom) / 2], [(r.left + r.right) / 2, r.top - 6]];
      host.style.visibility = "hidden"; var hit = false;
      for (var i = 0; i < pts.length && !hit; i++) { var x = Math.max(0, Math.min(innerWidth - 1, pts[i][0])), y = Math.max(0, Math.min(innerHeight - 1, pts[i][1])); hit = content(document.elementFromPoint(x, y)) }
      host.style.visibility = ""; return hit;
    }
    function setSpot(s, right) { host.style.left = right ? "auto" : s[0] + "px"; host.style.right = right ? s[0] + "px" : "auto"; host.style.bottom = s[1] + "px" }
    var cur = -1, padded = false;
    function reservePad() {   // scrolling pages: keep the last bit of the page clear of the button
      var want = false;
      if (want === padded) return; padded = want;
      var b = document.body; if (want) { b.setAttribute("data-looops-fb-pad", b.style.paddingBottom || ""); b.style.paddingBottom = "calc(" + (getComputedStyle(b).paddingBottom || "0px") + " + 56px)" }
      else { b.style.paddingBottom = b.getAttribute("data-looops-fb-pad") || ""; b.removeAttribute("data-looops-fb-pad") }
    }
    function place() {
      if (panel || menu) return;
      var slot = findSlot();
      if (!slot && noFloat) { if (host) { host.remove(); host = null } where = ""; reservePad(); return }
      if (!host) makeBtn();
      if (slot) {
        if (slot.mode === "in" ? host.parentElement !== slot.el : host.nextSibling !== slot.el) { if (slot.mode === "in") slot.el.appendChild(host); else slot.el.parentElement.insertBefore(host, slot.el) }
        host.className = "slot"; host.style.cssText = slot.mode === "before" ? "margin:0 4px" : ""; where = "slot"; theme();
        host.removeAttribute("data-spot"); reservePad(); return;
      }
      if (scrolling()) {   // a page that scrolls: sit at the very end of the page, like a footer link, never over the content
        if (where !== "foot" || host.parentElement !== document.body || document.body.lastElementChild !== host) { document.body.appendChild(host); host.className = "foot"; host.style.cssText = ""; where = "foot"; theme() }
        host.removeAttribute("data-spot"); reservePad(); return;
      }
      if (host.parentElement !== document.body || where !== "float") { document.body.appendChild(host); host.className = "float"; host.style.cssText = ""; where = "float"; theme() }
      var order = []; SPOTS.forEach(function (s) { order.push([s, start]) }); SPOTS.forEach(function (s) { order.push([s, !start]) });
      if (cur >= 0) { setSpot(order[cur][0], order[cur][1]); if (!blocked()) { reservePad(); return } }
      for (var i = 0; i < order.length; i++) { setSpot(order[i][0], order[i][1]); if (!blocked()) { cur = i; host.setAttribute("data-spot", i); reservePad(); return } }
      cur = 0; setSpot(order[0][0], order[0][1]); host.setAttribute("data-spot", "0!"); reservePad();
    }
    // where the menu / form appear: next to what opened them
    function pos(el, a) {
      var r = a && a.isConnected ? a.getBoundingClientRect() : { left: 12, right: 52, top: innerHeight - 52, bottom: innerHeight - 12 }, w = el.offsetWidth, h = el.offsetHeight;
      var left = r.left + w > innerWidth - 8 ? Math.max(8, r.right - w) : Math.max(8, r.left);
      var top = r.top > innerHeight / 2 ? r.top - h - 8 : r.bottom + 8; top = Math.max(8, Math.min(top, innerHeight - h - 8));
      el.style.left = left + "px"; el.style.top = top + "px";
    }
    function closeMenu() { if (menu) { menu.remove(); menu = null; if (btn) btn.setAttribute("aria-expanded", "false"); place() } }
    function openMenu(a) {
      theme(); closeMenu(); anchor = a || btn;
      menu = document.createElement("div"); menu.className = "menu"; menu.setAttribute("role", "menu");
      menu.innerHTML = '<button type="button" role="menuitem" data-m="feedback"><span aria-hidden="true">💬</span>Feedback</button><button type="button" role="menuitem" data-m="report"><span aria-hidden="true">🚩</span>Report a problem</button>';
      menu.querySelectorAll("button").forEach(function (b) { b.onclick = function (e) { e.stopPropagation(); var m = b.getAttribute("data-m"); menu.remove(); menu = null; open(m) } });
      menu.addEventListener("keydown", function (e) { if (e.key === "Escape") { closeMenu(); if (btn) btn.focus() } });
      wrap.appendChild(menu); pos(menu, anchor); if (btn) btn.setAttribute("aria-expanded", "true");
      setTimeout(function () { var f = menu && menu.querySelector("button"); if (f) f.focus() }, 20);
    }
    function close() { if (panel) { panel.remove(); panel = null; if (btn) btn.setAttribute("aria-expanded", "false"); place() } }
    function open(m) {
      mode = m; stars = 0; cat = ""; if (panel) panel.remove(); if (menu) { menu.remove(); menu = null } theme(); if (!anchor || !anchor.isConnected) anchor = btn;
      var k = kid(); panel = document.createElement("div"); panel.className = "panel"; panel.setAttribute("role", "dialog"); panel.setAttribute("aria-modal", "false"); panel.setAttribute("aria-label", "Feedback or report a problem");
      var C = k ? [["bug", "😕 Something is broken"], ["content", "😟 Something bad or scary"], ["scam", "🎭 Someone is tricking me"], ["other", "❓ Something else"]]
        : [["bug", "🐞 Bug"], ["content", "⚠️ Bad or unsafe content"], ["scam", "🎣 Scam"], ["other", "❓ Other"]];
      panel.innerHTML = '<div class="hd"><div class="tabs" role="tablist"><button type="button" role="tab" data-m="feedback">💬 Feedback</button><button type="button" role="tab" data-m="report">🚩 Report</button></div><button class="x" type="button" aria-label="Close">×</button></div><div class="body"></div>';
      var body = panel.querySelector(".body");
      function draw() {
        panel.querySelectorAll(".tabs button").forEach(function (b) { b.setAttribute("aria-selected", b.getAttribute("data-m") === mode) });
        if (mode === "feedback") body.innerHTML = '<label>How do you like ' + esc(appName()) + '? <span class="opt">(optional)</span></label><div class="stars" role="radiogroup" aria-label="Rating">' + [1, 2, 3, 4, 5].map(function (i) { return '<button type="button" role="radio" aria-checked="false" aria-label="' + i + ' star' + (i > 1 ? "s" : "") + '" data-s="' + i + '">★</button>' }).join("") + '</div>' +
          '<label for="t">' + (k ? "What do you want to tell us?" : "Your feedback") + '</label><textarea id="t" maxlength="4000" placeholder="' + (k ? "I like… / I wish…" : "What do you like? What should we add or change?") + '"></textarea>' +
          (k ? "" : '<label for="e">Email <span class="opt">(optional, only if you want a reply)</span></label><input id="e" type="email" maxlength="120" autocomplete="email" placeholder="you@example.com">') +
          '<input class="hp" tabindex="-1" aria-hidden="true" autocomplete="off" name="website"><button class="go" type="button">Send feedback</button><div class="msg" role="status"></div>';
        else body.innerHTML = '<label>' + (k ? "What's wrong?" : "What kind of problem?") + '</label><div class="cats">' + C.map(function (c) { return '<button type="button" aria-pressed="false" data-c="' + c[0] + '">' + c[1] + '</button>' }).join("") + '</div>' +
          '<label for="t">' + (k ? "Tell us what happened" : "What happened?") + '</label><textarea id="t" maxlength="4000" placeholder="' + (k ? "What did you see?" : "What did you do, what did you expect, what happened instead?") + '"></textarea>' +
          '<div class="note">' + (k ? "We also send the page name and your browser type so we can fix it. Ask a grown-up if something scared you." : "Also sent so we can fix it: this page's address, the app name, your browser, screen size and the last error messages from this page. No personal info.") + '</div>' +
          '<input class="hp" tabindex="-1" aria-hidden="true" autocomplete="off" name="website"><button class="go red" type="button">Send report</button><div class="msg" role="status"></div>';
        body.querySelectorAll(".stars button").forEach(function (b) { b.onclick = function () { stars = +b.getAttribute("data-s") === stars ? 0 : +b.getAttribute("data-s"); body.querySelectorAll(".stars button").forEach(function (x) { var on = +x.getAttribute("data-s") <= stars; x.classList.toggle("on", on); x.setAttribute("aria-checked", +x.getAttribute("data-s") === stars) }) } });
        body.querySelectorAll(".cats button").forEach(function (b) { b.onclick = function () { cat = b.getAttribute("data-c"); body.querySelectorAll(".cats button").forEach(function (x) { x.setAttribute("aria-pressed", x === b) }) } });
        body.querySelector(".go").onclick = send;
        // Report: when the page has hit an error, pick "Bug", write the last error into the box and show what will be attached
        if (mode === "report" && !k) { var errs = allErr(); if (errs.length) {
          var ta0 = body.querySelector("textarea"); if (ta0 && !ta0.value) ta0.value = "The page showed this error: " + errs[errs.length - 1] + "\n\nWhat I was doing: ";
          if (!cat) { var bb = body.querySelector('.cats button[data-c="bug"]'); if (bb) bb.click() }
          var det = document.createElement("details"); det.className = "note"; det.innerHTML = "<summary>Errors that will be attached (" + errs.length + ")</summary>" + errs.slice(-8).map(function (x) { return "<div>• " + esc(x) + "</div>" }).join("");
          var nt = body.querySelector(".note"); if (nt) nt.parentNode.insertBefore(det, nt.nextSibling) } }
        setTimeout(function () { var t = body.querySelector("textarea"); if (t && innerWidth >= 600) { t.focus(); try { t.setSelectionRange(t.value.length, t.value.length) } catch (x) { } } }, 30);
      }
      function send() {
        if (sending) return; var msg = body.querySelector(".msg"), t = body.querySelector("textarea").value.trim(), e = body.querySelector("#e"), hp = body.querySelector(".hp").value;
        function err(s) { msg.className = "msg err"; msg.textContent = s }
        if (mode === "report" && !cat) return err(k ? "Pick what's wrong first." : "Pick a kind of problem first.");
        if (t.length < 3) return err(mode === "report" ? "Please tell us what happened." : "Please write a few words.");
        var em = e ? e.value.trim() : ""; if (em && !/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]{2,}$/.test(em)) return err("That email doesn't look right (or leave it empty).");
        var lim = okToSend(); if (lim) return err(lim);
        sending = true; var go = body.querySelector(".go"); go.disabled = true; go.textContent = "Sending…"; msg.className = "msg"; msg.textContent = "";
        var d = { mode: "osfb", src: "web", kind: mode, text: t, stars: mode === "feedback" ? stars : 0, category: mode === "report" ? cat : "", email: mode === "feedback" ? em : "", kid: k, hp: hp,
          app: appName(), title: (document.title || "").slice(0, 120), url: pageUrl(), ua: navigator.userAgent, lang: navigator.language || "",
          screen: innerWidth + "x" + innerHeight + " @" + (window.devicePixelRatio || 1) + "x (screen " + screen.width + "x" + screen.height + ")", theme: dark() ? "dark" : "light",
          errors: mode === "report" ? allErr().slice(-20) : allErr().slice(-5) };
        fetch(W, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(d) }).then(function (r) { return r.json().catch(function () { return {} }).then(function (j) { return { s: r.status, j: j } }) }).then(function (x) {
          sending = false;
          if (x.s === 200 && x.j && x.j.ok) { noteSent(); window.__looopsFbLast = x.j; body.innerHTML = '<div class="done"><div style="font-size:30px">' + (mode === "report" ? "🚩" : "💛") + '</div><b>' + (mode === "report" ? "Thanks for reporting!" : "Thanks for the feedback!") + '</b>' + (mode === "report" ? (k ? "A grown-up at Yathin Looops will look at it." : "We'll look into it soon.") : (k ? "Yathin reads every message." : "Yathin reads every message.")) + '</div><button class="go" type="button">Close</button>'; body.querySelector(".go").onclick = close; return }
          go.disabled = false; go.textContent = mode === "report" ? "Send report" : "Send feedback";
          err(x.s === 429 ? "You've sent a lot already. Please try again later. Thank you!" : x.s === 413 ? "That's too long. Please make it shorter." : "Couldn't send right now. Please try again in a minute.");
        }).catch(function () { sending = false; go.disabled = false; go.textContent = mode === "report" ? "Send report" : "Send feedback"; err("Couldn't send. Check your internet and try again.") });
      }
      panel.querySelectorAll(".tabs button").forEach(function (b) { b.onclick = function () { mode = b.getAttribute("data-m"); stars = 0; cat = ""; draw(); if (!ovh.classList.contains("phone")) pos(panel, anchor) } });
      panel.querySelector(".x").onclick = close;
      panel.addEventListener("keydown", function (e) { if (e.key === "Escape") { e.stopPropagation(); close() } e.stopPropagation() });
      panel.addEventListener("keyup", function (e) { e.stopPropagation() }); panel.addEventListener("keypress", function (e) { e.stopPropagation() });
      wrap.appendChild(panel); phone(); if (btn) btn.setAttribute("aria-expanded", "true"); draw(); if (!ovh.classList.contains("phone")) pos(panel, anchor);
    }
    function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c] }) }
    // the page's own menu items: <a data-looops-fb="feedback">Feedback</a>, <button data-looops-fb="report">Report</button>, or "menu"
    document.addEventListener("click", function (e) {
      var t = e.target && e.target.closest && e.target.closest("[data-looops-fb]"); if (!t) return;
      e.preventDefault(); var v = (t.getAttribute("data-looops-fb") || "").toLowerCase(); anchor = t;
      if (v === "menu") openMenu(t); else open(v === "report" ? "report" : "feedback");
    });
    document.addEventListener("pointerdown", function (e) {
      var path = e.composedPath ? e.composedPath() : [];
      if (path.indexOf(ovh) >= 0 || (host && path.indexOf(host) >= 0)) return;
      if (e.target && e.target.closest && e.target.closest("[data-looops-fb]")) return;
      if (menu) closeMenu();
      if (panel && !ovh.classList.contains("phone")) { var t = panel.querySelector("textarea"); if (t && !t.value.trim()) close() }
    }, true);
    phone(); theme(); place();
    var rt; addEventListener("resize", function () { clearTimeout(rt); rt = setTimeout(function () { phone(); if (menu) closeMenu(); place() }, 150) });
    [800, 2500, 6000, 12000].forEach(function (ms) { setTimeout(function () { theme(); place() }, ms) });
    setInterval(function () { if (!document.hidden) { theme(); place() } }, 5000);
    if (window.matchMedia) try { matchMedia("(prefers-color-scheme: dark)").addEventListener("change", theme) } catch (x) { }
    window.LooopsFeedback = { open: function (m) { anchor = btn; open(m === "report" ? "report" : "feedback") }, close: close, menu: function (a) { openMenu(a) }, place: place };
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
