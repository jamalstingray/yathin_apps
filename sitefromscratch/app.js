/* Site from Scratch: a free code editor in the browser where you write websites and programs yourself.
   Made by Yathin Pedamallu (a 10-year-old developer) · Part of Yathin Looops · https://yathinlooops.pages.dev/sitefromscratch/
   Editor: CodeMirror 6 (vendor/cm6.js, MIT). Projects live in IndexedDB on this device. */
import * as CM from "./vendor/cm6.js";
import { LANGS, BY_ID, EXT, TEMPLATES, extOf, BINARY_EXT, starterFiles } from "./langs.js";
import { buildPage, buildBundle, pickEntry, resolvePath, mimeOf } from "./preview.js";
import * as runner from "./runner.js";
import { store, uid, diffLines, changedFiles } from "./store.js";
import { MODES, MODE, modeOf, isRobotMode, modeStarter, modeMain, GAME_TEMPLATES, ROBOT_API } from "./modes.js";
import { createRobotMode } from "./robot-mode.js";
import { createBoardMode } from "./board-mode.js";
import { createBotMode } from "./bot-mode.js";
import { createDataMode } from "./data-mode.js";

const { EditorState, Compartment } = CM.state, { EditorView, keymap } = CM.view;
const $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => [...(r || document).querySelectorAll(s)];
function el(tag, attrs, kids) {
  const e = document.createElement(tag);
  for (const k in attrs || {}) { const v = attrs[k]; if (v == null) continue; if (k === "text") e.textContent = v; else if (k === "html") e.innerHTML = v; else if (k.startsWith("on")) e[k] = v; else e.setAttribute(k, v) }
  for (const c of kids || []) if (c != null) e.append(c);
  return e;
}
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
// localStorage throws in some browsers (all cookies blocked, some private modes): reading it unguarded stopped the whole app
const LS = { get(k) { try { return localStorage.getItem(k) } catch (e) { return null } }, set(k, v) { try { localStorage.setItem(k, v) } catch (e) { } } };
function toast(t) { const x = $("#toast"); x.textContent = t; x.classList.add("on"); clearTimeout(toast.t); toast.t = setTimeout(() => x.classList.remove("on"), 2600) }
window.sfsToast = toast;
const logo = name => "logos/" + (name || "html5") + ".svg";
function fileIcon(p) { const e = EXT[extOf(p)]; if (e && e.icon) return logo(e.icon); if (BINARY_EXT.test(p) || /\.svg$/i.test(p)) return "logos/file-img.svg"; return "logos/file.svg" }
function ago(t) { const s = (Date.now() - t) / 1000; if (s < 60) return "just now"; if (s < 3600) return Math.floor(s / 60) + " min ago"; if (s < 86400) return Math.floor(s / 3600) + " h ago"; const d = Math.floor(s / 86400); return d < 30 ? d + " day" + (d > 1 ? "s" : "") + " ago" : new Date(t).toLocaleDateString() }
function slug(s) { return String(s || "my-site").toLowerCase().normalize("NFKD").replace(/[^\w\s-]/g, "").trim().replace(/[\s_]+/g, "-").replace(/-+/g, "-").slice(0, 60) || "my-site" }

/* ================= state ================= */
let P = null;                       // the open project
const states = new Map();           // path -> EditorState (keeps undo history per file)
let view = null, curPath = null, saveT = 0, liveT = 0, running = false, stopReq = false, lastError = "", outText = "", fullOut = [];   // fullOut: everything a run printed (the console only shows the newest lines)
const themeC = new Compartment(), langC = new Compartment();
const isDark = () => document.documentElement.dataset.theme === "dark";
const isWeb = () => BY_ID[P.lang] && BY_ID[P.lang].kind === "web";
const curMode = () => P ? modeOf(P) : "web", isRobo = () => P && isRobotMode(curMode());
// the modes you can pick now (more come as they are finished)
const READY = new Set(["web", "program", "robot", "bot", "game", "firmware", "data"]);

/* ================= editor ================= */
function cmLang(path) {
  const e = EXT[extOf(path)], k = e ? e.cm : "text", C = CM;
  try {
    switch (k) {
      case "html": return C.html({ autoCloseTags: true }); case "css": return C.css(); case "js": return C.javascript();
      case "jsx": return C.javascript({ jsx: true }); case "ts": return C.javascript({ typescript: true }); case "tsx": return C.javascript({ jsx: true, typescript: true });
      case "json": return C.json(); case "markdown": return C.markdown(); case "vue": return C.vue(); case "svelte": return C.svelte();
      case "scss": return C.sass(); case "sass": return C.sass({ indented: true }); case "less": return C.less(); case "python": return C.python();
      case "php": return C.php(); case "sql": return C.sql({ dialect: P && P.lang === "postgres" ? C.PostgreSQL : C.SQLite }); case "cpp": return C.cpp(); case "java": return C.java();
      case "go": return C.go(); case "xml": return C.xml(); case "wast": return C.wast(); case "text": return [];
      default: return C.legacy[k] ? C.legacy[k]() : [];
    }
  } catch (e) { return [] }
}
const lightTheme = EditorView.theme({ "&": { backgroundColor: "#fff" }, ".cm-gutters": { backgroundColor: "#f7f2fa", color: "#79747e", border: "none" }, ".cm-activeLine": { backgroundColor: "#f3edf733" }, ".cm-activeLineGutter": { backgroundColor: "#ece6f0" } });
function extensions(path) {
  return [CM.basicSetup, langC.of(cmLang(path)), themeC.of(isDark() ? CM.oneDark : lightTheme), EditorView.lineWrapping,
    CM.state.EditorState.tabSize.of(extOf(path) === "go" ? 4 : 2), CM.language.indentUnit.of(/^(py|go|java|c|cpp|php|pl)$/.test(extOf(path)) ? "    " : "  "),
    EditorState.languageData.of(() => [{ autocomplete: CM.autocomplete.completeAnyWord }]),
    keymap.of([{ key: "Mod-Enter", run: () => { run(); return true } }, { key: "Mod-s", run: () => { saveNow(true); return true } }, CM.commands.indentWithTab]),
    EditorView.updateListener.of(u => { if (u.docChanged && curPath) onEdit(u.state) })];
}
function stateFor(path) {
  if (!states.has(path)) states.set(path, EditorState.create({ doc: (P.files[path] && P.files[path].text) || "", extensions: extensions(path) }));
  return states.get(path);
}
function binaryView(path) {
  const f = P.files[path], isImg = /^data:image\//.test(f.data || "");
  const d = el("div", { class: "binview", style: "padding:24px;text-align:center;color:var(--md-on-surface-variant);font:14px var(--font)" });
  d.append(isImg ? el("img", { src: f.data, alt: path, style: "max-width:100%;max-height:60vh;border-radius:12px;background:repeating-conic-gradient(#ddd 0 25%,#fff 0 50%) 0 0/16px 16px" }) : el("div", { text: "📦", style: "font-size:48px" }),
    el("p", { text: path + " · " + Math.round((f.data.length * 3 / 4) / 1024) + " KB" }), el("p", { text: isImg ? 'Use it in your page: <img src="' + path + '">' : "This file can't be edited here, but your site can use it." }));
  return d;
}
function openFile(path) {
  if (!P.files[path]) return;
  if (!P.open.includes(path)) P.open.push(path);
  P.active = curPath = path;
  const host = $("#editor"); host.querySelector(".binview")?.remove();
  if (P.files[path].data) { if (view) view.dom.style.display = "none"; host.append(binaryView(path)) }
  else {
    if (!view) view = new EditorView({ parent: host, state: stateFor(path) });
    else { view.setState(stateFor(path)); view.dom.style.display = "" }
  }
  drawTabs(); drawTree(); scheduleSave();
  if (window.innerWidth <= 760) $("#ws").classList.remove("files-open");
}
function onEdit(st) {
  states.set(curPath, st);
  P.files[curPath] = { text: st.doc.toString() };
  scheduleSave();
  if (isWeb() && $("#liveChk").checked) { clearTimeout(liveT); liveT = setTimeout(() => refreshPreview(), 700) }
}
function setTheme(dark) {
  document.documentElement.dataset.theme = dark ? "dark" : ""; LS.set("sfs-theme", dark ? "dark" : "light");
  $('meta[name="theme-color"]').content = dark ? "#211f26" : "#f3edf7";
  for (const [p, s] of states) states.set(p, s.update({ effects: themeC.reconfigure(dark ? CM.oneDark : lightTheme) }).state);
  if (view && curPath && states.has(curPath)) view.setState(states.get(curPath));
}

