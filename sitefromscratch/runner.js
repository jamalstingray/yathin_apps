/* Site from Scratch: runs programs. Made by Yathin Pedamallu · Part of Yathin Looops.
   - "sandrun:*" languages use @browserrun/sandrun (MIT, vendor/sandrun): JavaScript, TypeScript, Python, SQL, PostgreSQL, C, C++, Go, Java, Ruby
   - "x:*" languages use xrun-worker.js: PHP, Lua, Perl, R, Scheme, Clojure, Prolog, BASIC, WebAssembly text, Brainf*ck
   Both run inside a hidden sandboxed iframe (opaque origin) with a Web Worker, so a program can't read the app's saved projects,
   and Stop can always end an endless loop. */
import { createRunner } from "./vendor/sandrun/index.js";

let sr = null;
function sandrun() { return sr || (sr = createRunner({ timeoutMs: 120000, loadTimeoutMs: 300000, maxOutputBytes: 400000 })) }

/* ---------- the xrun frame ---------- */
let frame = null, frameReady = null, nextId = 1;
const jobs = new Map();
function frameMain(src) {
  // runs inside the sandboxed iframe: one worker per language (so each runtime keeps its own globals)
  var W = {}, url = URL.createObjectURL(new Blob([src], { type: "text/javascript" }));
  function worker(lang) {
    if (W[lang]) return W[lang];
    var w = new Worker(url); W[lang] = w;
    w.onmessage = function (e) { parent.postMessage({ xr: 1, lang: lang, m: e.data }, "*") };
    w.onerror = function (e) { parent.postMessage({ xr: 1, lang: lang, m: { type: "crash", text: e.message || "The program crashed" } }, "*") };
    return w;
  }
  addEventListener("message", function (e) {
    var d = e.data || {};
    if (d.type === "run") worker(d.lang).postMessage(d);
    else if (d.type === "stop") { if (W[d.lang]) { W[d.lang].terminate(); delete W[d.lang] } }
  });
  parent.postMessage({ xr: 1, m: { type: "frame-ready" } }, "*");
}
async function ensureFrame() {
  if (frameReady) return frameReady;
  frameReady = (async () => {
    const src = await (await fetch(new URL("xrun-worker.js?v=1", import.meta.url))).text();
    const el = document.createElement("iframe");
    el.setAttribute("sandbox", "allow-scripts");
    el.setAttribute("aria-hidden", "true"); el.tabIndex = -1; el.title = "program runner";
    el.style.cssText = "position:absolute;width:0;height:0;border:0;visibility:hidden";
    const ready = new Promise(res => { const h = e => { if (e.source === el.contentWindow && e.data && e.data.xr && e.data.m.type === "frame-ready") { removeEventListener("message", h); res() } }; addEventListener("message", h) });
    el.srcdoc = "<!doctype html><meta charset=utf-8><script>(" + frameMain.toString() + ")(" + JSON.stringify(src).replace(/</g, "\\u003c") + ")<\/script>";
    document.body.append(el); frame = el;
    await ready;
    return el;
  })();
  frameReady.catch(() => { frameReady = null });
  return frameReady;
}
addEventListener("message", e => {
  if (!frame || e.source !== frame.contentWindow || !e.data || !e.data.xr) return;
  const m = e.data.m, j = m.id ? jobs.get(m.id) : [...jobs.values()].find(x => x.lang === e.data.lang);
  if (!j) return;
  if (m.type === "out") j.onOutput(m.stream, m.text);
  else if (m.type === "status") j.onStatus && j.onStatus(m.text);
  else if (m.type === "done") { jobs.delete(j.id); j.resolve({ exitCode: m.code, durationMs: m.ms }) }
  else if (m.type === "crash") { jobs.delete(j.id); j.onOutput("stderr", m.text + "\n"); j.resolve({ exitCode: 1 }) }
});

/* run(langDef, {files:[{name,content}], main, stdin, onOutput(stream,text), onStatus(text)}) -> {exitCode, durationMs, engine} */
export async function run(L, opt) {
  const [kind, lang] = L.engine.split(":");
  const mainFile = opt.files.find(f => f.name === opt.main) || opt.files[0];
  if (kind === "sandrun") {
    // the file being run goes first: sandrun treats the first file as the entry point
    const files = [mainFile].concat(opt.files.filter(f => f !== mainFile && sameFamily(lang, f.name)));
    const big = lang === "python" && /^\s*(import|from)\s+(numpy|pandas|matplotlib|scipy|sympy|sklearn)/m.test(mainFile.content);
    opt.onStatus && opt.onStatus(firstRunNote(lang, big));
    const r = await sandrun().run({ language: lang, files, stdin: opt.stdin || "", onOutput: (s, t) => opt.onOutput(s, t) });
    if (r.error && !r.stderr) opt.onOutput("stderr", r.error + "\n");
    if (r.timedOut) opt.onOutput("stderr", "Stopped: it ran for more than 2 minutes.\n");
    return { exitCode: r.exitCode, durationMs: r.durationMs, engine: r.engine };
  }
  await ensureFrame();
  const id = nextId++;
  return await new Promise(resolve => {
    jobs.set(id, { id, lang, resolve, onOutput: opt.onOutput, onStatus: opt.onStatus });
    frame.contentWindow.postMessage({ type: "run", id, lang, code: mainFile.content, files: opt.files, stdin: opt.stdin || "" }, "*");
  });
}
function sameFamily(lang, name) {
  const e = (name.split(".").pop() || "").toLowerCase();
  const F = { python: ["py"], javascript: ["js", "mjs", "json"], typescript: ["ts", "js", "json"], ruby: ["rb"], c: ["c", "h"], cpp: ["cpp", "cc", "cxx", "h", "hpp"], go: ["go"], java: ["java"], sql: ["sql"], postgres: ["sql"] };
  return (F[lang] || []).includes(e) || /\.(txt|csv|json|dat)$/i.test(name);
}
function firstRunNote(lang, big) {
  return { python: big ? "Loading full Python (Pyodide, about 10 MB the first time)…" : "Starting Python…", c: "Compiling C…", cpp: "Compiling C++ (about 14 MB of tools the first time)…", go: "Loading Go (about 8 MB the first time)…",
    java: "Compiling Java (about 7 MB of tools the first time)…", ruby: "Starting Ruby…", postgres: "Starting PostgreSQL (about 5 MB the first time)…", sql: "Starting SQLite…", typescript: "Compiling TypeScript…" }[lang] || "Running…";
}
/* Stop: ends the running program (its runtime is downloaded again next time, from the browser cache) */
export function stop(L) {
  const [kind, lang] = (L && L.engine || ":").split(":");
  if (kind === "sandrun") { if (sr) { sr.dispose(); sr = null } }
  else if (frame) { frame.contentWindow.postMessage({ type: "stop", lang }, "*"); for (const [id, j] of jobs) if (j.lang === lang) { jobs.delete(id); j.resolve({ exitCode: 130, stopped: true }) } }
}
export function preload(L) { try { const [kind, lang] = L.engine.split(":"); if (kind === "sandrun") sandrun().preload(lang) } catch (e) { } }
