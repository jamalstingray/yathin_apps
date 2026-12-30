/* Robot Studio Stage: sprites with costumes, backdrops, sounds and game blocks, Scratch style, next to the robot.
   Loaded after studio.js. Keeps the project in IndexedDB ("ystage"), so pictures and sounds have no size limit.
   Pieces: stage-blocks.js (blocks + code), stage-art.js (drawn starters), stage-paint.js (paint editor), stage-sounds.js (sound library).
   Made by Yathin Pedamallu. */
(function () {
  "use strict";
  const YS = window.YS, ws = window.yrsWorkspace;
  if (!YS || !ws || !document.getElementById("stageP")) return;
  const $ = s => document.querySelector(s), L = (function () { var s = null, m = {}; try { s = window.localStorage; s.getItem("x") } catch (e) { s = null }   /* storage blocked: keep values in memory so the page still works */
    return { getItem: function (k) { try { return s ? s.getItem(k) : (k in m ? m[k] : null) } catch (e) { return k in m ? m[k] : null } }, setItem: function (k, v) { m[k] = String(v); try { if (s) s.setItem(k, v) } catch (e) { } }, removeItem: function (k) { delete m[k]; try { if (s) s.removeItem(k) } catch (e) { } } } })();
  const W = 480, H = 360, K = 1.6, ROBOT = YS.ROBOT;           // K: stage steps per cm of the robot's room (300 x 210 cm -> 480 x 336)
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const uid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const num = v => { v = +v; return isFinite(v) ? v : 0 };
  const norm = d => { d = ((num(d) + 180) % 360 + 360) % 360 - 180; return d === -180 ? 180 : d };
  const toast = t => { const el = $("#toast"); if (!el) return; el.textContent = t; el.classList.add("on"); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove("on"), 2600) };
  function slog(t, cls) { const el = $("#log"); if (!el) return; const d = document.createElement("div"); if (cls) d.className = cls; d.textContent = t; el.append(d); el.scrollTop = el.scrollHeight }

  /* ================= storage (IndexedDB: no size cap) ================= */
  const DB = (() => {
    let p = null; const open = () => p || (p = new Promise((res, rej) => { const r = indexedDB.open("ystage", 1); r.onupgradeneeded = () => r.result.createObjectStore("kv"); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error) }));
    const tx = (mode, f) => open().then(db => new Promise((res, rej) => { const t = db.transaction("kv", mode), q = f(t.objectStore("kv")); t.oncomplete = () => res(q && q.result); t.onerror = () => rej(t.error) }));
    return { get: k => tx("readonly", s => s.get(k)).catch(() => null), put: (k, v) => tx("readwrite", s => s.put(v, k)).catch(e => toast("Couldn't save the stage: " + (e && e.message || e))), del: k => tx("readwrite", s => s.delete(k)).catch(() => { }) };
  })();

  /* ================= project ================= */
  let S = null;
  const rt = { handlers: [], threads: 0, halted: true, active: false, t0: performance.now(), keys: new Set(), mouse: { x: 0, y: 0, down: false }, bubbles: new Map(), dirty: false, robot: null, vol: 1, sources: new Set(), usesKeys: false, scoreHidden: false, noWheelsSaid: false };
  const withIds = list => list.map(c => Object.assign({ id: uid("c") }, c));
  const art = key => withIds(YArt.costumes[key]());
  function newSprite(name, key, extra) { return Object.assign({ id: uid("s_"), name: uniqueName(name), x: 0, y: 0, dir: 90, size: 100, visible: true, rot: "all", costume: 0, fx: {}, costumes: art(key) }, extra || {}) }
  const backdrop = key => Object.assign({ id: uid("b") }, YArt.backdrops[key]());
  async function sound(name) { const s = await YSnd.make(name); return Object.assign({ id: uid("a") }, s) }
  function uniqueName(n) { n = String(n || "Sprite").trim().slice(0, 30) || "Sprite"; if (!S) return n; let k = n, i = 2; while (S.sprites.some(s => s.name === k)) k = n.replace(/\d+$/, "") + i++; return k }
  async function defaultProject() {
    S = null; const p = { v: 1, sprites: [], backdrops: [backdrop("white"), backdrop("grid")], backdrop: 0, sounds: [], showRobot: true, sel: "s_buddy", score: 0, showScore: false };
    p.sprites.push(Object.assign(newSprite("Buddy", "buddy"), { id: "s_buddy", x: 120, y: 40 }));
    try { p.sounds.push(await sound("Pop"), await sound("Coin")) } catch (e) { }
    return p;
  }
  function normalize(p) {
    if (!p || !Array.isArray(p.sprites)) return null;
    p.sprites = p.sprites.filter(s => s && Array.isArray(s.costumes)).map(s => Object.assign({ x: 0, y: 0, dir: 90, size: 100, visible: true, rot: "all", costume: 0 }, s, { fx: {} }));
    p.sprites.forEach(s => { s.costume = Math.max(0, Math.min(s.costumes.length - 1, s.costume | 0)) });
    p.backdrops = Array.isArray(p.backdrops) && p.backdrops.length ? p.backdrops : [backdrop("white")];
    p.backdrop = Math.max(0, Math.min(p.backdrops.length - 1, p.backdrop | 0));
    p.sounds = Array.isArray(p.sounds) ? p.sounds : [];
    if (!p.sprites.some(s => s.id === p.sel)) p.sel = p.sprites[0] ? p.sprites[0].id : "";
    p.score = num(p.score); p.showRobot = p.showRobot !== false;
    return p;
  }
  const ser = () => { const o = JSON.parse(JSON.stringify(S)); o.sprites.forEach(s => delete s.fx); return o };
  let saveT = null;
  function saveSoon() { clearTimeout(saveT); saveT = setTimeout(() => { if (S) DB.put("auto", ser()) }, 700) }
  function meta() {
    const m = { sprites: S.sprites.map(s => ({ id: s.id, name: s.name })), sounds: S.sounds.map(s => s.name), sel: S.sel };
    YS.meta = m; try { L.setItem("ystage-meta", JSON.stringify(m)) } catch (e) { }
    YS.refreshFields(ws);
  }
  function changed(what) { if (!S) return; rt.dirty = true; meta(); saveSoon(); if (what !== "pos") drawUI() }
  async function loadProject(p) {
    stopSounds(); rt.bubbles.clear(); BUF.clear();
    S = normalize(p && JSON.parse(JSON.stringify(p))) || await defaultProject();
    changed();
  }
  YS.loadProject = loadProject; YS.project = () => S;

  /* ================= pictures ================= */
  const IMG = new Map();
  function img(o) { if (!o || !o.data) return null; let i = IMG.get(o.data); if (!i) { i = new Image(); i.onload = () => { rt.dirty = true }; i.src = o.data; IMG.set(o.data, i); if (IMG.size > 400) IMG.delete(IMG.keys().next().value) } return i.complete && i.naturalWidth ? i : null }
  const spr = id => S && S.sprites.find(s => s.id === id);
  function rob() { const s = window.yrsSim; return s ? { x: (s.x - 150) * K, y: (105 - s.y) * K, dir: norm(s.a + 90), r: 9 * K, led: s.led } : null }
  function xf(s) { let a = 0, fl = 1; if (s.rot === "all") a = (s.dir - 90) * Math.PI / 180; else if (s.rot === "lr" && s.dir < 0) fl = -1; return { a, fl, k: s.size / 100 } }
  function drawSprite(g, s, fx) {
    const co = s.costumes[s.costume], im = img(co); if (!im) return;
    const t = xf(s); g.save(); g.translate(240 + s.x, 180 - s.y); if (t.a) g.rotate(t.a); if (t.fl < 0) g.scale(-1, 1); g.scale(t.k, t.k);
    if (fx && s.fx) { if (s.fx.ghost) g.globalAlpha = Math.max(0, 1 - s.fx.ghost / 100); const f = []; if (s.fx.color) f.push(`hue-rotate(${s.fx.color * 1.8}deg)`); if (s.fx.brightness) f.push(`brightness(${Math.max(0, 100 + s.fx.brightness)}%)`); if (f.length) g.filter = f.join(" ") }
    g.drawImage(im, -co.cx, -co.cy, im.width, im.height); g.restore();
  }
  function bbox(s) {
    const co = s.costumes[s.costume], im = img(co); if (!co) return null; const w = im ? im.width : co.w || 1, h = im ? im.height : co.h || 1, t = xf(s), c = Math.cos(t.a), si = Math.sin(t.a);
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const [px, py] of [[-co.cx, -co.cy], [w - co.cx, -co.cy], [-co.cx, h - co.cy], [w - co.cx, h - co.cy]]) { const X = px * t.fl * t.k, Y = py * t.k, cx = 240 + s.x + X * c - Y * si, cy = 180 - s.y + X * si + Y * c; x0 = Math.min(x0, cx); x1 = Math.max(x1, cx); y0 = Math.min(y0, cy); y1 = Math.max(y1, cy) }
    return { x0, y0, x1, y1 };
  }
  function drawRobot(g) {
    const r = rob(); if (!r) return; g.save(); g.translate(240 + r.x, 180 - r.y); g.rotate((r.dir - 90) * Math.PI / 180);
    g.fillStyle = "#1f2937"; g.fillRect(-9, -r.r - 3, 18, 6); g.fillRect(-9, r.r - 3, 18, 6);
    g.fillStyle = "#7c3aed"; g.strokeStyle = "#fff"; g.lineWidth = 2.5; g.beginPath(); g.arc(0, 0, r.r, 0, 7); g.fill(); g.stroke();
    g.fillStyle = r.led || "#e9d5ff"; g.beginPath(); g.arc(r.r - 5, 0, 3.5, 0, 7); g.fill();
    g.fillStyle = "#fff"; g.beginPath(); g.moveTo(5, 0); g.lineTo(-4, -5); g.lineTo(-4, 5); g.fill(); g.restore();
  }
  function drawScene(g, exclude) {
    const b = S.backdrops[S.backdrop], bi = img(b); if (bi) g.drawImage(bi, 0, 0, W, H); else { g.fillStyle = "#fff"; g.fillRect(0, 0, W, H) }
    if (S.showRobot) drawRobot(g);
    for (const s of S.sprites) if (s.visible && s.id !== exclude) drawSprite(g, s, true);
  }
  function wrapText(g, t, w) { const out = []; let line = ""; for (const word of String(t).split(/\s+/)) { const n = line ? line + " " + word : word; if (g.measureText(n).width > w && line) { out.push(line); line = word } else line = n } if (line) out.push(line); return out.slice(0, 6) }
  function drawBubbles(g) {
    const now = performance.now();
    for (const [id, b] of rt.bubbles) {
      const s = spr(id); if (!s || !s.visible) continue; if (b.until && now > b.until) { rt.bubbles.delete(id); continue }
      const bb = bbox(s); if (!bb) continue; g.font = "500 13px Roboto, system-ui, sans-serif";
      const lines = wrapText(g, b.text.length > 160 ? b.text.slice(0, 158) + "…" : b.text, 160), tw = Math.max(30, ...lines.map(l => g.measureText(l).width)) + 20, th = lines.length * 17 + 14;
      let x = Math.min(bb.x1 - 8, W - tw - 4), y = bb.y0 - th - 14; if (x < 4) x = 4; if (y < 4) y = Math.min(bb.y1 + 14, H - th - 4);
      g.fillStyle = "#fff"; g.strokeStyle = "#a3a3a3"; g.lineWidth = 2; g.beginPath(); g.roundRect ? g.roundRect(x, y, tw, th, 14) : g.rect(x, y, tw, th); g.fill(); g.stroke();
      const ax = Math.max(x + 14, Math.min(x + tw - 14, (bb.x0 + bb.x1) / 2)), below = y > bb.y0;
      if (b.think) { [[6, 4], [3.5, 12]].forEach(([r, d]) => { g.beginPath(); g.arc(ax - d / 2, below ? y - d : y + th + d, r, 0, 7); g.fill(); g.stroke() }) }
      else { g.beginPath(); g.moveTo(ax - 8, below ? y + 1 : y + th - 1); g.lineTo(ax - 14, below ? y - 10 : y + th + 10); g.lineTo(ax + 4, below ? y + 1 : y + th - 1); g.fill(); g.stroke(); g.fillRect(ax - 8, below ? y + 1 : y + th - 4, 12, 3) }
      g.fillStyle = "#1d1b20"; g.textBaseline = "top"; lines.forEach((l, i) => g.fillText(l, x + 10, y + 8 + i * 17));
    }
  }
  function drawScore(g) {
    if (!S.showScore) return; const t = "score  " + (Math.round(S.score * 100) / 100); g.font = "700 13px Roboto, system-ui, sans-serif"; const w = g.measureText(t).width + 18;
    g.fillStyle = "rgba(255,255,255,.92)"; g.strokeStyle = "#FF8C1A"; g.lineWidth = 2; g.beginPath(); g.roundRect ? g.roundRect(6, 6, w, 24, 8) : g.rect(6, 6, w, 24); g.fill(); g.stroke();
    g.fillStyle = "#c2410c"; g.textBaseline = "middle"; g.fillText(t, 15, 18.5);
  }

  /* ================= touching ================= */
  const TMP = document.createElement("canvas"), TG = TMP.getContext("2d", { willReadFrequently: true });
  function region(b) { const x0 = Math.max(0, Math.floor(b.x0)), y0 = Math.max(0, Math.floor(b.y0)), x1 = Math.min(W, Math.ceil(b.x1)), y1 = Math.min(H, Math.ceil(b.y1)); return x1 > x0 && y1 > y0 ? { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } : null }
  function prep(r) { TMP.width = r.w; TMP.height = r.h; TG.setTransform(1, 0, 0, 1, -r.x, -r.y); return TG }
  const anyAlpha = r => { const d = TG.getImageData(0, 0, r.w, r.h).data; for (let i = 3; i < d.length; i += 4) if (d[i] > 30) return true; return false };
  function inter(a, b) { return { x0: Math.max(a.x0, b.x0), y0: Math.max(a.y0, b.y0), x1: Math.min(a.x1, b.x1), y1: Math.min(a.y1, b.y1) } }
  function spriteAt(cx, cy) { for (let i = S.sprites.length - 1; i >= 0; i--) { const s = S.sprites[i]; if (!s.visible) continue; const b = bbox(s); if (!b || cx < b.x0 || cx > b.x1 || cy < b.y0 || cy > b.y1) continue; const r = { x: Math.floor(cx), y: Math.floor(cy), w: 1, h: 1 }; prep(r); drawSprite(TG, s, false); if (anyAlpha(r)) return s } return null }
  function touchSprites(a, b) { if (!a.visible || !b.visible || a === b) return false; const A = bbox(a), B = bbox(b); if (!A || !B) return false; const r = region(inter(A, B)); if (!r) return false; prep(r); drawSprite(TG, a, false); TG.globalCompositeOperation = "destination-in"; drawSprite(TG, b, false); TG.globalCompositeOperation = "source-over"; return anyAlpha(r) }
  function touchRobot(s) { const R = rob(); if (!R || !s.visible) return false; const A = bbox(s); if (!A) return false; const cx = 240 + R.x, cy = 180 - R.y, r = region(inter(A, { x0: cx - R.r, y0: cy - R.r, x1: cx + R.r, y1: cy + R.r })); if (!r) return false; prep(r); drawSprite(TG, s, false); TG.globalCompositeOperation = "destination-in"; TG.beginPath(); TG.arc(cx, cy, R.r, 0, 7); TG.fill(); TG.globalCompositeOperation = "source-over"; return anyAlpha(r) }
  function robotAtEdge() { const s = window.yrsSim; return !!s && (s.x < 12 || s.x > 288 || s.y < 12 || s.y > 198) }
  function hexRGB(h) { const m = /^#?([0-9a-f]{6})$/i.exec(h || ""); const n = m ? parseInt(m[1], 16) : 0; return [n >> 16 & 255, n >> 8 & 255, n & 255] }

  /* ================= the robot adapter: Motion blocks for "🤖 Robot" ================= */
  // Wheels come from studio.js's robotStudio.profile.parts (["wheels", ...]); window.yrsRobotHasWheels() can override it.
  // Without a profile the robot is treated as having wheels.
  const RA = YS.robotAdapter = {
    SPEED: 25 * K,             // stage steps per second (the simulator drives 25 cm/s)
    TURN: 150,                 // degrees per second (studio.js TURN_DEG_PER_SEC)
    hasWheels() { try { if (typeof window.yrsRobotHasWheels === "function") return !!window.yrsRobotHasWheels(); const p = window.robotStudio && window.robotStudio.profile; if (p && Array.isArray(p.parts)) return p.parts.includes("wheels") } catch (e) { } return true },
    async move(steps) { steps = num(steps); if (!steps) return; const r = rt.robot; if (r && this.hasWheels()) return r.move(steps > 0 ? "forward" : "back", Math.abs(steps) / this.SPEED); return this.screenOnly(steps, 0) },
    async turn(deg) { deg = num(deg); if (!deg) return; const r = rt.robot; if (r && this.hasWheels()) return r.turn(deg > 0 ? "right" : "left", Math.abs(deg) / this.TURN); return this.screenOnly(0, deg) },
    async point(dir) { const p = rob(); if (p) await this.turn(norm(num(dir) - p.dir)) },
    async goto(x, y) { const p = rob(); if (!p) return; const dx = num(x) - p.x, dy = num(y) - p.y, d = Math.hypot(dx, dy); if (d < 1) return; await this.point(90 - Math.atan2(dy, dx) * 180 / Math.PI); await this.move(d) },
    async bounce() { if (robotAtEdge()) await this.turn(180) },
    async screenOnly(steps, deg) {   // a robot without wheels: only the robot on the screen moves
      if (!rt.noWheelsSaid) { rt.noWheelsSaid = true; slog("🤖 This robot has no wheels, so only the robot on the screen moves.", "e") }
      const s = window.yrsSim; if (!s) return; const t0 = performance.now(), dur = Math.max(Math.abs(steps) / this.SPEED, Math.abs(deg) / this.TURN) * 1000, x0 = s.x, y0 = s.y, a0 = s.a;
      for (; ;) { const k = dur ? Math.min(1, (performance.now() - t0) / dur) : 1; s.a = a0 + deg * k; const a = a0 * Math.PI / 180, cm = steps / K * k; s.x = Math.max(9, Math.min(291, x0 + Math.cos(a) * cm)); s.y = Math.max(9, Math.min(201, y0 + Math.sin(a) * cm)); if (k >= 1) break; await YS.frame() }
    }
  };

  /* ================= runtime used by generated code ================= */
  const sleepFrame = () => new Promise(r => { let d = false; const f = () => { if (!d) { d = true; r() } }; requestAnimationFrame(f); setTimeout(f, 40) });
  const isStop = e => e && e.message === "stopped";
  YS.begin = function (robot) {
    rt.robot = robot || (window.robotStudio && window.robotStudio.robot) || null;
    if (robot && !robot._ysTick) { robot._ysTick = robot.tick; robot.tick = async function () { await robot._ysTick.call(robot); if (rt.dirty && rt.active) { rt.dirty = false; await sleepFrame() } } }   // loops show each step, like Scratch
    rt.handlers = []; rt.threads = 0; rt.halted = false; rt.active = true; rt.t0 = performance.now(); rt.scoreHidden = false; rt.noWheelsSaid = false;
    rt.bubbles.clear(); if (S) S.sprites.forEach(s => s.fx = {}); stopSounds();
    rt.usesKeys = ws.getAllBlocks(false).some(b => b.type === "stage_when_key" || b.type === "stage_key_pressed"); padUI();
    showStage();
  };
  YS.frame = async function () {
    if (rt.robot && rt.robot._ysTick) await rt.robot._ysTick.call(rt.robot);     // throws the studio's "stopped" after Stop
    if (rt.halted) throw new Error("stopped");
    rt.dirty = false; await sleepFrame();
  };
  YS.end = async function () {
    rt.handlers.filter(h => h.type === "flag").forEach(fire);
    while (!rt.halted && (rt.threads > 0 || rt.handlers.some(h => h.type !== "flag"))) await YS.frame();
    if (rt.halted) await YS.frame();            // stopped: ends the run the studio's way ("■ Stopped.")
    rt.active = false; padUI();
  };
  YS.on = (type, key, fn) => { rt.handlers.push({ type, key: String(key == null ? "" : key), fn, running: false, p: null }) };
  function fire(h) {
    if (h.running || rt.halted) return h.p; h.running = true; rt.threads++;
    h.p = (async () => { try { await h.fn() } catch (e) { if (!isStop(e)) { slog("Program error: " + e.message, "e"); console.error(e) } } finally { h.running = false; rt.threads-- } })();
    return h.p;
  }
  function halt() { rt.halted = true; rt.active = false; rt.handlers = []; stopSounds(); padUI() }
  YS.halt = halt;
  const sp = t => { const s = spr(t); if (s) rt.dirty = true; return s };
  function fence(s) { const b = bbox(s); if (!b) return; const ins = Math.min(15, (b.x1 - b.x0) / 2, (b.y1 - b.y0) / 2); let dx = 0, dy = 0; if (b.x1 < ins) dx = ins - b.x1; if (b.x0 > W - ins) dx = W - ins - b.x0; if (b.y1 < ins) dy = ins - b.y1; if (b.y0 > H - ins) dy = H - ins - b.y0; s.x += dx; s.y -= dy }
  const moved = () => { rt.dirty = true; saveSoon() };
  function point(w, from) { if (w === "_mouse") return { x: rt.mouse.x, y: rt.mouse.y }; if (w === "_random") return { x: Math.round(Math.random() * 440 - 220), y: Math.round(Math.random() * 320 - 160) }; if (w === ROBOT) return rob(); const s = spr(w); return s && s !== from ? { x: s.x, y: s.y } : null }
  YS.move = async (t, n) => { if (t === ROBOT) return RA.move(n); const s = sp(t); if (!s) return; const a = (90 - s.dir) * Math.PI / 180; s.x += num(n) * Math.cos(a); s.y += num(n) * Math.sin(a); fence(s); moved() };
  YS.turn = async (t, d) => { if (t === ROBOT) return RA.turn(d); const s = sp(t); if (!s) return; s.dir = norm(s.dir + num(d)); moved() };
  YS.gotoXY = async (t, x, y) => { if (t === ROBOT) return RA.goto(x, y); const s = sp(t); if (!s) return; s.x = num(x); s.y = num(y); fence(s); moved() };
  YS.gotoTarget = async (t, w) => { const p = point(w, spr(t)); if (p) return YS.gotoXY(t, p.x, p.y) };
  YS.glide = async (t, secs, x, y) => {
    if (t === ROBOT) return RA.goto(x, y); const s = sp(t); if (!s) return; const x0 = s.x, y0 = s.y, X = num(x), Y = num(y), dur = Math.max(0, num(secs)) * 1000, t0 = performance.now();
    for (; ;) { const k = dur ? Math.min(1, (performance.now() - t0) / dur) : 1; s.x = x0 + (X - x0) * k; s.y = y0 + (Y - y0) * k; rt.dirty = true; if (k >= 1) break; await YS.frame() }
    fence(s); moved();
  };
  YS.pointDir = async (t, d) => { if (t === ROBOT) return RA.point(d); const s = sp(t); if (!s) return; s.dir = norm(d); moved() };
  YS.pointTowards = async (t, w) => { const me = t === ROBOT ? rob() : spr(t), p = point(w, spr(t)); if (!me || !p) return; const dx = p.x - me.x, dy = p.y - me.y; if (!dx && !dy) return; const d = 90 - Math.atan2(dy, dx) * 180 / Math.PI; return YS.pointDir(t, d) };
  YS.changeXY = async (t, ax, n) => { if (t === ROBOT) { const p = rob(); return p && RA.goto(p.x + (ax === "x" ? num(n) : 0), p.y + (ax === "y" ? num(n) : 0)) } const s = sp(t); if (!s) return; s[ax === "y" ? "y" : "x"] += num(n); fence(s); moved() };
  YS.setXY = async (t, ax, n) => { if (t === ROBOT) { const p = rob(); return p && RA.goto(ax === "x" ? num(n) : p.x, ax === "y" ? num(n) : p.y) } const s = sp(t); if (!s) return; s[ax === "y" ? "y" : "x"] = num(n); fence(s); moved() };
  YS.bounce = async t => {
    if (t === ROBOT) return RA.bounce(); const s = sp(t); if (!s) return; const b = bbox(s); if (!b) return;
    let dx = Math.sin(s.dir * Math.PI / 180), dy = Math.cos(s.dir * Math.PI / 180), hit = false;
    if (b.x0 < 0) { dx = Math.abs(dx); s.x -= b.x0; hit = true } else if (b.x1 > W) { dx = -Math.abs(dx); s.x -= b.x1 - W; hit = true }
    if (b.y0 < 0) { dy = -Math.abs(dy); s.y += b.y0; hit = true } else if (b.y1 > H) { dy = Math.abs(dy); s.y += b.y1 - H; hit = true }
    if (hit) { s.dir = norm(Math.atan2(dx, dy) * 180 / Math.PI); moved() }
  };
  YS.rotStyle = (t, r) => { const s = sp(t); if (s) { s.rot = r; moved() } };
  YS.prop = (t, p) => {
    if (t === ROBOT) { const r = rob(); if (!r) return 0; return p === "x" ? Math.round(r.x) : p === "y" ? Math.round(r.y) : p === "dir" ? Math.round(r.dir) : 0 }
    const s = spr(t); if (!s) return 0;
    if (p === "x" || p === "y") return Math.round(s[p] * 100) / 100; if (p === "dir") return Math.round(s.dir * 100) / 100;
    if (p === "cnum") return s.costume + 1; if (p === "cname") return (s.costumes[s.costume] || {}).name || ""; if (p === "size") return Math.round(s.size); return 0;
  };
  async function waitSecs(secs) { const end = performance.now() + Math.max(0, num(secs)) * 1000; while (performance.now() < end) await YS.frame() }
  YS.say = async (t, k, text, secs) => {
    const s = sp(t); if (!s) return; text = text == null ? "" : String(text); let b = null;
    if (text === "") rt.bubbles.delete(s.id); else { b = { text, think: k === "think", until: 0 }; rt.bubbles.set(s.id, b) }
    if (secs != null) { await waitSecs(secs); if (b && rt.bubbles.get(s.id) === b) rt.bubbles.delete(s.id) }
  };
  function pickIndex(list, v, cur) {
    const n = list.length; if (!n) return cur; if (typeof v === "number" || /^\s*-?\d+(\.\d+)?\s*$/.test(String(v))) return ((Math.round(num(v)) - 1) % n + n) % n;
    const t = String(v).trim().toLowerCase(), i = list.findIndex(c => String(c.name).toLowerCase() === t);
    if (i >= 0) return i; if (t === "next" || t === "next costume" || t === "next backdrop") return (cur + 1) % n; if (t === "previous" || t === "previous costume" || t === "previous backdrop") return (cur - 1 + n) % n; if (t === "random") return Math.floor(Math.random() * n); return cur;
  }
  YS.costume = (t, v) => { const s = sp(t); if (!s) return; s.costume = pickIndex(s.costumes, v, s.costume); moved() };
  YS.nextCostume = t => { const s = sp(t); if (!s || !s.costumes.length) return; s.costume = (s.costume + 1) % s.costumes.length; moved() };
  YS.backdrop = v => { if (!S) return; S.backdrop = pickIndex(S.backdrops, v, S.backdrop); moved(); drawPanelSoon() };
  YS.nextBackdrop = () => { if (!S) return; S.backdrop = (S.backdrop + 1) % S.backdrops.length; moved(); drawPanelSoon() };
  YS.backdropProp = p => S ? (p === "name" ? (S.backdrops[S.backdrop] || {}).name || "" : S.backdrop + 1) : 0;
  YS.size = (t, v, ch) => { const s = sp(t); if (!s) return; s.size = Math.max(5, Math.min(500, ch ? s.size + num(v) : num(v))); moved() };
  YS.show = (t, on) => { const s = sp(t); if (!s) return; s.visible = !!on; moved() };
  YS.effect = (t, e, v, ch) => { const s = sp(t); if (!s) return; s.fx = s.fx || {}; let x = ch ? (s.fx[e] || 0) + num(v) : num(v); if (e === "ghost") x = Math.max(0, Math.min(100, x)); if (e === "brightness") x = Math.max(-100, Math.min(100, x)); if (e === "color") x = ((x % 200) + 200) % 200; s.fx[e] = x };
  YS.clearEffects = t => { const s = sp(t); if (s) s.fx = {} };
  YS.layer = (t, w) => { const s = sp(t); if (!s) return; const i = S.sprites.indexOf(s); S.sprites.splice(i, 1); if (w === "back") S.sprites.unshift(s); else S.sprites.push(s); moved() };
  // sounds
  let AC = null, master = null; const BUF = new Map();
  function ac() { if (!AC) { AC = new (window.AudioContext || window.webkitAudioContext)(); master = AC.createGain(); master.connect(AC.destination) } if (AC.state === "suspended") AC.resume(); return AC }
  async function decode(snd) { let b = BUF.get(snd.id); if (b) return b; const ab = await (await fetch(snd.data)).arrayBuffer(); b = await new Promise((res, rej) => { const p = ac().decodeAudioData(ab, res, rej); if (p && p.then) p.then(res, rej) }); BUF.set(snd.id, b); return b }
  function findSound(name) { if (!S) return null; const n = String(name || "").toLowerCase(); return S.sounds.find(x => x.name === name) || S.sounds.find(x => x.name.toLowerCase() === n) || null }
  async function playSnd(snd) { const b = await decode(snd), src = ac().createBufferSource(); src.buffer = b; master.gain.value = rt.vol; src.connect(master); rt.sources.add(src); src.onended = () => rt.sources.delete(src); src.start(); return src }
  YS.play = async (name, wait) => { const snd = findSound(name); if (!snd) return; let src; try { src = await playSnd(snd) } catch (e) { slog("Couldn't play the sound “" + name + "”.", "e"); return } if (wait) while (rt.sources.has(src)) await YS.frame() };
  function stopSounds() { rt.sources.forEach(s => { try { s.stop() } catch (e) { } }); rt.sources.clear() }
  YS.stopSounds = stopSounds;
  YS.volume = v => { rt.vol = Math.max(0, Math.min(100, num(v))) / 100; if (master) master.gain.value = rt.vol };
  // events, keys, sensing
  YS.broadcast = async (msg, wait) => { const m = String(msg || "").trim().toLowerCase(), ps = rt.handlers.filter(h => h.type === "msg" && h.key === m).map(fire).filter(Boolean); if (wait) await Promise.all(ps) };
  YS.keyPressed = k => k === "any" ? rt.keys.size > 0 : rt.keys.has(k);
  YS.touching = (t, w) => {
    if (t === ROBOT) { if (w === "_edge") return robotAtEdge(); if (w === "_mouse") { const r = rob(); return !!r && Math.hypot(r.x - rt.mouse.x, r.y - rt.mouse.y) < r.r } const s = spr(w); return !!s && touchRobot(s) }
    const s = spr(t); if (!s || !s.visible) return false;
    if (w === "_edge") { const b = bbox(s); return !!b && (b.x0 < 0 || b.y0 < 0 || b.x1 > W || b.y1 > H) }
    if (w === "_mouse") { const hit = spriteAtOnly(s, 240 + rt.mouse.x, 180 - rt.mouse.y); return hit }
    if (w === ROBOT) return S.showRobot && touchRobot(s);
    const o = spr(w); return !!o && touchSprites(s, o);
  };
  function spriteAtOnly(s, cx, cy) { const b = bbox(s); if (!b || cx < b.x0 || cx > b.x1 || cy < b.y0 || cy > b.y1) return false; const r = { x: Math.floor(cx), y: Math.floor(cy), w: 1, h: 1 }; prep(r); drawSprite(TG, s, false); return anyAlpha(r) }
  YS.touchingColor = (t, hex) => {
    const s = spr(t); if (!s || !s.visible) return false; const b = bbox(s); if (!b) return false; const r = region(b); if (!r) return false;
    prep(r); drawScene(TG, s.id); const scene = TG.getImageData(0, 0, r.w, r.h).data;
    prep(r); drawSprite(TG, s, false); const mask = TG.getImageData(0, 0, r.w, r.h).data;
    const [R, G, B] = hexRGB(hex);
    for (let i = 0; i < mask.length; i += 4) if (mask[i + 3] > 60 && scene[i + 3] > 60 && Math.abs(scene[i] - R) + Math.abs(scene[i + 1] - G) + Math.abs(scene[i + 2] - B) < 60) return true;
    return false;
  };
  YS.mouse = p => Math.round(p === "y" ? rt.mouse.y : rt.mouse.x);
  YS.mouseDown = () => rt.mouse.down;
  YS.timer = () => Math.round((performance.now() - rt.t0) / 10) / 100;
  YS.resetTimer = () => { rt.t0 = performance.now() };
  YS.score = () => S ? S.score : 0;
  YS.setScore = (v, ch) => { if (!S) return; S.score = ch ? S.score + num(v) : num(v); if (!rt.scoreHidden) S.showScore = true; rt.dirty = true; saveSoon() };
  YS.showScore = on => { if (!S) return; S.showScore = !!on; rt.scoreHidden = !on; rt.dirty = true };
  YS.stopAll = async () => { if (window.yrsStop) window.yrsStop(); halt(); throw new Error("stopped") };

  /* ================= keys + mouse ================= */
  function keyName(e) { const k = e.key; if (k === " " || k === "Spacebar") return "space"; const m = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right", Enter: "enter" }[k]; if (m) return m; return k && k.length === 1 ? k.toLowerCase() : "" }
  const typing = e => { const t = e.target; return t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || (t.closest && t.closest(".blocklyWidgetDiv,dialog[open]"))) };
  function keyDown(n, repeat) { if (!n) return; rt.keys.add(n); if (rt.active && !repeat) rt.handlers.filter(h => h.type === "key" && (h.key === n || h.key === "any")).forEach(fire) }
  addEventListener("keydown", e => { if (typing(e)) return; const n = keyName(e); if (!n) return; if (rt.active && rt.usesKeys && /^(up|down|left|right|space)$/.test(n)) e.preventDefault(); keyDown(n, e.repeat) }, true);
  addEventListener("keyup", e => { rt.keys.delete(keyName(e)) });
  addEventListener("blur", () => rt.keys.clear());
  addEventListener("keydown", e => { if (e.key === "Escape") halt() });
  const stopBtn = $("#stop"); if (stopBtn) stopBtn.addEventListener("click", halt);
  if (window.yrsStop) { const o = window.yrsStop; window.yrsStop = function () { halt(); return o.apply(this, arguments) } }

  /* ================= stage pane ================= */
  const pane = $("#stageP");
  pane.innerHTML = `<div class="ys">
    <div class="ys-stage" id="ysStageWrap">
      <canvas id="ysCanvas" width="480" height="360" aria-label="Stage with sprites"></canvas>
      <div class="ys-fs"><button class="ys-fsb go" id="ysFsRun" aria-label="Run">▶</button><button class="ys-fsb st" id="ysFsStop" aria-label="Stop">■</button><button class="ys-fsb" id="ysFsExit" aria-label="Exit full screen">✕</button></div>
      <div class="ys-pad" id="ysPad" aria-label="Game keys"><button data-k="left" aria-label="left">◀</button><button data-k="up" aria-label="up">▲</button><button data-k="down" aria-label="down">▼</button><button data-k="right" aria-label="right">▶</button><button data-k="space" class="spc" aria-label="space">space</button></div>
    </div>
    <div class="ys-bar"><button class="sb rp" id="ysFull"><span class="i">🔳</span>Full screen</button><button class="sb rp" id="ysSamples"><span class="i">🎬</span>Samples</button><span class="ys-line" id="ysLine"></span></div>
    <div class="ys-sprites" id="ysSprites"></div>
    <div class="ys-props" id="ysProps"></div>
    <div class="ys-tabs" role="tablist"><button class="rp" data-t="costumes">👕 Costumes</button><button class="rp" data-t="sounds">🔊 Sounds</button><button class="rp" data-t="backdrops">🖼️ Backdrops</button></div>
    <div class="ys-panel" id="ysPanel"></div>
    <input type="file" id="ysFile" hidden>
  </div>`;
  const cv = $("#ysCanvas"), g = cv.getContext("2d");
  let tab = "costumes";
  function render() {
    if (!S) return; const r = cv.getBoundingClientRect(); if (!r.width) return;
    const dpr = Math.min(2, devicePixelRatio || 1), pw = Math.round(r.width * dpr), ph = Math.round(r.height * dpr);
    if (cv.width !== pw || cv.height !== ph) { cv.width = pw; cv.height = ph }
    g.setTransform(pw / W, 0, 0, ph / H, 0, 0); g.clearRect(0, 0, W, H); drawScene(g, null); drawBubbles(g); drawScore(g);
  }
  let propT = 0;
  (function loop() { if (cv.offsetParent !== null || document.fullscreenElement) { render(); if (performance.now() - propT > 300) { propT = performance.now(); liveProps() } } requestAnimationFrame(loop) })();
  // pointer: click sprites (while running) or drag them (while stopped)
  let drag = null;
  function stagePt(e) { const r = cv.getBoundingClientRect(); const cx = (e.clientX - r.left) / r.width * W, cy = (e.clientY - r.top) / r.height * H; return { cx, cy, x: cx - 240, y: 180 - cy } }
  cv.addEventListener("pointerdown", e => {
    if (!S) return; const p = stagePt(e); rt.mouse.x = p.x; rt.mouse.y = p.y; rt.mouse.down = true;
    const s = spriteAt(p.cx, p.cy); if (!s) return;
    if (rt.active) { rt.handlers.filter(h => h.type === "click" && h.key === s.id).forEach(fire); return }
    e.preventDefault(); cv.setPointerCapture(e.pointerId); drag = { s, dx: s.x - p.x, dy: s.y - p.y }; if (S.sel !== s.id) { S.sel = s.id; changed() }
  });
  cv.addEventListener("pointermove", e => { const p = stagePt(e); rt.mouse.x = Math.max(-240, Math.min(240, p.x)); rt.mouse.y = Math.max(-180, Math.min(180, p.y)); if (drag) { drag.s.x = Math.round(p.x + drag.dx); drag.s.y = Math.round(p.y + drag.dy); rt.dirty = true } });
  const pUp = () => { rt.mouse.down = false; if (drag) { fence(drag.s); drag = null; changed("pos") } };
  cv.addEventListener("pointerup", pUp); cv.addEventListener("pointercancel", pUp);
  // on-screen game keys for phones and full screen
  $("#ysPad").querySelectorAll("[data-k]").forEach(b => {
    const k = b.dataset.k, up = () => { rt.keys.delete(k); b.classList.remove("on") };
    b.addEventListener("pointerdown", e => { e.preventDefault(); b.setPointerCapture(e.pointerId); b.classList.add("on"); keyDown(k, false) });
    b.addEventListener("pointerup", up); b.addEventListener("pointercancel", up); b.addEventListener("contextmenu", e => e.preventDefault());
  });
  const coarse = matchMedia("(pointer:coarse)");
  function padUI() { $("#ysPad").classList.toggle("on", rt.usesKeys && (coarse.matches || !!document.fullscreenElement || $("#ysStageWrap").classList.contains("max"))) }
  // full screen
  const wrap = $("#ysStageWrap");
  $("#ysFull").onclick = () => { if (wrap.requestFullscreen) wrap.requestFullscreen().catch(() => wrap.classList.add("max")); else wrap.classList.add("max"); setTimeout(padUI, 100) };
  $("#ysFsExit").onclick = () => { if (document.fullscreenElement) document.exitFullscreen(); wrap.classList.remove("max"); setTimeout(padUI, 100) };
  $("#ysFsRun").onclick = () => { const r = $("#run"); if (r) r.click() };
  $("#ysFsStop").onclick = () => { const s = $("#stop"); if (s) s.click() };
  document.addEventListener("fullscreenchange", padUI);
  // last log line under the stage
  const logEl = $("#log"); if (logEl) new MutationObserver(() => { const l = logEl.lastElementChild; if (l) { $("#ysLine").textContent = l.textContent; $("#ysLine").className = "ys-line " + (l.className || "") } }).observe(logEl, { childList: true });
  function showStage() {
    const t = document.querySelector('.tabs button[data-p="stageP"]');
    if (document.body.getAttribute("data-view") && document.body.getAttribute("data-view") !== "blocks" && innerWidth <= 760) { const n = document.querySelector('.bnav button[data-v="stageP"]'); if (n) n.click() }
    else if (t && !t.classList.contains("on")) t.click();
  }

  /* ---------- sprite list + properties ---------- */
  const thumb = co => co && co.data ? `<img src="${esc(co.data)}" alt="">` : "";
  function drawSprites() {
    $("#ysSprites").innerHTML = S.sprites.map(s => `<button class="ys-tile rp${s.id === S.sel ? " on" : ""}" data-s="${esc(s.id)}" title="${esc(s.name)}">${thumb(s.costumes[s.costume])}<span>${esc(s.name)}</span></button>`).join("")
      + `<button class="ys-tile rob rp${S.showRobot ? "" : " off"}" id="ysRob" title="Show or hide the robot on the stage"><b>🤖</b><span>Robot ${S.showRobot ? "👁" : "🚫"}</span></button>`
      + `<button class="ys-tile add rp" id="ysAddSprite" title="Add a sprite"><b>➕</b><span>Sprite</span></button>`;
    $("#ysSprites").querySelectorAll("[data-s]").forEach(b => b.onclick = () => { S.sel = b.dataset.s; if (tab === "backdrops") tab = "costumes"; changed() });
    $("#ysRob").onclick = () => { S.showRobot = !S.showRobot; changed(); toast(S.showRobot ? "The robot is on the stage." : "The robot is hidden on the stage (it still drives).") };
    $("#ysAddSprite").onclick = e => menu(e.currentTarget, [["⭐", "Starter sprites", () => starters(true)], ["🖌", "Paint", () => paintCostume(null, true)], ["🔍", "Search (Maker 2.0)", () => search("sprite")], ["⬆", "Upload a picture", () => upload("sprite")]]);
  }
  function drawProps() {
    const s = spr(S.sel);
    if (!s) { $("#ysProps").innerHTML = '<p class="ys-muted">Add a sprite with ➕ to start.</p>'; return }
    $("#ysProps").innerHTML = `<label class="nm">Sprite <input id="ypN" value="${esc(s.name)}" maxlength="30"></label>
      <label>x <input id="ypX" type="number" value="${Math.round(s.x)}"></label><label>y <input id="ypY" type="number" value="${Math.round(s.y)}"></label>
      <label>size <input id="ypS" type="number" value="${Math.round(s.size)}"></label><label>direction <input id="ypD" type="number" value="${Math.round(s.dir)}"></label>
      <span class="ys-pbtn"><button class="sb rp" id="ypV" title="Show or hide">${s.visible ? "👁 Shown" : "🚫 Hidden"}</button><button class="sb rp" id="ypDup" title="Duplicate">📑</button><button class="sb rp" id="ypDel" title="Delete sprite">🗑</button></span>`;
    $("#ypN").onchange = e => { const n = e.target.value.trim(); if (n && n !== s.name) { s.name = uniqueName(n) } changed() };
    [["ypX", "x"], ["ypY", "y"], ["ypS", "size"], ["ypD", "dir"]].forEach(([id, k]) => $("#" + id).onchange = e => { let v = num(e.target.value); if (k === "size") v = Math.max(5, Math.min(500, v)); if (k === "dir") v = norm(v); s[k] = v; changed() });
    $("#ypV").onclick = () => { s.visible = !s.visible; changed() };
    $("#ypDup").onclick = () => { const c = JSON.parse(JSON.stringify(s)); c.id = uid("s_"); c.name = uniqueName(s.name); c.x += 20; c.y -= 20; c.fx = {}; c.costumes.forEach(x => x.id = uid("c")); S.sprites.push(c); S.sel = c.id; changed() };
    $("#ypDel").onclick = () => { if (!confirm("Delete the sprite “" + s.name + "”?")) return; S.sprites.splice(S.sprites.indexOf(s), 1); S.sel = S.sprites[0] ? S.sprites[0].id : ""; changed() };
  }
  function liveProps() { const s = S && spr(S.sel); if (!s) return; [["ypX", s.x], ["ypY", s.y], ["ypS", s.size], ["ypD", s.dir]].forEach(([id, v]) => { const el = document.getElementById(id); if (el && document.activeElement !== el && +el.value !== Math.round(v)) el.value = Math.round(v) }) }

  /* ---------- costumes / sounds / backdrops tabs ---------- */
  pane.querySelectorAll(".ys-tabs button").forEach(b => b.onclick = () => { tab = b.dataset.t; drawPanel() });
  let panelT = null; function drawPanelSoon() { clearTimeout(panelT); panelT = setTimeout(drawPanel, 120) }
  function cards(list, cur, kind) {
    return `<div class="ys-grid">${list.map((c, i) => `<div class="ys-card${i === cur ? " on" : ""}" data-i="${i}"><span class="n">${i + 1}</span>${thumb(c)}<input value="${esc(c.name)}" maxlength="30" aria-label="Name" data-name="${i}"><div class="act"><button data-edit="${i}" title="Edit in the paint editor">✏️</button><button data-dup="${i}" title="Duplicate">📑</button><button data-del="${i}" title="Delete">✕</button></div>${c.credit ? `<small class="cr" title="${esc(c.credit)}">ℹ️</small>` : ""}</div>`).join("")}</div>`;
  }
  function bindCards(list, getCur, setCur, onEdit, kind) {
    const P = $("#ysPanel");
    P.querySelectorAll(".ys-card").forEach(d => d.onclick = e => { if (e.target.closest("button,input")) return; setCur(+d.dataset.i); changed() });
    P.querySelectorAll("[data-name]").forEach(inp => inp.onchange = () => { const v = inp.value.trim(); if (v) list[+inp.dataset.name].name = v; changed() });
    P.querySelectorAll("[data-edit]").forEach(b => b.onclick = () => onEdit(+b.dataset.edit));
    P.querySelectorAll("[data-dup]").forEach(b => b.onclick = () => { const i = +b.dataset.dup, c = JSON.parse(JSON.stringify(list[i])); c.id = uid(kind === "backdrop" ? "b" : "c"); c.name = c.name.replace(/\d*$/, "") + (list.length + 1); list.splice(i + 1, 0, c); changed() });
    P.querySelectorAll("[data-del]").forEach(b => b.onclick = () => { const i = +b.dataset.del; if (list.length < 2) { toast("Keep at least one " + (kind === "backdrop" ? "backdrop." : "costume.")); return } list.splice(i, 1); setCur(Math.min(getCur(), list.length - 1)); changed() });
  }
  function drawPanel() {
    pane.querySelectorAll(".ys-tabs button").forEach(b => b.classList.toggle("on", b.dataset.t === tab));
    const P = $("#ysPanel"), s = spr(S.sel);
    if (tab === "costumes") {
      if (!s) { P.innerHTML = '<p class="ys-muted">Pick or add a sprite to see its costumes.</p>'; return }
      P.innerHTML = `<div class="ys-add"><b>${esc(s.name)}'s costumes</b><button class="sb rp" id="ycPaint">🖌 Paint</button><button class="sb rp" id="ycSearch">🔍 Search</button><button class="sb rp" id="ycUp">⬆ Upload</button><button class="sb rp" id="ycStar">⭐ Starters</button></div>` + cards(s.costumes, s.costume, "costume");
      bindCards(s.costumes, () => s.costume, i => s.costume = i, i => paintCostume(i, false), "costume");
      $("#ycPaint").onclick = () => paintCostume(null, false); $("#ycSearch").onclick = () => search("costume"); $("#ycUp").onclick = () => upload("costume"); $("#ycStar").onclick = () => starters(false);
    } else if (tab === "backdrops") {
      P.innerHTML = `<div class="ys-add"><b>Backdrops</b><button class="sb rp" id="ybPaint">🖌 Paint</button><button class="sb rp" id="ybSearch">🔍 Search</button><button class="sb rp" id="ybAI">✨ Yathin AI</button><button class="sb rp" id="ybUp">⬆ Upload</button><button class="sb rp" id="ybStar">⭐ Starters</button></div>` + cards(S.backdrops, S.backdrop, "backdrop");
      bindCards(S.backdrops, () => S.backdrop, i => S.backdrop = i, i => paintBackdrop(i), "backdrop");
      $("#ybPaint").onclick = () => paintBackdrop(null); $("#ybSearch").onclick = () => search("backdrop"); $("#ybAI").onclick = aiBackdrop; $("#ybUp").onclick = () => upload("backdrop"); $("#ybStar").onclick = starterBackdrops;
    } else {
      P.innerHTML = `<div class="ys-add"><b>Sounds</b><button class="sb rp" id="ysLib">📚 Library</button><button class="sb rp" id="ysRec">🎙 Record</button><button class="sb rp" id="ysUpS">⬆ Upload</button></div>
        <div class="ys-snds">${S.sounds.map((x, i) => `<div class="ys-snd"><button class="sb rp" data-play="${i}" aria-label="Play">▶</button><input value="${esc(x.name)}" maxlength="30" data-sn="${i}" aria-label="Sound name"><small>${x.dur ? (Math.round(x.dur * 10) / 10) + " s" : ""}</small><button class="sb rp" data-sdel="${i}" aria-label="Delete">✕</button></div>`).join("") || '<p class="ys-muted">No sounds yet. Add one from the library, record one, or upload one.</p>'}</div>`;
      P.querySelectorAll("[data-play]").forEach(b => b.onclick = () => { stopSounds(); playSnd(S.sounds[+b.dataset.play]).catch(() => toast("Couldn't play that sound.")) });
      P.querySelectorAll("[data-sn]").forEach(inp => inp.onchange = () => { const v = inp.value.trim(); if (v && !S.sounds.some((x, j) => j !== +inp.dataset.sn && x.name === v)) S.sounds[+inp.dataset.sn].name = v; changed() });
      P.querySelectorAll("[data-sdel]").forEach(b => b.onclick = () => { S.sounds.splice(+b.dataset.sdel, 1); changed() });
      $("#ysLib").onclick = soundLibrary; $("#ysRec").onclick = recordSound; $("#ysUpS").onclick = () => upload("sound");
    }
  }
  function drawUI() { if (!S) return; drawSprites(); drawProps(); drawPanel() }

  /* ---------- small dialogs ---------- */
  function dialog(title, html, wide) {
    const d = document.createElement("dialog"); d.className = "ys-dlg" + (wide ? " wide" : ""); d.innerHTML = `<h3>${title}</h3><div class="ys-dbody">${html}</div><div class="row"><button class="db" data-close>Close</button></div>`;
    document.body.append(d); d.querySelector("[data-close]").onclick = () => d.close(); d.addEventListener("close", () => setTimeout(() => d.remove(), 50)); d.showModal(); return d;
  }
  function menu(anchor, items) {
    const d = dialog("Add a sprite", `<div class="ys-menu">${items.map((it, i) => `<button class="ys-mi rp" data-mi="${i}"><b>${it[0]}</b>${esc(it[1])}</button>`).join("")}</div>`);
    d.querySelectorAll("[data-mi]").forEach(b => b.onclick = () => { d.close(); items[+b.dataset.mi][2]() });
  }
  function addCostumes(list, asSprite, name) {
    if (!list || !list.length) return;
    if (asSprite || !spr(S.sel)) { const sp = { id: uid("s_"), name: uniqueName(name || list[0].name || "Sprite"), x: Math.round(Math.random() * 200 - 100), y: Math.round(Math.random() * 120 - 60), dir: 90, size: 100, visible: true, rot: "all", costume: 0, fx: {}, costumes: withIds(list) }; S.sprites.push(sp); S.sel = sp.id; tab = "costumes" }
    else { const s = spr(S.sel); s.costumes.push(...withIds(list)); s.costume = s.costumes.length - 1 }
    changed();
  }
  function starters(asSprite) {
    const d = dialog(asSprite ? "⭐ Starter sprites" : "⭐ Starter costumes", `<p class="ys-muted">Drawn for Robot Studio. Free to use and change.</p><div class="ys-pick">${YArt.starters.map(([n, k]) => { const c = YArt.costumes[k]()[0]; return `<button class="rp" data-k="${k}" data-n="${esc(n)}"><img src="${c.data}" alt=""><span>${esc(n)}</span></button>` }).join("")}</div>`, true);
    d.querySelectorAll("[data-k]").forEach(b => b.onclick = () => { d.close(); addCostumes(YArt.costumes[b.dataset.k](), asSprite, b.dataset.n) });
  }
  function starterBackdrops() {
    const d = dialog("⭐ Starter backdrops", `<div class="ys-pick bd">${Object.keys(YArt.backdrops).map(k => `<button class="rp" data-k="${k}"><img src="${YArt.backdrops[k]().data}" alt=""><span>${esc(k)}</span></button>`).join("")}</div>`, true);
    d.querySelectorAll("[data-k]").forEach(b => b.onclick = () => { d.close(); S.backdrops.push(backdrop(b.dataset.k)); S.backdrop = S.backdrops.length - 1; changed() });
  }
  async function paintCostume(i, asSprite) {
    const s = spr(S.sel), co = i != null && s ? s.costumes[i] : null;
    const r = await YPaint.open({ costume: co, name: co ? co.name : asSprite || !s ? "Sprite" + (S.sprites.length + 1) : "costume" + (s.costumes.length + 1) });
    if (!r) return; if (co) { Object.assign(co, r); changed(); return }
    if (asSprite || !s) addCostumes([Object.assign({}, r, { name: "costume1" })], true, r.name); else addCostumes([r], false);
  }
  async function paintBackdrop(i) {
    const b = i != null ? S.backdrops[i] : null, r = await YPaint.open({ backdrop: true, costume: b, name: b ? b.name : "backdrop" + (S.backdrops.length + 1) });
    if (!r) return; if (b) Object.assign(b, r); else { S.backdrops.push(Object.assign({ id: uid("b") }, r)); S.backdrop = S.backdrops.length - 1 } changed();
  }
  // pictures -> costume/backdrop data
  function loadImage(src, cors) { return new Promise((res, rej) => { const i = new Image(); if (cors) i.crossOrigin = "anonymous"; i.onload = () => res(i); i.onerror = () => rej(new Error("That picture didn't load.")); i.src = src }) }
  function asCostume(im, name, max, credit) { const k = Math.min(1, (max || 200) / Math.max(im.width, im.height)), w = Math.max(1, Math.round(im.width * k)), h = Math.max(1, Math.round(im.height * k)), c = document.createElement("canvas"); c.width = w; c.height = h; c.getContext("2d").drawImage(im, 0, 0, w, h); return { name, data: c.toDataURL("image/png"), cx: w / 2, cy: h / 2, w, h, credit } }
  function asBackdrop(im, name, credit) { const c = document.createElement("canvas"); c.width = W; c.height = H; const g2 = c.getContext("2d"), k = Math.max(W / im.width, H / im.height); g2.fillStyle = "#fff"; g2.fillRect(0, 0, W, H); g2.drawImage(im, (W - im.width * k) / 2, (H - im.height * k) / 2, im.width * k, im.height * k); return { id: uid("b"), name, data: c.toDataURL("image/jpeg", .9), credit } }
  function addPicture(im, name, kind, credit) {
    name = String(name || "picture").slice(0, 30);
    if (kind === "backdrop") { S.backdrops.push(asBackdrop(im, name, credit)); S.backdrop = S.backdrops.length - 1; tab = "backdrops"; changed() }
    else addCostumes([asCostume(im, name, 200, credit)], kind === "sprite", name);
  }
  function readFile(f) { return new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = () => rej(fr.error); fr.readAsDataURL(f) }) }
  function upload(kind) {
    const inp = $("#ysFile"); inp.accept = kind === "sound" ? "audio/*" : "image/*"; inp.value = "";
    inp.onchange = async () => {
      const f = inp.files[0]; if (!f) return; const name = f.name.replace(/\.[^.]+$/, "").slice(0, 30);
      try {
        const data = await readFile(f);
        if (kind === "sound") { const snd = { id: uid("a"), name: uniqueSound(name), data, dur: 0 }; try { snd.dur = (await decode(snd)).duration } catch (e) { toast("That sound file couldn't be played here."); return } S.sounds.push(snd); tab = "sounds"; changed(); return }
        addPicture(await loadImage(data), name, kind);
      } catch (e) { toast(e.message || "That file couldn't be opened.") }
    };
    inp.click();
  }
  const uniqueSound = n => { let k = n || "sound", i = 2; while (S.sounds.some(s => s.name === k)) k = n + i++; return k };

  /* ---------- Search (the same picture search as Yathin Looops Maker 2.0) ---------- */
  const ICO = "https://api.iconify.design/";
  function loadWebPics() { if (window.WebPics) return Promise.resolve(); if (loadWebPics.p) return loadWebPics.p; return loadWebPics.p = new Promise(res => { const s = document.createElement("script"); s.src = "/maker/websearch.js"; s.onload = res; s.onerror = () => { const t = document.createElement("script"); t.src = "https://yathinlooops.pages.dev/maker/websearch.js"; t.onload = res; t.onerror = res; document.head.append(t) }; document.head.append(s) }) }
  // Maker 2.0's icon search (maker.js icoFind): the same Iconify sets, minus its Maker 3.0-only stickers
  function icoFind(q, all) { return fetch(ICO + "search?limit=" + (all ? 48 : 64) + (all ? "" : "&prefixes=fluent-emoji-flat,ph,noto,material-symbols,game-icons,twemoji,streamline-emojis,openmoji,mdi,tabler,lucide") + "&query=" + encodeURIComponent(q)).then(r => r.json()).then(j => ({ icons: (j.icons || []).filter(n => !/^ph:/.test(n) || /-fill$/.test(n)).filter(n => !/^fluent-emoji:/.test(n)), sets: j.collections || {} })).catch(() => ({ icons: [], sets: {} })) }
  const icoUrl = (n, h) => ICO + n.replace(":", "/") + ".svg?height=" + (h || 96) + (/^(ph|mdi|tabler|lucide|material-symbols):/.test(n) ? "&color=%231d1b20" : "");
  function search(kind) {
    const d = dialog("🔍 Search pictures", `<p class="ys-muted">Same search as Maker 2.0: stickers and icons (Iconify), plus free pictures from Wikimedia Commons. Check the credit (ℹ️) before sharing.</p>
      <div class="ys-srow"><input id="ysQ" type="text" placeholder="${kind === "backdrop" ? "Try: forest, city, space, beach" : "Try: cat, car, robot, star"}" aria-label="Search"><button class="db pri" id="ysGo">Search</button></div><div id="ysRes" class="ys-res"></div>`, true);
    const go = async () => {
      const q = d.querySelector("#ysQ").value.trim(), R = d.querySelector("#ysRes"); if (!q) return; R.innerHTML = '<p class="ys-muted">Searching…</p>';
      const [ic, pics] = await Promise.all([icoFind(q).then(a => a.icons.length >= 12 ? a : icoFind(q, true).then(b => ({ icons: a.icons.concat(b.icons.filter(n => !a.icons.includes(n))), sets: Object.assign({}, b.sets, a.sets) }))), loadWebPics().then(() => window.WebPics ? WebPics.commons(q, 18).catch(() => []) : [])]);
      const icons = ic.icons.slice(0, 60), sets = ic.sets;
      const cred = n => { const p = n.split(":")[0], c = sets[p] || {}; return `${c.name || p}${c.author && c.author.name ? " by " + c.author.name : ""}${c.license && c.license.title ? " · " + c.license.title : ""}` };
      R.innerHTML = `<p class="ys-sec">Stickers & icons</p><div class="ys-pick sm">${icons.map((n, i) => `<button class="rp" data-ic="${i}" title="${esc(n.split(":")[1] + " · " + cred(n))}"><img loading="lazy" src="${esc(icoUrl(n, 64))}" alt=""></button>`).join("") || '<p class="ys-muted">No icons for that. Try a shorter word.</p>'}</div>
        <p class="ys-sec">Pictures · free from Wikimedia Commons</p><div class="ys-pick sm">${pics.map((x, i) => `<button class="rp" data-pc="${i}" title="${esc((window.WebPics ? WebPics.credit(x) : x.title) || "")}"><img loading="lazy" src="${esc(x.th || x.src)}" alt="" onerror="this.parentNode.style.display='none'"></button>`).join("") || '<p class="ys-muted">No pictures for that.</p>'}</div>`;
      R.querySelectorAll("[data-ic]").forEach(b => b.onclick = async () => { const n = icons[+b.dataset.ic]; try { const im = await loadImage(icoUrl(n, kind === "backdrop" ? 360 : 160), true); addPicture(im, n.split(":")[1].replace(/-/g, " "), kind, cred(n)); d.close() } catch (e) { toast("Couldn't load that one. Try another.") } });
      R.querySelectorAll("[data-pc]").forEach(b => b.onclick = async () => { const x = pics[+b.dataset.pc]; b.disabled = true; const got = window.WebPics ? await WebPics.toDataURL(x.src, kind === "backdrop" ? 960 : 400) : null; if (!got) { b.disabled = false; toast("Couldn't load that picture. Try another."); return } try { addPicture(await loadImage(got.src), (x.title || "picture").replace(/^File:/, "").replace(/\.[a-z]+$/i, ""), kind, window.WebPics ? WebPics.credit(x) : ""); d.close() } catch (e) { toast("Couldn't load that picture.") } });
    };
    d.querySelector("#ysGo").onclick = go; d.querySelector("#ysQ").onkeydown = e => { if (e.key === "Enter") go() }; setTimeout(() => d.querySelector("#ysQ").focus(), 50);
  }

  /* ---------- ✨ backdrop from Yathin AI (the Yathin AI worker's image mode; never Pollinations) ---------- */
  const KIDBAD = /\b(sex|porn|nude|naked|kill|blood|gore|suicide|drug|weed|vape|alcohol|beer|gun|bomb|gambl|casino|dating|boyfriend|girlfriend)/i;
  function aiBackdrop() {
    const signed = window.YAI && YAI.user && YAI.user();
    const d = dialog("✨ Make a backdrop with Yathin AI", `<p class="ys-muted">Describe a place for your game. ${signed ? "" : "<b>Sign in with Google</b> (top right) to make pictures. "}Pictures are made by Yathin AI${window.YAI && YAI.kid && YAI.kid() ? " in Kids mode" : ""}.</p>
      <div class="ys-srow"><input id="ysAiQ" type="text" maxlength="200" placeholder="Like: a racetrack in a jungle, seen from above" aria-label="Describe the backdrop"><button class="db pri" id="ysAiGo">Make it</button></div><p id="ysAiMsg" class="ys-muted"></p><div id="ysAiOut"></div>`);
    const msg = t => d.querySelector("#ysAiMsg").textContent = t;
    d.querySelector("#ysAiGo").onclick = async () => {
      const q = d.querySelector("#ysAiQ").value.trim(); if (!q) return; const kid = !!(window.YAI && YAI.kid && YAI.kid());
      if (kid && KIDBAD.test(q)) { msg("Let's pick a different picture idea."); return }
      if (!window.YAI) { msg("Yathin AI isn't loaded. Are you online?"); return }
      const btn = d.querySelector("#ysAiGo"); btn.disabled = true; msg("Painting your backdrop… (about 10 s)");
      try {
        const r = await fetch(YAI.BRAIN, { method: "POST", headers: { "Content-Type": "text/plain" }, body: JSON.stringify({ mode: "image", messages: [{ role: "user", content: "Make a wide 4:3 background picture for a kids' coding game (a Scratch-style stage backdrop) of: \"" + q + "\". Bright, friendly, simple shapes and clear colors, filling the whole frame edge to edge. No text, letters, words, logos, people's faces or user interface. Do not ask a question, just make it." }], kid, plus: L.getItem("yai-plus") === "1", auth: YAI.sess && YAI.sess() }) });
        if (r.status === 429) { msg("You've used today's free pictures. Try again tomorrow."); return }
        if (r.status === 403 || r.status === 401) { msg("Sign in with Google (top right) to make pictures."); return }
        if (!r.ok) { msg("The picture maker is busy. Try again in a minute."); return }
        const j = JSON.parse((await r.text()).split("\n")[0].replace(/^data:\s*/, ""));
        if (!j.image) { msg((j.choices && j.choices[0] && j.choices[0].delta && j.choices[0].delta.content) || "Try describing it a bit more."); return }
        let src = j.image; if (!/^data:/.test(src)) { const got = window.WebPics ? await WebPics.toDataURL(src, 960) : null; src = got ? got.src : src }
        const im = await loadImage(src, !/^data:/.test(src));
        S.backdrops.push(Object.assign(asBackdrop(im, q.slice(0, 30)), { credit: "Made with Yathin AI" })); S.backdrop = S.backdrops.length - 1; tab = "backdrops"; changed(); msg("Added ✓"); setTimeout(() => d.close(), 600);
      } catch (e) { msg("The picture maker is busy. Try again in a minute.") }
      finally { btn.disabled = false }
    };
  }

  /* ---------- sounds: library + recording ---------- */
  function soundLibrary() {
    const d = dialog("📚 Sound library", `<p class="ys-muted">Sounds made right here in Robot Studio. Free to use.</p><div class="ys-lib">${YSnd.names.map(n => `<div class="ys-snd"><button class="sb rp" data-pv="${n}" aria-label="Play">▶</button><span>${n}</span><button class="sb rp" data-add="${n}">➕ Add</button></div>`).join("")}</div>`);
    d.querySelectorAll("[data-pv]").forEach(b => b.onclick = async () => { stopSounds(); try { await playSnd(Object.assign({ id: "lib-" + b.dataset.pv }, await YSnd.make(b.dataset.pv))) } catch (e) { } });
    d.querySelectorAll("[data-add]").forEach(b => b.onclick = async () => { const s = await sound(b.dataset.add); s.name = uniqueSound(s.name); S.sounds.push(s); tab = "sounds"; changed(); b.textContent = "✓ Added" });
  }
  function recordSound() {
    if (!navigator.mediaDevices || !window.MediaRecorder) { toast("This browser can't record sounds."); return }
    const d = dialog("🎙 Record a sound", `<p class="ys-muted">Up to 10 seconds.</p><div class="ys-rec"><button class="db pri" id="ysRecGo">🎙 Record</button><span id="ysRecT">0.0 s</span></div><p id="ysRecMsg" class="ys-muted"></p>`);
    let ctl = null; const btn = d.querySelector("#ysRecGo");
    btn.onclick = async () => {
      if (ctl) { ctl.stop(); return }
      ctl = YSnd.record(10, s => d.querySelector("#ysRecT").textContent = s.toFixed(1) + " s"); btn.textContent = "■ Stop";
      try { const r = await ctl.done; ctl = null; btn.textContent = "🎙 Record again"; if (!r) return; const snd = { id: uid("a"), name: uniqueSound("recording"), data: r.data, dur: r.dur }; S.sounds.push(snd); tab = "sounds"; changed(); d.querySelector("#ysRecMsg").textContent = "Saved as “" + snd.name + "”. Rename it in the Sounds tab." }
      catch (e) { ctl = null; btn.textContent = "🎙 Record"; d.querySelector("#ysRecMsg").textContent = e.message }
    };
    d.addEventListener("close", () => { if (ctl) ctl.stop() });
  }

  /* ================= samples ================= */
  const nb = v => ({ shadow: { type: "math_number", fields: { NUM: v } } }), tb = v => ({ shadow: { type: "text", fields: { TEXT: v } } });
  const chain = list => { for (let i = list.length - 2; i >= 0; i--) list[i].next = { block: list[i + 1] }; return list[0] };
  async function racingSample() {
    const car = { id: "s_car", name: "Car", x: 60, y: -116, dir: 90, size: 100, visible: true, rot: "all", costume: 0, costumes: art("car") };
    const light = { id: "s_light", name: "Light", x: 0, y: 10, dir: 90, size: 100, visible: true, rot: "all", costume: 0, costumes: art("light") };
    const p = { v: 1, sprites: [car, light], backdrops: [backdrop("track"), backdrop("grid")], backdrop: 0, sounds: [], showRobot: false, sel: "s_car", score: 0, showScore: true };
    for (const n of ["Engine", "Coin", "Win", "Beep"]) try { p.sounds.push(await sound(n)) } catch (e) { }
    const key = (k, then) => ({ type: "controls_if", inputs: { IF0: { block: { type: "stage_key_pressed", fields: { KEY: k } } }, DO0: { block: then } } });
    const flag1 = Object.assign(chain([
      { type: "stage_when_flag" },
      { type: "stage_show", fields: { T: "s_light", S: "show" } },
      { type: "stage_goto_xy", fields: { T: "s_car" }, inputs: { X: nb(60), Y: nb(-116) } },
      { type: "stage_point_dir", fields: { T: "s_car" }, inputs: { DIR: nb(90) } },
      { type: "stage_set_score", inputs: { N: nb(0) } },
      { type: "stage_switch_costume", fields: { T: "s_light" }, inputs: { C: tb("red") } },
      { type: "stage_say_secs", fields: { T: "s_light", K: "say" }, inputs: { TEXT: tb("Ready?"), SECS: nb(1) } },
      { type: "stage_switch_costume", fields: { T: "s_light" }, inputs: { C: tb("yellow") } },
      { type: "stage_play", fields: { SND: "Beep" } },
      { type: "robot_wait", inputs: { SECS: nb(1) } },
      { type: "stage_switch_costume", fields: { T: "s_light" }, inputs: { C: tb("green") } },
      { type: "stage_say_secs", fields: { T: "s_light", K: "say" }, inputs: { TEXT: tb("GO!"), SECS: nb(.6) } },
      { type: "stage_show", fields: { T: "s_light", S: "hide" } },
      { type: "stage_broadcast", fields: { MSG: "go" } }
    ]), { x: 20, y: 20 });
    const drive = Object.assign(chain([
      { type: "stage_when_receive", fields: { MSG: "go" } },
      { type: "stage_reset_timer" },
      { type: "stage_play", fields: { SND: "Engine" } },
      { type: "stage_forever", inputs: { DO: { block: chain([
        { type: "controls_if", extraState: { hasElse: true }, inputs: { IF0: { block: { type: "stage_key_pressed", fields: { KEY: "up" } } }, DO0: { block: chain([{ type: "stage_move", fields: { T: "s_car" }, inputs: { N: nb(5) } }, { type: "stage_switch_costume", fields: { T: "s_car" }, inputs: { C: tb("boost") } }]) }, ELSE: { block: { type: "stage_switch_costume", fields: { T: "s_car" }, inputs: { C: tb("car") } } } } },
        key("down", { type: "stage_move", fields: { T: "s_car" }, inputs: { N: nb(-3) } }),
        key("left", { type: "stage_turn", fields: { T: "s_car", DIR: "left" }, inputs: { DEG: nb(5) } }),
        key("right", { type: "stage_turn", fields: { T: "s_car", DIR: "right" }, inputs: { DEG: nb(5) } }),
        { type: "controls_if", inputs: { IF0: { block: { type: "stage_touching_color", fields: { T: "s_car", COL: "#22c55e" } } }, DO0: { block: { type: "stage_move", fields: { T: "s_car" }, inputs: { N: nb(-3) } } } } }
      ]) } } }
    ]), { x: 20, y: 470 });
    const laps = Object.assign(chain([
      { type: "stage_when_receive", fields: { MSG: "go" } },
      { type: "stage_forever", inputs: { DO: { block: chain([
        { type: "stage_wait_until", inputs: { COND: { block: { type: "stage_touching_color", fields: { T: "s_car", COL: "#111827" } } } } },
        { type: "stage_change_score", inputs: { N: nb(1) } },
        { type: "stage_play", fields: { SND: "Coin" } },
        { type: "controls_if", inputs: { IF0: { block: { type: "logic_compare", fields: { OP: "EQ" }, inputs: { A: { block: { type: "stage_score" } }, B: nb(3) } } }, DO0: { block: chain([
          { type: "stage_play", fields: { SND: "Win" } },
          { type: "stage_say_secs", fields: { T: "s_car", K: "say" }, inputs: { TEXT: { block: { type: "text_join", extraState: { itemCount: 3 }, inputs: { ADD0: tb("3 laps in "), ADD1: { block: { type: "stage_timer" } }, ADD2: tb(" seconds! 🏆") } } }, SECS: nb(3) } },
          { type: "stage_stop_all" }]) } } },
        { type: "stage_wait_until", inputs: { COND: { block: { type: "logic_negate", inputs: { BOOL: { block: { type: "stage_touching_color", fields: { T: "s_car", COL: "#111827" } } } } } } } }
      ]) } } }
    ]), { x: 560, y: 20 });
    const help = { type: "stage_when_clicked", fields: { T: "s_car" }, x: 560, y: 520, next: { block: { type: "stage_say_secs", fields: { T: "s_car", K: "say" }, inputs: { TEXT: tb("Use the arrow keys! ⬆ to drive, ⬅ ➡ to steer. 3 laps!"), SECS: nb(3) } } } };
    return { stage: p, workspace: { blocks: { languageVersion: 0, blocks: [flag1, drive, laps, help] } } };
  }
  async function loadSample(which) {
    if (ws.getAllBlocks(false).length > 0 && !confirm("Open the " + which + " sample? It replaces the blocks and sprites you have now. Save first if you want to keep them.")) return;
    if (window.yrsStop) window.yrsStop();
    const s = await racingSample();
    await loadProject(s.stage);
    ws.clear(); try { Blockly.serialization.workspaces.load(s.workspace, ws); arrange() } catch (e) { console.error(e); toast("The sample couldn't be opened.") }
    showStage(); toast("🏁 Racing sample: press ▶ Run, then drive with the arrow keys.");
  }
  function arrange() {     // lay the sample's scripts out in two columns without overlapping
    const tops = ws.getTopBlocks(true), gap = 48; if (!tops.length) return;
    const cols = [[], []]; tops.forEach((b, i) => cols[i < Math.ceil(tops.length / 2) ? 0 : 1].push(b));
    let x = 24; cols.forEach(col => { let y = 24, w = 0; col.forEach(b => { const hw = b.getHeightWidth(), xy = b.getRelativeToSurfaceXY(); b.moveBy(x - xy.x, y - xy.y); y += hw.height + gap; w = Math.max(w, hw.width) }); x += w + 64 });
  }
  YS.racingSample = racingSample;
  $("#ysSamples").onclick = () => { const d = dialog("🎬 Samples", `<div class="ys-menu"><button class="ys-mi rp" data-x="race"><b>🏁</b>Racing game<small>Drive a car around the track with the arrow keys. 3 laps, a traffic light, sounds and a timer.</small></button></div>`); d.querySelector('[data-x="race"]').onclick = () => { d.close(); loadSample("Racing") } };

  /* ================= toolbox: add the stage categories ================= */
  const n0 = v => ({ shadow: { type: "math_number", fields: { NUM: v } } }), t0 = v => ({ shadow: { type: "text", fields: { TEXT: v } } }), C = YS.COLORS;
  const B = (type, extra) => Object.assign({ kind: "block", type }, extra || {});
  const CATS = [
    { kind: "category", name: "Stage motion", toolboxitemid: "ys-motion", colour: C.motion, contents: [
      { kind: "label", text: "Pick 🤖 Robot to drive the real robot" },
      B("stage_move", { inputs: { N: n0(10) } }), B("stage_turn", { inputs: { DEG: n0(15) } }), B("stage_turn", { fields: { DIR: "left" }, inputs: { DEG: n0(15) } }),
      B("stage_goto", { fields: { W: "_random" } }), B("stage_goto_xy", { inputs: { X: n0(0), Y: n0(0) } }), B("stage_glide", { inputs: { SECS: n0(1), X: n0(0), Y: n0(0) } }),
      B("stage_point_dir", { inputs: { DIR: n0(90) } }), B("stage_point_towards", { fields: { W: "_mouse" } }),
      B("stage_change_xy", { inputs: { N: n0(10) } }), B("stage_set_xy", { inputs: { N: n0(0) } }), B("stage_change_xy", { fields: { AX: "y" }, inputs: { N: n0(10) } }), B("stage_set_xy", { fields: { AX: "y" }, inputs: { N: n0(0) } }),
      B("stage_bounce"), B("stage_rot_style"), B("stage_motion_prop"), B("stage_motion_prop", { fields: { P: "y" } }), B("stage_motion_prop", { fields: { P: "dir" } })] },
    { kind: "category", name: "Looks", toolboxitemid: "ys-looks", colour: C.looks, contents: [
      B("stage_say_secs", { inputs: { TEXT: t0("Hello!"), SECS: n0(2) } }), B("stage_say", { inputs: { TEXT: t0("Hello!") } }), B("stage_say_secs", { fields: { K: "think" }, inputs: { TEXT: t0("Hmm…"), SECS: n0(2) } }),
      B("stage_switch_costume", { inputs: { C: t0("2") } }), B("stage_next_costume"), B("stage_switch_backdrop", { inputs: { B: t0("1") } }), B("stage_next_backdrop"),
      B("stage_change_size", { inputs: { N: n0(10) } }), B("stage_set_size", { inputs: { N: n0(100) } }),
      B("stage_change_effect", { inputs: { N: n0(25) } }), B("stage_set_effect", { fields: { E: "ghost" }, inputs: { N: n0(50) } }), B("stage_clear_effects"),
      B("stage_show"), B("stage_show", { fields: { S: "hide" } }), B("stage_layer"), B("stage_looks_prop"), B("stage_backdrop_prop")] },
    { kind: "category", name: "Sounds", toolboxitemid: "ys-sound", colour: C.sound, contents: [B("stage_play"), B("stage_play_wait"), B("stage_stop_sounds"), B("stage_volume", { inputs: { N: n0(100) } })] },
    { kind: "category", name: "Events", toolboxitemid: "ys-events", colour: C.events, contents: [B("stage_when_flag"), B("stage_when_key"), B("stage_when_clicked"), B("stage_when_receive"), B("stage_broadcast"), B("stage_broadcast_wait")] },
    { kind: "category", name: "Game", toolboxitemid: "ys-game", colour: C.game, contents: [
      B("stage_forever"), B("stage_wait_until"), B("controls_if", { inputs: { IF0: { block: { type: "stage_key_pressed", fields: { KEY: "right" } } } } }),
      B("stage_key_pressed"), B("stage_touching", { fields: { W: "_edge" } }), B("stage_touching_color"), B("stage_mouse"), B("stage_mouse", { fields: { P: "y" } }), B("stage_mouse_down"),
      B("stage_set_score", { inputs: { N: n0(0) } }), B("stage_change_score", { inputs: { N: n0(1) } }), B("stage_score"), B("stage_show_score"),
      B("stage_timer"), B("stage_reset_timer"), B("stage_stop_all")] }
  ];
  function withStage(tb) {
    if (!tb || !Array.isArray(tb.contents)) return tb;
    if (tb.contents.some(c => String(c.toolboxitemid || "").startsWith("ys-"))) return tb;
    const t = Object.assign({}, tb, { contents: tb.contents.slice() }); let i = t.contents.findIndex(c => c.kind === "sep"); if (i < 0) i = t.contents.length;
    t.contents.splice(i, 0, { kind: "sep" }, ...CATS); return t;
  }
  function dots() { document.querySelectorAll(".blocklyTreeRow").forEach(r => { const c = r.style.borderLeftColor; const i = r.querySelector(".blocklyTreeIcon,.blocklyToolboxCategoryIcon"); if (c && i) i.style.setProperty("--cat", c) }) }
  try {
    const oUpd = ws.updateToolbox.bind(ws);
    ws.updateToolbox = tb => { oUpd(withStage(tb)); setTimeout(dots, 0) };       // keeps the stage blocks if the toolbox changes later
    ws.updateToolbox(ws.options.languageTree);
  } catch (e) { console.error("Stage toolbox", e) }

  /* ================= the Code tab (codegen.js): stage scripts in JavaScript, a note in Arduino C++ ================= */
  try {
    const G = window.robotStudio && window.robotStudio.gen;
    if (G) {
      [G.JS, G.CPP].forEach(X => { if (!X) return; const o = X.scrub_; X.scrub_ = function (b, c, t) { return YS.HATS.has(b.type) ? c : o.call(this, b, c, t) } });
      Object.keys(Blockly.Blocks).filter(t => /^stage_/.test(t)).forEach(t => {
        const isVal = YS.VALUES.has(t);
        const robotCpp = (b, X) => { if (b.getFieldValue("T") !== ROBOT) return null; const O = javascript.Order.NONE; if (t === "stage_move") { const n = X.valueToCode(b, "N", O) || "10"; return `robotMove((${n}) >= 0 ? 1 : -1, abs(${n}) / ${RA.SPEED});\n` } if (t === "stage_turn") { const d = X.valueToCode(b, "DEG", O) || "15"; return `robotTurn(${b.getFieldValue("DIR") === "right" ? 1 : -1}, (${d}) / ${RA.TURN}.0);\n` } return null };
        G.add(t, { cpp: (b, X) => isVal ? ["0", javascript.Order.ATOMIC] : robotCpp(b, X) || `// ${t.replace(/^stage_/, "stage: ").replace(/_/g, " ")} (only on the Stage in Robot Studio)\n` });
      });
    }
  } catch (e) { console.warn("Stage code tab", e) }

  /* ================= save / open / new (the studio's buttons) ================= */
  // The stage is a part of every project (robotStudio.addProjectPart): Save, the .yrobot file, 🐙 GitHub, the 🧰 zip
  // and the autosave all carry it as project.extras.stage. Older saves kept it in this IndexedDB as "p:<name>" or in the file as "stage".
  const RS = window.robotStudio || {};
  if (RS.addProjectPart) RS.addProjectPart("stage", {
    save: () => S ? ser() : null,
    load: d => { if (RS._restoringAutosave) return; if (d && Array.isArray(d.sprites)) loadProject(d) }   // the stage keeps its own newer autosave
  });
  const sv = $("#saveOk"); if (sv) sv.addEventListener("click", () => { if (S) DB.put("p:" + (($("#saveName").value || "").trim() || "My robot"), ser()) });
  document.addEventListener("change", e => {    // an older .yrobot file keeps the stage at the top level
    if (!e.target || e.target.id !== "fileIn") return; const f = e.target.files && e.target.files[0]; if (!f) return;
    f.text().then(t => { const d = JSON.parse(t); if (d && d.workspace && !(d.extras && d.extras.stage)) setTimeout(() => loadProject(d.stage || null), 30) }).catch(() => { });
  }, true);
  const pl = $("#plist"); if (pl) pl.addEventListener("click", e => {
    const o = e.target.closest("[data-o]"); if (o) { const n = o.dataset.o; Promise.resolve(RS.store && RS.store.get ? RS.store.get(n) : null).catch(() => null).then(p => { if (p && p.extras && p.extras.stage) return; DB.get("p:" + n).then(st => loadProject(st || null)) }) }
    const d = e.target.closest("[data-d]"); if (d) { const n = d.dataset.d; setTimeout(() => { try { if (!JSON.parse(L.getItem("yrs-projects") || "{}")[n]) DB.del("p:" + n) } catch (x) { } }, 0) }
  });
  const nw = $("#newBtn"); if (nw) nw.addEventListener("click", () => setTimeout(() => { if (ws.getAllBlocks(false).length === 0) loadProject(null) }, 0));

  /* ================= start ================= */
  DB.get("auto").then(p => loadProject(p || null)).then(() => { YS.ready = true; document.dispatchEvent(new Event("ystage-ready")) });
})();
