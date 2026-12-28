/* Site from Scratch: turns a project's files into one page for the live Preview (and for Publish / Download as one file).
   Made by Yathin Pedamallu · Part of Yathin Looops.
   - <link href="style.scss|less|css"> -> compiled <style>;  <script src> -> inlined (TypeScript, JSX, CoffeeScript compiled)
   - ES modules: every local module becomes a data: URL in an import map ("@site/<path>"), so `import App from "./App.jsx"` works;
     bare imports (react, vue, canvas-confetti...) load from esm.sh
   - pictures, sounds and fonts become data: URLs; a tiny helper lets fetch("data.json") and new Image().src = "cat.png" find project files
   - compilers are downloaded only when a file needs them (free CDNs) */
import { extOf, BINARY_EXT } from "./langs.js";

const ESM = "https://esm.sh/";
const IMPORTS = {
  "react": ESM + "react@18.3.1", "react/": ESM + "react@18.3.1/", "react-dom": ESM + "react-dom@18.3.1?deps=react@18.3.1",
  "react-dom/client": ESM + "react-dom@18.3.1/client?deps=react@18.3.1", "react/jsx-runtime": ESM + "react@18.3.1/jsx-runtime",
  "vue": "https://cdn.jsdelivr.net/npm/vue@3.5.13/dist/vue.esm-browser.prod.js",
  "svelte": ESM + "svelte@4.2.19", "svelte/": ESM + "svelte@4.2.19/"
};
const cache = {};
function once(k, f) { return cache[k] || (cache[k] = f().catch(e => { delete cache[k]; throw e })) }
function loadScript(src, global, ready) {
  ready = ready || (() => window[global]);
  return once(src, () => new Promise((res, rej) => {
    if (ready()) return res(window[global]);
    const s = document.createElement("script"); s.src = src; s.async = true;
    s.onload = () => ready() ? res(window[global]) : rej(new Error(global + " didn't load"));
    s.onerror = () => rej(new Error("Couldn't download " + global + ". Are you online?"));
    document.head.append(s);
  }));
}
export const compilers = {
  sucrase: () => once("sucrase", () => import("./vendor/sandrun/runtimes/sucrase.js")),
  marked: () => once("marked", () => import("https://cdn.jsdelivr.net/npm/marked@15.0.6/+esm")),
  sass: () => once("sass", () => import(ESM + "sass@1.83.4")),
  less: () => { window.less = window.less || { env: "production", logLevel: 0, onReady: false }; return loadScript("https://cdn.jsdelivr.net/npm/less@4.2.1/dist/less.min.js", "less", () => window.less && typeof window.less.render === "function") },
  coffee: () => loadScript("https://cdn.jsdelivr.net/npm/coffeescript@2.7.0/lib/coffeescript-browser-compiler-legacy/coffeescript.js", "CoffeeScript"),
  svelte: () => once("svelte", () => import(ESM + "svelte@4.2.19/compiler"))
};

/* ---------- paths ---------- */
export function dirOf(p) { const i = p.lastIndexOf("/"); return i < 0 ? "" : p.slice(0, i + 1) }
export function resolvePath(from, rel) {
  if (/^[a-z][a-z0-9+.-]*:|^\/\/|^#/i.test(rel)) return null;      // http:, data:, mailto:, //cdn, #anchor
  rel = rel.split("#")[0].split("?")[0];
  if (!rel) return null;
  const parts = (rel.startsWith("/") ? rel.slice(1) : dirOf(from) + rel).split("/"), out = [];
  for (const s of parts) { if (s === "..") out.pop(); else if (s !== "." && s !== "") out.push(s) }
  try { return decodeURI(out.join("/")) } catch (e) { return out.join("/") }
}
const MIME = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", webp: "image/webp", avif: "image/avif", ico: "image/x-icon", bmp: "image/bmp", svg: "image/svg+xml",
  mp3: "audio/mpeg", wav: "audio/wav", ogg: "audio/ogg", m4a: "audio/mp4", mp4: "video/mp4", webm: "video/webm", woff: "font/woff", woff2: "font/woff2", ttf: "font/ttf", otf: "font/otf",
  json: "application/json", txt: "text/plain", css: "text/css", html: "text/html", js: "text/javascript", csv: "text/csv", xml: "application/xml", pdf: "application/pdf", glb: "model/gltf-binary", wasm: "application/wasm" };