/* ================= tabs + file tree ================= */
function drawTabs() {
  const t = $("#tabs"); t.innerHTML = "";
  t.append(el("button", { class: "tab files-btn", type: "button", title: "Files", "aria-label": "Show files", text: "📁", onclick: () => $("#ws").classList.toggle("files-open") }));
  P.open = P.open.filter(p => P.files[p]);
  for (const p of P.open) {
    const b = el("button", { class: "tab" + (p === curPath ? " on" : ""), type: "button", role: "tab", "aria-selected": p === curPath ? "true" : "false", title: p + (fileLang(p) ? " · " + fileLang(p) : ""), onclick: () => openFile(p) },
      [el("img", { src: fileIcon(p), alt: "" }), el("span", { text: p.split("/").pop() }), p === curPath && fileLang(p) ? el("span", { class: "tl", text: fileLang(p) }) : null, el("span", { class: "x", role: "button", title: "Close", "aria-label": "Close " + p, text: "×", onclick: e => { e.stopPropagation(); closeTab(p) } })]);
    t.append(b);
  }
  drawRunLabels();
}
// the language a file is written in, shown on its editor tab (main.py · Python)
const EXT_NAME = { html: "HTML", htm: "HTML", css: "CSS", js: "JavaScript", mjs: "JavaScript", jsx: "React JSX", tsx: "React TSX", ts: "TypeScript", json: "JSON", md: "Markdown", markdown: "Markdown", vue: "Vue", svelte: "Svelte", scss: "Sass", sass: "Sass", less: "Less", coffee: "CoffeeScript", h: "C", hpp: "C++", pm: "Perl", xml: "XML", svg: "SVG", yml: "YAML", yaml: "YAML", toml: "TOML", sh: "Shell" };
function fileLang(p) { const x = extOf(p), e = EXT[x]; if (!e) return ""; if (EXT_NAME[x]) return EXT_NAME[x]; return e.run && BY_ID[e.run] ? BY_ID[e.run].name : "" }
// Run button tooltips say what will run: "Run Python", "Run website"
function runLabel() {
  if (!P) return "Run"; const L = BY_ID[P.lang] || BY_ID.web;
  if (isRobo()) return robo && robo.connection() ? "Run on the robot" : "Run in the simulator";
  if (curMode() === "game") return "Play the game (update the preview)";
  if (curMode() === "data") return "Run every cell";
  if (curMode() === "firmware") return P.lang === "arduino" ? "Check + pretend-run the sketch" : board && board.board() && board.board().open ? "Run on the board" : "Check the code";
  if (L.kind === "web") { const e = curPath && EXT[extOf(curPath)]; if (e && e.run && !["javascript", "typescript"].includes(e.run) && BY_ID[e.run]) return "Run " + BY_ID[e.run].name; return (L.id === "web" ? "Run website" : "Run " + L.name) + " (update the preview)" }
  return "Run " + L.name;
}
function drawRunLabels() { const t = runLabel(); $("#runBtn").title = t + " (Ctrl+Enter)"; $("#runBtn").setAttribute("aria-label", t); const f = $("#runFab"); if (f.classList.contains("go")) { f.title = t; f.setAttribute("aria-label", t) } }
function closeTab(p) { P.open = P.open.filter(x => x !== p); if (curPath === p) { const n = P.open[P.open.length - 1] || Object.keys(P.files)[0]; if (n) openFile(n); else { curPath = null; drawTabs() } } else drawTabs(); scheduleSave() }
const collapsed = new Set();
function drawTree() {
  const ul = $("#tree"); ul.innerHTML = "";
  const paths = Object.keys(P.files).sort((a, b) => { const da = a.split("/").length, db = b.split("/").length; const fa = a.split("/").slice(0, -1).join("/"), fb = b.split("/").slice(0, -1).join("/"); return fa === fb ? a.localeCompare(b) : fa.localeCompare(fb) || da - db });
  const folders = new Set(); (P.folders || []).forEach(f => folders.add(f));
  paths.forEach(p => { const parts = p.split("/"); for (let i = 1; i < parts.length; i++) folders.add(parts.slice(0, i).join("/")) });
  const items = [...folders].map(f => ({ f, path: f })).concat(paths.map(p => ({ path: p })));
  items.sort((a, b) => { const A = a.path.split("/"), B = b.path.split("/"); for (let i = 0; i < Math.min(A.length, B.length); i++) { if (A[i] !== B[i]) { const aDir = i < A.length - 1 || a.f, bDir = i < B.length - 1 || b.f; if (aDir !== bDir) return aDir ? -1 : 1; return A[i].localeCompare(B[i]) } } return A.length - B.length });
  const L = BY_ID[P.lang], mainP = mainFile();
  for (const it of items) {
    const parts = it.path.split("/"), d = parts.length - 1;
    if (parts.slice(0, -1).some((_, i) => collapsed.has(parts.slice(0, i + 1).join("/")))) continue;
    const name = parts[parts.length - 1];
    if (it.f) {
      const li = el("li", { role: "treeitem", "aria-expanded": collapsed.has(it.path) ? "false" : "true", style: "--d:" + d, tabindex: "0", title: it.path },
        [el("span", { text: collapsed.has(it.path) ? "▸" : "▾", style: "width:16px;text-align:center" }), el("span", { class: "nm", text: name }),
          el("span", { class: "acts" }, [el("button", { type: "button", title: "New file here", "aria-label": "New file in " + it.path, text: "+", onclick: e => { e.stopPropagation(); newFile(it.path + "/") } }), el("button", { type: "button", title: "Rename folder", "aria-label": "Rename " + it.path, text: "✎", onclick: e => { e.stopPropagation(); renamePath(it.path, true) } }), el("button", { type: "button", title: "Delete folder", "aria-label": "Delete " + it.path, text: "🗑", onclick: e => { e.stopPropagation(); deletePath(it.path, true) } })])]);
      li.onclick = () => { collapsed.has(it.path) ? collapsed.delete(it.path) : collapsed.add(it.path); drawTree(); ul.querySelector(`li[title="${CSS.escape(it.path)}"]`)?.focus() };
      // folders took focus but no keys: Enter/Space open or close them, like a click
      li.onkeydown = e => { if (e.target !== li) return; if (e.key === "Enter" || e.key === " ") { e.preventDefault(); li.onclick() } if (e.key === "F2") renamePath(it.path, true); if (e.key === "Delete") deletePath(it.path, true) };
      ul.append(li); continue;
    }
    const li = el("li", { role: "treeitem", class: it.path === curPath ? "cur" : "", style: "--d:" + d, tabindex: "0", title: it.path },
      [el("img", { src: fileIcon(it.path), alt: "" }), el("span", { class: "nm", text: name }), L.kind === "run" && it.path === mainP ? el("span", { class: "main", title: "▶ Run runs this file", text: "main" }) : null,
        el("span", { class: "acts" }, [el("button", { type: "button", title: "Rename", "aria-label": "Rename " + it.path, text: "✎", onclick: e => { e.stopPropagation(); renamePath(it.path) } }), el("button", { type: "button", title: "Delete", "aria-label": "Delete " + it.path, text: "🗑", onclick: e => { e.stopPropagation(); deletePath(it.path) } })])]);
    li.onclick = () => openFile(it.path);
    li.onkeydown = e => { if (e.target !== li) return; if (e.key === "Enter") openFile(it.path); if (e.key === "Delete") deletePath(it.path); if (e.key === "F2") renamePath(it.path) };
    ul.append(li);
  }
  // page picker for the preview
  const pages = Object.keys(P.files).filter(p => /\.(html?|md|markdown)$/i.test(p)), sel = $("#pageSel");
  sel.hidden = pages.length < 2; sel.innerHTML = "";
  pages.forEach(p => sel.append(el("option", { value: p, text: p })));
  sel.value = P.page && P.files[P.page] ? P.page : pickEntry(new Map(pages.map(p => [p, 1]))) || "";
}
function validName(n) { return n && !/(^|\/)\.\.?(\/|$)|[\\:*?"<>|]|^\/|\/$|\/\//.test(n) && n.length < 200 }
async function newFile(prefix = "") {
  const L = BY_ID[P.lang], guess = L.kind === "run" ? "helper." + (L.main.split(".").pop()) : "page.html";
  const n = await ask("New file", "File name (the ending, like .html, .css, .js or .py, picks the language):", prefix + guess);
  if (n == null) return;
  const name = n.trim().replace(/^\/+/, "");
  if (!validName(name)) return toast("That name won't work. Try something like about.html");
  if (P.files[name]) return toast("There's already a file called " + name);
  P.files[name] = { text: starterFor(name) }; openFile(name); toast("Made " + name);
}
function starterFor(name) {
  const e = extOf(name);
  if (e === "html") return '<!doctype html>\n<html lang="en">\n<head>\n  <meta charset="utf-8">\n  <meta name="viewport" content="width=device-width, initial-scale=1">\n  <title>' + name.replace(/\.html$/, "") + '</title>\n  <link rel="stylesheet" href="style.css">\n</head>\n<body>\n  <h1>' + name.replace(/\.html$/, "") + '</h1>\n  <p><a href="index.html">Back home</a></p>\n</body>\n</html>\n';
  const L = LANGS.find(l => l.kind === "run" && extOf(l.main) === e);
  return L && e !== "pl" && e !== "sql" ? "" : "";
}
async function newFolder() {
  const n = await ask("New folder", "Folder name:", "images"); if (n == null) return;
  const name = n.trim().replace(/^\/+|\/+$/g, ""); if (!validName(name)) return toast("That name won't work.");
  P.folders = [...new Set([...(P.folders || []), name])]; scheduleSave(); drawTree();
}
async function renamePath(path, folder) {
  const n = await ask(folder ? "Rename folder" : "Rename file", "New name:", path); if (n == null) return;
  const to = n.trim().replace(/^\/+|\/+$/g, ""); if (!validName(to) || to === path) return;
  const moves = folder ? Object.keys(P.files).filter(p => p.startsWith(path + "/")).map(p => [p, to + p.slice(path.length)]) : [[path, to]];
  if (moves.some(([, b]) => P.files[b])) return toast("A file with that name is already there.");
  for (const [a, b] of moves) {
    P.files[b] = P.files[a]; delete P.files[a];
    if (states.has(a)) { states.delete(a) }
    P.open = P.open.map(x => x === a ? b : x); if (curPath === a) curPath = b; if (P.main === a) P.main = b; if (P.page === a) P.page = b;
  }
  if (folder) P.folders = (P.folders || []).map(f => f === path ? to : f.startsWith(path + "/") ? to + f.slice(path.length) : f);
  if (curPath && P.files[curPath]) openFile(curPath); else { drawTabs(); drawTree() }
  scheduleSave(); refreshPreviewSoon();
}
async function deletePath(path, folder) {
  const list = folder ? Object.keys(P.files).filter(p => p.startsWith(path + "/")) : [path];
  if (!(await confirmBox(folder ? "Delete folder?" : "Delete file?", folder ? "Delete “" + path + "” and the " + list.length + " file(s) in it? (Saved versions keep a copy.)" : "Delete “" + path + "”? (Saved versions keep a copy.)", "Delete"))) return;
  list.forEach(p => { delete P.files[p]; states.delete(p) });
  if (folder) P.folders = (P.folders || []).filter(f => f !== path && !f.startsWith(path + "/"));
  P.open = P.open.filter(p => P.files[p]);
  if (!P.files[curPath]) { curPath = null; const n = P.open[0] || Object.keys(P.files)[0]; if (n) openFile(n); else { if (view) view.dom.style.display = "none"; drawTabs(); drawTree() } } else { drawTabs(); drawTree() }
  scheduleSave(); refreshPreviewSoon();
}
async function uploadFiles(list) {
  let n = 0;
  for (const f of list) {
    const name = (curFolder() + f.name).replace(/^\/+/, "");
    if (BINARY_EXT.test(f.name) || (f.type && !/^text\/|json|xml|javascript|svg/.test(f.type))) P.files[name] = { data: await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(f) }) };
    else P.files[name] = { text: await f.text() };
    states.delete(name); n++;
  }
  // a file that replaced the one in the editor: show the new text, or the next keystroke saved the old text over it
  if (curPath && list.some(f => (curFolder() + f.name).replace(/^\/+/, "") === curPath)) openFile(curPath);
  drawTree(); scheduleSave(); refreshPreviewSoon(); toast("Added " + n + " file" + (n === 1 ? "" : "s"));
}
function curFolder() { return curPath && curPath.includes("/") ? curPath.slice(0, curPath.lastIndexOf("/") + 1) : "" }

/* ================= saving ================= */
function scheduleSave() { $("#saved").textContent = "Saving…"; clearTimeout(saveT); saveT = setTimeout(saveNow, 500) }
async function saveNow(tell) {
  clearTimeout(saveT); if (!P) return;
  try { await store.put(P); $("#saved").textContent = "Saved ✓"; localStorage.setItem("sfs-last", P.id); if (tell === true) toast("Saved on this device ✓ (it saves by itself too)") }
  catch (e) { $("#saved").textContent = "Not saved!"; toast("Couldn't save: " + (e.message || e)) }
}
addEventListener("beforeunload", () => { if (P) store.put(P) });
document.addEventListener("visibilitychange", () => { if (document.hidden && P) saveNow() });

