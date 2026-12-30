/* Site from Scratch · Robot mode: connect a real robot (USB cable, Bluetooth, Wi-Fi) or use the simulator, and drive it with your own
   Python or JavaScript. The robot list, auto-detect and the links (Web Serial, Web Bluetooth, Quarky's packets, HTTP to an ESP32 / Pi)
   come from Robot Studio (/yathinai/robot/studio/robots.js + robot-link.js), so both apps talk to robots the same way.
   Python runs in MicroPython (WebAssembly) on this page; robot calls are awaited for you. Made by Yathin Pedamallu · Part of Yathin Looops */

const RS = () => window.robotStudio || {};
const MPY_URL = "https://cdn.jsdelivr.net/npm/@micropython/micropython-webassembly-pyscript@1.29.0-6/micropython.mjs";
const SIM_CM_PER_SEC = 25, TURN_DEG_PER_SEC = 150;   // same as Robot Studio and its firmware (90° in 0.6 s)
const COLORS = { red: "#ef4444", orange: "#f97316", yellow: "#facc15", green: "#22c55e", cyan: "#06b6d4", blue: "#3b82f6", purple: "#a855f7", pink: "#ec4899", white: "#ffffff" };
const CONN = { sim: ["🖥️", "Simulator"], serial: ["🔌", "USB cable"], ble: ["🔵", "Bluetooth"], wifi: ["📶", "Wi-Fi"], btc: ["🔗", "BT Classic"] };
const ROBOTS = ["sim", "quarky", "yathin_uno", "yathin_esp32", "pi", "microbit", "pico"];
const sleep = ms => new Promise(r => setTimeout(r, ms));