export function mimeOf(p) { return MIME[extOf(p)] || "application/octet-stream" }
function b64(str) { return btoa(unescape(encodeURIComponent(str))) }
/* a file is {path, text} or {path, data:"data:...;base64,..."} (binary) */
export function dataURL(f) { return f.data ? f.data : "data:" + mimeOf(f.path) + ";base64," + b64(f.text || "") }
function esc(s) { return String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])) }

/* ---------- compile one file ---------- */
async function compileCSS(f, files) {
  const e = extOf(f.path); let css = f.text || "";
  if (e === "scss" || e === "sass") {
    const sass = await compilers.sass();
    const importer = { canonicalize(url, ctx) { return new URL("sfs:/" + (resolvePath(ctx.containingUrl ? decodeURI(ctx.containingUrl.pathname.slice(1)) : f.path, url) || url)) },
      load(u) { const p = decodeURI(u.pathname.slice(1)); const cands = [p, p + ".scss", p + ".sass", dirOf(p) + "_" + p.split("/").pop() + ".scss", p + "/_index.scss"]; const hit = cands.map(c => files.get(c)).find(Boolean); return hit ? { contents: hit.text, syntax: extOf(hit.path) === "sass" ? "indented" : "scss" } : null } };
    css = (await sass.compileStringAsync(css, { syntax: e === "sass" ? "indented" : "scss", url: new URL("sfs:/" + f.path), importers: [importer], silenceDeprecations: ["color-functions", "global-builtin", "import"] })).css;
  } else if (e === "less") {
    const less = await compilers.less();
    css = (await less.render(css, { filename: f.path })).css;
  }
  // url(...) to project files -> data URLs
  return css.replace(/url\(\s*(['"]?)([^'")]+)\1\s*\)/g, (m, q, u) => { const p = resolvePath(f.path, u.trim()); const hit = p && files.get(p); return hit ? 'url("' + dataURL(hit) + '")' : m });
}
async function compileJS(f, files, asModule) {
  const e = extOf(f.path); let code = f.text || "";
  if (e === "ts" || e === "tsx" || e === "jsx") {
    const s = await compilers.sucrase();
    code = s.transform(code, { transforms: e === "ts" ? ["typescript"] : e === "tsx" ? ["typescript", "jsx"] : ["jsx"], jsxRuntime: "automatic", production: true, filePath: f.path, disableESTransforms: true }).code;
  } else if (e === "coffee") {
    const C = await compilers.coffee(); code = C.compile(code, { bare: true, filename: f.path });
  } else if (e === "svelte") {
    const sv = await compilers.svelte();
    code = sv.compile(code, { filename: f.path, css: "injected", generate: "dom", sveltePath: ESM + "svelte@4.2.19", dev: false }).js.code;
  }
  return code;
}
const LOCAL_EXTS = ["", ".js", ".mjs", ".jsx", ".ts", ".tsx", ".svelte", "/index.js", "/index.jsx", "/index.ts"];
function findLocal(files, from, spec) { const p = resolvePath(from, spec); if (p == null) return null; for (const x of LOCAL_EXTS) if (files.has(p + x)) return p + x; return null }
const SPEC_RE = /(\bimport\s*(?:[\w*{}\s,$]+?\s*from\s*)?|\bexport\s*(?:[\w*{}\s,$]+?\s*from\s*)|\bimport\s*\(\s*)(['"])([^'"\n]+)\2/g;
// one data: URL module per local file, made on demand (and CSS imported from JS becomes a <style>)
async function moduleMap(files, entries) {
  const map = {}, seen = new Set(), errs = [];
  async function add(path) {
    if (seen.has(path)) return; seen.add(path);
    const f = files.get(path), e = extOf(path); let code;
    if (["css", "scss", "sass", "less"].includes(e)) code = "const s=document.createElement('style');s.dataset.file=" + JSON.stringify(path) + ";s.textContent=" + JSON.stringify(await compileCSS(f, files)) + ";document.head.append(s);export default s.textContent;";
    else if (e === "json") code = "export default " + (f.text || "null") + ";";
    else if (f.data || BINARY_EXT.test(path) || e === "svg") code = "export default " + JSON.stringify(dataURL(f)) + ";";
    else {
      code = await compileJS(f, files, true);
      const deps = [];
      code = code.replace(SPEC_RE, (m, pre, q, spec) => {
        if (/^(\.{1,2}\/|\/)/.test(spec)) { const hit = findLocal(files, path, spec); if (!hit) { errs.push(path + ": can't find “" + spec + "”"); return m } deps.push(hit); return pre + q + "@site/" + hit + q }
        if (/^(https?:|data:|blob:)/.test(spec) || IMPORTS[spec] || Object.keys(IMPORTS).some(k => k.endsWith("/") && spec.startsWith(k))) return m;
        return pre + q + ESM + spec + q;   // any npm package, free from esm.sh
      });
      for (const d of deps) await add(d);
    }
    map["@site/" + path] = "data:text/javascript;charset=utf-8," + encodeURIComponent(code + "\n//# sourceURL=" + path);
  }
  for (const p of entries) await add(p);
  return { map, errs };
}

/* ---------- the helper put inside every preview page ---------- */
function consoleHelper() {
  return `<script>(function(){var P=parent,id=${JSON.stringify("sfs")};function s(a){try{if(typeof a==="string")return a;if(a instanceof Error)return a.name+": "+a.message;if(a===undefined)return"undefined";if(typeof a==="function")return"ƒ "+(a.name||"function")+"()";if(a&&a.nodeType)return"<"+(a.tagName||"node").toLowerCase()+">";return JSON.stringify(a,function(k,v){return typeof v==="bigint"?v+"n":v},1)||String(a)}catch(e){return String(a)}}
function send(l,args){try{P.postMessage({sfs:"log",level:l,text:[].map.call(args,s).join(" ")},"*")}catch(e){}}
["log","info","warn","error","debug","table"].forEach(function(l){var o=console[l];console[l]=function(){send(l==="table"?"log":l,arguments);return o&&o.apply(console,arguments)}});
addEventListener("error",function(e){if(e.message)send("error",[e.message+(e.filename&&!/^about:|^data:/.test(e.filename)?" ("+e.filename.split("/").pop()+(e.lineno?":"+e.lineno:"")+")":(e.lineno?" (line "+e.lineno+")":""))]);else if(e.target&&e.target!==window)send("error",["Couldn't load "+(e.target.src||e.target.href||e.target.tagName)])},true);
addEventListener("unhandledrejection",function(e){var r=e.reason;send("error",["Uncaught (in promise) "+(r&&r.message||r)])});
document.addEventListener("click",function(e){var a=e.target.closest&&e.target.closest("a[href]");if(!a)return;var h=a.getAttribute("href");if(!h||/^(#|[a-z]+:|\\/\\/)/i.test(h))return;if(/\\.(html?|md)(#.*)?$/i.test(h)){e.preventDefault();P.postMessage({sfs:"nav",href:h},"*")}},true);
})();<\/script>`;
}
function filesHelper(files, page) {
  // lets JavaScript find project files: fetch("data.json"), new Image().src = "cat.png", new Audio("pop.mp3")
  const m = {};
  for (const [p, f] of files) if (f.data || BINARY_EXT.test(p) || /\.(json|txt|csv|svg|xml)$/i.test(p)) m[p] = dataURL(f);
  if (!Object.keys(m).length) return "";
  return `<script>(function(){var F=${JSON.stringify(m).replace(/</g, "\\u003c")},D=${JSON.stringify(dirOf(page))};
function r(u){if(typeof u!=="string"||/^([a-z][a-z0-9+.-]*:|\\/\\/)/i.test(u))return null;u=u.split("#")[0].split("?")[0];var p=(u[0]==="/"?u.slice(1):D+u).split("/"),o=[];p.forEach(function(s){if(s==="..")o.pop();else if(s&&s!==".")o.push(s)});var k=o.join("/");return F[k]||F[decodeURI(k)]||null}
var f=window.fetch;window.fetch=function(u,o){var d=r(typeof u==="string"?u:u&&u.url);return d?f(d,o):f.apply(this,arguments)};
[[HTMLImageElement,"src"],[HTMLMediaElement,"src"],[HTMLSourceElement,"src"]].forEach(function(x){var d=Object.getOwnPropertyDescriptor(x[0].prototype,x[1]);if(!d)return;Object.defineProperty(x[0].prototype,x[1],{get:d.get,set:function(v){d.set.call(this,r(v)||v)},configurable:true})});
var A=window.Audio;if(A)window.Audio=function(u){return new A(r(u)||u)};})();<\/script>`;
}

/* ---------- build a page ---------- */
export function pickEntry(files, wanted) {
  if (wanted && files.has(wanted) && /\.(html?|md|markdown)$/i.test(wanted)) return wanted;
  const all = [...files.keys()];
  return all.find(p => /^index\.html?$/i.test(p)) || all.find(p => /\.html?$/i.test(p)) || all.find(p => /^(index|readme)\.md$/i.test(p)) || all.find(p => /\.(md|markdown)$/i.test(p)) || null;
}
const MD_CSS = "body{font-family:system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;max-width:780px;margin:auto;padding:24px;line-height:1.6;color:#1d1b20}code,pre{background:#f3edf7;border-radius:6px;font-family:ui-monospace,Menlo,Consolas,monospace}code{padding:2px 5px}pre{padding:12px;overflow:auto}table{border-collapse:collapse}td,th{border:1px solid #cac4d0;padding:6px 10px}blockquote{border-left:4px solid #6750a4;margin:0;padding:4px 16px;color:#49454f;background:#f7f2fa}img{max-width:100%}a{color:#6750a4}h1,h2{border-bottom:1px solid #e6e0e9;padding-bottom:4px}";

/* files: Map(path -> {path,text|data}). opts: {page, preview:true|false}. Returns {html, page, errors} */
export async function buildPage(files, opts = {}) {
  const page = pickEntry(files, opts.page), errors = [];
  let html;
  if (!page) {
    // no page: show the JavaScript/TypeScript/JSX entry in an empty page
    const js = [...files.keys()].find(p => /^(main|index|app|script)\.(m?js|jsx|ts|tsx|coffee)$/i.test(p)) || [...files.keys()].find(p => /\.(m?js|jsx|ts|tsx|coffee)$/i.test(p));
    html = "<!doctype html><html><head><meta charset='utf-8'><meta name='viewport' content='width=device-width,initial-scale=1'></head><body>" + (js ? "<script type='module' src='" + esc(js) + "'></script>" : "<p style='font-family:system-ui;color:#777;text-align:center;margin-top:20vh'>Add an index.html file to see your website here.</p>") + "</body></html>";
  } else if (/\.(md|markdown)$/i.test(page)) {
    const { marked } = await compilers.marked();
    const title = ((files.get(page).text || "").match(/^#\s+(.+)/m) || [, page])[1];
    html = "<!doctype html><html><head><meta charset='utf-8'><meta name='viewport' content='width=device-width,initial-scale=1'><title>" + esc(title) + "</title><style>" + MD_CSS + "</style>" + (files.has("style.css") ? "<link rel='stylesheet' href='style.css'>" : "") + "</head><body>" + marked.parse(files.get(page).text || "") + "</body></html>";
  } else html = files.get(page).text || "";
  return await processHTML(html, page || "index.html", files, errors, opts);
}

async function processHTML(html, page, files, errors, opts) {
  const doc = new DOMParser().parseFromString(html, "text/html");
  const at = (el, a) => { const v = el.getAttribute(a); if (!v) return null; const p = resolvePath(page, v); return p && files.has(p) ? p : null };
  // stylesheets
  for (const el of [...doc.querySelectorAll('link[rel~="stylesheet"][href], link[rel="stylesheet/less"][href]')]) {
    const p = at(el, "href"); if (!p) continue;
    try { const st = doc.createElement("style"); st.dataset.file = p; st.textContent = await compileCSS(files.get(p), files); el.replaceWith(st) }
    catch (e) { errors.push(p + ": " + (e.message || e)); el.remove() }
  }
  for (const st of [...doc.querySelectorAll("style")]) if (/url\(/.test(st.textContent)) st.textContent = await compileCSS({ path: page, text: st.textContent }, files);
  // scripts
  const modEntries = [], modTags = [];
  for (const el of [...doc.querySelectorAll("script")]) {
    const p = at(el, "src"), type = (el.getAttribute("type") || "").toLowerCase();
    if (type && !/module|javascript|text\/(babel|jsx|typescript|coffeescript)|^$/.test(type)) continue;   // JSON, templates...
    if (p) {
      const e = extOf(p), isMod = type === "module" || ["jsx", "tsx", "svelte"].includes(e) || (["ts", "mjs"].includes(e) && type !== "text/javascript");
      if (isMod) { modEntries.push(p); modTags.push([el, p]) }
      else {
        try { const s = doc.createElement("script"); s.textContent = (await compileJS(files.get(p), files, false)) + "\n//# sourceURL=" + p; el.replaceWith(s) }
        catch (x) { errors.push(p + ": " + (x.message || x)); el.remove() }
      }
    } else if (type === "module" && /\bimport\b/.test(el.textContent)) {
      const virt = page.replace(/[^/]*$/, "") + "__inline" + modEntries.length + ".js";
      files.set(virt, { path: virt, text: el.textContent }); modEntries.push(virt); modTags.push([el, virt]);
    } else if (/text\/(babel|jsx)/.test(type)) {
      const virt = page.replace(/[^/]*$/, "") + "__inline" + modEntries.length + ".jsx";
      files.set(virt, { path: virt, text: el.textContent }); modEntries.push(virt); modTags.push([el, virt]);
    }
  }
  if (modEntries.length) {
    let mm = { map: {}, errs: [] };
    try { mm = await moduleMap(files, modEntries) } catch (x) { errors.push(x.message || String(x)) }
    errors.push(...mm.errs);
    for (const [el, p] of modTags) { const s = doc.createElement("script"); s.type = "module"; s.textContent = 'import "@site/' + p + '";'; el.replaceWith(s) }
    const im = doc.createElement("script"); im.type = "importmap"; im.textContent = JSON.stringify({ imports: Object.assign({}, IMPORTS, mm.map) });
    doc.head.prepend(im);
  } else if (doc.querySelector('script[type="module"]')) {
    const im = doc.createElement("script"); im.type = "importmap"; im.textContent = JSON.stringify({ imports: IMPORTS }); doc.head.prepend(im);
  }
  // pictures, sounds, fonts, icons
  for (const el of [...doc.querySelectorAll("[src],[href],[poster],[data-src]")]) {
    if (el.tagName === "SCRIPT" || el.tagName === "A") continue;
    for (const a of ["src", "href", "poster"]) { const p = at(el, a); if (p && (files.get(p).data || !/\.(html?|md)$/i.test(p))) el.setAttribute(a, dataURL(files.get(p))) }
  }
  for (const el of [...doc.querySelectorAll("[style]")]) if (/url\(/.test(el.getAttribute("style"))) el.setAttribute("style", await compileCSS({ path: page, text: el.getAttribute("style") }, files));
  if (!doc.querySelector("meta[charset]")) { const m = doc.createElement("meta"); m.setAttribute("charset", "utf-8"); doc.head.prepend(m) }
  // helpers go first so they see everything
  const helpers = (opts.preview !== false ? consoleHelper() : "") + filesHelper(files, page) + (opts.router || "");
  if (helpers) { const tmp = doc.createElement("div"); doc.head.prepend(...new DOMParser().parseFromString("<head>" + helpers + "</head>", "text/html").head.childNodes) }
  // keep the importmap before every module
  const im = doc.querySelector('script[type="importmap"]'); if (im) doc.head.prepend(im);
  const cs = doc.querySelector("meta[charset]"); if (cs) doc.head.prepend(cs);
  return { html: "<!doctype html>\n" + doc.documentElement.outerHTML, page, errors };
}

/* runs inside a published page: links to the project's other pages open that page (as a blob: page that carries the same router) */
function ROUTER(P) {
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest("a[href]"); if (!a) return;
    var h = a.getAttribute("href"); if (!h || /^(#|[a-z]+:|\/\/)/i.test(h)) return;
    var k = h.split("#")[0].replace(/^\.?\//, ""); if (!P[k]) return;
    e.preventDefault();
    var s = "<script>(" + ROUTER.toString() + ")(" + JSON.stringify(P).replace(/</g, "\\u003c") + ")<\/script>";
    var html = P[k].replace(/<head[^>]*>/i, function (m) { return m + s });
    location.href = URL.createObjectURL(new Blob([html], { type: "text/html" }));
  }, true);
}
/* One self-contained HTML file for Publish / Download: every page of the project, with a tiny router so links between pages work. */
export async function buildBundle(files, opts = {}) {
  const pages = [...files.keys()].filter(p => /\.(html?|md|markdown)$/i.test(p));
  const first = pickEntry(files, opts.page);
  if (pages.length <= 1) return (await buildPage(new Map(files), { page: first, preview: false })).html;
  const built = {};
  for (const p of pages) built[p] = (await buildPage(new Map(files), { page: p, preview: false })).html;
  const router = "<script>(" + ROUTER.toString() + ")(" + JSON.stringify(built).replace(/</g, "\\u003c") + ")<\/script>";
  // the first page carries every page; links swap the page in place
  return (await buildPage(new Map(files), { page: first, preview: false, router })).html;
}
