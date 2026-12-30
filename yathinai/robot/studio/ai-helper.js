/* Robot Studio AI helper: the "Ask AI" side panel. Made by Yathin Pedamallu · Part of Yathin Looops.
   Picker (saved in localStorage "yrs-ai-provider"):
   1) Yathin AI (default): the same chat Yathin AI and the other Looops apps use (window.YAI.ask -> yathin-ai worker; guest/sign-in limits decided there).
   2) Gemini: the user's own free key, kept on this device only (shared Looops key "ya-gemini-key"); the browser calls generativelanguage.googleapis.com.
   3) Google Antigravity: hand-off. Downloads a project zip (blocks + Python + JavaScript + README + PROMPT.md), copies the prompt,
      then opens the Antigravity desktop app with its documented antigravity://open?prompt= link (https://antigravity.google/docs/features).
   Features: chat, Explain my program, Fix my program, Build it for me (sentence -> blocks, only block types registered in this workspace, validated, one Undo).
   Kid safety: /ya-safe.js rule + self-harm help card. The AI never blocks coding: the panel is not modal and limits only stop the AI. */
(function () {
  "use strict";
  if (window.__yrsAI) return; window.__yrsAI = 1;
  var L = (function () { var s = null, m = {}; try { s = window.localStorage; s.getItem("x") } catch (e) { s = null }   /* storage blocked: keep values in memory so the page still works */
    return { getItem: function (k) { try { return s ? s.getItem(k) : (k in m ? m[k] : null) } catch (e) { return k in m ? m[k] : null } }, setItem: function (k, v) { m[k] = String(v); try { if (s) s.setItem(k, v) } catch (e) { } }, removeItem: function (k) { delete m[k]; try { if (s) s.removeItem(k) } catch (e) { } } } })(), KP = "yrs-ai-provider", KG = "ya-gemini-key", GEMINI_MODEL = "gemini-2.5-flash";
  var AG_DOWNLOAD = "https://antigravity.google/download", AG_DOCS = "https://antigravity.google/docs/features";
  function $(s, r) { return (r || document).querySelector(s) }
  function el(tag, attrs, kids) {
    var e = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) { if (k === "text") e.textContent = attrs[k]; else if (k === "html") e.innerHTML = attrs[k]; else if (k.slice(0, 2) === "on") e[k] = attrs[k]; else e.setAttribute(k, attrs[k]) });
    (kids || []).forEach(function (c) { if (c != null) e.append(c) });
    return e;
  }
  function toast(t) { var x = $("#toast"); if (!x) return; x.textContent = t; x.classList.add("on"); clearTimeout(toast._t); toast._t = setTimeout(function () { x.classList.remove("on") }, 2800) }
  // kid-safety layer shared by the Looops AI apps (adds a safety rule to every Gemini request + help card)
  if (!window.yaSafe) { var ss = document.createElement("script"); ss.src = "/ya-safe.js"; document.head.append(ss) }

  /* ================= logos ================= */
  var LOGO = {
    yathin: '<img src="/yathinai/yathinai_icon.png" alt="">',
    // official logos, stored next to this file (no hotlinking): Gemini spark from gemini.google.com, Antigravity from antigravity.google/favicon.svg
    gemini: '<img class="pad" src="gemini-logo.png?v=1" alt="" width="96" height="96">',
    antigravity: '<img class="pad" src="antigravity-logo.svg?v=1" alt="" width="96" height="96">'
  };
  var PROV = {
    yathin: { name: "Yathin AI", desc: "Free. Works right away, no key needed.", ph: "Ask Yathin AI about your robot…" },
    gemini: { name: "Gemini", desc: "Google's AI with your own free API key.", ph: "Ask Gemini about your robot…" },
    antigravity: { name: "Google Antigravity", desc: "Hand your project to the Antigravity desktop app.", ph: "" }
  };
  var prov = PROV[L.getItem(KP)] ? L.getItem(KP) : "yathin";

  /* ================= the workspace, its blocks and the robot ================= */
  function W() { return window.yrsWorkspace || (window.Blockly && Blockly.getMainWorkspace && Blockly.getMainWorkspace()) }
  var ALWAYS = ["math_number", "text", "logic_boolean", "variables_set", "variables_get", "math_change"];
  function toolboxTypes() {
    var out = [], ws = W(), seen = {};
    function add(t) { if (t && !seen[t] && Blockly.Blocks[t]) { seen[t] = 1; out.push(t) } }
    function walkBlock(b) { if (!b) return; add(b.type); var ins = b.inputs || {}; Object.keys(ins).forEach(function (k) { walkBlock(ins[k].block); walkBlock(ins[k].shadow) }); if (b.next) walkBlock(b.next.block) }
    function walk(items) { (items || []).forEach(function (it) { if (!it) return; if ((it.kind || "").toLowerCase() === "block") { add(it.type); var ins = it.inputs || {}; Object.keys(ins).forEach(function (k) { walkBlock(ins[k].block); walkBlock(ins[k].shadow) }) } if (it.contents) walk(it.contents) }) }
    try { var lt = ws && ws.options && ws.options.languageTree; walk(lt && (lt.contents || lt)) } catch (e) { }
    try { if (ws) ws.getAllBlocks(false).forEach(function (b) { add(b.type) }) } catch (e) { }
    ALWAYS.forEach(add);
    return out;
  }
  var _cat = null, _catKey = "";
  function catalog() {
    var types = toolboxTypes(), key = types.join(",");
    if (_cat && key === _catKey) return _cat;
    var cat = {}, hw = new Blockly.Workspace();
    var VAL = Blockly.inputs && Blockly.inputs.inputTypes ? Blockly.inputs.inputTypes.VALUE : 1, STM = Blockly.inputs && Blockly.inputs.inputTypes ? Blockly.inputs.inputTypes.STATEMENT : 3;
    types.forEach(function (t) {
      try {
        var b = hw.newBlock(t), s = { type: t, fields: {}, inputs: {}, order: [], kind: b.outputConnection ? "value" : (b.previousConnection || b.nextConnection ? "statement" : "top"), out: null, tip: "" };
        if (b.outputConnection) { var oc = b.outputConnection.getCheck(); s.out = oc ? oc.join("/") : "any" }
        try { var tip = typeof b.tooltip === "function" ? b.tooltip() : b.tooltip; s.tip = String(tip || "").slice(0, 110) } catch (e) { }
        b.inputList.forEach(function (inp) {
          inp.fieldRow.forEach(function (f) {
            if (!f.name || f.EDITABLE === false) return;
            var fs = { kind: "text" };
            if (Blockly.FieldVariable && f instanceof Blockly.FieldVariable) fs = { kind: "variable" };
            else if (f instanceof Blockly.FieldDropdown) { var o = []; try { o = f.getOptions(false) } catch (e) { } fs = { kind: "dropdown", options: o.filter(function (x) { return typeof x[0] === "string" }).map(function (x) { return { v: x[1], l: x[0] } }) }; if (!fs.options.length) return }
            else if (Blockly.FieldNumber && f instanceof Blockly.FieldNumber) fs = { kind: "number" };
            else if (Blockly.FieldCheckbox && f instanceof Blockly.FieldCheckbox) fs = { kind: "bool" };
            fs.def = f.getValue(); s.fields[f.name] = fs; s.order.push(f.name);
          });
          if (inp.name && (inp.type === VAL || inp.type === STM)) {
            var ck = inp.connection && inp.connection.getCheck();
            s.inputs[inp.name] = { kind: inp.type === STM ? "statement" : "value", check: ck ? ck.join("/") : "" }; s.order.push(inp.name);
          }
        });
        cat[t] = s;
      } catch (e) { }
    });
    try { hw.dispose() } catch (e) { }
    if (cat.controls_if) { cat.controls_if.note = "for else-if add IF1/DO1, IF2/DO2...; for else add ELSE:[...]" }
    if (cat.text_join) { cat.text_join.note = 'ITEMS:[value, value, ...]' }
    _cat = cat; _catKey = key; return cat;
  }
  function catalogText() {
    var c = catalog();
    return Object.keys(c).map(function (t) {
      var s = c[t], parts = s.order.map(function (n) {
        var f = s.fields[n]; if (f) return n + "=" + (f.kind === "dropdown" ? f.options.map(function (o) { return o.v }).join("|") : f.kind === "variable" ? "<variable name>" : f.kind === "number" ? "<number>" : f.kind === "bool" ? "true|false" : "<text>");
        var i = s.inputs[n]; return n + "=" + (i.kind === "statement" ? "[statements]" : "<" + (i.check || "any") + " value>");
      });
      return "- " + t + " (" + (s.kind === "value" ? "value: " + s.out : s.kind) + ")" + (parts.length ? ": " + parts.join(", ") : "") + (s.note ? " (" + s.note + ")" : "") + (s.tip && /^robot_|^quarky|^yrs/.test(t) ? " -- " + s.tip : "");
    }).join("\n");
  }
  var PART_DESC = { wheels: "2 wheels (move forward/back, turn left/right; a 0.6 s turn is about 90 degrees)", led: "one RGB LED (colours)", buzzer: "buzzer (beep)", speaker: "speaker (beeps and sounds)", distance: "distance sensor in front (HC-SR04, cm)", voice: "voice (say speaks out loud)", matrix7x5: "7x5 RGB LED screen (faces, pixels, scrolling text)", touch: "touch sensors", ir: "IR sensors" };
  function robotInfo() {
    var rs = window.robotStudio || {}, p = rs.profile || window.yrsProfile || "", name = "", parts = null;
    if (p && typeof p === "object") { name = p.name || p.id || ""; parts = p.parts || null } else name = String(p || "");
    if (!parts && rs.parts) parts = rs.parts;
    var conn = ($("#conn") || {}).textContent || "", mode = ($("#mode") || {}).value || "sim";
    try { var c = rs.connection && rs.connection(); if (c && c.label) conn = c.label } catch (e) { }
    if (!name && /quarky/i.test(conn)) name = "STEMpedia Quarky";
    var label = name || ({ sim: "Simulator robot", ble: "Bluetooth robot", serial: "USB robot", wifi: "Wi-Fi robot" }[mode] || "robot");
    if (!parts) parts = /quarky/i.test(name) ? ["wheels", "matrix7x5", "speaker"] : ["wheels", "led", "buzzer", "voice", "distance"];
    parts = (Array.isArray(parts) ? parts : [String(parts)]).map(function (x) { return PART_DESC[x] || String(x) });
    return { name: label, connection: conn.trim() || mode, parts: parts };
  }
  function robotText() { var r = robotInfo(); return "Robot: " + r.name + " (connection: " + r.connection + "). Parts: " + r.parts.join("; ") + "." }

  /* ---------- program <-> simple JSON the AI reads and writes ---------- */
  function varName(id) { try { var v = W().getVariableById(id); return v ? v.name : id } catch (e) { return id } }
  function compactFromState(st) {
    var c = catalog(), s = c[st.type], n = { block: st.type };
    Object.keys(st.fields || {}).forEach(function (k) { var v = st.fields[k]; n[k] = v && typeof v === "object" ? (v.name || varName(v.id)) : v });
    Object.keys(st.inputs || {}).forEach(function (k) {
      var i = st.inputs[k], b = i.block || i.shadow; if (!b) return;
      if (s && s.inputs[k] && s.inputs[k].kind === "statement") { n[k] = chainToList(b); return }
      if (b.type === "math_number" && !i.block) n[k] = Number(b.fields && b.fields.NUM);
      else if (b.type === "text" && !i.block) n[k] = String(b.fields && b.fields.TEXT);
      else n[k] = compactFromState(b);
    });
    if (st.type === "text_join" && st.extraState) { var items = []; for (var j = 0; j < (st.extraState.itemCount || 0); j++) { if (n["ADD" + j] !== undefined) items.push(n["ADD" + j]); delete n["ADD" + j] } n.ITEMS = items }
    else if (st.extraState && st.type !== "controls_if" && typeof st.extraState === "object") n.extraState = st.extraState;
    return n;
  }
  function chainToList(b) { var out = []; while (b) { var nx = b.next && b.next.block; var cp = Object.assign({}, b); delete cp.next; out.push(compactFromState(cp)); b = nx } return out }
  function currentProgram() {
    var ws = W(); if (!ws) return [];
    var st = Blockly.serialization.workspaces.save(ws), tops = (st.blocks && st.blocks.blocks) || [];
    return tops.map(function (b) { return chainToList(b) });
  }
  function programText() { var p = currentProgram(); if (!p.length || !p.some(function (x) { return x.length })) return "(the workspace is empty)"; return JSON.stringify(p.length === 1 ? { program: p[0] } : { stacks: p }) }
  function jsCode() { try { return javascript.javascriptGenerator.workspaceToCode(W()) } catch (e) { return "" } }
  function pyCode() { try { if (window.robotStudio && window.robotStudio.pyCode) { var pc = window.robotStudio.pyCode(); if (pc) return pc } } catch (e) { } var t = ($("#py") || {}).textContent || ""; if (t.trim()) return t; try { return python.pythonGenerator.workspaceToCode(W()) } catch (e) { return "" } }

  /* ---------- AI JSON -> Blockly state, keeping only real block types and valid fields ---------- */
  function toState(nodes, warn) {
    var c = catalog();
    function value(v, check, where) {
      if (v === null || v === undefined || v === "") return null;
      if (typeof v === "number" || (typeof v === "string" && /Number/.test(check) && v.trim() !== "" && !isNaN(+v))) return { shadow: { type: "math_number", fields: { NUM: +v } } };
      if (typeof v === "string") return { shadow: { type: "text", fields: { TEXT: v } } };
      if (typeof v === "boolean") return { block: { type: "logic_boolean", fields: { BOOL: v ? "TRUE" : "FALSE" } } };
      if (Array.isArray(v)) { warn("“" + where + "” needed one value, not a list."); return null }
      var b = block(v); if (!b) return null;
      if (c[b.type].kind !== "value") { warn(b.type + " can't go inside “" + where + "”."); return null }
      return { block: b };
    }
    function block(n) {
      if (!n || typeof n !== "object") return null;
      var t = n.block || n.type, s = c[t];
      if (!s) { warn("Skipped a block Robot Studio doesn't have: " + t); return null }
      var st = { type: t }, fields = {}, inputs = {}, extra = null;
      Object.keys(n).forEach(function (k) {
        if (k === "block" || k === "type" || k === "extraState" || k === "ITEMS" || k === "ELSE" || k === "next") return;
        var f = s.fields[k], inp = s.inputs[k];
        if (f) {
          var v = n[k];
          if (f.kind === "dropdown") {
            var o = f.options, sv = String(v).toLowerCase();
            var m = o.filter(function (x) { return String(x.v).toLowerCase() === sv })[0] || o.filter(function (x) { return String(x.l).toLowerCase().indexOf(sv) >= 0 })[0] || o.filter(function (x) { return String(x.v).length > 2 && sv.indexOf(String(x.v).toLowerCase()) >= 0 })[0];
            if (!m) { warn(t + ": “" + v + "” isn't a choice for " + k + ", used “" + o[0].v + "”."); m = o[0] } fields[k] = m.v;
          } else if (f.kind === "variable") fields[k] = { name: String(v || "item") };
          else if (f.kind === "number") fields[k] = isNaN(+v) ? f.def : +v;
          else if (f.kind === "bool") fields[k] = v === true || String(v).toUpperCase() === "TRUE";
          else fields[k] = String(v);
        } else if (inp) {
          if (inp.kind === "statement") { var ch = chain(Array.isArray(n[k]) ? n[k] : [n[k]]); if (ch) inputs[k] = { block: ch } }
          else { var vv = value(n[k], inp.check, t + "." + k); if (vv) inputs[k] = vv }
        } else if (t === "controls_if" && /^(IF|DO)\d+$/.test(k)) { /* handled below */ }
        else warn(t + " has no “" + k + "”, left it out.");
      });
      if (t === "controls_if") {
        var max = 0; Object.keys(n).forEach(function (k) { var m = k.match(/^(?:IF|DO)(\d+)$/); if (m) max = Math.max(max, +m[1]) });
        for (var i = 0; i <= max; i++) {
          if (n["IF" + i] !== undefined) { var cv = value(n["IF" + i], "Boolean", "if"); if (cv) inputs["IF" + i] = cv }
          if (n["DO" + i] !== undefined) { var dc = chain(Array.isArray(n["DO" + i]) ? n["DO" + i] : [n["DO" + i]]); if (dc) inputs["DO" + i] = { block: dc } }
        }
        var hasElse = n.ELSE !== undefined && n.ELSE !== null;
        if (hasElse) { var ec = chain(Array.isArray(n.ELSE) ? n.ELSE : [n.ELSE]); if (ec) inputs.ELSE = { block: ec } }
        if (max > 0 || hasElse) extra = { elseIfCount: max, hasElse: hasElse };
      } else if (t === "text_join" && Array.isArray(n.ITEMS)) {
        n.ITEMS.forEach(function (it, j) { var v = value(it, "", "join"); if (v) inputs["ADD" + j] = v }); extra = { itemCount: n.ITEMS.length };
      } else if (n.extraState && typeof n.extraState === "object") extra = n.extraState;
      if (Object.keys(fields).length) st.fields = fields;
      if (Object.keys(inputs).length) st.inputs = inputs;
      if (extra) st.extraState = extra;
      return st;
    }
    function chain(list) {
      var first = null, last = null;
      (list || []).forEach(function (n) {
        if (Array.isArray(n)) return;
        var b = block(n); if (!b) return;
        if (c[b.type].kind === "value") { warn(b.type + " is a value block, it can't be a step by itself."); return }
        if (!first) first = b; else last.next = { block: b };
        last = b;
      });
      return first;
    }
    return chain(nodes);
  }
  function extractJSON(text) {
    var t = String(text || ""), m = t.match(/```(?:json)?\s*([\s\S]*?)```/i), cand = m ? m[1] : t;
    var a = cand.indexOf("{"), b = cand.lastIndexOf("}");
    if (a < 0 || b <= a) { var la = cand.indexOf("["), lb = cand.lastIndexOf("]"); if (la >= 0 && lb > la) { try { return { program: JSON.parse(cand.slice(la, lb + 1)) } } catch (e) { } } return null }
    try { return JSON.parse(cand.slice(a, b + 1)) } catch (e) { try { return JSON.parse(cand.slice(a, b + 1).replace(/,\s*([}\]])/g, "$1").replace(/[\u201c\u201d]/g, '"')) } catch (e2) { return null } }
  }
  // turn the AI's answer into a checked Blockly workspace state (also takes real Blockly JSON or XML)
  function answerToState(obj, rawText) {
    var warns = [], warn = function (w) { if (warns.indexOf(w) < 0 && warns.length < 8) warns.push(w) };
    var top = null;
    if (obj && (obj.program || obj.stacks)) {
      var stacks = obj.stacks || [obj.program]; var blocks = [];
      stacks.forEach(function (p, i) { var ch = toState(Array.isArray(p) ? p : [p], warn); if (ch) { ch.x = 40 + i * 340; ch.y = 40; blocks.push(ch) } });
      top = { blocks: { languageVersion: 0, blocks: blocks } };
    } else if (obj && obj.blocks && obj.blocks.blocks) top = obj;
    else if (/<xml[\s>]/i.test(rawText || "")) {
      try { var hw = new Blockly.Workspace(); Blockly.Xml.domToWorkspace(Blockly.utils.xml.textToDom(rawText.slice(rawText.search(/<xml[\s>]/i), rawText.lastIndexOf("</xml>") + 6)), hw); top = Blockly.serialization.workspaces.save(hw); hw.dispose() } catch (e) { }
    }
    if (!top || !top.blocks || !top.blocks.blocks || !top.blocks.blocks.length) return { state: null, warns: warns };
    // final check: every block type must be one this studio knows, and it must load in a hidden workspace
    var c = catalog(), bad = [];
    (function scan(b) { if (!b || typeof b !== "object") return; if (b.type && !c[b.type] && !Blockly.Blocks[b.type]) bad.push(b.type); Object.keys(b).forEach(function (k) { if (b[k] && typeof b[k] === "object") scan(b[k]) }) })(top.blocks.blocks);
    if (bad.length) return { state: null, warns: warns.concat(["Unknown blocks: " + bad.join(", ")]) };
    try { var t2 = new Blockly.Workspace(); Blockly.serialization.blocks.append(top.blocks.blocks[0], t2); top.blocks.blocks.slice(1).forEach(function (b) { Blockly.serialization.blocks.append(b, t2) }); var count = t2.getAllBlocks(false).length; t2.dispose(); if (!count) return { state: null, warns: warns } }
    catch (e) { return { state: null, warns: warns.concat(["Those blocks didn't fit together (" + e.message + ")"]) } }
    return { state: top, warns: warns };
  }
  var undoReady = false;
  function loadIntoWorkspace(state) {
    var ws = W(), g = Blockly.utils.idGenerator.genUid();
    Blockly.Events.setGroup(g);
    try {
      ws.getTopBlocks(false).forEach(function (b) { b.dispose(false) });
      (state.blocks.blocks || []).forEach(function (b) { Blockly.serialization.blocks.append(b, ws, { recordUndo: true }) });
    } finally { Blockly.Events.setGroup(false) }
    try { ws.scrollCenter() } catch (e) { }
    undoReady = true;
    return ws.getAllBlocks(false).length;
  }
  function undoLoad() { var ws = W(); if (!ws) return; ws.undo(false); toast("↩ Put your old blocks back") }

  /* ================= talking to the AI ================= */
  var SYS_BASE = "You are the friendly coding helper inside Robot Studio, a free block-coding app (Google Blockly) for toy robots, made by Yathin Pedamallu (a 10-year-old). Kids use it: use short, simple, encouraging sentences, no markdown headings, at most a few short lines. ";
  function safeRule() { return window.yaSafe ? " " + window.yaSafe.rule : " Never help with anything unsafe for kids." }
  function sysPrompt(task) {
    var s = SYS_BASE + robotText() + safeRule();
    if (task === "build" || task === "fix") {
      s += "\n\nYou write programs as JSON in this exact format (and nothing else in the JSON):\n" +
        '{"say":"one short friendly sentence about what you made","program":[ step, step, ... ]}\n' +
        'A step is {"block":"<type>", "<FIELD or INPUT name>": value, ...}. Values: a number, a text string, true/false, or a value block like {"block":"robot_distance"}. Statement inputs (like DO) take a list of steps.\n' +
        "Use ONLY these block types, fields and choices (anything else is thrown away):\n" + catalogText() +
        '\n\nExample: {"say":"Your robot drives in a square!","program":[{"block":"robot_led","COLOR":"green"},{"block":"controls_repeat_ext","TIMES":4,"DO":[{"block":"robot_move","DIR":"forward","SECS":1},{"block":"robot_turn","DIR":"right","SECS":0.6}]},{"block":"robot_beep"}]}\n' +
        "Tips: a personality (like a pet robot dog) = a greeting, then an idle loop (controls_repeat_ext with a big number, or controls_whileUntil with BOOL true) mixing LED colours as faces/moods, beeps as barks or melodies, say for sounds, short turns left/right (0.15-0.3 s) as wiggles, a full spin (2.4 s turn), waits, and random choices with math_random_int. Only use parts the robot has. Keep programs under 40 blocks. Put the JSON in one ```json code block.";
    }
    return s;
  }
  async function askModel(messages) {
    if (prov === "gemini") return askGemini(messages);
    if (!window.YAI) throw new Error("Yathin AI isn't loaded yet. Check that you're online.");
    return await window.YAI.ask(messages, { kid: true });   // Robot Studio is a kids' app: always the kid-safe chat (limits stay the session's)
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
    var r = await fetch("https://generativelanguage.googleapis.com/v1beta/models/" + GEMINI_MODEL + ":generateContent", { method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": key }, body: JSON.stringify({ systemInstruction: { parts: [{ text: sys }] }, contents: contents, generationConfig: { temperature: 0.6, maxOutputTokens: 4096, thinkingConfig: { thinkingBudget: 0 } } }) });
    if (r.status === 429) throw new Error("glimit");
    if (r.status === 400 || r.status === 401 || r.status === 403) { var tx = ""; try { tx = (await r.json()).error.message } catch (e) { } if (/api key|API_KEY|permission|unauth/i.test(tx) || r.status !== 400) { var be = new Error("badkey"); be.google = tx; throw be } throw new Error(tx || "busy") }
    if (!r.ok) throw new Error("busy");
    var j = await r.json(), c = j.candidates && j.candidates[0];
    if (!c || !c.content) { if (c && c.finishReason === "SAFETY" || (j.promptFeedback && j.promptFeedback.blockReason)) return "Let's keep it friendly! Try asking something else about your robot."; throw new Error("busy") }
    return c.content.parts.map(function (p) { return p.text || "" }).join("").trim();
  }

  /* ================= panel UI ================= */
  var panel, logEl, inEl, sendEl, menuEl, pillEl, bodyChat, bodyAg, keyBox, keyOn, buildChip, busy = false, buildMode = false, history = [];
  function logo(p) { return el("span", { class: "aih-logo", html: LOGO[p] }) }
  function build() {
    panel = el("section", { id: "aih", "aria-label": "Ask AI", role: "complementary" });
    pillEl = el("button", { class: "aih-pill", type: "button", "aria-haspopup": "listbox", "aria-expanded": "false", onclick: function (e) { e.stopPropagation(); toggleMenu() } });
    menuEl = el("div", { class: "aih-menu", role: "listbox", "aria-label": "Choose your AI" });
    ["yathin", "gemini", "antigravity"].forEach(function (p) {
      menuEl.append(el("button", { class: "aih-opt", type: "button", role: "option", "data-p": p, onclick: function () { choose(p) } }, [logo(p), el("span", {}, [el("b", { text: PROV[p].name }), el("small", { text: PROV[p].desc })]), el("span", { class: "ck", text: "✓", "aria-hidden": "true" })]));
    });
    var hd = el("div", { class: "aih-hd" }, [pillEl, el("span", { class: "sp" }), el("button", { class: "aih-x", type: "button", title: "Close", "aria-label": "Close", text: "×", onclick: close }), menuEl]);
    // chat body (Yathin AI + Gemini)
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
    buildChip = el("button", { class: "aih-chip", type: "button", html: "🪄 Build it for me", onclick: function () { setBuild(!buildMode) } });
    var acts = el("div", { class: "aih-acts" }, [
      el("button", { class: "aih-chip", type: "button", html: "💡 Explain my program", onclick: function () { run("explain") } }),
      el("button", { class: "aih-chip", type: "button", html: "🔧 Fix my program", onclick: function () { run("fix") } }), buildChip]);
    logEl = el("div", { class: "aih-log", "aria-live": "polite" });
    inEl = el("textarea", { rows: "1", "aria-label": "Message" });
    inEl.addEventListener("input", function () { inEl.style.height = "auto"; inEl.style.height = Math.min(140, inEl.scrollHeight) + "px" });
    inEl.addEventListener("keydown", function (e) { e.stopPropagation(); if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send() } });
    sendEl = el("button", { class: "aih-send", type: "button", "aria-label": "Send", text: "➤", onclick: send });
    bodyChat = el("div", { style: "display:flex;flex-direction:column;flex:1;min-height:0" }, [keyBox, keyOn, acts, logEl, el("div", { class: "aih-in" }, [inEl, sendEl])]);
    bodyAg = agBody();
    panel.append(hd, bodyChat, bodyAg);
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
    var ag = prov === "antigravity";
    bodyChat.style.display = ag ? "none" : "flex"; bodyAg.style.display = ag ? "block" : "none";
    keyBox.style.display = prov === "gemini" && !hasKey() ? "block" : "none";
    keyOn.style.display = prov === "gemini" && hasKey() ? "block" : "none";
    setBuild(buildMode);
  }
  function setBuild(on) {
    buildMode = on; buildChip.classList.toggle("on", on);
    inEl.placeholder = on ? "Like “act like a pet robot dog”" : PROV[prov].ph;
    sendEl.textContent = on ? "Build 🪄" : "➤"; sendEl.classList.toggle("build", on); sendEl.setAttribute("aria-label", on ? "Build" : "Send");
    if (on && panel.classList.contains("on")) inEl.focus();
  }
  function intro() {
    logEl.innerHTML = "";
    if (prov === "antigravity") return;
    var m = el("div", { class: "aih-m a" });
    m.append(el("div", { class: "aih-who" }, [logo(prov), el("b", { text: PROV[prov].name })]));
    m.append(document.createTextNode("Hi! I'm " + PROV[prov].name + ". I can explain your program, fix it, or build one from a sentence. Try one:"));
    var ex = el("div", { class: "aih-ex" });
    ["act like a pet robot dog", "drive in a square and beep", "stop before hitting a wall", "do a happy dance with lights"].forEach(function (t) { ex.append(el("button", { type: "button", text: t, onclick: function () { setBuild(true); inEl.value = t; send() } })) });
    m.append(ex); logEl.append(m);
  }
  function add(cls, text) { var m = el("div", { class: "aih-m " + cls }); if (text != null) m.textContent = text; logEl.append(m); logEl.scrollTop = logEl.scrollHeight; return m }
  function setBusy(b) { busy = b; sendEl.disabled = b; panel.querySelectorAll(".aih-acts .aih-chip").forEach(function (c) { c.disabled = b }) }
  function errorCard(e) {
    var msg = e && e.message || String(e), m = add("e");
    if (msg === "limit") {
      m.textContent = "You've used today's free Yathin AI questions. Your blocks still work: keep coding and press ▶ Run! For more questions, sign in with Google, or switch to Gemini with your own free key.";
      var row = el("div", { class: "row" }); var gb = el("span"); row.append(gb, el("button", { class: "aih-btn ton", type: "button", text: "Use Gemini", onclick: function () { choose("gemini") } })); m.append(row);
      try { if (window.YAI && !window.YAI.user()) window.YAI.button(gb) } catch (x) { }
    } else if (msg === "nokey") { m.textContent = "Paste your free Gemini key above first (it stays on this device)."; refresh() }
    else if (msg === "badkey") { m.textContent = "Google didn't accept that Gemini key" + (e.google ? " (Google said: " + e.google + ")" : "") + ". Check it, or get a new free one at aistudio.google.com/apikey."; if (window.yaKey) window.yaKey.set(""); L.removeItem(KG); refresh() }
    else if (msg === "glimit") m.textContent = "Gemini says slow down (free keys have a limit per minute). Wait a minute and try again. Your blocks still work.";
    else m.textContent = /fetch|network|Failed/i.test(msg) ? "Couldn't reach the AI. Are you online? Your blocks still work." : "The AI is busy right now. Try again in a moment. Your blocks still work.";
  }
  async function run(task, text) {
    if (busy) return;
    if (prov === "antigravity") return;
    if (prov === "gemini" && !hasKey()) { errorCard(new Error("nokey")); return }
    var prog = programText(), empty = prog.indexOf("(the workspace is empty)") === 0, user;
    if (task === "explain") {
      if (empty) { add("a", "Your workspace is empty. Drag some blocks in, or tap 🪄 Build it for me!"); return }
      add("u", "💡 Explain my program"); user = "Explain what this program makes the robot do, step by step, in 2-5 short sentences a kid understands.\nProgram: " + prog;
    } else if (task === "fix") {
      if (empty) { add("a", "There's nothing to fix yet. Drag some blocks in, or tap 🪄 Build it for me!"); return }
      add("u", "🔧 Fix my program" + (text ? ": " + text : ""));
      var tops = W().getTopBlocks(false).length;
      user = "Find mistakes or things that won't work in this program and fix them" + (text ? " (the kid says: " + text + ")" : "") + ". " + (tops > 1 ? "Note: it has " + tops + " separate block stacks; only connected blocks run in order. " : "") + "Reply with the JSON: say = what was wrong and what you changed (1-2 sentences); program = the whole fixed program. If nothing is wrong, say so and return the same program.\nProgram: " + prog + "\nGenerated JavaScript:\n" + jsCode().slice(0, 2500);
    } else if (task === "build") {
      add("u", "🪄 " + text);
      user = "Build a Robot Studio program for this: " + text + (empty ? "" : "\n(Current program, replace it: " + prog + ")");
    } else {
      add("u", text);
      user = text + (empty ? "" : "\n\n(My current program, for context: " + prog + ")");
    }
    if (window.yaSafe && window.yaSafe.check(text || "")) { /* help card shown; still answer kindly */ }
    var think = add("t", PROV[prov].name + " is thinking"); setBusy(true);
    var msgs = [{ role: "system", content: sysPrompt(task) }];
    if (task === "chat") msgs = msgs.concat(history.slice(-6));
    msgs.push({ role: "user", content: user });
    try {
      var out = await askModel(msgs); think.remove();
      if (task === "build" || task === "fix") handleProgram(task, out);
      else { add("a", clean(out) || "Hmm, I didn't get an answer. Try again?"); if (task === "chat") { history.push({ role: "user", content: text }, { role: "assistant", content: out }) } }
    } catch (e) { think.remove(); errorCard(e) }
    finally { setBusy(false) }
  }
  function clean(t) { return String(t || "").replace(/```[\s\S]*?```/g, "").replace(/^#+\s*/gm, "").replace(/\*\*(.*?)\*\*/g, "$1").trim() }
  function handleProgram(task, out) {
    var obj = extractJSON(out), res = answerToState(obj, out), say = (obj && obj.say) || clean(out).split("\n")[0];
    if (!res.state) { add("a", (task === "fix" ? "I couldn't make a fixed version that fits Robot Studio's blocks. " : "I couldn't turn that into Robot Studio blocks. ") + "Try saying it another way!" + (res.warns.length ? "\n(" + res.warns.join(" ") + ")" : "")); return }
    var m = add("a", (say || "Here's your program!")), n = 0;
    function apply(btn) { n = loadIntoWorkspace(res.state); btn.replaceWith(el("span", { text: "✅ Loaded " + n + " blocks. Press ▶ Run to try it!" })); undo.style.display = "" }
    var row = el("div", { class: "row" }), applyB = el("button", { class: "aih-btn", type: "button", text: task === "fix" ? "Apply fix" : "Put the blocks in" }), undo = el("button", { class: "aih-btn out", type: "button", text: "↩ Undo", style: "display:none", onclick: function () { undoLoad(); undo.disabled = true } });
    applyB.onclick = function () { apply(applyB) };
    row.append(applyB, undo); m.append(row);
    if (res.warns.length) m.append(el("div", { style: "font-size:12px;opacity:.75;margin-top:6px", text: "Note: " + res.warns.join(" ") }));
    if (task === "build") apply(applyB);   // build: load right away, one tap on Undo brings the old blocks back
    logEl.scrollTop = logEl.scrollHeight;
  }
  function send() {
    var t = inEl.value.trim(); if (!t || busy) return;
    inEl.value = ""; inEl.style.height = "auto";
    if (buildMode || /^(build|make|create|program)\b.*\b(robot|program|blocks?)\b|^act like\b/i.test(t)) { setBuild(false); run("build", t) } else run("chat", t);
  }
  function open() { if (!panel) build(); panel.classList.add("on"); var b = $("#aiBtn"); if (b) b.setAttribute("aria-expanded", "true"); setTimeout(function () { if (prov !== "antigravity") inEl.focus() }, 230) }
  function close() { if (!panel) return; panel.classList.remove("on"); var b = $("#aiBtn"); if (b) { b.setAttribute("aria-expanded", "false"); b.focus() } }

  /* ================= Google Antigravity hand-off ================= */
  var agReq;
  function agBody() {
    agReq = el("textarea", { placeholder: "What should Antigravity help with? Like “make my robot act like a pet dog” or “add obstacle avoiding”", "aria-label": "Your request for Antigravity" });
    agReq.addEventListener("keydown", function (e) { e.stopPropagation() });
    var out = el("div");
    var go = el("button", { class: "aih-btn big", type: "button", html: "🚀 Build with Antigravity", onclick: function () { agHandoff(out) } });
    return el("div", { class: "aih-ag" }, [
      el("div", { class: "aih-who" }, [logo("antigravity"), el("b", { text: "Google Antigravity" }), el("span", { class: "tag", text: "Opens the Antigravity desktop app" })]),
      el("div", { html: "<b>Google Antigravity</b> is Google's free AI coding app for your computer. Robot Studio hands it your project:" }),
      el("ol", { html: "<li>Downloads a zip with your blocks, the Python and JavaScript code, a README and <b>PROMPT.md</b> (your robot's parts and your request).</li><li>Copies the prompt so you can paste it.</li><li>Opens the Antigravity desktop app with the prompt ready.</li>" }),
      agReq, go,
      el("div", { class: "note", html: 'Don\'t have it? <a href="' + AG_DOWNLOAD + '" target="_blank" rel="noopener">Get Antigravity</a> (free, for Windows, Mac and Linux). When it\'s done, open the new <code>program.yrobot</code> with 📂 Open.' }), out]);
  }
  function projectName() { try { if (window.robotStudio && window.robotStudio.name) { var nm = window.robotStudio.name(); if (nm) return nm } } catch (e) { } try { return (JSON.parse(L.getItem("yrs-autosave") || "{}").name || "my-robot") } catch (e) { return "my-robot" } }
  function promptMd(req) {
    var r = robotInfo();
    return "# Robot Studio project: " + projectName() + "\n\n" +
      "I'm making a robot program in **Robot Studio** (https://yathinlooops.pages.dev/yathinai/robot/studio/), a free Blockly block-coding app for toy robots made by Yathin Pedamallu. Please help me with it.\n\n" +
      "## What I want\n" + (req || "Explain my program and make it better.") + "\n\n" +
      "## My robot\n- " + r.name + " (connection: " + r.connection + ")\n" + r.parts.map(function (p) { return "- " + p }).join("\n") + "\n\n" +
      "## Files in this folder\n- `program.yrobot`: the project file Robot Studio opens (📂 Open → Open a file…). Its `workspace` is Blockly JSON.\n- `program.blocks.xml`: the same blocks as Blockly XML.\n- `program.simple.json`: the blocks in a simple step list.\n- `program.py`: the program in Python for `yathin_robot.py` (https://yathinlooops.pages.dev/yathinai/robot/yathin_robot.py) on a Raspberry Pi.\n- `program.js`: the JavaScript Robot Studio runs (calls like `await robot.move(\"forward\", 1)`).\n\n" +
      "## Blocks Robot Studio has\nOnly these block types work (fields and choices shown):\n" + catalogText() + "\n\n" +
      "## Please give back\n1. An updated `program.yrobot` (same format: {\"app\":\"yathin-robot-studio\",\"v\":1,\"name\":...,\"workspace\":<Blockly JSON>}) using only the blocks above, so I can open it in Robot Studio.\n2. The matching `program.py`.\n3. A short, kid-friendly explanation of what changed.\n\nKeep it safe and simple: this is for a kid's toy robot.\n";
  }
  function readme() {
    return "# " + projectName() + " (from Robot Studio)\n\nMade with Robot Studio by Yathin Pedamallu: https://yathinlooops.pages.dev/yathinai/robot/studio/\n\n" +
      "## Use it with Google Antigravity\n1. Unzip this folder.\n2. Open the Antigravity desktop app (get it free at " + AG_DOWNLOAD + ") and open this folder.\n3. Paste the prompt (Robot Studio copied it for you) or say: \"Read PROMPT.md and do what it asks\".\n4. Back in Robot Studio, press 📂 Open → Open a file… and pick the new `program.yrobot`.\n\n" +
      "## Files\n- program.yrobot: open in Robot Studio\n- program.blocks.xml / program.simple.json: your blocks\n- program.py: Python for yathin_robot.py on a Raspberry Pi\n- program.js: the JavaScript Robot Studio runs\n- PROMPT.md: what to ask the AI\n";
  }
  // tiny zip writer (stored, no compression)
  var CRC = (function () { var t = [], c; for (var n = 0; n < 256; n++) { c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0 } return t })();
  function crc32(u) { var c = 0xFFFFFFFF; for (var i = 0; i < u.length; i++) c = CRC[(c ^ u[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0 }
  function makeZip(files) {
    var enc = new TextEncoder(), parts = [], central = [], off = 0, d = new Date();
    var dt = ((d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1)) & 0xFFFF, dd = (((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate()) & 0xFFFF;
    files.forEach(function (f) {
      var name = enc.encode(f.name), data = typeof f.data === "string" ? enc.encode(f.data) : f.data, crc = crc32(data);
      var h = new DataView(new ArrayBuffer(30)); h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true); h.setUint16(10, dt, true); h.setUint16(12, dd, true); h.setUint32(14, crc, true); h.setUint32(18, data.length, true); h.setUint32(22, data.length, true); h.setUint16(26, name.length, true); h.setUint16(28, 0, true);
      parts.push(new Uint8Array(h.buffer), name, data);
      var c = new DataView(new ArrayBuffer(46)); c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(10, 0, true); c.setUint16(12, dt, true); c.setUint16(14, dd, true); c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true); c.setUint16(28, name.length, true); c.setUint32(42, off, true);
      central.push(new Uint8Array(c.buffer), name);
      off += 30 + name.length + data.length;
    });
    var csize = central.reduce(function (s, a) { return s + a.length }, 0), e = new DataView(new ArrayBuffer(22));
    e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, csize, true); e.setUint32(16, off, true);
    return new Blob(parts.concat(central, [new Uint8Array(e.buffer)]), { type: "application/zip" });
  }
  function projectFiles(req) {
    var ws = W(), st = Blockly.serialization.workspaces.save(ws), xml = "";
    try { xml = Blockly.Xml.domToPrettyText(Blockly.Xml.workspaceToDom(ws)) } catch (e) { }
    var name = projectName();
    return [
      { name: "PROMPT.md", data: promptMd(req) }, { name: "README.md", data: readme() },
      { name: "program.yrobot", data: JSON.stringify({ app: "yathin-robot-studio", v: 1, name: name, saved: Date.now(), workspace: st }, null, 2) },
      { name: "program.blocks.xml", data: xml }, { name: "program.simple.json", data: JSON.stringify({ program: currentProgram() }, null, 2) },
      { name: "program.py", data: pyCode() }, { name: "program.js", data: jsCode() }
    ];
  }
  async function copyText(t) {
    try { await navigator.clipboard.writeText(t); return true } catch (e) { }
    try { var ta = el("textarea", { style: "position:fixed;left:-9999px" }); ta.value = t; document.body.append(ta); ta.select(); var ok = document.execCommand("copy"); ta.remove(); return ok } catch (e) { return false }
  }
  async function agHandoff(out) {
    var req = agReq.value.trim(), files = projectFiles(req), slug = projectName().replace(/[^\w-]+/g, "-").replace(/^-|-$/g, "").toLowerCase() || "my-robot";
    var zipName = "robot-studio-" + slug + "-antigravity.zip", blob = makeZip(files), a = el("a", { href: URL.createObjectURL(blob), download: zipName });
    document.body.append(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href) }, 60000);
    var full = files[0].data, copied = await copyText(full);
    var short = "Help me with my Robot Studio robot program. Unzip " + zipName + " (in my Downloads), open the folder, read PROMPT.md and do what it asks." + (req ? " My request: " + req.slice(0, 400) : "");
    var url = "antigravity://open?prompt=" + encodeURIComponent(short), left = false;
    var onBlur = function () { left = true }; window.addEventListener("blur", onBlur, { once: true });
    var la = el("a", { href: url }); document.body.append(la); la.click(); la.remove();
    window.__yrsAgLast = { zipName: zipName, url: url, copied: copied, files: files.map(function (f) { return f.name }) };
    out.innerHTML = "";
    var box = el("div", { class: "done" });
    box.append(el("div", { html: "✅ Downloaded <b>" + zipName.replace(/[<>&]/g, "") + "</b>" + (copied ? " and copied the prompt." : ".") + "<br>🚀 Opening the Antigravity desktop app…" }));
    out.append(box);
    setTimeout(function () {
      window.removeEventListener("blur", onBlur);
      var row = el("div", { class: "row", style: "display:flex;gap:8px;flex-wrap:wrap;margin-top:10px" });
      row.append(el("a", { class: "aih-btn", href: AG_DOWNLOAD, target: "_blank", rel: "noopener", text: left ? "Get Antigravity" : "Didn't open? Get Antigravity" }),
        el("button", { class: "aih-btn out", type: "button", text: "Copy prompt again", onclick: function () { copyText(full).then(function (ok) { toast(ok ? "Prompt copied" : "Couldn't copy") }) } }));
      box.append(el("div", { style: "margin-top:8px", text: left ? "In Antigravity, open the unzipped folder and send the prompt." : "If nothing opened, Antigravity isn't installed yet. It's a free download." }), row);
    }, 1600);
  }

  /* ================= hook up the header button ================= */
  function hook() {
    var b = $("#aiBtn");
    if (!b) { var tools = $("header .tools"); if (!tools) return; b = el("button", { class: "b tonal rp", id: "aiBtn", type: "button", html: '<span class="i" aria-hidden="true">✨</span><span>Ask AI</span>' }); tools.insertBefore(b, tools.firstChild) }
    b.setAttribute("aria-expanded", "false"); b.setAttribute("aria-controls", "aih");
    b.onclick = function () { panel && panel.classList.contains("on") ? close() : open() };
  }
  window.yrsAI = { open: open, close: close, choose: choose, catalog: catalog, catalogText: catalogText, currentProgram: currentProgram, answerToState: answerToState, extractJSON: extractJSON, load: loadIntoWorkspace, undo: undoLoad, robot: robotInfo, projectFiles: projectFiles, makeZip: makeZip, provider: function () { return prov } };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", hook); else hook();
  if (/[?&]ai=1\b/.test(location.search)) setTimeout(open, 300);
})();
