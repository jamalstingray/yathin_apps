/* Site from Scratch: extra language runner (made by Yathin Pedamallu · Yathin Looops).
   Runs inside a Web Worker that lives in a sandboxed iframe (opaque origin), so a kid's program can't touch the app's saved projects.
   Each runtime is downloaded only when its language is run the first time (free CDNs: jsDelivr, webr.r-wasm.org).
   Message in:  {type:"run", id, lang, code, files:[{name,content}], stdin}
   Messages out: {type:"out", id, stream:"stdout"|"stderr", text} · {type:"status", id, text} · {type:"done", id, code, error} */
"use strict";
var CDN = "https://cdn.jsdelivr.net/npm/";
var RUN_ID = 0, STDIN = [];
function post(m) { self.postMessage(m) }
function out(t) { post({ type: "out", id: RUN_ID, stream: "stdout", text: String(t) }) }
function err(t) { post({ type: "out", id: RUN_ID, stream: "stderr", text: String(t) }) }
function status(t) { post({ type: "status", id: RUN_ID, text: t }) }
function readLine() { return STDIN.length ? STDIN.shift() : null }
var cache = {};
function once(k, f) { return cache[k] || (cache[k] = f().catch(function (e) { delete cache[k]; throw e })) }

// some runtimes were built for a page, not a worker: give them a tiny stand-in window/document (each language has its own worker, so this never leaks into another one)
function domShim() {
  if (self.document) return;
  function node() { return { style: {}, setAttribute: function () { }, getAttribute: function () { return null }, appendChild: function (c) { return c }, removeChild: function () { }, addEventListener: function () { }, removeEventListener: function () { }, classList: { add: function () { }, remove: function () { } }, childNodes: [], children: [] } }
  self.window = self;
  self.document = { nodeName: "#document", readyState: "complete", currentScript: null, body: node(), head: node(), documentElement: node(), createElement: node, createTextNode: node, getElementById: function () { return null }, querySelector: function () { return null }, querySelectorAll: function () { return [] }, getElementsByTagName: function () { return [] }, addEventListener: function () { }, removeEventListener: function () { }, fullscreenEnabled: false };
  self.screen = self.screen || { width: 1024, height: 768 };
  self.prompt = function () { return readLine() };
}

/* ---------------- PHP (php-wasm, PHP 8.3) ---------------- */
var phpOut = null;
async function runPHP(code) {
  var php = await once("php", async function () {
    status("Downloading PHP (about 12 MB, only the first time)…"); domShim();
    var m = await import(CDN + "php-wasm@0.2.0/PhpWeb.mjs");
    var p = new m.PhpWeb({ version: "8.3" });
    p.addEventListener("output", function (e) { if (phpOut) phpOut(e.detail.join("")) });
    p.addEventListener("error", function (e) { if (phpOut) err(e.detail.join("")) });
    await p.binary;
    return p;
  });
  phpOut = out;
  if (!/<\?php|<\?=/.test(code)) code = "<?php\n" + code;
  var rc = await php.run(code);
  try { await php.refresh() } catch (e) { }
  return rc;
}

/* ---------------- Lua 5.4 (wasmoon) ---------------- */
async function runLua(code) {
  var factory = await once("lua", async function () {
    status("Downloading Lua…");
    var m = await import(CDN + "wasmoon@1.16.0/+esm");
    return new m.LuaFactory(CDN + "wasmoon@1.16.0/dist/glue.wasm");
  });
  var lua = await factory.createEngine();
  try {
    lua.global.set("__out", function (s) { out(s) });
    lua.global.set("__in", function () { var l = readLine(); return l == null ? undefined : l });
    await lua.doString('print = function(...) local t = {} for i = 1, select("#", ...) do t[#t+1] = tostring((select(i, ...))) end __out(table.concat(t, "\\t") .. "\\n") end\n' +
      'io.write = function(...) for i = 1, select("#", ...) do __out(tostring((select(i, ...)))) end end\n' +
      'io.read = function() return __in() end');
    await lua.doString(code);
  } finally { lua.global.close() }
}

/* ---------------- Perl 5 (zeroperl) ---------------- */
async function runPerl(code) {
  var mod = await once("perl", async function () {
    status("Downloading Perl (about 25 MB, only the first time)…"); domShim();
    var m = await import(CDN + "@6over3/zeroperl-ts@1.0.10/dist/esm/index.js");
    var wasm = await fetch(CDN + "@6over3/zeroperl-ts@1.0.10/dist/esm/zeroperl.wasm").then(function (r) { if (!r.ok) throw new Error("Perl download failed"); return r.arrayBuffer() });
    return { m: m, wasm: wasm };
  });
  var dec = new TextDecoder();
  var perl = await mod.m.ZeroPerl.create({
    fetch: function () { return Promise.resolve(new Response(mod.wasm.slice(0), { headers: { "Content-Type": "application/wasm" } })) },
    stdout: function (d) { out(typeof d === "string" ? d : dec.decode(d)) },
    stderr: function (d) { err(typeof d === "string" ? d : dec.decode(d)) }
  });
  try {
    var input = STDIN.join("\n");
    var res = await perl.eval("$| = 1;\n" + (input ? "{ my $__in = " + JSON.stringify(input) + "; open(STDIN, '<', \\$__in); }\n" : "") + code);
    try { perl.flush() } catch (e) { }
    if (res && res.success === false && res.error) err(res.error + "\n");
  } finally { try { perl.dispose() } catch (e) { } }
}