/* ================= open / create projects ================= */
function newProject(lang, template, name, mode, extra) {
  const files = {}, ms = mode ? modeStarter(mode, lang, { template }) : null, st = ms || starterFiles(lang, template);
  for (const k in st) files[k] = { text: st[k] };
  const L = BY_ID[lang], main = (ms && modeMain(mode, lang)) || L.main;
  const dflt = { data: "My data notebook", firmware: lang === "micropython" ? "My MicroPython board" : "My Arduino sketch", robot: "My robot code", bot: "My homemade bot", game: GAME_TEMPLATES[template] ? GAME_TEMPLATES[template].name : "My game" }[mode];
  return Object.assign({ id: uid(), name: name || dflt || (L.kind === "web" ? (TEMPLATES[template] ? TEMPLATES[template].name : L.name) : L.name + " program"), lang, template, mode: mode || modeOf({ lang }), files, folders: [], open: [main in files ? main : Object.keys(files)[0]].concat(Object.keys(files).filter(f => f !== main).slice(0, 2)), active: main in files ? main : Object.keys(files)[0], main: main in files ? main : Object.keys(files)[0], created: Date.now(), updated: Date.now() },
    isRobotMode(mode) ? { robot: "sim", conn: "sim" } : {}, extra || {});
}
async function openProject(p) {
  if (P && P.id !== p.id) await saveNow();
  P = p; states.clear(); curPath = null; lastError = "";
  P.open = (P.open || []).filter(x => P.files[x]); if (!P.open.length && Object.keys(P.files)[0]) P.open = [Object.keys(P.files)[0]];
  $("#projName").value = P.name; $("#projLogo").src = logo(BY_ID[P.lang]?.logo); drawLangPill();
  const web = isWeb(), rb = isRobo(), dm = curMode() === "data"; $("#ws").classList.toggle("prog", !web && !rb && !dm); data.mount(); $("#ws").classList.toggle("robo", rb); $("#ws").dataset.mode = curMode();
  $("#bnav [data-v=preview]").hidden = !web && !rb && !dm;
  $("#bnav [data-v=preview]").innerHTML = dm ? '<span class="i">📊</span>Results' : rb ? '<span class="i">🤖</span>Robot' : curMode() === "game" ? '<span class="i">🎮</span>Game' : '<span class="i">👀</span>Preview';
  if (!web && !rb && !dm && $("#ws").dataset.view === "preview") setView("console");
  drawModebar(); robo.onProject(); board.onProject();
  $("#stdinBox").hidden = web || !$("#inBtn").classList.contains("on"); $("#inBtn").hidden = web;
  clearConsole(); hideSites();
  openFile(P.files[P.active] ? P.active : P.open[0]);
  LS.set("sfs-last", P.id); await saveNow();
  if (web) refreshPreview(); else if (rb) info("🤖 Pick your robot and how it connects, press Connect, then ▶ Run " + mainFile() + ". No robot? It runs in the simulator.");
  else if (dm) info("📊 Press ▶ Run to run every cell of " + mainFile() + ". Each answer shows as a table on the right.");
  else if (curMode() === "firmware") { info(P.lang === "arduino" ? "🔌 Press ▶ Run to check " + mainFile() + " with a real C++ compiler and see it run on a pretend board." : "🔌 Press ▶ Run to check " + mainFile() + ". Connect a Pico or ESP32 with MicroPython to run it for real."); runner.preload(BY_ID[P.lang === "arduino" ? "cpp" : "python"]) }
  else { info("Press ▶ Run (or Ctrl+Enter) to run " + mainFile() + ". Output shows up here."); runner.preload(BY_ID[P.lang]) }
  document.title = P.name + " · Site from Scratch";
}
function mainFile() {
  const L = BY_ID[P.lang];
  if ((isRobo() || curMode() === "data") && P.files[P.main]) return P.main;   // robot code, never the firmware in firmware/
  if (L.kind === "fw") return P.files[P.main] ? P.main : Object.keys(P.files).find(p => extOf(p) === extOf(L.main)) || Object.keys(P.files)[0];
  if (L.kind === "run") {
    const e = curPath && EXT[extOf(curPath)];
    if (e && e.run && (e.run === L.id || BY_ID[e.run] && extOf(BY_ID[e.run].main) === extOf(curPath)) && !(L.id === "prolog" && extOf(curPath) === "pl")) return curPath;
    return P.files[P.main] ? P.main : Object.keys(P.files).find(p => extOf(p) === extOf(L.main)) || Object.keys(P.files)[0];
  }
  return null;
}

/* ================= console ================= */
const out = () => $("#out");
function line(cls, text) {
  const o = out(); o.querySelector(".empty")?.remove();
  const atEnd = o.scrollTop + o.clientHeight >= o.scrollHeight - 30;
  if (cls === "out" || cls === "err" || cls === "warn") {
    // program output flows like a terminal: inline spans, the text's own newlines break the lines
    const last = o.lastElementChild;
    if (last && last.tagName === "SPAN" && last.dataset.s === cls) last.textContent += text;
    else { const sp = el("span", { class: "s " + cls, text }); sp.dataset.s = cls; o.append(sp) }
  } else {
    const last = o.lastElementChild;
    if (last && last.tagName === "SPAN" && !/\n$/.test(last.textContent)) last.textContent += "\n";
    o.append(el("div", { class: "l " + cls, text: text.replace(/\n$/, "") }));
  }
  if (o.childElementCount > 4000) { while (o.childElementCount > 3000) o.firstElementChild.remove(); if (!o.querySelector(".trim")) o.prepend(el("div", { class: "l info trim", text: "… older lines are hidden here to keep things fast. ⬇ in the Console bar saves everything." })); else o.prepend(o.querySelector(".trim")) }
  if (atEnd) o.scrollTop = o.scrollHeight;
  if (cls === "err") lastError = (lastError + text).slice(-3000);
  outText = (outText + text + (/\n$/.test(text) ? "" : "\n")).slice(-6000);
  fullOut.push(text + (cls === "out" || cls === "err" || cls === "warn" || /\n$/.test(text) ? "" : "\n"));
}
const info = t => line("info", t), okLine = t => line("ok", t);
function clearConsole() { fullOut = []; out().innerHTML = ""; out().append(el("div", { class: "empty", text: "Nothing here yet. console.log, print and errors show up here." })); lastError = ""; outText = ""; $("#cStatus").textContent = "" }
function addAskAI() { if (!lastError) return; out().append(el("button", { class: "ask", type: "button", text: "🔧 Ask AI to help with this error", onclick: () => { window.sfsAI.open(); window.sfsAI.run("fix") } })); out().scrollTop = out().scrollHeight }
addEventListener("message", e => {
  const d = e.data; if (!d || !d.sfs || e.source !== $("#preview").contentWindow) return;
  if (d.sfs === "log") { const cls = d.level === "error" ? "err" : d.level === "warn" ? "warn" : "out"; line(cls, d.text + "\n"); if (cls === "err") { clearTimeout(addAskAI.t); addAskAI.t = setTimeout(addAskAI, 400) } }
  else if (d.sfs === "nav") { const p = resolvePath(P.page || pickEntry(fileMap()) || "index.html", d.href); if (p && P.files[p]) { P.page = p; $("#pageSel").value = p; refreshPreview() } else toast("There's no page called " + d.href + " yet") }
});

/* ================= preview ================= */
function fileMap() { return new Map(Object.entries(P.files).map(([p, f]) => [p, Object.assign({ path: p }, f)])) }
function refreshPreviewSoon() { if (P && isWeb()) { clearTimeout(liveT); liveT = setTimeout(refreshPreview, 300) } }
let pvSeq = 0;
async function refreshPreview(clear = true) {
  if (!P || !isWeb()) return;
  const seq = ++pvSeq;
  try {
    const r = await buildPage(fileMap(), { page: P.page, preview: true });
    if (seq !== pvSeq) return;
    if (clear) { clearConsole() }
    r.errors.forEach(e => line("err", e + "\n"));
    if (r.errors.length) addAskAI();
    $("#preview").srcdoc = r.html;
  } catch (e) { if (seq === pvSeq) { line("err", "Couldn't build the preview: " + (e.message || e) + "\n"); addAskAI() } }
}

