/* Robot Studio storage: projects of any size in IndexedDB (localStorage only as a small backup), Save to a file on the
   computer (re-saves to the same file with Ctrl+S where the browser allows), Save to GitHub, and "Export for coding tools"
   (a .zip with the program in every language, the robot's parts and how to run it). Loaded before studio.js.
   Robot Studio · made by Yathin Pedamallu · Part of Yathin Looops */
(function () {
  "use strict";
  const RS = window.robotStudio = window.robotStudio || {};
  const DB = "robot-studio", ST = "kv";
  let dbp = null;
  function db() {
    if (dbp) return dbp;
    dbp = new Promise((res, rej) => { if (!window.indexedDB) return rej(new Error("no IndexedDB")); const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => r.result.createObjectStore(ST); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error) });
    dbp.catch(() => { dbp = null });
    return dbp;
  }
  const tx = (mode, fn) => db().then(d => new Promise((res, rej) => { const t = d.transaction(ST, mode), s = t.objectStore(ST); let out; const r = fn(s); if (r) r.onsuccess = () => out = r.result; t.oncomplete = () => res(out); t.onerror = t.onabort = () => rej(t.error) }));
  const get = k => tx("readonly", s => s.get(k)), put = (k, v) => tx("readwrite", s => s.put(v, k)), del = k => tx("readwrite", s => s.delete(k));
  /* projects: "p:<name>" → { app, v, name, saved, workspace, extras } */
  const store = {
    ok: !!window.indexedDB,
    async autosave(data) { try { await put("autosave", Object.assign({ saved: Date.now() }, data)); return true } catch (e) { return false } },
    async loadAutosave() { try { return await get("autosave") } catch (e) { return null } },
    async save(p) { await put("p:" + p.name, p) },
    async get(name) { try { return await get("p:" + name) } catch (e) { return null } },
    async remove(name) { await del("p:" + name) },
    async list() {
      try { const keys = await tx("readonly", s => s.getAllKeys()); const out = {}; for (const k of keys || []) if (String(k).startsWith("p:")) { const p = await get(k); if (p) out[p.name] = p } return out }
      catch (e) { return null }
    },
    async migrate() {   // old programs saved in localStorage move into IndexedDB once
      try { if (localStorage.getItem("yrs-migrated") === "1") return; const old = JSON.parse(localStorage.getItem("yrs-projects") || "{}"); for (const n in old) if (old[n] && old[n].workspace) await put("p:" + n, old[n]); localStorage.setItem("yrs-migrated", "1") } catch (e) { }
    }
  };
  RS.store = store;
  /* other parts of the Studio (the Stage) can add their own data to each project */
  const extras = {};
  RS.addProjectPart = (name, part) => { extras[name] = part };
  RS.projectExtras = () => { const o = {}; for (const n in extras) try { o[n] = extras[n].save() } catch (e) { } return o };
  RS.loadProjectExtras = data => { for (const n in extras) try { if (data && n in data) extras[n].load(data[n]) } catch (e) { console.error(e) } };

  /* ---------- tiny zip (stored) ---------- */
  const CRC = (() => { const t = new Uint32Array(256); for (let i = 0; i < 256; i++) { let c = i; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[i] = c >>> 0 } return t })();
  const crc32 = b => { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0 };
  function zip(files) {   // [{ name, text|bytes }]
    const enc = new TextEncoder(), parts = [], central = []; let off = 0;
    const d = new Date(), time = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1), date = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
    for (const f of files) {
      const name = enc.encode(f.name), data = f.bytes || enc.encode(f.text || ""), crc = crc32(data);
      const h = new DataView(new ArrayBuffer(30)); h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(10, time, true); h.setUint16(12, date, true); h.setUint32(14, crc, true); h.setUint32(18, data.length, true); h.setUint32(22, data.length, true); h.setUint16(26, name.length, true);
      parts.push(new Uint8Array(h.buffer), name, data);
      const c = new DataView(new ArrayBuffer(46)); c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(12, time, true); c.setUint16(14, date, true); c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true); c.setUint16(28, name.length, true); c.setUint32(42, off, true);
      central.push(new Uint8Array(c.buffer), name); off += 30 + name.length + data.length;
    }
    const csize = central.reduce((s, x) => s + x.length, 0), e = new DataView(new ArrayBuffer(22));
    e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, csize, true); e.setUint32(16, off, true);
    return new Blob(parts.concat(central, [new Uint8Array(e.buffer)]), { type: "application/zip" });
  }
  RS.zip = zip;

  /* ---------- the project in every language, for coding tools ---------- */
  function projectFiles() {
    const name = RS.name ? RS.name() : "My robot", base = RS.fileBase ? RS.fileBase() : "my_robot", p = RS.profile || { name: "Simulator", parts: [] };
    const code = l => RS.code ? RS.code(l) : "";
    const data = RS.projectData ? RS.projectData() : null;
    const parts = (p.parts || []).map(x => "- " + ((RS.PART_NAMES && RS.PART_NAMES[x]) || x)).join("\n") || "- (none)";
    const files = [
      { name: base + "/program.yrobot", text: JSON.stringify(data, null, 1) },
      { name: base + "/python/" + base + ".py", text: code("py") },
      { name: base + "/javascript/program.js", text: code("js") },
      { name: base + "/arduino/" + base + "/" + base + ".ino", text: code("cpp") },
      { name: base + "/micropython/main.py", text: code("mpy") },
      { name: base + "/ROBOT.md", text: `# The robot: ${p.name}\n\nParts:\n${parts}\n\n${p.how ? p.how + "\n\n" : ""}## Robot Studio protocol (USB serial 115200 or Bluetooth UART)\nOne command per line, one reply line:\n\n\`\`\`\nPING · CAPS? · M F|B ms · T L|R degrees · S · V speed% · GO F|B|L|R speed% · W left% right%\nLED 1 color | LED 0 · LB % · BEEP ms · TONE hz ms · D? → D cm · IR? L|R · LIGHT? · TOUCH? · BTN? A|B · TILT? dir\nMX row,row,row,row,row color (7x5, '1' = on) · PX x y color|off · CLR · SB % · TXT text · SERVO n angle\n\`\`\`\n` },
      { name: base + "/README.md", text: `# ${name}\n\nMade with [Robot Studio](https://yathinlooops.pages.dev/yathinai/robot/studio/) (made by Yathin Pedamallu).\nRobot: **${p.name}**. See ROBOT.md for its parts.\n\n## What's here\n- \`program.yrobot\`: the blocks. Open it in Robot Studio (📂 Open → Open a file…).\n- \`python/${base}.py\`: Python for a Raspberry Pi / computer with [yathin_robot.py](https://yathinlooops.pages.dev/yathinai/robot/yathin_robot.py).\n- \`javascript/program.js\`: JavaScript for the Robot Studio robot API.\n- \`arduino/${base}/${base}.ino\`: Arduino C++ (Uno/Nano/ESP32): open in the Arduino IDE, Upload.\n- \`micropython/main.py\`: MicroPython for ESP32 / Raspberry Pi Pico (Thonny: save on the board as main.py).\n\n## Working on it with a coding tool (VS Code, Antigravity, Copilot, Cursor…)\nOpen this folder and ask, for example: "Read README.md and ROBOT.md, then make the robot follow a line."\nKeep \`program.yrobot\` if you want to open the blocks again in Robot Studio.\n` }
    ];
    if (p.builder && RS.firmware) {
      const cfg = Object.assign({}, p.builder, { parts: p.builder.partsPicked || p.parts || [] });
      try { if (RS.firmware.BOARDS[cfg.board].lang.includes("ino")) files.push({ name: base + "/firmware/robot_firmware/robot_firmware.ino", text: RS.firmware.ino(cfg) }) } catch (e) { }
      try { if (RS.firmware.BOARDS[cfg.board].lang.includes("mpy")) files.push({ name: base + "/firmware/main.py", text: RS.firmware.mpy(cfg) }) } catch (e) { }
    }
    return { name, base, files };
  }
  const dl = (name, blob) => { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove() }, 2000) };
  RS.exportZip = function () { const { base, files } = projectFiles(); dl(base + ".zip", zip(files)); return base + ".zip" };

  /* ---------- Save to GitHub: sign in with GitHub (when Yathin AI's GitHub app is on), otherwise zip + GitHub's new-repository page ---------- */
  const BRAIN = "https://yathin-ai.yathinlooops.workers.dev";
  const W = o => fetch(BRAIN, { method: "POST", headers: { "Content-Type": "text/plain" }, body: JSON.stringify(Object.assign({ mode: "gh" }, o)) }).then(r => r.json());
  const b64 = t => { const u = new TextEncoder().encode(t); let s = ""; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(s) };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  function dialog(html) { let d = document.getElementById("ghDlg"); if (!d) { d = document.createElement("dialog"); d.id = "ghDlg"; document.body.append(d) } d.innerHTML = html + '<div class="row"><button class="db pri" id="ghClose">Close</button></div>'; d.querySelector("#ghClose").onclick = () => d.close(); if (!d.open) d.showModal(); return d }
  RS.saveToGitHub = async function () {
    const { name, base, files } = projectFiles(), repoName = ("robot-studio-" + base).replace(/_/g, "-").slice(0, 90);
    let on = false; try { on = !!(await W({ op: "config" })).on } catch (e) { }
    const manual = () => {
      dl(base + ".zip", zip(files));
      const url = "https://github.com/new?name=" + encodeURIComponent(repoName) + "&description=" + encodeURIComponent((name + " · robot program made with Robot Studio").slice(0, 300));
      window.open(url, "_blank", "noopener");
      dialog(`<h3>🐙 Save to GitHub</h3><p>1. GitHub opened in a new tab with the name <b>${esc(repoName)}</b>. Sign in, press <b>Create repository</b>.</p><p>2. Unzip <b>${esc(base)}.zip</b> (it's in your Downloads).</p><p>3. On the new repository page click <b>uploading an existing file</b>, drag in everything from the folder, then <b>Commit changes</b>.</p><p style="font-size:13px;color:var(--md-on-surface-variant)">GitHub accounts are for ages 13 and up: ask a grown-up if you're younger.</p><div class="row" style="justify-content:flex-start"><a class="db" href="${esc(url)}" target="_blank" rel="noopener">Open GitHub again</a></div>`);
    };
    if (!on) return manual();
    const d = dialog('<h3>🐙 Save to GitHub</h3><div id="ghBody"><p>Connecting to GitHub…</p></div>'), say = h => { const b = d.querySelector("#ghBody"); if (b) b.innerHTML = h };
    try {
      let tok = null; try { tok = sessionStorage.getItem("yrs-gh") } catch (e) { }
      if (!tok) {
        const s = await W({ op: "start" }); if (!s.device_code) throw new Error(s.message || s.error || "GitHub sign-in isn't available right now");
        say(`<p>1. Copy this code: <b style="font:700 20px var(--mono)">${esc(s.user_code)}</b></p><p>2. <a class="db pri" href="${esc(s.verification_uri)}" target="_blank" rel="noopener">Open GitHub</a>, paste it and press <b>Authorize</b>.</p><p>Waiting for GitHub…</p>`);
        try { await navigator.clipboard.writeText(s.user_code) } catch (e) { }
        let iv = (s.interval || 5) * 1000; const end = Date.now() + (s.expires_in || 900) * 1000;
        while (!tok && Date.now() < end && d.open) { await new Promise(r => setTimeout(r, iv)); const j = await W({ op: "poll", device_code: s.device_code }).catch(() => ({})); if (j.access_token) tok = j.access_token; else if (j.error === "slow_down") iv += 5000; else if (j.error && !/pending|slow_down|rate/.test(j.error)) throw new Error(j.error) }
        if (!tok) return; try { sessionStorage.setItem("yrs-gh", tok) } catch (e) { }
      }
      const H = { Authorization: "Bearer " + tok, Accept: "application/vnd.github+json", "Content-Type": "application/json" };
      say("<p>Creating the repository…</p>");
      let repo = null;
      for (let i = 0; i < 4 && !repo; i++) { const r = await fetch("https://api.github.com/user/repos", { method: "POST", headers: H, body: JSON.stringify({ name: i ? repoName + "-" + (i + 1) : repoName, description: (name + " · robot program made with Robot Studio").slice(0, 300), auto_init: false }) }); if (r.status === 401) { try { sessionStorage.removeItem("yrs-gh") } catch (e) { } throw new Error("GitHub sign-in expired. Try again.") } if (r.ok) repo = await r.json(); else if (r.status !== 422) throw new Error("GitHub said no (" + r.status + ").") }
      for (let i = 0; i < files.length; i++) { say(`<p>Uploading ${i + 1} of ${files.length}…</p>`); const path = files[i].name.replace(/^[^/]+\//, ""); const r = await fetch(`https://api.github.com/repos/${repo.full_name}/contents/${path.split("/").map(encodeURIComponent).join("/")}`, { method: "PUT", headers: H, body: JSON.stringify({ message: "Add " + path + " (made with Robot Studio)", content: b64(files[i].text) }) }); if (!r.ok) throw new Error("Upload of " + path + " failed (" + r.status + ").") }
      say(`<p>✅ Saved to <a href="${esc(repo.html_url)}" target="_blank" rel="noopener">${esc(repo.full_name)}</a>.</p>`);
    } catch (e) { say(`<p>${esc(e.message || e)}</p><p><button class="db" id="ghMan">Download zip + open GitHub instead</button></p>`); const b = d.querySelector("#ghMan"); if (b) b.onclick = () => { d.close(); manual() } }
  };

  /* ---------- a real file on the computer ---------- */
  let fileHandle = null;
  RS.saveFile = async function (data, suggested) {
    const text = JSON.stringify(data, null, 1);
    if (window.showSaveFilePicker) {
      try {
        if (!fileHandle) fileHandle = await showSaveFilePicker({ suggestedName: suggested, types: [{ description: "Robot Studio program", accept: { "application/json": [".yrobot"] } }] });
        const w = await fileHandle.createWritable(); await w.write(text); await w.close(); return "file:" + fileHandle.name;
      } catch (e) { if (e && e.name === "AbortError") return "cancel"; fileHandle = null }
    }
    dl(suggested, new Blob([text], { type: "application/json" })); return "download";
  };
  RS.forgetFile = () => { fileHandle = null };

  /* ---------- no size limit: very long block stacks ----------
     Blockly saves and turns blocks into code one "next" block at a time by recursion, so a stack of a few thousand
     blocks runs out of call stack. Code generation walks stacks in a loop instead (below), and a program that is too
     long for Blockly's own save is kept in a flat form (one list per stack) that loads back block by block. */
  if (window.Blockly && Blockly.CodeGenerator) {
    const proto = Blockly.CodeGenerator.prototype, orig = proto.blockToCode;
    proto.blockToCode = function (block, thisOnly) {
      if (thisOnly || !block || block.outputConnection || !block.getNextBlock || !block.getNextBlock()) return orig.call(this, block, thisOnly);
      let code = "";
      for (let b = block; b; b = b.getNextBlock()) { const c = orig.call(this, b, true); if (Array.isArray(c)) return orig.call(this, block, thisOnly); code += c || "" }
      return code;
    };
  }
  function shallow(b) {
    const st = { type: b.type, id: b.id };
    if (b.saveExtraState) { const e = b.saveExtraState(); if (e != null) st.extraState = e } else if (b.mutationToDom) { const m = b.mutationToDom(); if (m) st.extraState = Blockly.Xml.domToText(m) }
    if (b.isCollapsed()) st.collapsed = true; if (b.isEnabled && !b.isEnabled()) st.enabled = false; if (b.isShadow()) st.shadow = true;
    const fields = {}; b.inputList.forEach(inp => inp.fieldRow.forEach(f => { if (f.name && f.isSerializable && f.isSerializable()) fields[f.name] = f.saveState(true) })); if (Object.keys(fields).length) st.fields = fields;
    const inputs = {}, chains = {};
    b.inputList.forEach(inp => {
      if (!inp.connection) return; const t = inp.connection.targetBlock(), sh = inp.connection.getShadowState ? inp.connection.getShadowState(true) : null;
      if (inp.type === ((Blockly.inputs && Blockly.inputs.inputTypes) || Blockly.inputTypes).STATEMENT) { if (t) chains[inp.name] = chainOf(t); if (sh) inputs[inp.name] = { shadow: sh } }
      else if (t || sh) { const o = {}; if (t) o.block = Blockly.serialization.blocks.save(t, { addCoordinates: false, addNextBlocks: false }); if (sh) o.shadow = sh; inputs[inp.name] = o }
    });
    if (Object.keys(inputs).length) st.inputs = inputs; if (Object.keys(chains).length) st.chains = chains;
    return st;
  }
  function chainOf(top) { const out = []; for (let b = top; b; b = b.getNextBlock()) out.push(shallow(b)); return out }
  function longestStack(ws) { let max = 0; ws.getAllBlocks(false).forEach(b => { if (b.getPreviousBlock && b.previousConnection && b.previousConnection.targetBlock() && b.getPreviousBlock() && b.getPreviousBlock().getNextBlock() === b) return; let n = 0; for (let x = b; x; x = x.getNextBlock()) n++; if (n > max) max = n }); return max }
  RS.saveWorkspace = function (ws) {
    // nested JSON gets 2 levels deeper per block in a stack; JSON.stringify and IndexedDB give up past ~2,000, so long stacks use the flat form
    let flat = longestStack(ws) > 300;
    if (!flat) try { return Blockly.serialization.workspaces.save(ws) } catch (e) { if (!(e instanceof RangeError)) throw e; flat = true }
    {
      return { robotStudioFlat: 1, variables: ws.getAllVariables().map(v => ({ name: v.name, id: v.getId(), type: v.type || "" })), stacks: ws.getTopBlocks(false).map(t => { const xy = t.getRelativeToSurfaceXY(); return { x: Math.round(xy.x), y: Math.round(xy.y), chain: chainOf(t) } }) };
    }
  };
  // flat → Blockly's nested form, built from the bottom of each stack up (no recursion over stack length), then Blockly's fast loader
  function nest(chain) {
    let node = null;
    for (let i = chain.length - 1; i >= 0; i--) {
      const st = Object.assign({}, chain[i]), chains = st.chains; delete st.chains;
      if (chains) { st.inputs = Object.assign({}, st.inputs || {}); for (const n in chains) st.inputs[n] = Object.assign({}, st.inputs[n] || {}, { block: nest(chains[n]) }) }
      if (node) st.next = { block: node };
      node = st;
    }
    return node;
  }
  RS.loadWorkspace = function (state, ws) {
    if (!state || !state.robotStudioFlat) return Blockly.serialization.workspaces.load(state, ws);
    const blocks = (state.stacks || []).map(s => Object.assign(nest(s.chain) || {}, { x: s.x || 0, y: s.y || 0 })).filter(b => b.type);
    return Blockly.serialization.workspaces.load({ blocks: { languageVersion: 0, blocks }, variables: state.variables || [] }, ws);
  };
  store.migrate();
})();