export function createRobotMode(app) {
  const { $, el, esc, toast } = app;
  const log = (t, cls) => app.line(cls === "e" ? "err" : cls === "s" ? "ok" : "info", String(t));
  let hw = null, connecting = 0, running = false, stopped = false, stopWake = [], speedPct = 100;
  const hwNo = new Set();

  /* ---------- which robot ---------- */
  function profile() {
    const P = app.project(); if (!P) return null;
    if (P.mode === "bot") return app.botProfile ? app.botProfile() : null;
    const get = RS().getProfile; return get ? get(P.robot || "sim") : { id: "sim", name: "Simulator", icon: "🖥️", parts: [], conn: ["sim"], how: "" };
  }
  function connOptions(p) {
    const c = ["sim"].concat((p && p.conn || []).filter(x => x !== "sim"));
    if (c.includes("serial") && p && !["quarky", "microbit", "pico"].includes(p.id) && !(p.builder && p.builder.board === "pico")) c.push("btc");   // HC-05 / HC-06 show up as serial ports
    return c;
  }
  const conn = () => { const P = app.project(), o = connOptions(profile()); return o.includes(P.conn) ? P.conn : "sim" };

  /* ---------- the link (shared with Robot Studio) ---------- */
  const helpText = {
    nousb: "USB needs Chrome or Edge on a computer (not on phones or Safari). Try 🔵 Bluetooth.",
    noble: "Bluetooth needs Chrome or Edge on Windows, Mac, ChromeOS or Android, with Bluetooth turned on. Turn the robot on and keep it close.",
    nodevice: "No robot picked. Plug in the cable (a data cable, not a charge-only one), turn the robot on, press Connect and pick its port.",
    busy: "The port is busy: close Robot Studio, the Arduino Serial Monitor or other tabs using the robot, then Connect again."
  };
  // the shared link reads localStorage, which throws when the browser blocks storage: without a link only real robots are off, the app still opens
  const LINK = (() => { try { return window.YRLink ? window.YRLink.create({
    log, toast: t => toast(t), showHelp: why => { if (helpText[why]) log("💡 " + helpText[why]) },
    lost: (why, src) => { if (!hw || (src && hw.port !== src && hw.dev !== src)) return; const h = hw; hw = null; try { h.link && h.link.kill() } catch (e) { } try { h.close(true) } catch (e) { } if (running) stop(); log("⚠️ " + why, "e"); draw() },
    setProfile: id => { const P = app.project(); if (P && P.mode === "robot" && P.robot !== id && ROBOTS.includes(id)) { P.robot = id; app.save(); log("🤖 Found a " + RS().getProfile(id).name); draw() } },
    RS: () => ({ detectProfile: RS().detectProfile, profile: profile(), capsProfile: caps => log("🤖 The robot says it has: " + String(caps).replace(/^CAPS\s*/, "")) }),
    httpsBlocked: host => log("Couldn't reach http://" + host + ". Secure (https) pages like this one can't talk to robots on your Wi-Fi by plain http. Fix: in Chrome, click the 🔒 next to the address › Site settings › Insecure content › Allow, reload, and Connect again. Or use 🔌 USB / 🔵 Bluetooth.", "e")
  }) : null } catch (e) { return null } })();
  if ("serial" in navigator) navigator.serial.addEventListener("disconnect", e => { if (hw && hw.port === e.target) { const h = hw; hw = null; try { h.close(true) } catch (x) { } if (running) stop(); log("⚠️ USB cable unplugged", "e"); draw() } });

  async function connect() {
    if (hw) { await disconnect(); log("Disconnected."); draw(); return }
    if (!LINK) { log("Couldn't load the robot links. Are you online?", "e"); return }
    const c = conn(), my = ++connecting; setStatus(false, "Connecting…", true);
    let h = null;
    try {
      if (c === "serial") h = await LINK.serialConnect(false);
      else if (c === "btc") h = await LINK.serialConnect(false, { filters: [{ bluetoothServiceClassId: window.YRLink.SPP }] });
      else if (c === "ble") h = await LINK.bleConnect(false);
      else if (c === "wifi") h = await LINK.wifiConnect(($("#rbHost").value || "").trim());
    } catch (e) { log("Couldn't connect: " + (e.message || e.name), "e") }
    if (my !== connecting) { if (h && typeof h === "object") h.close().catch(() => { }); return }
    if (h && typeof h === "object") { hw = h; hwNo.clear(); log("✅ " + h.label + ". Press ▶ Run to drive it (the simulator copies it).", "s") }
    else if (h === "cancel") log("No robot picked.");
    draw();
  }
  async function disconnect() { connecting++; if (hw) { const h = hw; hw = null; try { await h.close() } catch (e) { } } }

  async function hwSend(line, timeout) {
    if (!hw) return null;
    const h = hw, key = String(line).trim().split(/\s+/)[0].toUpperCase(); if (hwNo.has(key)) return null;
    try {
      const r = await Promise.race([h.send(line, timeout), new Promise(res => stopWake.push(() => res(null)))]);
      if (r && r.startsWith("ERR")) { hwNo.add(key); log("robot: " + r + " (this robot can't do “" + key + "”, so it only happens in the simulator)", "e"); return null }
      return r;
    } catch (e) { if (hw === h) log("The robot didn't answer “" + line + "”: " + e.message, "e"); return null }
  }
  async function hwNum(cmd) { const r = await hwSend(cmd, 2500); const m = r && String(r).match(/^D\s+(-?\d+(?:\.\d+)?)/); return m ? +m[1] : null }

  /* ---------- the simulator: a 300 × 200 cm room with a box and a black line ---------- */
  const W = 300, H = 200, BOX = { x: 210, y: 40, w: 45, h: 40 }, TRACK = { cx: 110, cy: 110, rx: 70, ry: 50, w: 4 };
  const sim = { x: 60, y: 150, a: -90, wl: 0, wr: 0, led: null, bubble: "", bubbleUntil: 0, trail: [], touchUntil: 0, keys: {} };
  function simReset() { Object.assign(sim, { x: 60, y: 150, a: -90, wl: 0, wr: 0, led: null, bubble: "", trail: [[60, 150]] }) }
  simReset();
  let lastT = performance.now();
  function physics() {
    const now = performance.now(), dt = Math.min(0.1, (now - lastT) / 1000); lastT = now;
    if (!sim.wl && !sim.wr) return;
    const v = (sim.wl + sim.wr) / 2, w = (sim.wr - sim.wl) / 12 * 180 / Math.PI;   // 12 cm between the wheels
    sim.a += -w * dt; const r = sim.a * Math.PI / 180;
    const nx = sim.x + Math.cos(r) * v * dt, ny = sim.y + Math.sin(r) * v * dt;
    if (!blocked(nx, ny)) { sim.x = nx; sim.y = ny }
    const t = sim.trail, l = t[t.length - 1]; if (!l || Math.hypot(l[0] - sim.x, l[1] - sim.y) > 2) { t.push([sim.x, sim.y]); if (t.length > 600) t.shift() }
  }
  setInterval(physics, 16);
  function blocked(x, y) { return x < 8 || y < 8 || x > W - 8 || y > H - 8 || (x > BOX.x - 7 && x < BOX.x + BOX.w + 7 && y > BOX.y - 7 && y < BOX.y + BOX.h + 7) }
  function simDistance() { const r = sim.a * Math.PI / 180; for (let d = 0; d < 400; d += 1) { const x = sim.x + Math.cos(r) * (d + 8), y = sim.y + Math.sin(r) * (d + 8); if (x < 0 || y < 0 || x > W || y > H || (x > BOX.x && x < BOX.x + BOX.w && y > BOX.y && y < BOX.y + BOX.h)) return d } return 400 }
  function onTrack(x, y) { const dx = (x - TRACK.cx) / TRACK.rx, dy = (y - TRACK.cy) / TRACK.ry; return Math.abs(Math.hypot(dx, dy) - 1) * Math.min(TRACK.rx, TRACK.ry) < TRACK.w / 2 + .5 }
  function simLine(side) { const r = sim.a * Math.PI / 180, s = side === "right" ? 1 : -1; return onTrack(sim.x + Math.cos(r) * 7 - Math.sin(r) * 1.75 * s, sim.y + Math.sin(r) * 7 + Math.cos(r) * 1.75 * s) }
  function drawSim() {
    const cv = $("#rbSim"); if (!cv || !cv.offsetParent) return;
    const box = cv.parentElement.getBoundingClientRect(), dpr = devicePixelRatio || 1, cw = Math.max(100, box.width), ch = Math.max(80, box.height);
    if (cv.width !== Math.round(cw * dpr) || cv.height !== Math.round(ch * dpr)) { cv.width = Math.round(cw * dpr); cv.height = Math.round(ch * dpr) }
    const g = cv.getContext("2d"), s = Math.min(cv.width / W, cv.height / H), ox = (cv.width - W * s) / 2, oy = (cv.height - H * s) / 2;
    const dark = document.documentElement.dataset.theme === "dark";
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height); g.setTransform(s, 0, 0, s, ox, oy);
    g.fillStyle = dark ? "#2b2930" : "#f7f2fa"; g.fillRect(0, 0, W, H);
    g.strokeStyle = dark ? "#49454f" : "#e6e0e9"; g.lineWidth = .4; for (let x = 0; x <= W; x += 20) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke() } for (let y = 0; y <= H; y += 20) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke() }
    g.strokeStyle = dark ? "#cac4d0" : "#1d1b20"; g.lineWidth = TRACK.w; g.beginPath(); g.ellipse(TRACK.cx, TRACK.cy, TRACK.rx, TRACK.ry, 0, 0, Math.PI * 2); g.stroke();
    g.fillStyle = "#a1887f"; g.fillRect(BOX.x, BOX.y, BOX.w, BOX.h); g.fillStyle = "#fff"; g.font = "8px sans-serif"; g.fillText("📦 box", BOX.x + 8, BOX.y + 23);
    g.strokeStyle = "#7c4dff88"; g.lineWidth = 1; g.beginPath(); sim.trail.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke();
    g.save(); g.translate(sim.x, sim.y); g.rotate(sim.a * Math.PI / 180);
    g.fillStyle = "#333"; g.fillRect(-6, -9, 8, 3); g.fillRect(-6, 6, 8, 3);
    g.fillStyle = "#6750a4"; g.beginPath(); g.roundRect ? g.roundRect(-8, -7, 17, 14, 4) : g.rect(-8, -7, 17, 14); g.fill();
    g.fillStyle = sim.led || "#ffffff55"; g.beginPath(); g.arc(1, 0, 3, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#fff"; g.fillRect(7, -5, 2, 3); g.fillRect(7, 2, 2, 3);
    g.restore();
    if (sim.bubble && performance.now() < sim.bubbleUntil) {
      g.font = "9px sans-serif"; const t = sim.bubble.slice(0, 60), w = Math.min(160, g.measureText(t).width + 10), bx = Math.max(2, Math.min(W - w - 2, sim.x - w / 2)), by = Math.max(2, sim.y - 30);
      g.fillStyle = "#fff"; g.strokeStyle = "#6750a4"; g.lineWidth = .8; g.beginPath(); g.roundRect ? g.roundRect(bx, by, w, 14, 5) : g.rect(bx, by, w, 14); g.fill(); g.stroke(); g.fillStyle = "#1d1b20"; g.fillText(t, bx + 5, by + 10, w - 10);
    }
  }
  (function frame() { drawSim(); requestAnimationFrame(frame) })();

  /* ---------- sound + speech ---------- */
  let ac = null;
  function tone(hz, secs) { try { ac = ac || new AudioContext(); const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime; o.type = "square"; o.frequency.value = hz; g.gain.setValueAtTime(.12, t); g.gain.exponentialRampToValueAtTime(.0001, t + secs); o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + secs + .02) } catch (e) { } }
  function speak(text) { return new Promise(res => { try { const u = new SpeechSynthesisUtterance(text); u.onend = u.onerror = () => res(); speechSynthesis.speak(u); setTimeout(res, 1500 + text.length * 90) } catch (e) { res() } }) }

  /* ---------- the robot your code talks to ---------- */
  const STOP = new Error("■ Stopped");
  const check = () => { if (stopped) throw STOP };
  let lastYield = 0;
  async function wait(secs) { const end = performance.now() + Math.max(0, +secs || 0) * 1000; while (performance.now() < end) { check(); await sleep(Math.min(30, end - performance.now())) } check(); lastYield = performance.now() }
  async function drive(l, r, secs) { sim.wl = l / 100 * SIM_CM_PER_SEC; sim.wr = r / 100 * SIM_CM_PER_SEC; try { await wait(secs) } finally { sim.wl = sim.wr = 0 } }
  const TURN_PCT = TURN_DEG_PER_SEC * Math.PI / 180 * 6 / SIM_CM_PER_SEC * 100;
  const num = (v, d) => { v = Number(v); return isFinite(v) ? v : d };
  const robot = {
    async forward(secs = 1) { return robot.move("forward", secs) },
    async back(secs = 1) { return robot.move("back", secs) },
    async move(dir = "forward", secs = 1) {
      check(); secs = Math.max(0, num(secs, 1)); const b = /^b/i.test(dir); log((b ? "⬅️ back " : "➡️ forward ") + secs + " s");
      const hwPart = (async () => { let left = secs; while (hw && left > 0 && !stopped) { const s = Math.min(left, 10); await hwSend(`M ${b ? "B" : "F"} ${Math.round(s * 1000)}`, s * 1000 + 5000); left -= s } })();
      const sp = b ? -speedPct : speedPct; await Promise.all([drive(sp, sp, secs), hwPart]); check();
    },
    async left(deg = 90) { return robot.turn("left", deg) },
    async right(deg = 90) { return robot.turn("right", deg) },
    async turn(dir = "left", deg = 90) {
      check(); deg = Math.abs(num(deg, 90)); const L = /^l/i.test(dir); log("🔄 turn " + (L ? "left " : "right ") + deg + "°");
      const hwPart = (async () => { let left = deg; while (hw && left > 0 && !stopped) { const d = Math.min(left, 360); await hwSend(`T ${L ? "L" : "R"} ${Math.round(d)}`, d / TURN_DEG_PER_SEC * 1000 + 5000); left -= d } })();
      const k = L ? -1 : 1; await Promise.all([drive(k * TURN_PCT, -k * TURN_PCT, deg / TURN_DEG_PER_SEC), hwPart]); check();
    },
    async stop() { check(); sim.wl = sim.wr = 0; log("✋ stop"); await hwSend("S") },
    async speed(n = 100) { check(); speedPct = Math.max(0, Math.min(100, num(n, 100))); await hwSend("V " + Math.round(speedPct)) },
    async wheels(l = 0, r = 0) { check(); l = Math.max(-100, Math.min(100, num(l, 0))); r = Math.max(-100, Math.min(100, num(r, 0))); sim.wl = l / 100 * SIM_CM_PER_SEC; sim.wr = r / 100 * SIM_CM_PER_SEC; log(`🛞 wheels ${l}% / ${r}%`); await hwSend(`W ${Math.round(l)} ${Math.round(r)}`) },
    async led(color = "white") { check(); color = String(color).toLowerCase(); const off = color === "off" || color === "none"; sim.led = off ? null : COLORS[color] || COLORS.white; log(off ? "💡 LED off" : "💡 LED " + color); await hwSend(off ? "LED 0" : "LED 1 " + color) },
    async beep(ms = 200) { check(); ms = Math.max(20, Math.min(5000, num(ms, 200))); log("🔔 beep"); tone(880, ms / 1000); await Promise.all([hwSend("BEEP " + Math.round(ms)), wait(ms / 1000 + .05)]) },
    async tone(hz = 440, ms = 300) { check(); hz = Math.max(20, Math.min(10000, num(hz, 440))); ms = Math.max(20, Math.min(5000, num(ms, 300))); tone(hz, ms / 1000); await Promise.all([hwSend(`TONE ${Math.round(hz)} ${Math.round(ms)}`), wait(ms / 1000)]) },
    async say(text = "") {
      check(); text = String(text); log("🗣️ " + text, "s"); sim.bubble = text; sim.bubbleUntil = performance.now() + 2500 + text.length * 70;
      if (hw && hw.kind === "pi") { await hwSend("SAY " + text, 60000); check(); return }
      await Promise.all([speak(text), hw && hw.kind === "quarky" ? hwSend("SAY " + text, 60000) : null]); check();
    },
    async show(text = "") { check(); text = String(text); log("🔤 show " + text); sim.bubble = text; sim.bubbleUntil = performance.now() + 3000; await hwSend("TXT " + text, 60000) },
    async servo(angle = 90, n = 1) { check(); angle = Math.max(0, Math.min(180, num(angle, 90))); log("🦾 servo " + angle + "°"); await hwSend(`SERVO ${num(n, 1)} ${Math.round(angle)}`) },
    async distance() { check(); const h = await hwNum("D?"); const d = h != null ? h : simDistance(); return d },
    async line(side = "left") { check(); const h = await hwNum("IR? " + (/^r/i.test(side) ? "R" : "L")); return h != null ? h > 0 : simLine(/^r/i.test(side) ? "right" : "left") },
    async light() { check(); const h = await hwNum("LIGHT?"); return h != null ? h : Math.round(40 + 40 * (sim.x / W)) },
    async touched() { check(); const h = await hwNum("TOUCH?"); return h != null ? h > 0 : sim.touchUntil > performance.now() },
    async button(b = "A") { check(); const B = /^b/i.test(b) ? "B" : "A"; const h = await hwNum("BTN? " + B); return h != null ? h > 0 : !!sim.keys[B.toLowerCase()] },
    async tilted(dir = "left") { check(); const h = await hwNum("TILT? " + dir); return h != null ? h > 0 : false },
    async wait(secs = 1) { check(); await wait(secs) },
    async sleep(secs = 1) { check(); await wait(secs) },
    async tick() { check(); const n = performance.now(); if (n - lastYield > 15) { lastYield = n; await sleep(0) } check() }
  };

  /* ---------- your code, made to wait for the robot ---------- */
  // strings and comments are set aside first, so only real code is changed (and line numbers stay the same)
  function hide(code, py) {
    const keep = []; let out = "", i = 0;
    const put = s => { keep.push(s); out += "\u0000" + (keep.length - 1) + "\u0001" + "\n".repeat((s.match(/\n/g) || []).length) };
    while (i < code.length) {
      const c = code[i], two = code.slice(i, i + 2), three = code.slice(i, i + 3);
      if (py && c === "#" || !py && two === "//") { const j = code.indexOf("\n", i); const e = j < 0 ? code.length : j; put(code.slice(i, e)); i = e; continue }
      if (!py && two === "/*") { const j = code.indexOf("*/", i + 2); const e = j < 0 ? code.length : j + 2; put(code.slice(i, e)); i = e; continue }
      if (py && (three === '"""' || three === "'''")) { const j = code.indexOf(three, i + 3); const e = j < 0 ? code.length : j + 3; put(code.slice(i, e)); i = e; continue }
      if (c === '"' || c === "'" || (!py && c === "`")) { let j = i + 1; while (j < code.length && code[j] !== c && !(c !== "`" && code[j] === "\n")) { if (code[j] === "\\") j++; j++ } put(code.slice(i, j + 1)); i = j + 1; continue }
      out += c; i++;
    }
    // put the strings back; each multi-line string was followed by its own newlines (to keep line numbers), which go away again
    const back = s => { let r = "", i = 0; for (const m of s.matchAll(/\u0000(\d+)\u0001/g)) { const k = keep[+m[1]], nl = (k.match(/\n/g) || []).length; r += s.slice(i, m.index) + k; i = m.index + m[0].length; for (let n = 0; n < nl && s[i] === "\n"; n++) i++ } return r + s.slice(i) };
    return { code: out, back };
  }
  function prepJS(src) {
    const h = hide(src, false); let c = h.code;
    const fns = [...c.matchAll(/\bfunction\s+([A-Za-z_$][\w$]*)\s*\(/g)].map(m => m[1]);
    c = c.replace(/\bawait\s+(?=robot\s*\.|wait\s*\(|sleep\s*\()/g, "");
    c = c.replace(/(^|[^\w$.])(?:async\s+)?function(\s+[A-Za-z_$])/g, "$1async function$2");
    c = c.replace(/(?<![\w$.])robot\s*\.\s*([A-Za-z_]\w*)\s*\(/g, "await robot.$1(").replace(/(?<![\w$.])(wait|sleep)\s*\(/g, "await robot.$1(");
    if (fns.length) c = c.replace(new RegExp("(?<![\\w$.])(?<!function\\s+)(" + fns.join("|") + ")\\s*\\(", "g"), "await $1(");
    // loops give the page a breath, so an endless loop never freezes it and Stop always works
    c = c.replace(/\b(for|while)\s*\(/g, (m, k, at) => m + "\u0002").replace(/\bdo\s*\{/g, "do { await robot.tick();");
    let out = "", depth = 0, mark = false;
    for (let i = 0; i < c.length; i++) {
      const ch = c[i];
      if (ch === "\u0002") { mark = true; depth = 1; continue }
      out += ch;
      if (mark) { if (ch === "(") depth++; else if (ch === ")" && --depth === 0) { mark = false; const m = /^\s*\{/.exec(c.slice(i + 1)); if (m) { out += m[0] + " await robot.tick();"; i += m[0].length } } }
    }
    return h.back(out);
  }
  function prepPy(src) {
    const h = hide(src, true); let c = h.code;
    const fns = [...c.matchAll(/^\s*def\s+([A-Za-z_]\w*)\s*\(/gm)].map(m => m[1]);
    c = c.replace(/^(\s*)(?:async\s+)?def\s+/gm, "$1async def ");
    c = c.replace(/\bawait\s+(?=robot\s*\.)/g, "");
    c = c.replace(/(?<![\w.])robot\s*\.\s*([A-Za-z_]\w*)\s*\(/g, "await robot.$1(").replace(/(?<![\w.])(?:time\s*\.\s*)?sleep\s*\(/g, "await robot.wait(");
    if (fns.length) c = c.replace(new RegExp("(?<![\\w.])(?<!def\\s+)(" + fns.join("|") + ")\\s*\\(", "g"), "await $1(");
    const lines = c.split("\n"), out = ["import robot"], map = [0];
    lines.forEach((ln, i) => {
      out.push(ln); map.push(i + 1);
      if (/^\s*(for|while)\b.*:\s*(\u0000\d+\u0001)?\s*$/.test(ln)) {
        let k = i + 1; while (k < lines.length && !lines[k].trim()) k++;
        const ind = k < lines.length ? (/^\s*/.exec(lines[k])[0]) : "    ";
        if (ind.length > /^\s*/.exec(ln)[0].length) { out.push(ind + "await robot.tick()"); map.push(i + 1) }
      }
    });
    return { code: h.back(out.join("\n")), map };
  }

  let mpMod = null;
  async function run(code, lang) {
    if (running) { stop(); await sleep(150) }
    const P = app.project();
    if (conn() !== "sim" && !hw) log("Not connected, so this runs in the simulator. Press Connect to drive the real robot.");
    running = true; stopped = false; stopWake = []; speedPct = 100; draw();
    log("▶ Running " + (P.main || "") + (hw ? " on " + hw.label : " in the simulator"), "s");
    const t0 = performance.now();
    try {
      if (lang === "python") {
        const { code: py, map } = prepPy(code);
        app.status("Loading Python…");
        if (!mpMod) mpMod = await import(MPY_URL);
        const mp = await mpMod.loadMicroPython({ stdout: t => app.line("out", t + "\n"), stderr: t => app.line("err", t + "\n"), linebuffer: true });
        app.status("");
        mp.registerJsModule("robot", robot);
        try { await mp.runPythonAsync(py) }
        catch (e) {
          const m = String(e.message || e);
          if (stopped || /■ Stopped/.test(m)) throw STOP;
          const nice = m.replace(/^PythonError:\s*/, "").replace(/File "<stdin>", line (\d+)/g, (x, n) => "line " + (map[+n - 1] || n)).replace(/\s*File "<stdin>".*\n/g, "");
          throw new Error(nice.trim());
        }
      } else {
        const Async = Object.getPrototypeOf(async function () { }).constructor;
        let fn; try { fn = new Async("robot", "console", "print", prepJS(code)) } catch (e) { throw new Error("Your code has a mistake: " + e.message) }
        const con = { log: (...a) => app.line("out", a.map(x => typeof x === "object" ? JSON.stringify(x) : String(x)).join(" ") + "\n"), error: (...a) => app.line("err", a.join(" ") + "\n"), warn: (...a) => app.line("warn", a.join(" ") + "\n") };
        try { await fn(robot, con, con.log) } catch (e) { if (e === STOP || stopped) throw STOP; const ln = /<anonymous>:(\d+):\d+/.exec(e.stack || ""); throw new Error(e.message + (ln ? " (line " + (ln[1] - 2) + ")" : "")) }
      }
      const s = ((performance.now() - t0) / 1000).toFixed(1);
      app.line("ok", "✓ Done in " + s + " s");
    } catch (e) {
      app.status("");
      if (e === STOP) log("■ Stopped. Press ▶ Run to start again.");
      else { app.line("err", (e.message || String(e)) + "\n"); app.askAI() }
    } finally {
      sim.wl = sim.wr = 0;
      if (hw && !stopped) await hwSend("S");
      running = false; draw();
    }
  }
  function stop() {
    stopped = true; sim.wl = sim.wr = 0; try { speechSynthesis.cancel() } catch (e) { }
    stopWake.splice(0).forEach(f => f());
    if (hw) { if (hw.link && hw.link.stopNow) hw.link.stopNow(); else hw.send("S", 3000).catch(() => { }) }
    running = false; draw();
  }
  async function test() {
    if (running) stop(); await sleep(50); stopped = false;
    log(hw ? "🧪 Testing " + hw.label + ": light, beep, wiggle…" : "🧪 Test: not connected, so only the simulator wiggles. Pick how your robot connects and press Connect.", hw ? "s" : "");
    sim.led = COLORS.red; tone(880, .15); await hwSend("LED 1 red"); await hwSend("BEEP 200");
    try { await Promise.all([drive(-TURN_PCT, TURN_PCT, .2), hwSend("T L 30", 4000)]); await Promise.all([drive(TURN_PCT, -TURN_PCT, .4), hwSend("T R 60", 4000)]); await Promise.all([drive(-TURN_PCT, TURN_PCT, .2), hwSend("T L 30", 4000)]) } catch (e) { }
    sim.led = null; await hwSend("LED 0");
    if (hw) log(hw.kind === "quarky" ? "🧪 Done. Did Quarky's light turn red and did it wiggle? (Switch Quarky ON: USB alone can't turn the wheels.)" : "🧪 Done. Did the robot's light blink and did it wiggle?", "s");
  }

  /* ---------- the Robot panel ---------- */
  function setStatus(on, text, busy) { const d = $("#rbDot"), t = $("#rbConnText"); if (!d) return; d.className = "rbdot" + (busy ? " busy" : on ? " on" : ""); t.textContent = text; t.title = text }
  function robotSheet() {
    const P = app.project(), cur = P.robot || "sim", G = RS().getProfile;
    const card = id => { const p = G(id); return `<button class="rcard${id === cur ? " on" : ""}" type="button" data-id="${id}"><span class="ri">${p.icon}</span><span class="rt"><b>${esc(p.name)}</b>${p.status === "beta" ? ' <span class="beta">beta</span>' : ""}<br><small>${esc(p.sub)}</small></span></button>` };
    const { d, close } = app.dialog(`<h2>🤖 Which robot?</h2><p>Pick your robot. Its parts decide what works; everything also runs in the simulator.</p><div class="rgrid">${ROBOTS.map(card).join("")}</div>
      <p style="font-size:13px">Built your own robot from parts? Use <b>🛠️ Homemade Bot</b> mode: pick the board and pins and it makes the firmware for you.</p><div class="row"><button class="btn text" data-x type="button">Close</button></div>`, { wide: true });
    d.querySelectorAll("[data-id]").forEach(b => b.onclick = async () => { P.robot = b.dataset.id; const p = G(P.robot); if (!connOptions(p).includes(P.conn)) P.conn = connOptions(p)[1] || "sim"; await disconnect(); app.save(); close(); draw(); log("🤖 Robot: " + p.name) });
  }
  function firmwareButton(p) {
    if (!p || !p.firmware) return "";
    return `<button class="chip rp" type="button" id="rbFw">⬇ ${p.firmware === "microbit" ? "micro:bit program" : p.firmware === "builder" ? "Make its firmware" : "robot_firmware.ino"}</button>`;
  }
  function draw() {
    const pane = $("#robotPane"); if (!pane) return;
    const P = app.project(); if (!P || !(P.mode === "robot" || P.mode === "bot")) return;
    const p = profile() || { name: "Robot", icon: "🤖", parts: [], how: "" }, opts = connOptions(p), c = conn();
    const bot = P.mode === "bot";
    $("#rbRobot").innerHTML = `<span class="ri">${p.icon || "🛠️"}</span><span class="t">${esc(p.name)}</span>${bot ? "" : '<span class="car">▾</span>'}`;
    $("#rbRobot").title = bot ? "Your homemade bot (change it in 🛠️ Build)" : "Robot: " + p.name + " (click to change)";
    $("#rbConn").innerHTML = opts.map(o => `<button type="button" role="radio" class="seg rp${o === c ? " on" : ""}" aria-checked="${o === c}" data-c="${o}" title="${esc(CONN[o][1])}"><span>${CONN[o][0]}</span><span class="sl">${esc(CONN[o][1])}</span></button>`).join("");
    $("#rbConn").querySelectorAll("[data-c]").forEach(b => b.onclick = async () => { if (b.dataset.c === conn()) return; if (running) stop(); await disconnect(); P.conn = b.dataset.c; app.save(); draw() });
    $("#rbHostRow").hidden = c !== "wifi";
    if (c === "wifi" && !$("#rbHost").value) $("#rbHost").value = P.host || "";
    $("#rbConnect").hidden = c === "sim";
    $("#rbConnect").textContent = hw ? "Disconnect" : "Connect";
    $("#rbStop").disabled = !running;
    if (c === "sim") setStatus(true, "Simulator"); else if (hw) setStatus(true, hw.label); else setStatus(false, "Not connected");
    const how = { sim: "The simulator has wheels, an LED, a distance sensor (the box and walls), 2 line sensors (the black line) and a speaker. Click the robot to touch it; keys A and B are its buttons.",
      serial: "🔌 Plug the robot in with a USB data cable, press Connect and pick its port (Chrome or Edge on a computer).",
      btc: "🔗 For HC-05 / HC-06 modules: pair it in your computer's Bluetooth settings first (PIN 1234), then press Connect and pick it (Chrome or Edge on a computer).",
      ble: "🔵 Turn the robot on, press Connect and pick it in the list (Chrome or Edge; Bluetooth on).",
      wifi: "📶 Type the robot's address, like 192.168.1.50. ESP32 (robot_firmware.ino with Wi-Fi) or a Raspberry Pi (yathin_robot.py --serve). Secure pages can't reach http on your network unless you allow “Insecure content” for this site in Chrome's site settings." }[c];
    $("#rbHow").innerHTML = `<span>${esc(how)}</span>${!bot && c !== "sim" ? `<span class="rbh2">${esc(p.how || "")}</span>` : ""}${!bot && c !== "sim" ? firmwareButton(p) : ""}`;
    const fw = $("#rbFw"); if (fw) fw.onclick = () => {
      if (p.firmware === "microbit" && RS().firmware) app.download(new Blob([RS().firmware.microbitCode()], { type: "text/x-python" }), "robot_studio_microbit.py");
      else if (p.firmware === "builder") app.switchMode("bot");
      else { const a = el("a", { href: "/yathinai/robot/robot_firmware.ino", download: "robot_firmware.ino" }); document.body.append(a); a.click(); a.remove() }
    };
  }
  function mount() {
    const pane = $("#robotPane"); if (!pane || pane.dataset.ready) return; pane.dataset.ready = "1";
    pane.innerHTML = `<div class="ph"><b>🤖 Robot</b><span class="rbst"><i id="rbDot" class="rbdot"></i><span id="rbConnText">Simulator</span></span><span class="sp"></span>
        <div class="rbtabs" id="rbTabs" role="tablist" hidden><button type="button" class="on" data-t="control">🎮 Control</button><button type="button" data-t="build">🛠️ Build</button></div></div>
      <div id="rbControl" class="rbview">
        <div class="rbbar"><button class="rbrobot rp" id="rbRobot" type="button"></button>
          <div class="segs" id="rbConn" role="radiogroup" aria-label="How it connects"></div></div>
        <div class="rbbar" id="rbHostRow" hidden><input id="rbHost" type="text" inputmode="url" placeholder="Robot address, like 192.168.1.50" spellcheck="false" autocomplete="off"></div>
        <div class="rbbar"><button class="btn" id="rbConnect" type="button">Connect</button><button class="btn tonal" id="rbTest" type="button">🧪 Test robot</button><button class="btn danger" id="rbStop" type="button">■ Stop</button><span class="sp"></span><button class="ib rp" id="rbReset" type="button" title="Put the simulator robot back" aria-label="Reset simulator">↺</button></div>
        <div class="rbsim"><canvas id="rbSim" aria-label="Robot simulator"></canvas></div>
        <div class="rbhow" id="rbHow"></div>
      </div>
      <div id="rbBuild" class="rbview" hidden></div>`;
    $("#rbRobot").onclick = () => { if (app.project().mode === "robot") robotSheet(); else showTab("build") };
    $("#rbConnect").onclick = connect; $("#rbTest").onclick = test; $("#rbStop").onclick = () => { stop(); log("■ Stop sent.") };
    $("#rbReset").onclick = () => { if (!running) simReset() };
    $("#rbHost").onchange = $("#rbHost").onkeydown = e => { const P = app.project(); P.host = $("#rbHost").value.trim(); app.save(); if (e.key === "Enter") connect() };
    $$("#rbTabs button").forEach(b => b.onclick = () => showTab(b.dataset.t));
    const cv = $("#rbSim");
    cv.addEventListener("pointerdown", e => { const r = cv.getBoundingClientRect(), s = Math.min(r.width / W, r.height / H), x = (e.clientX - r.left - (r.width - W * s) / 2) / s, y = (e.clientY - r.top - (r.height - H * s) / 2) / s; if (Math.hypot(x - sim.x, y - sim.y) < 14) { sim.touchUntil = performance.now() + 800; sim.bubble = "✋"; sim.bubbleUntil = performance.now() + 600 } });
    addEventListener("keydown", e => { if (/^[ab]$/i.test(e.key) && !e.target.closest(".cm-editor,input,textarea")) sim.keys[e.key.toLowerCase()] = true });
    addEventListener("keyup", e => { if (/^[ab]$/i.test(e.key)) sim.keys[e.key.toLowerCase()] = false });
  }
  const $$ = (s, r) => [...(r || document).querySelectorAll(s)];
  function showTab(t) { $$("#rbTabs button").forEach(b => b.classList.toggle("on", b.dataset.t === t)); $("#rbControl").hidden = t !== "control"; $("#rbBuild").hidden = t !== "build"; if (t === "build" && app.drawBuilder) app.drawBuilder(); if (t === "control") draw() }
  async function onProject() { mount(); const P = app.project(); if (running) stop(); if (!(P.mode === "robot" || P.mode === "bot")) { await disconnect(); return } $("#rbTabs").hidden = P.mode !== "bot"; showTab(P.mode === "bot" && !Object.keys(P.files).some(f => f.startsWith("firmware/")) ? "build" : "control"); simReset() }

  return { run, stop, test, draw, mount, onProject, isRunning: () => running, connection: () => hw ? { kind: hw.kind, label: hw.label } : null, profile, conn, showTab, disconnect, prepJS, prepPy, sim };
}