/* ---------------- Scheme (BiwaScheme) ---------------- */
async function runScheme(code) {
  var B = await once("scheme", async function () { status("Loading Scheme…"); domShim(); var m = await import(CDN + "biwascheme@0.8.3/release/biwascheme.mjs"); return m.default || m });
  B.Port.current_output = new B.Port.CustomOutput(function (s) { out(s) });
  await new Promise(function (res) {
    var it = new B.Interpreter(function (e) { err((e && e.message || String(e)) + "\n"); res() });
    try { it.evaluate(code, function () { res() }) } catch (e) { err((e && e.message || e) + "\n"); res() }
  });
}

/* ---------------- BASIC (Bywater BASIC) ---------------- */
async function runBasic(code) {
  var m = await once("basic", async function () { status("Loading BASIC…"); return await import(CDN + "bwbasic-wasm@0.2.0/dist/index.js") });
  var src = code.split(/\r?\n/), n = 0;
  // bwBASIC is a classic line-numbered BASIC; lines without numbers get numbers added
  if (!src.some(function (l) { return /^\s*\d+\s/.test(l) })) src = src.filter(function (l) { return l.trim() }).map(function (l) { return (n += 10) + " " + l });
  await m.runBasic({ source: src.join("\n") + "\n", onStdout: function (l) { out(l + "\n") }, onStderr: function (l) { err(l + "\n") }, stdin: STDIN.slice() });
}

/* ---------------- Prolog (Tau Prolog) ---------------- */
async function runProlog(code) {
  await once("prolog", async function () { status("Loading Prolog…"); domShim(); importScripts(CDN + "tau-prolog@0.3.4/modules/core.js", CDN + "tau-prolog@0.3.4/modules/lists.js", CDN + "tau-prolog@0.3.4/modules/format.js") });
  var pl = self.pl, session = pl.create(200000);
  session.streams.user_output = new pl.type.Stream({ put: function (t) { out(t); return true }, flush: function () { return true } }, "append", "user_output", "text", false, "reset");
  session.standard_output = session.streams.user_output; session.current_output = session.streams.user_output;
  var queries = [], prog = code.replace(/^\s*\?-\s*([\s\S]*?\.)\s*$/gm, function (_, q) { queries.push(q); return "" });
  await new Promise(function (res) { session.consult(prog, { script: false, success: res, error: function (e) { err("Error: " + pl.format_answer(e) + "\n"); res() } }) });
  for (var i = 0; i < queries.length; i++) {
    var q = queries[i];
    await new Promise(function (res) { session.query(q, { success: res, error: function (e) { err("Error: " + pl.format_answer(e) + "\n"); res() } }) });
    var shown = 0;
    await new Promise(function (res) {
      function next() {
        if (shown >= 20) return res();
        session.answer({
          success: function (a) { shown++; var t = session.format_answer(a); if (t !== "true." && t !== "true") out(t + "\n"); next() },
          fail: function () { if (!shown) out("false.\n"); res() }, error: function (e) { err("Error: " + pl.format_answer(e) + "\n"); res() }, limit: function () { err("Stopped: the query took too many steps.\n"); res() }
        });
      }
      next();
    });
  }
}

/* ---------------- WebAssembly text (wabt) ---------------- */
async function runWat(code) {
  var wabt = await once("wat", async function () { status("Loading the WebAssembly tools…"); importScripts(CDN + "wabt@1.0.37/index.js"); return await self.WabtModule() });
  var mod = wabt.parseWat("main.wat", code, { mutable_globals: true, sat_float_to_int: true, sign_extension: true, bulk_memory: true, multi_value: true });
  mod.resolveNames(); mod.validate();
  var bin = mod.toBinary({}).buffer; mod.destroy();
  var mem = null, dec = new TextDecoder();
  var imports = {
    console: { log: function (x) { out(x + "\n") } },
    env: { print: function (p, n) { out(dec.decode(new Uint8Array(mem.buffer, p, n))) }, log: function (x) { out(x + "\n") } }
  };
  var inst = (await WebAssembly.instantiate(bin, imports)).instance;
  mem = inst.exports.memory || null;
  var f = inst.exports.main || inst.exports._start || inst.exports.run;
  if (!f) { out("(compiled OK. Export a function called \"main\" to run it.)\n"); return }
  var r = f(); if (r !== undefined) out("main returned " + r + "\n");
}