/* ================= run ================= */
async function run() {
  if (!P) return;
  await saveNow();
  const L = BY_ID[P.lang];
  if (isRobo()) return runRobot();
  if (curMode() === "data") { await saveNow(); if (window.innerWidth <= 760) setView("preview"); clearConsole(); running = true; $("#stopBtn").hidden = false; try { await data.run(P.files[mainFile()].text || "") } finally { running = false; $("#stopBtn").hidden = true } return }
  if (curMode() === "firmware") { await saveNow(); if (window.innerWidth <= 760) setView("console"); clearConsole(); return board.run() }
  if (L.kind === "web") {
    const e = curPath && EXT[extOf(curPath)];
    if (e && e.run && !["javascript", "typescript"].includes(e.run)) return runProgram(BY_ID[e.run], curPath);   // a .py file inside a website project still runs
    if (window.innerWidth <= 760) setView("preview");
    await refreshPreview(); toast("▶ Preview updated");
    return;
  }
  return runProgram(L, mainFile());
}
async function runProgram(L, main) {
  if (running) return;
  if (window.innerWidth <= 760) setView("console");
  running = true; stopReq = false; $("#runBtn").disabled = true; $("#stopBtn").hidden = false;
  clearConsole(); info("▶ Running " + main + " (" + L.name + ")…");
  if (!$("#stdin").value.trim() && /\binput\s*\(|\bgets\b|scanf|cin\s*>>|Scanner\s*\(|bufio|io\.read|readline|<STDIN>|\bINPUT\b|read-line|\bread\(/.test((P.files[main] || {}).text || "")) info("Tip: your program asks for input. Type the answers in ⌨️ Input (one per line) before you press ▶ Run.");
  const files = Object.entries(P.files).filter(([, f]) => !f.data).map(([name, f]) => ({ name, content: f.text || "" }));
  const t0 = performance.now();
  try {
    const r = await runner.run(L, { files, main, stdin: $("#stdin").value, onOutput: (s, t) => { if (!stopReq) line(s === "stderr" ? "err" : "out", t) }, onStatus: t => { $("#cStatus").textContent = t } });
    const ms = Math.round(performance.now() - t0);
    if (r.stopped || stopReq) info("■ Stopped. You can press ▶ Run again.");
    else if (r.exitCode === 0) okLine("✓ Finished in " + (ms < 1000 ? ms + " ms" : (ms / 1000).toFixed(1) + " s"));
    else { line("err", "✗ It stopped with an error (exit code " + r.exitCode + ").\n"); addAskAI() }
  } catch (e) { line("err", (e.message || e) + "\n"); addAskAI() }
  finally { running = false; $("#runBtn").disabled = false; $("#stopBtn").hidden = true; $("#cStatus").textContent = "" }
}
async function runRobot() {
  const main = mainFile(); if (!main || !P.files[main]) return toast("Open your robot code first");
  if (window.innerWidth <= 760) setView("preview");
  clearConsole(); running = true; $("#runBtn").disabled = true; $("#stopBtn").hidden = false;
  try { await robo.run(P.files[main].text || "", P.lang === "javascript" ? "javascript" : "python") }
  finally { running = false; $("#runBtn").disabled = false; $("#stopBtn").hidden = true; drawRunLabels() }
}
function stopRun() { if (isRobo()) { robo.stop(); return } if (curMode() === "firmware") { board.stop(); return } if (curMode() === "data") { data.stop(); return } stopReq = true; const L = BY_ID[P.lang].kind === "run" ? BY_ID[P.lang] : BY_ID[EXT[extOf(curPath)]?.run]; if (L) runner.stop(L) }

/* ================= dialogs ================= */
function dialog(html, opts = {}) {
  const ov = el("div", { class: "ov", role: "dialog", "aria-modal": "true" }), d = el("div", { class: "dlg" + (opts.wide ? " wide" : ""), html: '<div class="sheet-handle" aria-hidden="true"></div>' + html });
  ov.append(d); document.body.append(ov);
  const close = () => { ov.remove(); document.removeEventListener("keydown", k); opts.onClose && opts.onClose() };
  const k = e => { if (e.key === "Escape") close() };
  document.addEventListener("keydown", k);
  ov.addEventListener("mousedown", e => { if (e.target === ov) close() });
  d.querySelectorAll("[data-x]").forEach(b => b.onclick = close);
  setTimeout(() => (d.querySelector("[autofocus]") || d.querySelector("input,textarea,button")).focus(), 30);
  return { d, close };
}
function ask(title, label, value) {
  return new Promise(res => {
    let done = false;
    const { d, close } = dialog(`<h2>${esc(title)}</h2><p>${esc(label)}</p><input type="text" autofocus value="${esc(value || "")}" spellcheck="false"><div class="row"><button class="btn text" data-x type="button">Cancel</button><button class="btn" data-ok type="button">OK</button></div>`, { onClose: () => { if (!done) res(null) } });
    const i = d.querySelector("input"); i.select();
    const ok = () => { done = true; res(i.value); close() };
    d.querySelector("[data-ok]").onclick = ok; i.onkeydown = e => { if (e.key === "Enter") ok() };
  });
}
function confirmBox(title, text, okText = "OK") {
  return new Promise(res => {
    let done = false;
    const { d, close } = dialog(`<h2>${esc(title)}</h2><p>${esc(text)}</p><div class="row"><button class="btn text" data-x type="button">Cancel</button><button class="btn danger" data-ok type="button">${esc(okText)}</button></div>`, { onClose: () => { if (!done) res(false) } });
    d.querySelector("[data-ok]").onclick = () => { done = true; res(true); close() };
  });
}

/* ================= My Sites ================= */
async function showSites() {
  let s = $("#sites");
  if (!s) { s = el("div", { id: "sites", role: "dialog", "aria-label": "My Sites" }); document.body.append(s) }
  const list = await store.list();
  s.innerHTML = `<div class="top"><img src="icon.svg" alt="" width="32" height="32" style="border-radius:9px"><h1>My Sites</h1><span class="sp"></span>${P ? '<button class="btn text" type="button" id="sClose"><span class="hide-s">Back to my </span>code</button>' : ""}<button class="btn" type="button" id="sNew">+ New</button></div>
  <div class="body"><p style="color:var(--md-on-surface-variant);margin:0 0 12px">Everything you make is saved in this browser on this device. Save versions like commits, publish a link, or put it on GitHub.</p><div class="sgrid" id="sgrid"></div></div>
  <div class="foot">Site from Scratch · made by Yathin Pedamallu, a 10-year-old developer · Part of <a href="/">Yathin Looops</a></div>`;
  const g = $("#sgrid", s);
  g.append(el("button", { class: "scard new", type: "button", onclick: () => newDialog() }, [el("span", { text: "+" }), el("b", { text: "New project" })]));
  for (const p of list) {
    const L = BY_ID[p.lang] || BY_ID.web, n = Object.keys(p.files || {}).length;
    const c = el("div", { class: "scard" }, [
      el("div", { class: "hd" }, [el("img", { src: logo(L.logo), alt: "" }), el("div", { style: "min-width:0" }, [el("b", { text: p.name }), el("small", { text: (["web", "program"].includes(modeOf(p)) ? "" : MODE[modeOf(p)].icon + " " + MODE[modeOf(p)].short + " · ") + L.name + " · " + n + " file" + (n === 1 ? "" : "s") + " · edited " + ago(p.updated) })])]),
      p.pub && p.pub.url ? el("div", { class: "pub" }, [document.createTextNode("🌐 "), el("a", { href: p.pub.url, target: "_blank", rel: "noopener", text: p.pub.url.replace(/^https?:\/\//, "") })]) : null,
      el("div", { class: "acts" }, [
        el("button", { class: "btn", type: "button", text: "Open", onclick: () => openProject(p) }),
        el("button", { class: "btn text", type: "button", text: "Rename", onclick: async () => { const n = await ask("Rename", "New name:", p.name); if (n && n.trim()) { p.name = n.trim().slice(0, 60); await store.put(p); if (P && P.id === p.id) { P.name = p.name; $("#projName").value = p.name } showSites() } } }),
        el("button", { class: "btn text", type: "button", text: "Duplicate", onclick: async () => { const c2 = JSON.parse(JSON.stringify(p)); c2.id = uid(); c2.name = p.name + " (copy)"; c2.created = Date.now(); delete c2.pub; await store.put(c2); toast("Made a copy"); showSites() } }),
        el("button", { class: "btn text", type: "button", text: "History", onclick: () => historyDialog(p) }),
        el("button", { class: "btn text", type: "button", text: "Delete", style: "color:var(--md-error)", onclick: async () => { if (await confirmBox("Delete “" + p.name + "”?", "This deletes the project and its saved versions from this device. A published link keeps working until you unpublish it.", "Delete forever")) { await store.remove(p.id); if (P && P.id === p.id) { P = null; try { localStorage.removeItem("sfs-last") } catch (e) { } } toast("Deleted"); showSites() } } })])]);
    g.append(c);
  }
  $("#sNew", s).onclick = () => newDialog();
  const sc = $("#sClose", s); if (sc) sc.onclick = hideSites;
  s.hidden = false;
}
function hideSites() { const s = $("#sites"); if (s) s.hidden = true; if (window.__railSync) window.__railSync("code") }

/* ================= New project: pick the mode first, then the language / template / robot ================= */
function newDialog(startMode) {
  let mode = READY.has(startMode) ? startMode : "web", lang = "web", tpl = "blank", game = "platformer", robot = "sim";
  const langCard = l => `<button class="lcard${l.id === lang ? " on" : ""}" type="button" role="radio" aria-checked="${l.id === lang}" data-l="${l.id}" title="${esc(l.sub)}"><img src="${logo(l.logo)}" alt=""><b>${esc(l.name)}</b></button>`;
  const { d, close } = dialog(`<h2>New project</h2><p>What do you want to make?</p>
    <div class="mgrid" role="radiogroup" aria-label="Mode">${MODES.filter(m => READY.has(m.id)).map(m => `<button class="mcard rp" type="button" role="radio" data-m="${m.id}"><span class="mi">${m.icon}</span><span><b>${esc(m.name)}</b><small>${esc(m.sub)}</small></span></button>`).join("")}</div>
    <div id="npBody"></div>
    <h3>Name</h3><input type="text" id="npName" placeholder="My cool project" maxlength="60">
    <div class="row"><button class="btn text" data-x type="button">Cancel</button><button class="btn" id="npGo" type="button">Create</button></div>`, { wide: true });
  const body = $("#npBody", d);
  const draw = () => {
    d.querySelectorAll("[data-m]").forEach(x => { const on = x.dataset.m === mode; x.classList.toggle("on", on); x.setAttribute("aria-checked", on) });
    const ok = MODE[mode].langs(); if (!ok.includes(lang)) lang = MODE[mode].lang;
    if (mode === "web") body.innerHTML = `<h3>🌐 Language</h3><div class="lgrid">${LANGS.filter(l => l.kind === "web").map(langCard).join("")}</div>
      <div id="tplBox"><h3>Start with</h3><div class="tgrid">${Object.entries(TEMPLATES).map(([k, t]) => `<button class="lcard${k === tpl ? " on" : ""}" type="button" data-t="${k}"><span><b>${esc(t.name)}</b><small>${esc(t.desc)}</small></span></button>`).join("")}</div></div>`;
    else if (mode === "program") body.innerHTML = `<h3>🖥️ Language</h3><div class="lgrid">${LANGS.filter(l => l.kind === "run").map(langCard).join("")}</div><p class="lsub">${esc(BY_ID[lang].name + ": " + BY_ID[lang].sub)}</p>`;
    else if (mode === "robot" || mode === "bot") body.innerHTML = `<h3>Write it in</h3><div class="lgrid">${["python", "javascript"].map(id => langCard(BY_ID[id])).join("")}</div>` +
      (mode === "robot" && window.robotStudio && robotStudio.getProfile ? `<h3>🤖 Robot</h3><div class="rgrid">${["sim", "quarky", "yathin_uno", "yathin_esp32", "pi", "microbit", "pico"].map(id => { const p = robotStudio.getProfile(id); return `<button class="rcard${id === robot ? " on" : ""}" type="button" data-r="${id}"><span class="ri">${p.icon}</span><span class="rt"><b>${esc(p.name)}</b><br><small>${esc(p.sub)}</small></span></button>` }).join("")}</div>` : "");
    else if (mode === "firmware") body.innerHTML = `<h3>🔌 Write it in</h3><div class="lgrid">${["arduino", "micropython"].map(id => langCard(BY_ID[id])).join("")}</div><p class="lsub">${lang === "arduino" ? "Arduino C++ for Uno, Nano or ESP32: checked here, uploaded with the Arduino IDE." : "MicroPython for a Raspberry Pi Pico or ESP32: run and save it on the board over USB."}</p>`;
    else if (mode === "game") body.innerHTML = `<h3>🎮 Start with</h3><div class="tgrid">${Object.entries(GAME_TEMPLATES).map(([k, g]) => `<button class="lcard${k === game ? " on" : ""}" type="button" data-g="${k}"><span><b>${g.icon} ${esc(g.name)}</b><small>${esc(g.desc)}</small></span></button>`).join("")}</div>`;
    else body.innerHTML = "";
    body.querySelectorAll("[data-l]").forEach(b => b.onclick = () => { lang = b.dataset.l; draw() });
    body.querySelectorAll("[data-t]").forEach(b => b.onclick = () => { tpl = b.dataset.t; draw() });
    body.querySelectorAll("[data-g]").forEach(b => b.onclick = () => { game = b.dataset.g; draw() });
    body.querySelectorAll("[data-r]").forEach(b => b.onclick = () => { robot = b.dataset.r; draw() });
  };
  d.querySelectorAll("[data-m]").forEach(b => b.onclick = () => { mode = b.dataset.m; draw() });
  draw();
  $("#npGo", d).onclick = async () => {
    const nm = $("#npName", d).value.trim().slice(0, 60);
    const p = mode === "game" ? newProject("web", game, nm, "game") : newProject(lang, mode === "web" ? tpl : "blank", nm, mode, mode === "robot" ? { robot, conn: robot === "sim" ? "sim" : (robotStudio.getProfile(robot).conn || ["sim"])[0] } : null);
    await store.put(p); close(); await openProject(p); toast("✨ New " + MODE[mode].name + " project: " + p.name);
  };
  $("#npName", d).onkeydown = e => { if (e.key === "Enter") $("#npGo", d).click() };
}

/* ================= mode bar: Website · Program · Robot · Game … one tap ================= */
function drawModebar() {
  const bar = $("#modebar"); if (!bar) return; const m = curMode();
  if (!bar.childElementCount) {
    bar.append(el("span", { class: "mlbl", text: "Mode:" }));
    for (const x of MODES.filter(x => READY.has(x.id))) bar.append(el("button", { type: "button", role: "tab", class: "mseg rp", "data-m": x.id, title: x.name + ": " + x.sub, onclick: () => switchMode(x.id) }, [el("span", { class: "mi", text: x.icon }), el("span", { class: "mn", text: x.short })]));
    for (const x of MODES.filter(x => !READY.has(x.id))) bar.append(el("button", { type: "button", class: "mseg soon", disabled: "", "aria-disabled": "true", title: x.name + ": coming next" }, [el("span", { class: "mi", text: x.icon }), el("span", { class: "mn", text: x.short }), el("span", { class: "sn", text: "Coming next" })]));
  }
  bar.querySelectorAll("[data-m]").forEach(b => { const on = b.dataset.m === m; b.classList.toggle("on", on); b.setAttribute("aria-selected", on) });
  const on = bar.querySelector(".mseg.on"); if (on && bar.scrollWidth > bar.clientWidth) on.scrollIntoView({ block: "nearest", inline: "nearest" });
}
// switching mode opens your newest project in that mode, or starts one (the project you were on stays in My Sites)
async function switchMode(m) {
  if (!P || curMode() === m) return;
  await saveNow();
  const list = await store.list(), p = list.find(x => modeOf(x) === m);
  if (p) { await openProject(p); toast(MODE[m].icon + " " + MODE[m].name + " mode: opened “" + p.name + "”. Make another with ✚ New.") }
  else { const n = m === "game" ? newProject("web", "platformer", "", "game") : newProject(MODE[m].lang, "blank", "", m); await store.put(n); await openProject(n); toast(MODE[m].icon + " " + MODE[m].name + " mode: a new project to start with. Your other work is safe in My Sites.") }
}

/* ================= language pill + picker: change language in one tap ================= */
function drawLangPill() {
  const L = BY_ID[P.lang] || BY_ID.web;
  for (const b of $$(".langpill")) { b.innerHTML = ""; b.append(el("span", { class: "lbl", text: "Language:" }), el("img", { src: logo(L.logo), alt: "" }), el("span", { class: "ln", text: L.name }), el("span", { class: "car", "aria-hidden": "true", text: "▾" })); b.title = "Language: " + L.name + " (click to change)"; b.setAttribute("aria-label", "Language: " + L.name + ". Change language") }
  drawRunLabels(); langHint();
}
// first visit only: the language button pulses once with a small "Change language here" hint; gone after a tap
function langHint() {
  let seen = false; try { seen = localStorage.getItem("sfs-langhint") === "1" } catch (e) { }
  if (seen || langHint.on) return; langHint.on = true;
  const pill = () => $$(".langpill").find(b => b.offsetParent);
  const tip = el("div", { class: "lhint", role: "status" }, [el("span", { text: "👆 Change language here" }), el("button", { type: "button", class: "lhx", "aria-label": "Got it", text: "Got it" })]);
  document.body.append(tip);
  const place = () => { const b = pill(); if (!b) { tip.hidden = true; return } tip.hidden = false; const r = b.getBoundingClientRect(); tip.style.top = (r.bottom + 10) + "px"; tip.style.left = Math.max(8, Math.min(window.innerWidth - tip.offsetWidth - 8, r.left + r.width / 2 - tip.offsetWidth / 2)) + "px"; tip.style.setProperty("--ax", (r.left + r.width / 2 - parseFloat(tip.style.left)) + "px") };
  $$(".langpill").forEach(b => b.classList.add("pulse"));
  const done = () => { try { localStorage.setItem("sfs-langhint", "1") } catch (e) { } $$(".langpill").forEach(b => b.classList.remove("pulse")); tip.remove(); window.removeEventListener("resize", place); clearTimeout(langHint.t) };
  langHint.done = done; langHint.place = place;
  tip.querySelector(".lhx").onclick = done;
  window.addEventListener("resize", place); requestAnimationFrame(place); setTimeout(place, 400);
  langHint.t = setTimeout(done, 15000);
}
// the file that holds a language's own code (what the AI rewrites when you convert)
function codeFileOf(lang) {
  const L = BY_ID[lang]; if (L.kind === "run") return L.main;
  const ks = Object.keys(starterFiles(lang, "blank"));
  return ks.find(k => /\.(jsx|tsx|svelte|ts|md|scss|sass|less|coffee)$/.test(k)) || (lang === "vue" ? "main.js" : null) || (lang === "web" ? "index.html" : L.main);
}
function langDialog() {
  const cur = P.lang, md = curMode();
  if (md !== "web" && md !== "program") return modeLangDialog(md);
  const card = l => `<button class="lcard${l.id === cur ? " on" : ""}" type="button" data-l="${l.id}" data-q="${esc((l.name + " " + l.sub + " " + l.id + " " + l.main).toLowerCase())}" aria-pressed="${l.id === cur}" title="${esc(l.sub)}"><img src="${logo(l.logo)}" alt=""><span><b>${esc(l.name)}</b><small>${esc(l.sub)}</small></span></button>`;
  const { d, close } = dialog(`<h2>Choose a language</h2><p>Now: <b>${esc(BY_ID[cur].name)}</b>. Pick any of the ${LANGS.filter(l => l.kind !== "fw").length} languages.</p>
    <input type="text" id="lgQ" placeholder="🔎 Search: Python, C++, React…" autocomplete="off" spellcheck="false" autofocus>
    <div id="lgWeb"><h3>🌐 Websites (live preview)</h3><div class="lgrid lpick">${LANGS.filter(l => l.kind === "web").map(card).join("")}</div></div>
    <div id="lgRun"><h3>🖥️ Programs (console)</h3><div class="lgrid lpick">${LANGS.filter(l => l.kind === "run").map(card).join("")}</div></div>
    <p id="lgNone" hidden>No language called that. Try another name.</p>
    <div class="row"><button class="btn text" data-x type="button">Close</button></div>`, { wide: true });
  const q = $("#lgQ", d);
  q.oninput = () => {
    const t = q.value.trim().toLowerCase().replace(/\+\+/g, "pp").replace(/#/g, "sharp"), norm = s => s.replace(/\+\+/g, "pp");
    let any = false;
    for (const g of ["#lgWeb", "#lgRun"]) { let n = 0; $$("[data-l]", $(g, d)).forEach(b => { const ok = !t || norm(b.dataset.q).includes(t); b.hidden = !ok; if (ok) n++ }); $(g, d).hidden = !n; if (n) any = true }
    $("#lgNone", d).hidden = any;
  };
  q.onkeydown = e => { if (e.key === "Enter") { const b = d.querySelector("[data-l]:not([hidden])"); if (b) b.click() } };
  d.querySelectorAll("[data-l]").forEach(b => b.onclick = () => { const l = b.dataset.l; close(); if (l === cur) toast("You're already writing " + BY_ID[l].name); else switchDialog(l) });
}
// Robot / Game modes only take a few languages: switching keeps the project and adds the starter for the new language
function modeLangDialog(md) {
  const ids = MODE[md].langs();
  const { d, close } = dialog(`<h2>Choose a language</h2><p>${esc(MODE[md].icon + " " + MODE[md].name)} mode works with ${ids.map(i => esc(BY_ID[i].name)).join(" or ")}. Now: <b>${esc(BY_ID[P.lang].name)}</b>.</p>
    <div class="lgrid lpick">${ids.map(i => { const l = BY_ID[i]; return `<button class="lcard${i === P.lang ? " on" : ""}" type="button" data-l="${i}" aria-pressed="${i === P.lang}"><img src="${logo(l.logo)}" alt=""><span><b>${esc(l.name)}</b><small>${esc(l.sub)}</small></span></button>` }).join("")}</div>
    <p style="font-size:13px">Want another language? Pick 🌐 Website or 🖥️ Program in the Mode bar.</p><div class="row"><button class="btn text" data-x type="button">Close</button></div>`);
  d.querySelectorAll("[data-l]").forEach(b => b.onclick = async () => {
    const l = b.dataset.l; close(); if (l === P.lang) return;
    const st = modeStarter(md, l, { template: P.template }) || {}, main = modeMain(md, l);
    for (const k in st) if (!P.files[k]) P.files[k] = { text: st[k] };
    P.lang = l; P.main = main; P.active = main; if (!P.open.includes(main)) P.open.unshift(main);
    await store.put(P); await openProject(P); toast("Now writing " + BY_ID[l].name + " (" + main + ")");
  });
}
function switchDialog(lang) {
  const L = BY_ID[lang], from = BY_ID[P.lang];
  const srcPath = from.kind === "run" ? mainFile() : (P.files[codeFileOf(P.lang)] ? codeFileOf(P.lang) : P.files["index.html"] ? "index.html" : curPath);
  const srcCode = srcPath && P.files[srcPath] && P.files[srcPath].text || "";
  const starter = from.kind === "run" ? (from.code || "").trim() : Object.values(starterFiles(P.lang, P.template || "blank")).map(x => x.trim());
  const hasOwnCode = srcCode.trim() && (Array.isArray(starter) ? !starter.includes(srcCode.trim()) : srcCode.trim() !== starter);
  const { d, close } = dialog(`<h2>Switch to <img src="${logo(L.logo)}" alt="" style="width:26px;height:26px;vertical-align:-5px;border-radius:6px;background:var(--logo-bg);padding:2px"> ${esc(L.name)}?</h2>
    <p>“${esc(P.name)}” is written in <b>${esc(from.name)}</b>. What would you like to do?</p>
    <div class="swopts">
      <button class="lcard swopt" type="button" id="swNew"><span class="swi">✨</span><span><b>Start a new ${esc(L.name)} project</b><small>A fresh ${esc(L.name)} starter. “${esc(P.name)}” stays safe in My Sites.</small></span></button>
      <button class="lcard swopt" type="button" id="swConv"><span class="swi">🔄</span><span><b>Convert this project to ${esc(L.name)}</b><small>Keeps your files and adds ${esc(codeFileOf(lang))}. Your code now is saved as a version first, so nothing is lost.</small></span></button>
    </div>
    ${hasOwnCode ? `<label class="swai"><input type="checkbox" id="swAI" checked> ✨ Ask AI to rewrite my ${esc(srcPath)} code in ${esc(L.name)}</label>` : ""}
    <div class="row"><button class="btn text" data-x type="button">Cancel</button></div>`);
  $("#swNew", d).onclick = async () => { close(); const p = newProject(lang, "blank", "", L.kind === "web" ? "web" : "program"); await store.put(p); await openProject(p); toast("✨ New " + L.name + " project") };
  $("#swConv", d).onclick = async () => { const ai = !!($("#swAI", d) && $("#swAI", d).checked); close(); await convertProject(lang, ai ? { path: srcPath, code: srcCode, lang: from.name } : null) };
}
async function convertProject(lang, ai) {
  const L = BY_ID[lang], fromName = BY_ID[P.lang].name;
  await saveNow(); await store.addVersion(P.id, "Before switching from " + fromName + " to " + L.name, P.files);
  const st = starterFiles(lang, "blank"), target = codeFileOf(lang);
  for (const k in st) { P.files[k] = { text: st[k] }; states.delete(k) }   // the new language's starter files (same-named files are in the version above)
  P.lang = lang; P.template = "blank"; P.mode = L.kind === "web" ? "web" : "program"; P.main = L.main in P.files ? L.main : target;
  P.open = [target].concat((P.open || []).filter(x => x !== target && P.files[x])).slice(0, 4); P.active = target;
  await store.put(P); await openProject(P); openFile(target);
  toast("🔄 Now writing " + L.name + ". Your old code is saved in 🕘 Versions.");
  if (ai && window.sfsAI) { window.sfsAI.open(); window.sfsAI.run("convert", { from: ai.lang, fromPath: ai.path, code: ai.code, to: L.name, toPath: target }) }
}

/* ================= versions (like commits) ================= */
async function saveVersionDialog() {
  const { d, close } = dialog(`<h2>💾 Save a version</h2><p>A version is a snapshot of all your files, like a commit on GitHub. You can look at it or go back to it later.</p><input type="text" id="vMsg" autofocus maxlength="200" placeholder="What did you change? Like: added a contact page"><div class="row"><button class="btn text" data-x type="button">Cancel</button><button class="btn" id="vGo" type="button">Save version</button></div>`);
  const go = async () => { await saveNow(); await store.addVersion(P.id, $("#vMsg", d).value.trim() || "Saved a version", P.files); close(); toast("💾 Version saved") };
  $("#vGo", d).onclick = go; $("#vMsg", d).onkeydown = e => { if (e.key === "Enter") go() };
}
function diffHTML(oldF, newF) {
  const ch = changedFiles(oldF, newF);
  if (!ch.length) return '<div class="ctx">No differences.</div>';
  let h = "";
  for (const c of ch) {
    h += `<div class="f">${c.kind === "added" ? "+ " : c.kind === "deleted" ? "－ " : "✎ "}${esc(c.path)} (${c.kind})</div>`;
    const a = oldF[c.path], b = newF[c.path];
    if ((a && a.data) || (b && b.data)) { h += '<div class="ctx">(picture or other file)</div>'; continue }
    const lines = diffLines(a ? a.text : "", b ? b.text : ""); let skipped = 0;
    lines.forEach((l, i) => {
      const near = lines.slice(Math.max(0, i - 2), i + 3).some(x => x.t !== " ");
      if (l.t === " " && !near) { skipped++; return }
      if (skipped) { h += `<div class="ctx">… ${skipped} same line${skipped > 1 ? "s" : ""}</div>`; skipped = 0 }
      h += `<div class="${l.t === "+" ? "a" : l.t === "-" ? "d" : "ctx"}">${l.t === " " ? "  " : l.t + " "}${esc(l.s)}</div>`;
    });
    if (skipped) h += `<div class="ctx">… ${skipped} same line${skipped > 1 ? "s" : ""}</div>`;
  }
  return h;
}
async function historyDialog(proj) {
  proj = proj || P; if (proj === P) await saveNow();
  const vs = await store.versions(proj.id);
  const { d, close } = dialog(`<h2>🕘 Versions of “${esc(proj.name)}”</h2><p>Newest first. Compare a version with your code now, or go back to it (your current code is saved as a version first, so nothing is lost).</p>
    ${vs.length ? '<ul class="vlist" id="vl"></ul>' : "<p><b>No versions yet.</b> Press 💾 Save version to make the first one.</p>"}<div id="vdiff"></div>
    <div class="row">${proj === P ? '<button class="btn tonal" id="vNew" type="button">💾 Save a version now</button>' : ""}<button class="btn" data-x type="button">Close</button></div>`, { wide: true });
  const vl = $("#vl", d);
  vs.forEach((v, i) => {
    const prev = vs[i + 1], ch = changedFiles(prev ? prev.files : {}, v.files);
    vl.append(el("li", {}, [el("div", { class: "m" }, [el("b", { text: v.msg }), el("small", { text: new Date(v.ts).toLocaleString() + " · " + (prev ? ch.length + " file" + (ch.length === 1 ? "" : "s") + " changed" : Object.keys(v.files).length + " files") })]),
      el("button", { class: "btn text", type: "button", text: "Compare with now", onclick: () => { $("#vdiff", d).innerHTML = `<h3>Changes from “${esc(v.msg)}” to now</h3><div class="diff">${diffHTML(v.files, proj.files)}</div>`; $("#vdiff", d).scrollIntoView({ block: "nearest" }) } }),
      prev ? el("button", { class: "btn text", type: "button", text: "What changed", onclick: () => { $("#vdiff", d).innerHTML = `<h3>What “${esc(v.msg)}” changed</h3><div class="diff">${diffHTML(prev.files, v.files)}</div>` } }) : null,
      el("button", { class: "btn tonal", type: "button", text: "Restore", onclick: async () => {
        if (!(await confirmBox("Go back to this version?", "Your files will become “" + v.msg + "”. Your current code is saved as a version first.", "Restore"))) return;
        await store.addVersion(proj.id, "Before restoring “" + v.msg + "”", proj.files);
        proj.files = JSON.parse(JSON.stringify(v.files)); proj.open = (proj.open || []).filter(x => proj.files[x]); await store.put(proj);
        close(); if (P && P.id === proj.id) { states.clear(); P.files = proj.files; await openProject(proj) } toast("↩ Restored “" + v.msg + "”");
      } })]));
  });
  const vn = $("#vNew", d); if (vn) vn.onclick = () => { close(); saveVersionDialog() };
}

/* ================= zip in / out ================= */
function b64ToU8(dataUrl) { const b = atob(dataUrl.split(",")[1] || ""), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u }
function u8ToDataURL(u, path) { let s = ""; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return "data:" + mimeOf(path) + ";base64," + btoa(s) }
function zipProject(extra = {}) {
  const z = {};
  for (const [p, f] of Object.entries(P.files)) z[p] = f.data ? b64ToU8(f.data) : CM.strToU8(f.text || "");
  for (const k in extra) z[k] = CM.strToU8(extra[k]);
  return new Blob([CM.zipSync(z, { level: 6 })], { type: "application/zip" });
}
function download(blob, name) { const a = el("a", { href: URL.createObjectURL(blob), download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000) }
async function importZip(file) {
  try {
    const all = CM.unzipSync(new Uint8Array(await file.arrayBuffer()));
    let names = Object.keys(all).filter(n => !n.endsWith("/") && !/(^|\/)(__MACOSX|\.git|node_modules)\//.test(n) && !/(^|\/)\.DS_Store$/.test(n));
    if (!names.length) return toast("That zip is empty.");
    const top = names[0].split("/")[0] + "/"; if (names.every(n => n.startsWith(top))) names = names.map(n => [n, n.slice(top.length)]); else names = names.map(n => [n, n]);
    const files = {}; let total = 0;
    for (const [src, dst] of names) {
      const u = all[src]; total += u.length; if (!dst) continue;
      if (BINARY_EXT.test(dst)) { files[dst] = { data: u8ToDataURL(u, dst) }; continue }
      try { files[dst] = { text: new TextDecoder("utf-8", { fatal: true }).decode(u) } } catch (e) { files[dst] = { data: u8ToDataURL(u, dst) } }
    }
    const keys = Object.keys(files), ext = keys.map(extOf);
    let lang = keys.some(k => /\.html?$/i.test(k)) ? "web" : null;
    if (!lang) { const counts = {}; for (const e of ext) { const r = EXT[e] && EXT[e].run; if (r) counts[r] = (counts[r] || 0) + 1 } lang = Object.keys(counts).sort((a, b) => counts[b] - counts[a])[0] || (keys.some(k => /\.md$/i.test(k)) ? "markdown" : "web") }
    const L = BY_ID[lang];
    const main = keys.find(k => k === L.main) || keys.find(k => extOf(k) === extOf(L.main)) || keys[0];
    const p = { id: uid(), name: file.name.replace(/\.zip$/i, "").slice(0, 60), lang, files, folders: [], open: [main], active: main, main, created: Date.now(), updated: Date.now() };
    await store.put(p); await openProject(p); toast("📥 Imported " + keys.length + " files");
  } catch (e) { toast("Couldn't open that zip: " + (e.message || e)) }
}
async function downloadOneFile() {
  if (!isWeb()) { download(new Blob([P.files[mainFile()]?.text || ""], { type: "text/plain" }), mainFile().split("/").pop()); return }
  try { const html = await buildBundle(fileMap(), { page: P.page }); download(new Blob([html], { type: "text/html" }), slug(P.name) + ".html"); toast("📄 Downloaded your website as one file") }
  catch (e) { toast("Couldn't make the file: " + (e.message || e)) }
}

/* ================= Publish: every site gets a Site from Scratch link, /sitefromscratch/s/<id> =================
   The bundled HTML is kept in the Yathin AI site store (the same store Maker 2.0 uses, under this device's own Site from Scratch id);
   site/index.html (reached by the /sitefromscratch/s/* rewrite in the root _redirects) fetches it and shows it with a small
   "Made with Site from Scratch" badge. Links made before this (Yathin AI /s/ links) keep working. */
const PUBERR = { too_big: "This website is bigger than the shared publishing server takes (2.5 MB). Your code is fine: use 📄 Download website or 🐙 Save to GitHub to share it, or use smaller pictures.", limit: "The shared publishing server keeps 25 websites per person. Unpublish one to make room, or share this one with 🐙 Save to GitHub.", limit_day: "That's a lot of new websites today. Try again tomorrow (Update still works).", slow: "Slow down a little: try again in a minute.", empty: "There's nothing to publish yet." };
const SITE_ORIGIN = /\.pages\.dev$/.test(location.hostname) ? location.origin : "https://yathinlooops.pages.dev";
const siteLink = id => SITE_ORIGIN + "/sitefromscratch/s/" + id;
const isOldLink = u => /workers\.dev\/s\//.test(u || "");
function pubDev() { let d = LS.get("sfs-dev"); if (!/^[a-z0-9]{32}$/.test(d || "")) { d = Array.from(crypto.getRandomValues(new Uint8Array(32)), x => "abcdefghijklmnopqrstuvwxyz0123456789"[x % 36]).join(""); LS.set("sfs-dev", d) } return d }
const BRAIN = () => (window.YAI && YAI.BRAIN) || "https://yathin-ai.yathinlooops.workers.dev";
async function pubCall(x) {
  try { const r = await fetch(BRAIN(), { method: "POST", headers: { "Content-Type": "text/plain" }, body: JSON.stringify(Object.assign({ v: 2, mode: "site", dev: pubDev() }, x)) }); return [r.status, await r.json().catch(() => ({}))] }
  catch (e) { return [0, {}] }
}
// a link from before (Yathin AI guest publishing) can still be taken down from here
async function oldUnpublish(id) {
  const signed = !!(window.YAI && YAI.user()), gk = LS.get("yai-pubgk");
  try { const r = await fetch(BRAIN(), { method: "POST", headers: { "Content-Type": "text/plain" }, body: JSON.stringify(Object.assign({ mode: "site", act: "unpublish", id }, signed ? { auth: YAI.sess() } : { gk })) }); return r.ok } catch (e) { return false }
}
async function publishDialog(msg) {
  await saveNow();
  if (!isWeb()) { const { d } = dialog(`<h2>🌐 Publish</h2><p>Publishing makes a website link, so it's for website projects. For programs, use 📦 Download .zip or 🐙 Save to GitHub to share your code.</p><div class="row"><button class="btn" data-x type="button">OK</button></div>`); return }
  if (window.YAI && YAI.kid && YAI.kid()) { dialog(`<h2>🌐 Publish</h2><p>Publishing websites is turned off for kid accounts. Ask a grown-up, or share your site with 📄 Download website or 🐙 Save to GitHub.</p><div class="row"><button class="btn" data-x type="button">OK</button></div>`); return }
  const pub = P.pub && P.pub.url ? P.pub : null, old = pub && isOldLink(pub.url);
  const { d, close } = dialog(`<h2>🌐 ${pub ? "Your website is live" : "Publish your website"}</h2>
    ${pub ? `<input type="text" id="pubUrl" readonly value="${esc(pub.url)}"><div class="row" style="justify-content:flex-start"><button class="btn" id="pubCopy" type="button">Copy link</button><a class="btn tonal" href="${esc(pub.url)}" target="_blank" rel="noopener">Open</a><button class="btn tonal" id="pubUp" type="button">Update</button><button class="btn text" id="pubDel" type="button" style="color:var(--md-error)">Unpublish</button></div>
      <p style="font-size:13px">${old ? "This is an older link. Press <b>Update</b> to get a new <b>Site from Scratch</b> link with your newest code (the old link keeps working)." : "Changed your code? Press <b>Update</b> to put the new version on the same link."}</p>`
      : `<p class="publim">ℹ️ Your code in Site from Scratch has <b>no limits</b>. Only publishing uses a shared server with its own limits: <b>2.5 MB per website</b> and <b>25 published websites</b>. Bigger site? Use <a href="#" data-act2="onefile">📄 Download website</a> or <a href="#" data-act2="github">🐙 Save to GitHub</a> (free, no size limit for a normal site).</p><p>Your site gets its own <b>Site from Scratch</b> link that anyone can open, like <code>${esc(SITE_ORIGIN.replace(/^https:\/\//, ""))}/sitefromscratch/s/…</code>. All your pages, styles, scripts and pictures are packed into it, and a small “Made with Site from Scratch” badge sits in the corner.</p><p style="font-size:13px">Publish only things that are OK for everyone to see: no real names, addresses, phone numbers or passwords. By publishing you agree to the <a href="/yathinai/terms.html#published" target="_blank" rel="noopener">Terms</a>.</p>`}
    <div class="msg" id="pubMsg">${esc(msg || "")}</div>
    <div class="row"><button class="btn text" data-x type="button">Close</button>${pub ? "" : '<button class="btn" id="pubGo" type="button">Publish</button>'}</div>`);
  d.querySelectorAll("[data-act2]").forEach(a => a.onclick = e => { e.preventDefault(); close(); a.dataset.act2 === "github" ? githubDialog() : downloadOneFile() });
  const say = (t, bad) => { const m = $("#pubMsg", d); m.textContent = t; m.className = "msg" + (bad ? " bad" : "") };
  const busy = b => d.querySelectorAll("button").forEach(x => x.disabled = b);
  const go = async id => {
    say(id ? "Updating…" : "Packing your files and publishing…"); busy(true);
    let html; try { html = await buildBundle(fileMap(), { page: P.page }) } catch (e) { say("Couldn't pack the site: " + (e.message || e), true); busy(false); return }
    if (!html.trim()) { say(PUBERR.empty, true); busy(false); return }
    if (html.length > 2.4e6) { say(PUBERR.too_big, true); busy(false); return }
    const [st, j] = await pubCall({ op: "publish", id: id || "", html, name: P.name, vis: "public", kind: "code" });
    if (st === 200 && j.ok && j.id) {
      const was = P.pub; P.pub = { id: j.id, url: siteLink(j.id), at: Date.now() };
      if (was && isOldLink(was.url)) P.pub.old = was;   // remembered so Unpublish can take the old link down too
      else if (was && was.old) P.pub.old = was.old;
      await saveNow(); close(); publishDialog(id ? "Updated! Same link, newest code." : (was && isOldLink(was.url) ? "Published on your new Site from Scratch link!" : "Published! Copy the link and share it.")); return;
    }
    if (id && (j.error === "not_found" || j.error === "not_yours")) { delete P.pub; await saveNow(); say("That link was taken down. Press Publish to make a new one.", true); close(); publishDialog("That link isn't there anymore. Press Publish to make a new one."); return }
    say(PUBERR[j.error] || (st === 0 ? "Couldn't reach the publishing server. Are you online?" : "Couldn't publish right now. Please try again in a minute."), true); busy(false);
  };
  const on = (id, f) => { const e = $("#" + id, d); if (e) e.onclick = f };
  on("pubGo", () => go()); on("pubUp", () => go(old ? "" : pub.id));
  on("pubCopy", () => navigator.clipboard.writeText(pub.url).then(() => say("Link copied ✓"), () => { $("#pubUrl", d).select(); say("Press Ctrl+C to copy.") }));
  on("pubDel", async () => {
    if (!(await confirmBox("Unpublish?", "The link will stop working for everyone. Your code stays here.", "Unpublish"))) return;
    say("Unpublishing…"); busy(true);
    let ok = true;
    if (old) ok = await oldUnpublish(pub.id);
    else { const [st, j] = await pubCall({ op: "delete", id: pub.id }); ok = (st === 200 && j.ok) || j.error === "not_found"; if (ok && pub.old) await oldUnpublish(pub.old.id) }
    if (ok) { delete P.pub; await saveNow(); close(); publishDialog("Unpublished. The link doesn't work anymore.") } else { say("Couldn't unpublish right now. Please try again.", true); busy(false) }
  });
}

/* ================= Save to GitHub ================= */
function githubDialog() {
  const name = slug(P.name), web = isWeb();
  const { d } = dialog(`<h2>🐙 Save to GitHub</h2><p>GitHub keeps your code online for free, and <b>GitHub Pages</b> can run your website at a link like <code>your-name.github.io/${esc(name)}</code>. You need a free GitHub account (ask a grown-up: GitHub accounts are for ages 13+).</p>
    <h3>Repository name</h3><input type="text" id="ghName" value="${esc(name)}" spellcheck="false">
    <ol>
      <li><b>Download</b> your project: <button class="btn tonal" id="ghZip" type="button" style="height:32px">📦 Download ${esc(name)}.zip</button> then unzip it.</li>
      <li><b>Make the repository</b>: <button class="btn tonal" id="ghNew" type="button" style="height:32px">Open GitHub ↗</button> (the name is filled in). Keep it <b>Public</b> and press <b>Create repository</b>.</li>
      <li>On the new page, click <b>uploading an existing file</b>, drag in all the files from the unzipped folder (not the folder itself), then press <b>Commit changes</b>.</li>
      ${web ? `<li><b>Turn on GitHub Pages</b>: in the repository go to <b>Settings → Pages</b>, under “Branch” pick <b>main</b> and <b>/ (root)</b>, then <b>Save</b>.</li>
      <li>Wait a minute and your site runs at <code>https://YOUR-USERNAME.github.io/<span id="ghN2">${esc(name)}</span>/</code> (the link also shows on the Pages screen).</li>` : `<li>Your code is on GitHub! Others can read it and download it.</li>`}
    </ol>
    ${web && !P.files["index.html"] ? '<p>⚠️ GitHub Pages opens <code>index.html</code> first: rename your main page to index.html (the zip also includes a ready-made one-file <code>site.html</code>).</p>' : ""}
    <p style="font-size:13px">Each time you change your code, upload the changed files again (GitHub saves every upload as a commit, like 💾 versions here).</p>
    <div class="row"><button class="btn" data-x type="button">Done</button></div>`);
  const nm = () => slug($("#ghName", d).value);
  $("#ghName", d).oninput = () => { const n = $("#ghN2", d); if (n) n.textContent = nm() };
  $("#ghZip", d).onclick = async () => {
    const extra = { "README.md": "# " + P.name + "\n\nMade from scratch with [Site from Scratch](https://yathinlooops.pages.dev/sitefromscratch/) (" + BY_ID[P.lang].name + ").\n" + (web ? "\nTurn on **Settings → Pages → Branch: main / (root)** to run this website on GitHub Pages.\n" : "") };
    if (web) { try { extra["site.html"] = await buildBundle(fileMap(), { page: P.page }) } catch (e) { } if (!P.files[".nojekyll"]) extra[".nojekyll"] = "" }
    if (P.files["README.md"]) delete extra["README.md"];
    download(zipProject(extra), nm() + ".zip"); toast("📦 Downloaded " + nm() + ".zip");
  };
  $("#ghNew", d).onclick = () => window.open("https://github.com/new?name=" + encodeURIComponent(nm()) + "&description=" + encodeURIComponent((P.name + " (made with Site from Scratch)").slice(0, 300)) + "&visibility=public", "_blank", "noopener");
}

/* ================= Robot mode (robot-mode.js) ================= */
const board = createBoardMode({ $, el, esc, toast, line, status: t => { $("#cStatus").textContent = t }, askAI: addAskAI, project: () => P, save: () => scheduleSave(), download, slug, runner, BY_ID,
  setRunning: on => { running = on; $("#runBtn").disabled = on && P.lang === "arduino"; $("#stopBtn").hidden = !on; drawRunLabels() }, stopRunner: () => runner.stop(BY_ID.cpp) });
const robo = createRobotMode({ botProfile: () => bot.profile(), drawBuilder: () => bot.draw(), $, el, esc, toast, line, status: t => { $("#cStatus").textContent = t }, askAI: addAskAI, project: () => P, save: () => scheduleSave(), dialog, download, switchMode: m => switchMode(m) });

const data = createDataMode({ $, esc, line, askAI: addAskAI });
const bot = createBotMode({ $, esc, toast, project: () => P, save: () => scheduleSave(), download, robo, board, redrawRobot: () => robo.draw(), forgetState: p => states.delete(p), openFile: p => openFile(p) });

/* ================= AI hooks (ai-helper.js reads these) ================= */
window.sfsApp = {
  aiContext() {
    const ext = EXT[extOf(curPath)] || {}, L = BY_ID[P.lang];
    const langName = ext.run ? BY_ID[ext.run].name : ({ html: "HTML", css: "CSS", js: "JavaScript", jsx: "React JSX", tsx: "React TSX", ts: "TypeScript", scss: "SCSS", sass: "Sass", less: "Less", markdown: "Markdown", vue: "Vue", svelte: "Svelte", coffeescript: "CoffeeScript", json: "JSON" }[ext.cm] || L.name);
    // the other text files of the project (short), so code the AI writes fits with them
    let budget = 9000; const others = [];
    for (const [p, f] of Object.entries(P.files)) { if (p === curPath || f.data || budget <= 0) continue; const t = String(f.text || "").slice(0, Math.min(3000, budget)); budget -= t.length; others.push({ path: p, text: t }) }
    const md = curMode(), rp = isRobo() && robo.profile(), cn = isRobo() && robo.connection();
    const modeInfo = "Mode: " + MODE[md].name + "." + (rp ? " Robot: " + rp.name + " with parts: " + (rp.parts || []).join(", ") + ". Connected: " + (cn ? cn.label : robo.conn() === "sim" ? "simulator" : "not yet (runs in the simulator)") + "." : "");
    const fwRules = md === "firmware" ? (P.lang === "arduino" ? "This is ARDUINO mode: the kid writes an Arduino C++ sketch (.ino) with setup() and loop() for an " + (P.board === "esp32" ? "ESP32" : "Arduino Uno/Nano") + ". Use only the Arduino API (pinMode, digitalWrite, delay, Serial…) and common libraries (Servo, Adafruit_NeoPixel, Wire)." : "This is MICROPYTHON mode: the code runs on a Raspberry Pi Pico or ESP32 with MicroPython. Use machine (Pin, PWM, ADC), time, and MicroPython-only modules; no desktop Python libraries.") : "";
    const modeRules = fwRules || (isRobo() ? "This is ROBOT mode: the kid's " + L.name + " code drives a real robot (or the simulator) through a ready-made `robot` object. Only use this API: " + ROBOT_API + " Only use parts the robot has (" + ((rp && rp.parts) || []).join(", ") + "). Keep it safe: short moves, and stop near obstacles."
      : md === "data" ? "This is the DATA NOTEBOOK mode: SQLite SQL in notebook.sql, split into cells by lines like  -- %% Cell name . Cells run top to bottom in one database; each SELECT shows as a table. Write SQLite SQL only." : md === "game" ? "This is GAME mode: a canvas game in index.html + game.js, played in the preview with the keyboard and on-screen touch buttons (the keys object holds which keys are down). Keep the game loop with requestAnimationFrame." : "");
    return { mode: md, modeName: MODE[md].name, modeInfo, modeRules, lang: P.lang, projectLang: L.name, projectKind: isRobo() ? "robot" : L.kind, langName: langName + (L.kind === "web" ? " (part of a " + L.name + " website project)" : ""), plainLang: langName, file: curPath, cm: ext.cm || "", code: curPath && P.files[curPath] && P.files[curPath].text || "", files: Object.keys(P.files), others, error: lastError.trim(), output: outText };
  },
  applyCode(path, code) {
    if (!path || !P.files[path] || P.files[path].data) return false;
    if (curPath !== path) openFile(path);
    view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: code } });
    return true;
  },
  // put code where the cursor is (or replace what's selected), on its own lines
  insertCode(path, code) {
    if (!path || !P.files[path] || P.files[path].data) return false;
    if (curPath !== path) openFile(path);
    const s = view.state, sel = s.selection.main, doc = s.doc;
    let text = String(code).replace(/\n+$/, "");
    const before = sel.from > 0 && doc.sliceString(sel.from - 1, sel.from) !== "\n", after = sel.to < doc.length && doc.sliceString(sel.to, sel.to + 1) !== "\n";
    text = (before ? "\n" : "") + text + (after || sel.to >= doc.length ? "\n" : "");
    view.dispatch({ changes: { from: sel.from, to: sel.to, insert: text }, selection: { anchor: sel.from + text.length }, scrollIntoView: true });
    return true;
  },
  undo(path) { if (path && path !== curPath && P.files[path]) openFile(path); if (view) CM.commands.undo(view) },
  diffHTML(a, b) { return diffLines(a, b).filter((l, i, arr) => l.t !== " " || arr.slice(Math.max(0, i - 1), i + 2).some(x => x.t !== " ")).map(l => `<span class="${l.t === "+" ? "d-add" : l.t === "-" ? "d-del" : ""}">${l.t === " " ? "  " : l.t + " "}${esc(l.s)}</span>`).join("\n") },
  project: () => P, robo, switchMode, run, openProject, newProject, refreshPreview, store, langDialog: () => langDialog()
};

/* ================= layout: phone tabs, splitters, menus ================= */
function setView(v) { $("#ws").dataset.view = v; $$("#bnav button").forEach(b => b.classList.toggle("on", b.dataset.v === v)); if (v === "code" && view) setTimeout(() => view.requestMeasure(), 0); if (langHint.place && document.querySelector(".lhint")) setTimeout(langHint.place, 0) }
$$("#bnav button").forEach(b => b.onclick = () => setView(b.dataset.v));
function dragger(handle, onMove) {
  handle.addEventListener("pointerdown", e => {
    e.preventDefault(); handle.classList.add("drag"); handle.setPointerCapture(e.pointerId);
    const pv = $("#preview"); pv.style.pointerEvents = "none";
    const mv = ev => onMove(ev), up = () => { handle.classList.remove("drag"); pv.style.pointerEvents = ""; handle.removeEventListener("pointermove", mv); handle.removeEventListener("pointerup", up) };
    handle.addEventListener("pointermove", mv); handle.addEventListener("pointerup", up);
  });
}
dragger($("#split"), e => { const r = $("#ws").getBoundingClientRect(); const w = Math.max(260, Math.min(r.width - 420, r.right - e.clientX)); $("#ws").style.setProperty("--sidew", w + "px"); LS.set("sfs-sidew", w) });
dragger($("#vsplit"), e => { const r = $("#side").getBoundingClientRect(); const f = Math.max(.2, Math.min(5, (e.clientY - r.top) / Math.max(40, r.bottom - e.clientY))); $("#side").style.setProperty("--pvflex", f) });
{ const w = +LS.get("sfs-sidew"); if (w) $("#ws").style.setProperty("--sidew", w + "px") }
const menu = $("#shareMenu");
$("#shareBtn").onclick = e => { e.stopPropagation(); const on = !menu.classList.contains("on"); menu.classList.toggle("on", on); document.body.classList.toggle("menu-open", on); $("#shareBtn").setAttribute("aria-expanded", on) };
document.addEventListener("click", e => { if (!menu.contains(e.target)) { menu.classList.remove("on"); document.body.classList.remove("menu-open"); $("#shareBtn").setAttribute("aria-expanded", "false") } });
menu.addEventListener("click", e => {
  const b = e.target.closest("[data-act]"); if (!b) return; menu.classList.remove("on"); document.body.classList.remove("menu-open");
  ({ publish: () => publishDialog(), github: githubDialog, zip: () => { download(zipProject(), slug(P.name) + ".zip"); toast("📦 Downloaded " + slug(P.name) + ".zip") }, onefile: downloadOneFile, import: () => $("#zipIn").click(), version: saveVersionDialog, history: () => historyDialog(), theme: () => setTheme(!isDark()) })[b.dataset.act]();
});

/* ================= buttons ================= */
$("#runBtn").onclick = run; $("#stopBtn").onclick = stopRun;
$("#runFab").onclick = () => running ? stopRun() : run();
new MutationObserver(() => { const st = !$("#stopBtn").hidden, f = $("#runFab"); f.classList.toggle("st", st); f.classList.toggle("go", !st); f.innerHTML = st ? '<span class="i" aria-hidden="true">■</span><span>Stop</span>' : '<span class="i" aria-hidden="true">▶</span><span>Run</span>'; f.setAttribute("aria-label", st ? "Stop" : runLabel()); f.title = st ? "Stop" : runLabel() }).observe($("#stopBtn"), { attributes: true, attributeFilter: ["hidden"] });
// navigation rail (desktop)
$$("#rail .rd").forEach(b => b.onclick = async () => {
  const r = b.dataset.r;
  if (r === "code") { hideSites(); }
  else if (r === "sites") { await saveNow(); showSites() }
  else if (r === "new") newDialog(curMode());
  else if (r === "history") historyDialog();
  else if (r === "publish") publishDialog();
  else if (r === "github") githubDialog();
  else if (r === "theme") setTheme(!isDark());
  railSync(r === "sites" ? "sites" : "code");
});
function railSync(on) { $$("#rail .rd").forEach(x => { const c = x.dataset.r === on; x.classList.toggle("on", c); if (c) x.setAttribute("aria-current", "page"); else x.removeAttribute("aria-current") }) }
window.__railSync = railSync;
// Material ripple on every button
document.addEventListener("pointerdown", e => {
  const t = e.target.closest(".rp,.btn,.chip,.tab,.lcard,.menu button,#bnav button,.ib,.rd .ri,.aih-chip,.aih-btn");
  if (!t || t.disabled) return;
  const host = t.classList.contains("rd") ? t.querySelector(".ri") : t, r = host.getBoundingClientRect(), s = Math.max(r.width, r.height) * 2;
  if (getComputedStyle(host).position === "static") host.style.position = "relative";
  host.style.overflow = "hidden";
  const sp = el("span", { class: "ripple", style: `width:${s}px;height:${s}px;left:${e.clientX - r.left - s / 2}px;top:${e.clientY - r.top - s / 2}px` });
  host.append(sp); setTimeout(() => sp.remove(), 600);
}, { passive: true });
$("#verBtn").onclick = saveVersionDialog;
$$(".langpill").forEach(b => b.onclick = () => { if (langHint.done) langHint.done(); langDialog() });
$("#sitesBtn").onclick = async () => { await saveNow(); showSites() };
$("#themeBtn").onclick = () => setTheme(!isDark());
$("#projName").onchange = () => { P.name = $("#projName").value.trim().slice(0, 60) || "Untitled"; $("#projName").value = P.name; document.title = P.name + " · Site from Scratch"; scheduleSave() };
$("#newFile").onclick = () => newFile(curFolder()); $("#newFolder").onclick = newFolder; $("#upload").onclick = () => $("#fileIn").click();
$("#fileIn").onchange = e => { uploadFiles([...e.target.files]); e.target.value = "" };
$("#zipIn").onchange = e => { if (e.target.files[0]) importZip(e.target.files[0]); e.target.value = "" };
$("#reloadBtn").onclick = () => refreshPreview(); $("#clearBtn").onclick = clearConsole;
$("#saveOutBtn").onclick = () => { if (!fullOut.length) return toast("Nothing in the console yet"); download(new Blob([fullOut.join("")], { type: "text/plain" }), slug(P.name) + "-output.txt"); toast("⬇ Saved all of the output") };
$("#devBtn").onclick = () => { const pv = $(".pv"); pv.classList.toggle("phone"); $("#devBtn").textContent = pv.classList.contains("phone") ? "🖥️" : "📱" };
$("#popBtn").onclick = async () => { try { const html = await buildBundle(fileMap(), { page: P.page }); window.open(URL.createObjectURL(new Blob([html], { type: "text/html" })), "_blank") } catch (e) { toast("Couldn't open it: " + (e.message || e)) } };
$("#pageSel").onchange = e => { P.page = e.target.value; scheduleSave(); refreshPreview() };
$("#inBtn").onclick = () => { const on = !$("#inBtn").classList.contains("on"); $("#inBtn").classList.toggle("on", on); $("#stdinBox").hidden = !on; if (on) $("#stdin").focus() };
document.addEventListener("keydown", e => { if ((e.ctrlKey || e.metaKey) && e.key === "Enter") { e.preventDefault(); run() } if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") { e.preventDefault(); saveNow(true) } });
// drop files or a zip anywhere
document.addEventListener("dragover", e => { if (e.dataTransfer && [...e.dataTransfer.types].includes("Files")) e.preventDefault() });
document.addEventListener("drop", e => { const fs = [...(e.dataTransfer && e.dataTransfer.files || [])]; if (!fs.length) return; e.preventDefault(); if (fs.length === 1 && /\.zip$/i.test(fs[0].name)) importZip(fs[0]); else if (P) uploadFiles(fs) });

/* ================= start ================= */
(async function start() {
  store.persist();
  let p = null;
  const q = new URLSearchParams(location.search), want = q.get("new");
  try { const id = localStorage.getItem("sfs-last"); if (id) p = await store.get(id); if (!p) p = (await store.list())[0] } catch (e) { toast("This browser can't save projects: " + (e.message || e)) }
  if (want && BY_ID[want]) { p = newProject(want, q.get("t") || "blank"); await store.put(p).catch(() => { }) }
  const wm = q.get("mode"); if (wm && READY.has(wm) && !want) { p = wm === "game" ? newProject("web", q.get("t") || "platformer", "", "game") : newProject(MODE[wm].lang, "blank", "", wm); await store.put(p).catch(() => { }) }
  if (!p) { p = newProject("web", "blank", "My first website"); await store.put(p).catch(() => { }) }
  await openProject(p);
  if (q.get("sites") === "1") showSites();
  if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => { });
})();
