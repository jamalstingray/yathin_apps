/* Site from Scratch AI helper: the "Ask AI" side panel. Made by Yathin Pedamallu · Part of Yathin Looops.
   Same approach and code as Robot Studio's ai-helper.js (yathinai/robot/studio/ai-helper.js):
   Picker (saved in localStorage "sfs-ai-provider"):
   1) Yathin AI (default): the same chat Yathin AI and the other Looops apps use (window.YAI.ask -> yathin-ai worker; guest/sign-in limits decided there).
   2) Gemini: the user's own free key, kept on this device only (shared Looops key "ya-gemini-key"); any key format (AIza… or AQ.…),
      sent in the x-goog-api-key header, checked with a real call to Google, Google's own error shown.
   Actions: ✍️ Write code (in the language of the file you're looking at, with Insert into editor / Replace file + Undo), 💡 Explain my code,
   🔧 Fix my error (reads the console's last error), 🧭 Hint (a nudge, not the answer), and chat. "Make/build/write …" messages are write requests.
   Kid safety: /ya-safe.js rule + self-harm help card. The AI never blocks coding: the panel is not modal and limits only stop the AI. */
(function () {
  "use strict";
  if (window.__sfsAI) return; window.__sfsAI = 1;
  var L = (function () { try { localStorage.getItem("x"); return localStorage } catch (e) { var m = {}; return { getItem: function (k) { return k in m ? m[k] : null }, setItem: function (k, v) { m[k] = String(v) }, removeItem: function (k) { delete m[k] } } } })(), KP = "sfs-ai-provider", KG = "ya-gemini-key", GEMINI_MODEL = "gemini-2.5-flash";
  function $(s, r) { return (r || document).querySelector(s) }
  function el(tag, attrs, kids) {
    var e = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) { if (k === "text") e.textContent = attrs[k]; else if (k === "html") e.innerHTML = attrs[k]; else if (k.slice(0, 2) === "on") e[k] = attrs[k]; else e.setAttribute(k, attrs[k]) });
    (kids || []).forEach(function (c) { if (c != null) e.append(c) });
    return e;
  }
  function toast(t) { if (window.sfsToast) return window.sfsToast(t); }
  // kid-safety layer shared by the Looops AI apps (adds a safety rule to every request + help card)
  if (!window.yaSafe) { var ss = document.createElement("script"); ss.src = "/ya-safe.js"; document.head.append(ss) }

  /* ================= logos ================= */
  var LOGO = {
    yathin: '<img src="/yathinai/yathinai_icon.png" alt="">',
    // official Gemini spark, stored next to this file (no hotlinking), same file Robot Studio uses
    gemini: '<img class="pad" src="gemini-logo.png?v=1" alt="" width="96" height="96">'
  };
  var PROV = {
    yathin: { name: "Yathin AI", desc: "Free. Works right away, no key needed.", ph: "Ask Yathin AI about your code…" },
    gemini: { name: "Gemini", desc: "Google's AI with your own free API key.", ph: "Ask Gemini about your code…" }
  };
  var prov = PROV[L.getItem(KP)] ? L.getItem(KP) : "yathin", WL = {};

  /* ================= what the AI can see: the open file, the language, the last error ================= */
  function ctx() { try { return (window.sfsApp && window.sfsApp.aiContext()) || {} } catch (e) { return {} } }
  function codeBlock(c) { return "```" + (c.cm || "") + "\n" + String(c.code || "").slice(0, 12000) + "\n```" }
  function about(c) { return (c.modeInfo ? c.modeInfo + " " : "") + "Language: " + (c.langName || "code") + ". File: " + (c.file || "?") + (c.files && c.files.length > 1 ? " (project files: " + c.files.slice(0, 30).join(", ") + ")" : "") + "." }
  function othersBlock(c) { return (c.others || []).filter(function (o) { return String(o.text || "").trim() }).map(function (o) { return "File " + o.path + ":\n```\n" + o.text + "\n```" }).join("\n") }
  // "make a game", "build me a page", "write a function that…", "can you code…": the kid wants code written
  var WRITE_RE = /^(please\s+|can you\s+|could you\s+|now\s+|ok\s+|let'?s\s+)?(make|build|write|create|code|program|generate|add|draw|show me how to code|give me (the )?code)\b|\b(write|make|build|code|create) (me |us )?(a|an|the|some|my)\b/i;

  /* ================= talking to the AI ================= */
  var SYS_BASE = "You are the friendly coding coach inside Site from Scratch, a free in-browser code editor where kids write websites and programs themselves (made by Yathin Pedamallu, a 10-year-old). " +
    "The kid is the coder: teach, don't take over. Use short, simple, encouraging sentences, no markdown headings, at most a few short lines. " +
    "Unless the kid clearly asks you to write the code, don't give a whole solution: explain the idea and show at most a tiny example (1-5 lines). ";
  function safeRule() { return window.yaSafe ? " " + window.yaSafe.rule : " Never help with anything unsafe for kids." }
  function sysPrompt(task) {
    var s = SYS_BASE + safeRule(), mc = ctx();
    if (mc.modeRules) s += "\n\n" + mc.modeRules;
    if (task === "fix") s += "\n\nFor a fix, reply with JSON only, in one ```json code block: {\"say\":\"1-2 short sentences: what was wrong and how you fixed it\",\"code\":\"the WHOLE fixed file\"}. Change as little as possible and keep the kid's style. If nothing is wrong, say so and return the same code.";
    if (task === "hint") s += "\n\nGive ONE hint only: a question or a nudge toward the next step, 1-3 sentences. Never write the answer or more than one line of code.";
    if (task === "write") s += "\n\nThe kid asked you to WRITE code, so write it (this overrides 'don't give a whole solution'). Write it ONLY in " + (WL.lang || "the language of the open file") + ", for the file " + (WL.file || "they have open") + ", because that is the language they are looking at; never switch to another language. " +
      "Make complete, working, simple code a kid can read, with a few short comments. It must work with the project's other files. " +
      "Reply with JSON only, in one ```json code block: {\"say\":\"1-2 short sentences: what you made and how to try it\",\"code\":\"the code\",\"mode\":\"replace\" or \"insert\"}. " +
      "Use \"replace\" with the WHOLE new file when the file is empty, is just the starter example, or you rewrote it. Use \"insert\" with only the new lines when you add to the kid's existing code.";
    if (task === "convert") s += "\n\nRewrite the kid's code in another language. Keep what it does and keep it simple. Reply with JSON only, in one ```json code block: {\"say\":\"1-2 short sentences about the new version\",\"code\":\"the WHOLE new file\"}.";
    return s;
  }
  async function askModel(messages) {
    if (prov === "gemini") return askGemini(messages);
    if (!window.YAI) throw new Error("Yathin AI isn't loaded yet. Check that you're online.");
    return await window.YAI.ask(messages, { kid: true });   // a kids' app: always the kid-safe chat (limits stay the session's)
  }
  // a real call to Google (lists one model: free, no tokens used) says whether the key works; Google's own words come back when it doesn't
  async function checkGeminiKey(key) {
    try {
      var r = await fetch("https://generativelanguage.googleapis.com/v1beta/models?pageSize=1", { headers: { "x-goog-api-key": key } });
      if (r.ok) return { ok: true };
      var tx = ""; try { var j = await r.json(); tx = j && j.error && (j.error.message || j.error.status) || "" } catch (e) { }
      return { ok: false, msg: "Google said: " + (tx || ("error " + r.status)) + (r.status === 429 ? " (too many tries: wait a minute)" : "") };
    } catch (e) { return { ok: false, msg: "Couldn't reach Google to check the key (" + (e && e.message || e) + "). Check the internet and try again." } }
  }
  async function askGemini(messages) {
    var key = ((window.yaKey ? window.yaKey.get() : L.getItem(KG)) || L.getItem(KG) || "").replace(/\s+/g, "");
    if (!key) throw new Error("nokey");
    var sys = messages.filter(function (m) { return m.role === "system" }).map(function (m) { return m.content }).join("\n\n");
    var contents = messages.filter(function (m) { return m.role !== "system" }).map(function (m) { return { role: m.role === "assistant" ? "model" : "user", parts: [{ text: m.content }] } });
    var r = await fetch("https://generativelanguage.googleapis.com/v1beta/models/" + GEMINI_MODEL + ":generateContent", { method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": key }, body: JSON.stringify({ systemInstruction: { parts: [{ text: sys }] }, contents: contents, generationConfig: { temperature: 0.5, maxOutputTokens: 8192, thinkingConfig: { thinkingBudget: 0 } } }) });
    if (r.status === 429) throw new Error("glimit");
    if (r.status === 400 || r.status === 401 || r.status === 403) { var tx = ""; try { tx = (await r.json()).error.message } catch (e) { } if (/api key|API_KEY|permission|unauth/i.test(tx) || r.status !== 400) { var be = new Error("badkey"); be.google = tx; throw be } throw new Error(tx || "busy") }
    if (!r.ok) throw new Error("busy");
    var j = await r.json(), c = j.candidates && j.candidates[0];
    if (!c || !c.content) { if (c && c.finishReason === "SAFETY" || (j.promptFeedback && j.promptFeedback.blockReason)) return "Let's keep it friendly! Try asking something else about your code."; throw new Error("busy") }
    return c.content.parts.map(function (p) { return p.text || "" }).join("").trim();
  }

  /* ================= panel UI ================= */
  var panel, logEl, inEl, sendEl, menuEl, pillEl, bodyChat, keyBox, keyOn, busy = false, history = [];
  function logo(p) { return el("span", { class: "aih-logo", html: LOGO[p] }) }
  function build() {
    panel = el("section", { id: "aih", "aria-label": "Ask AI", role: "complementary" });
    pillEl = el("button", { class: "aih-pill", type: "button", "aria-haspopup": "listbox", "aria-expanded": "false", onclick: function (e) { e.stopPropagation(); toggleMenu() } });
    menuEl = el("div", { class: "aih-menu", role: "listbox", "aria-label": "Choose your AI" });
    ["yathin", "gemini"].forEach(function (p) {
      menuEl.append(el("button", { class: "aih-opt", type: "button", role: "option", "data-p": p, onclick: function () { choose(p) } }, [logo(p), el("span", {}, [el("b", { text: PROV[p].name }), el("small", { text: PROV[p].desc })]), el("span", { class: "ck", text: "✓", "aria-hidden": "true" })]));
    });
    var hd = el("div", { class: "aih-hd" }, [pillEl, el("span", { class: "sp" }), el("button", { class: "aih-x", type: "button", title: "Close", "aria-label": "Close", text: "×", onclick: close }), menuEl]);
    keyBox = el("div", { class: "aih-key" });
    var keySave, keyMsg = el("div", { class: "aih-keymsg", role: "status", "aria-live": "polite" });
    // any key format Google gives out works (AIza… and the newer AQ.…): no prefix check, Google itself checks it
    async function saveKey() {
      var v = keyIn.value.replace(/\s+/g, "");
      if (!v) { keyMsg.className = "aih-keymsg bad"; keyMsg.textContent = "Paste your Gemini key first."; keyIn.focus(); return }
      keySave.disabled = true; keySave.textContent = "Checking…"; keyMsg.className = "aih-keymsg"; keyMsg.textContent = "Asking Google if this key works…";
      var res = await checkGeminiKey(v);
      keySave.disabled = false; keySave.textContent = "Save";
      if (!res.ok) { keyMsg.className = "aih-keymsg bad"; keyMsg.textContent = res.msg; return }
      if (window.yaKey) window.yaKey.set(v); else L.setItem(KG, v); keyIn.value = ""; keyMsg.textContent = ""; refresh(); toast("✅ Gemini key works and is saved on this device");
    }
    var keyIn = el("input", { type: "password", placeholder: "Paste your key (AIza… or AQ.…)", "aria-label": "Gemini API key", autocomplete: "off", spellcheck: "false" });
    keyIn.addEventListener("keydown", function (e) { e.stopPropagation(); if (e.key === "Enter") { e.preventDefault(); saveKey() } });
    keyBox.append(el("div", { class: "aih-who" }, [logo("gemini"), el("b", { text: "Use Gemini with your own free key" })]), el("div", { text: "It's saved on this device only and goes straight to Google." }),
      el("div", { class: "kr" }, [keyIn, keySave = el("button", { class: "aih-btn", type: "button", text: "Save", onclick: saveKey })]), keyMsg,
      el("small", { html: '<a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">Get a free key</a> at Google AI Studio (ask a grown-up to help).' }));
    keyOn = el("div", { class: "aih-keyon" }, [document.createTextNode("Using your Gemini key on this device · "), el("button", { type: "button", text: "Remove key", onclick: function () { if (window.yaKey) window.yaKey.set(""); L.removeItem(KG); refresh() } })]);
    var acts = el("div", { class: "aih-acts" }, [
      el("button", { class: "aih-chip", type: "button", html: "✍️ Write code", onclick: function () { var t = inEl.value.trim(); if (t) { inEl.value = ""; run("write", t) } else { inEl.value = "Make "; inEl.focus(); inEl.setSelectionRange(5, 5); inEl.placeholder = "Say what to make, like: a number guessing game"; toast("Tell me what to make, then press ➤") } } }),
      el("button", { class: "aih-chip", type: "button", html: "💡 Explain my code", onclick: function () { run("explain") } }),
      el("button", { class: "aih-chip", type: "button", html: "🔧 Fix my error", onclick: function () { run("fix") } }),
      el("button", { class: "aih-chip", type: "button", html: "🧭 Hint", onclick: function () { run("hint") } })]);
    logEl = el("div", { class: "aih-log", "aria-live": "polite" });
    inEl = el("textarea", { rows: "1", "aria-label": "Message" });
    inEl.addEventListener("input", function () { inEl.style.height = "auto"; inEl.style.height = Math.min(140, inEl.scrollHeight) + "px" });
    inEl.addEventListener("keydown", function (e) { e.stopPropagation(); if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send() } });
    sendEl = el("button", { class: "aih-send", type: "button", "aria-label": "Send", text: "➤", onclick: send });
    bodyChat = el("div", { style: "display:flex;flex-direction:column;flex:1;min-height:0" }, [keyBox, keyOn, acts, logEl, el("div", { class: "aih-in" }, [inEl, sendEl])]);
    panel.append(hd, bodyChat);
    document.body.append(panel);
    document.addEventListener("click", function (e) { if (menuEl.classList.contains("on") && !menuEl.contains(e.target)) toggleMenu(false) });
    panel.addEventListener("keydown", function (e) { if (e.key === "Escape") { if (menuEl.classList.contains("on")) toggleMenu(false); else close(); e.stopPropagation() } });
    intro(); refresh();
  }
  function toggleMenu(on) { on = on === undefined ? !menuEl.classList.contains("on") : on; menuEl.classList.toggle("on", on); pillEl.setAttribute("aria-expanded", on ? "true" : "false"); if (on) { var c = $(".aih-opt.cur", menuEl); if (c) c.focus() } }
  function choose(p) { prov = p; L.setItem(KP, p); toggleMenu(false); history = []; refresh(); intro() }
  function hasKey() { return !!((window.yaKey && window.yaKey.get()) || L.getItem(KG)) }
  function refresh() {
    pillEl.innerHTML = ""; pillEl.append(logo(prov), document.createTextNode(PROV[prov].name), el("span", { class: "car", text: "▾" }));
    menuEl.querySelectorAll(".aih-opt").forEach(function (o) { var c = o.dataset.p === prov; o.classList.toggle("cur", c); o.setAttribute("aria-selected", c ? "true" : "false") });
    keyBox.style.display = prov === "gemini" && !hasKey() ? "block" : "none";
    keyOn.style.display = prov === "gemini" && hasKey() ? "block" : "none";
    inEl.placeholder = PROV[prov].ph;
  }
  function intro() {
    logEl.innerHTML = "";
    var m = el("div", { class: "aih-m a" });
    m.append(el("div", { class: "aih-who" }, [logo(prov), el("b", { text: PROV[prov].name })]));
    var c0 = ctx();
    m.append(document.createTextNode("Hi! You write the code, I help. I can explain your code, fix an error, give a hint, or write code for you in " + (c0.plainLang || "your language") + " (the language you're looking at). Try one:"));
    var ex = el("div", { class: "aih-ex" });
    (c0.mode === "robot" || c0.mode === "bot" ? ["Make my robot drive in a square", "Make it stop when something is close", "Follow the black line", "How do I make it beep?", "Why is my code not working?"] : c0.mode === "game" ? ["Make the player jump higher", "Add an enemy that moves", "Add a timer", "How does the game loop work?", "Why is my code not working?"] : [c0.projectKind === "run" ? "Make a number guessing game" : "Make a button that changes color", "How do I make a button do something?", "What does a for loop do?", "How do I center things with CSS?", "Why is my code not working?"]).forEach(function (t) { ex.append(el("button", { type: "button", text: t, onclick: function () { inEl.value = t; send() } })) });
    m.append(ex); logEl.append(m);
  }
  function add(cls, text) { var m = el("div", { class: "aih-m " + cls }); if (text != null) m.textContent = text; logEl.append(m); logEl.scrollTop = logEl.scrollHeight; return m }
  function setBusy(b) { busy = b; sendEl.disabled = b; panel.querySelectorAll(".aih-acts .aih-chip").forEach(function (c) { c.disabled = b }) }
  function errorCard(e) {
    var msg = e && e.message || String(e), m = add("e");
    if (msg === "limit") {
      m.textContent = "You've used today's free Yathin AI questions. Your code still works: keep coding and press ▶ Run! For more questions, sign in with Google, or switch to Gemini with your own free key.";
      var row = el("div", { class: "row" }); var gb = el("span"); row.append(gb, el("button", { class: "aih-btn ton", type: "button", text: "Use Gemini", onclick: function () { choose("gemini") } })); m.append(row);
      try { if (window.YAI && !window.YAI.user()) window.YAI.button(gb) } catch (x) { }
    } else if (msg === "nokey") { m.textContent = "Paste your free Gemini key above first (it stays on this device)."; refresh() }
    else if (msg === "badkey") { m.textContent = "Google didn't accept that Gemini key" + (e.google ? " (Google said: " + e.google + ")" : "") + ". Check it, or get a new free one at aistudio.google.com/apikey."; if (window.yaKey) window.yaKey.set(""); L.removeItem(KG); refresh() }
    else if (msg === "glimit") m.textContent = "Gemini says slow down (free keys have a limit per minute). Wait a minute and try again. Your code still works.";
    else m.textContent = /fetch|network|Failed/i.test(msg) ? "Couldn't reach the AI. Are you online? Your code still works." : "The AI is busy right now. Try again in a moment. Your code still works.";
  }
  async function run(task, text) {
    if (busy) return;
    if (prov === "gemini" && !hasKey()) { errorCard(new Error("nokey")); return }
    if (!panel) build();
    var c = ctx(), empty = !String(c.code || "").trim(), user;
    if (task === "write" && (!c.file || c.cm === undefined)) { add("a", "Open a file first, then I can write code in it."); return }
    WL = { lang: c.plainLang, file: c.file };
    if (task === "write") {
      add("u", "✍️ " + text);
      user = "Write this in " + c.plainLang + " for my file " + c.file + ": " + text + "\n\n" + about(c) + "\n" + (empty ? "The file is empty." : "The file now:\n" + codeBlock(c)) + (othersBlock(c) ? "\nOther project files, for context:\n" + othersBlock(c) : "") + (c.error ? "\nLast error: " + c.error.slice(0, 600) : "");
    } else if (task === "convert") {
      var o = text || {}; c = Object.assign({}, c, { file: o.toPath, code: o.code, conv: o });
      add("u", "🔄 Rewrite my " + o.fromPath + " in " + o.to);
      user = "Rewrite this " + o.from + " code (from " + o.fromPath + ") as " + o.to + " for the file " + o.toPath + ". Keep what it does.\n```\n" + String(o.code || "").slice(0, 12000) + "\n```";
    } else if (task === "explain") {
      if (empty) { add("a", "This file is empty. Type some code first, then I can explain it!"); return }
      add("u", "💡 Explain my code"); user = "Explain what this code does, step by step, in 2-6 short sentences a kid understands. " + about(c) + "\n" + codeBlock(c);
    } else if (task === "fix") {
      if (empty) { add("a", "There's no code to fix yet. Write some, press ▶ Run, and if you see a red error I can help!"); return }
      add("u", "🔧 Fix my error" + (c.error ? "" : " (no error in the console yet)"));
      user = (c.error ? "My code shows this error:\n" + c.error.slice(0, 1500) + "\n\n" : "I don't see an error, but something may be wrong. Check it.\n") + about(c) + "\n" + codeBlock(c) + (c.output ? "\nConsole output:\n" + c.output.slice(-1200) : "");
    } else if (task === "hint") {
      add("u", "🧭 Give me a hint" + (text ? ": " + text : ""));
      user = "Give me one hint for what to do next" + (text ? " (I want to: " + text + ")" : "") + ". " + about(c) + (c.error ? "\nLast error: " + c.error.slice(0, 600) : "") + "\n" + codeBlock(c);
    } else {
      add("u", text);
      user = text + "\n\n(" + about(c) + (empty ? " The file is empty." : " My code, for context:\n" + codeBlock(c)) + (c.error ? "\nLast error: " + c.error.slice(0, 600) : "") + ")";
    }
    if (window.yaSafe && typeof text === "string" && window.yaSafe.check(text || "")) { /* help card shown; still answer kindly */ }
    var think = add("t", PROV[prov].name + " is thinking"); setBusy(true);
    var msgs = [{ role: "system", content: sysPrompt(task) }];
    if (task === "chat") msgs = msgs.concat(history.slice(-6));
    msgs.push({ role: "user", content: user });
    try {
      var out = await askModel(msgs); think.remove();
      if (task === "fix") handleFix(out, c);
      else if (task === "write") handleWrite(out, c, text);
      else if (task === "convert") handleConvert(out, c);
      else { answer(out); if (task === "chat") history.push({ role: "user", content: text }, { role: "assistant", content: out }) }
    } catch (e) { think.remove(); errorCard(e) }
    finally { setBusy(false) }
  }
  // an answer: plain text, with small code examples shown as code (and a Copy button)
  var ctxFile = null;
  function answer(out) {
    ctxFile = ctx().file;
    var t = String(out || "").replace(/^#+\s*/gm, "").replace(/\*\*(.*?)\*\*/g, "$1").trim() || "Hmm, I didn't get an answer. Try again?";
    var m = add("a"), parts = t.split(/```[\w+-]*\n?([\s\S]*?)```/);
    parts.forEach(function (p, i) {
      if (i % 2 === 0) { if (p.trim()) m.append(el("div", { class: "aih-p", text: p.trim() })) }
      else { var code = p.replace(/\n$/, ""); m.append(el("pre", { class: "aih-code", text: code })); if (code.split("\n").length >= 3) m.append(codeActions(code, ctxFile, null)); else m.append(el("div", { class: "row" }, [el("button", { class: "aih-btn out", type: "button", text: "Copy", onclick: function () { navigator.clipboard.writeText(code).then(function () { toast("Copied") }, function () { }) } })])) }
    });
    logEl.scrollTop = logEl.scrollHeight;
  }
  function extractJSON(text) {
    var t = String(text || ""), m = t.match(/```(?:json)?\s*([\s\S]*?)```/i), cand = m ? m[1] : t;
    var a = cand.indexOf("{"), b = cand.lastIndexOf("}");
    if (a < 0 || b <= a) return null;
    try { return JSON.parse(cand.slice(a, b + 1)) } catch (e) { try { return JSON.parse(cand.slice(a, b + 1).replace(/,\s*([}\]])/g, "$1")) } catch (e2) { return null } }
  }
  function handleFix(out, c) {
    var obj = extractJSON(out);
    if (!obj || typeof obj.code !== "string") { answer(out); return }
    var m = add("a", obj.say || "Here's a fix.");
    if (obj.code.trim() === String(c.code || "").trim()) { m.append(el("div", { class: "aih-p", text: "Your code looks right to me!" })); return }
    var applyB = el("button", { class: "aih-btn", type: "button", text: "Apply fix" }), undo = el("button", { class: "aih-btn out", type: "button", text: "↩ Undo", style: "display:none" });
    var peek = el("button", { class: "aih-btn out", type: "button", text: "Show the changes" }), box = el("pre", { class: "aih-code", style: "display:none" });
    peek.onclick = function () { box.style.display = box.style.display ? "" : "none"; if (!box.textContent) box.innerHTML = window.sfsApp && window.sfsApp.diffHTML ? window.sfsApp.diffHTML(c.code, obj.code) : "" };
    applyB.onclick = function () { if (window.sfsApp && window.sfsApp.applyCode(c.file, obj.code)) { applyB.replaceWith(el("span", { text: "✅ Fixed. Press ▶ Run to try it!" })); undo.style.display = "" } };
    undo.onclick = function () { if (window.sfsApp) window.sfsApp.undo(); undo.disabled = true };
    m.append(el("div", { class: "row" }, [applyB, peek, undo]), box);
    logEl.scrollTop = logEl.scrollHeight;
  }
  // Insert into editor / Replace file / Copy, then ↩ Undo: the code lands in the file the kid was looking at
  function codeActions(code, path, mode) {
    var row = el("div", { class: "row aih-codeacts" }), undo = el("button", { class: "aih-btn out", type: "button", text: "↩ Undo", style: "display:none" }), done = el("span", { class: "aih-done" });
    var ins = el("button", { class: "aih-btn" + (mode === "insert" ? "" : " ton"), type: "button", text: "Insert into editor" }), rep = el("button", { class: "aih-btn" + (mode === "insert" ? " ton" : ""), type: "button", text: "Replace file" });
    var cp = el("button", { class: "aih-btn out", type: "button", text: "Copy", onclick: function () { navigator.clipboard.writeText(code).then(function () { toast("Copied") }, function () { }) } });
    function after(ok, what) { if (!ok) { toast("Open a code file first"); return } ins.disabled = rep.disabled = true; undo.style.display = ""; undo.disabled = false; done.textContent = "✅ " + what + (path ? " in " + path.split("/").pop() : "") + ". Press ▶ Run to try it!" }
    ins.onclick = function () { after(window.sfsApp && window.sfsApp.insertCode(path, code), "Added") };
    rep.onclick = function () { after(window.sfsApp && window.sfsApp.applyCode(path, code), "Replaced the code") };
    undo.onclick = function () { if (window.sfsApp) window.sfsApp.undo(path); undo.disabled = true; ins.disabled = rep.disabled = false; done.textContent = "↩ Undone" };
    if (mode === "insert") row.append(ins, rep); else row.append(rep, ins);
    row.append(cp, undo, done); return row;
  }
  function parseCode(out) {
    var obj = extractJSON(out);
    if (obj && typeof obj.code === "string" && obj.code.trim()) return obj;
    var m = String(out || "").match(/```[\w+#-]*\n?([\s\S]*?)```/);
    if (m && m[1].trim() && !/^\s*\{\s*"say"/.test(m[1])) return { say: String(out).replace(/```[\s\S]*?```/g, "").trim().split("\n")[0], code: m[1].replace(/\n$/, "") };
    return null;
  }
  function handleWrite(out, c) {
    var obj = parseCode(out);
    if (!obj) { answer(out); return }
    var mode = obj.mode === "insert" ? "insert" : obj.mode === "replace" ? "replace" : (String(c.code || "").trim() ? "insert" : "replace");
    var m = add("a", obj.say || "Here's the code.");
    m.append(el("div", { class: "aih-lang", text: (c.plainLang || "Code") + " · " + (c.file || "") }), el("pre", { class: "aih-code", text: obj.code }), codeActions(obj.code, c.file, mode));
    logEl.scrollTop = logEl.scrollHeight;
  }
  function handleConvert(out, c) {
    var obj = parseCode(out);
    if (!obj) { answer(out); return }
    var m = add("a", obj.say || "Here it is in the new language.");
    m.append(el("div", { class: "aih-lang", text: c.conv.to + " · " + c.file }), el("pre", { class: "aih-code", text: obj.code }), codeActions(obj.code, c.file, "replace"));
    logEl.scrollTop = logEl.scrollHeight;
  }
  function send() {
    var t = inEl.value.trim(); if (!t || busy) return;
    inEl.value = ""; inEl.style.height = "auto";
    if (/^(hint|give me a hint)\b/i.test(t)) run("hint", t.replace(/^(give me a )?hint:?\s*/i, "")); else if (WRITE_RE.test(t)) run("write", t); else run("chat", t);
  }
  function open() { if (!panel) build(); panel.classList.add("on"); document.body.classList.add("ai-open"); var b = $("#aiBtn"); if (b) b.setAttribute("aria-expanded", "true"); setTimeout(function () { inEl.focus() }, 230) }
  function close() { if (!panel) return; panel.classList.remove("on"); document.body.classList.remove("ai-open"); var b = $("#aiBtn"); if (b) { b.setAttribute("aria-expanded", "false"); b.focus() } }
  function hook() {
    var b = $("#aiBtn"); if (!b) return;
    b.setAttribute("aria-expanded", "false"); b.setAttribute("aria-controls", "aih");
    b.onclick = function () { panel && panel.classList.contains("on") ? close() : open() };
  }
  window.sfsAI = { open: open, close: close, choose: choose, run: run, provider: function () { return prov }, extractJSON: extractJSON, checkGeminiKey: checkGeminiKey };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", hook); else hook();
  if (/[?&]ai=1\b/.test(location.search)) setTimeout(open, 300);
})();