/* ---------------- Brainf*ck (own interpreter) ---------------- */
function runBF(code) {
  var prog = code.replace(/[^<>+\-.,\[\]]/g, ""), tape = new Uint8Array(30000), p = 0, ip = 0, steps = 0, match = {}, st = [], buf = "";
  var input = STDIN.join("\n"), ii = 0;
  for (var i = 0; i < prog.length; i++) { if (prog[i] === "[") st.push(i); else if (prog[i] === "]") { if (!st.length) throw new Error("A ] has no matching ["); var j = st.pop(); match[i] = j; match[j] = i } }
  if (st.length) throw new Error("A [ has no matching ]");
  while (ip < prog.length) {
    if (++steps > 50000000) { out(buf); throw new Error("Stopped after 50 million steps (endless loop?)") }
    switch (prog[ip]) {
      case ">": p = (p + 1) % 30000; break; case "<": p = (p + 29999) % 30000; break;
      case "+": tape[p]++; break; case "-": tape[p]--; break;
      case ".": buf += String.fromCharCode(tape[p]); if (buf.length > 256) { out(buf); buf = "" } break;
      case ",": tape[p] = ii < input.length ? input.charCodeAt(ii++) : 0; break;
      case "[": if (!tape[p]) ip = match[ip]; break; case "]": if (tape[p]) ip = match[ip]; break;
    }
    ip++;
  }
  out(buf);
}

/* ---------------- R (webR) ---------------- */
async function runR(code) {
  var webR = await once("r", async function () {
    status("Downloading R (about 30 MB, only the first time)…");
    // this worker lives at an opaque "blob:null" address, which webR can't use as a base URL: give it a stand-in address
    try { if (self.location.origin === "null") Object.defineProperty(self, "location", { value: { href: "https://sitefromscratch.invalid/", origin: "https://sitefromscratch.invalid", host: "sitefromscratch.invalid", hostname: "sitefromscratch.invalid", protocol: "https:", port: "", pathname: "/", search: "", hash: "", toString: function () { return this.href } }, configurable: true }) } catch (e) { }
    var m = await import("https://webr.r-wasm.org/v0.5.4/webr.mjs");
    var w = new m.WebR({ baseUrl: "https://webr.r-wasm.org/v0.5.4/", channelType: m.ChannelType.PostMessage, interactive: false });
    await w.init();
    return w;
  });
  var shelter = await new webR.Shelter();
  try {
    var res = await shelter.captureR(code, { withAutoprint: true, captureStreams: true, captureConditions: false });
    res.output.forEach(function (o) { if (o.type === "stdout") out(o.data + "\n"); else if (o.type === "stderr") err(o.data + "\n") });
  } catch (e) { err((e && e.message || e) + "\n") }
  finally { shelter.purge() }
}

/* ---------------- Clojure (Scittle / SCI) ---------------- */
async function runClojure(code) {
  await once("clj", async function () {
    status("Loading Clojure…");
    domShim();
    importScripts(CDN + "scittle@0.8.34/dist/scittle.js");
  });
  var cl = console.log, ce = console.error, cw = console.warn;
  console.log = function () { out([].map.call(arguments, String).join(" ") + "\n") };
  console.error = console.warn = function () { err([].map.call(arguments, String).join(" ") + "\n") };
  try { self.scittle.core.eval_string(code) }
  finally { console.log = cl; console.error = ce; console.warn = cw }
}

var RUNNERS = { php: runPHP, lua: runLua, perl: runPerl, scheme: runScheme, basic: runBasic, prolog: runProlog, wat: runWat, bf: runBF, r: runR, clojure: runClojure };
self.onmessage = async function (e) {
  var m = e.data || {};
  if (m.type === "preload") { try { if (m.lang === "php") await once("php", function () { return Promise.reject(0) }) } catch (x) { } return }
  if (m.type !== "run") return;
  RUN_ID = m.id; STDIN = String(m.stdin || "").split(/\r?\n/); if (STDIN.length === 1 && STDIN[0] === "") STDIN = [];
  var t0 = Date.now();
  try {
    var f = RUNNERS[m.lang]; if (!f) throw new Error("This language can't run here");
    await f(m.code, m.files || []);
    post({ type: "done", id: RUN_ID, code: 0, ms: Date.now() - t0 });
  } catch (x) {
    err((x && (x.message || x.toString()) || String(x)) + "\n"); if (x && x.stack) console.error(x.stack);
    post({ type: "done", id: RUN_ID, code: 1, ms: Date.now() - t0 });
  }
};
post({ type: "ready" });
