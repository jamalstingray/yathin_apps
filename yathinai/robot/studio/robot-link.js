/* Robot Studio robot links: how the browser talks to a real robot. Shared by Robot Studio and Site from Scratch (Robot and
   Homemade Bot modes), so both speak to robots the same way.
   - 🔌 USB cable (Web Serial, 115200): Robot Studio text firmware, or a STEMpedia Quarky with its stock PictoBlox firmware (FF 55 packets)
   - 🔵 Bluetooth (Web Bluetooth): Nordic UART (ESP32 / HM-10 style), micro:bit UART, or Quarky's own service
   - 📶 Wi-Fi (HTTP GET /status and /cmd?c=…): an ESP32 with robot_firmware.ino USE_WIFI, or a Raspberry Pi with yathin_robot.py --serve
   Usage: const link = YRLink.create({ log, toast, showHelp, lost(why, device), setProfile(id), RS: () => window.robotStudio, rawDebug: () => bool })
          await link.serialConnect(auto, { filters }) · await link.bleConnect(auto) · await link.wifiConnect(host)
   Each returns null (not connected), "cancel" (nothing picked) or { kind, label, send(line, timeoutMs) -> reply line, close(), port|dev, link }.
   Robot Studio · made by Yathin Pedamallu · Part of Yathin Looops */
(function () {
  "use strict";
  function create(hooks) {
  const H = Object.assign({ log() { }, toast() { }, showHelp() { }, lost() { }, setProfile() { }, RS: () => window.robotStudio || {}, rawDebug: () => false }, hooks || {});
  const L = (function () { var s = null, m = {}; try { s = window.localStorage; s.getItem("x") } catch (e) { s = null }   /* storage blocked: keep values in memory so the page still works */
    return { getItem: function (k) { try { return s ? s.getItem(k) : (k in m ? m[k] : null) } catch (e) { return k in m ? m[k] : null } }, setItem: function (k, v) { m[k] = String(v); try { if (s) s.setItem(k, v) } catch (e) { } }, removeItem: function (k) { delete m[k]; try { if (s) s.removeItem(k) } catch (e) { } } } })();
  const sleepRaw = ms => new Promise(r => setTimeout(r, ms));
  const NUS = "6e400001-b5a3-f393-e0a9-e50e24dcca9e", NUS_RX = "6e400002-b5a3-f393-e0a9-e50e24dcca9e", NUS_TX = "6e400003-b5a3-f393-e0a9-e50e24dcca9e";
  const MB_UART = "e95d93af-251d-470a-a062-fa1922dfa9a8", MB_TX = "e95d9775-251d-470a-a062-fa1922dfa9a8", MB_RX = "e95d23c4-251d-470a-a062-fa1922dfa9a8";
  const MB_SERVICES = ["e95dd91d-251d-470a-a062-fa1922dfa9a8", "e95d0753-251d-470a-a062-fa1922dfa9a8", "e95d9882-251d-470a-a062-fa1922dfa9a8", "e95d127b-251d-470a-a062-fa1922dfa9a8", "e95d6100-251d-470a-a062-fa1922dfa9a8", "0000180a-0000-1000-8000-00805f9b34fb"];
  const withTimeout = (p, ms, what) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error(what || "it took too long")), ms))]);
  // bytes that aren't text (a robot speaking a binary protocol) never fill the log; "Show TX/RX bytes" in the log shows them as hex
  const isText = t => { let bad = 0; for (const ch of t) { const c = ch.charCodeAt(0); if (c < 32 || c === 0xfffd || (c > 126 && c < 160)) bad++ } return bad <= t.length * 0.1 };
  const hex = a => Array.from(a, b => (typeof b === "string" ? b.charCodeAt(0) : b).toString(16).padStart(2, "0")).join(" ");
  function rawLog(data, tx) { if (H.rawDebug && H.rawDebug()) H.log((tx ? "TX → " : "RX ← ") + hex(typeof data === "string" ? [...data] : data)) }
  // one text line in, one reply line out: shared by USB and Bluetooth
  function lineLink(write) {
    const waiting = []; let buf = "", dead = false;
    return {
      feed(text) {
        buf += text; let i;
        while ((i = buf.search(/[\r\n]/)) >= 0) {
          const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1); if (!line) continue;
          if (/^(OK|D |ERR|R |CAPS)/.test(line) && waiting.length) waiting.shift().res(line); else if (isText(line)) H.log("robot: " + line); else rawLog(line);
        }
      },
      send(line, timeout) {
        if (dead) return Promise.reject(new Error("the robot is disconnected"));
        return new Promise((res, rej) => {
          const w = { res: r => { clearTimeout(w.t); res(r) }, rej: e => { clearTimeout(w.t); rej(e) } }; waiting.push(w);
          w.t = setTimeout(() => { const i = waiting.indexOf(w); if (i >= 0) waiting.splice(i, 1); rej(new Error("the robot didn't answer")) }, timeout || 4000);
          Promise.resolve().then(() => write(line + "\n")).catch(e => { const i = waiting.indexOf(w); if (i >= 0) waiting.splice(i, 1); w.rej(e) });
        });
      },
      kill(msg) { dead = true; while (waiting.length) waiting.shift().rej(new Error(msg || "the robot is disconnected")) }
    };
  }
  /* ---- STEMpedia Quarky (stock PictoBlox firmware) ----
     Packets: FF 55 <len> 00 <action 1=reply when done | 2=just do it> <device> <data…>, len = bytes after the first 3.
     Replies from Quarky end with 0D 0A. Devices (from PictoBlox's Quarky stage mode): 145 stop robot, 147 run robot,
     155 run robot for a time (replies when done), 136 one LED [x 1-7, y 1-5, G, R, B, brightness], 138 clear screen,
     152 emotion, 153 animation (replies), 156 scroll text [speed, R, G, B, chars…] (replies), 158 show one character. */
  const QUARKY_SVC = "0000f005-0000-1000-8000-00805f9b34fb", QUARKY_NOTIFY = "5261da01-fa7e-42ab-850b-7c80220097cc", QUARKY_WRITE = "5261da02-fa7e-42ab-850b-7c80220097cc";
  const QCOL = { red: [255, 0, 0], orange: [255, 90, 0], yellow: [255, 200, 0], green: [0, 255, 0], blue: [0, 0, 255], purple: [160, 0, 255], pink: [255, 40, 140], white: [255, 255, 255] };
  const QEMO = { happy: 1, angry: 2, basic: 3, sad: 4, crying: 4, disco: 5, giggle: 6, super_angry: 7, love: 8, heart: 8, nerd: 9, no: 10, reject: 10, surprised: 11, wave: 12 };
  const QANIM = { happy: 1, nerdy: 2, curious: 3, thinking: 3, angry: 4, contempt: 5, blink: 6, fear: 7, scared: 7, surprised: 8, wink: 9, wave: 10, look: 3, sleepy: 6, heartbeat: 1, sad: 5 };
  const QLET = { white: "a", red: "b", green: "c", blue: "d", orange: "e", cyan: "f", purple: "g", magenta: "g", pink: "g", yellow: "h", darkgreen: "i", off: "j" };
  const qLetter = c => QLET[String(c).toLowerCase()] || "a";
  const qLetters = str => [...str].map(ch => ch.charCodeAt(0));
  function qPacket(action, device, data) { const a = [255, 85, 0, 0, action, device]; (data || []).forEach(d => Array.isArray(d) ? a.push(...d) : a.push(+d & 255)); a[2] = a.length - 3; return new Uint8Array(a) }
  const f32 = v => Array.from(new Uint8Array(new Float32Array([v]).buffer));
  function quarkyLink(writeBytes) {
    let buf = [], waiters = [], dead = false;
    const link = {
      quarky: true, speed: 100, textSpeed: 1, textColor: "blue",
      packets: 0,
      // the stock firmware streams its sensors (PictoBlox 'VM pre-store'): FF 55 idx 08 [buttons/IR bits] [IR L 2B] [IR R 2B] [touch bits] [analog1..3 2B] [ultrasonic1..2 2B] 0D 0A
      sensors: { buttonL: 0, buttonR: 0, buttonB: 0, irL: 0, irR: 0, irLA: 0, irRA: 0, touch: [0, 0, 0, 0, 0], ultrasonic: 0, at: 0 },
      readSensors(p) {
        const n = 4, w = i => p[i] | (p[i + 1] << 8), S = link.sensors;
        S.buttonL = p[n] & 1; S.buttonR = (p[n] >> 1) & 1; S.buttonB = (p[n] >> 2) & 1; S.irL = (p[n] >> 3) & 1; S.irR = (p[n] >> 4) & 1;
        S.irLA = w(n + 1); S.irRA = w(n + 3); for (let k = 0; k < 5; k++) S.touch[k] = (p[n + 5] >> k) & 1; S.ultrasonic = w(n + 12); S.at = performance.now();
      },
      // replies are FF 55 … 0D 0A; anything before FF 55 is skipped so the stream re-syncs by itself
      feed(bytes) {
        rawLog(bytes);
        for (const b of bytes) {
          buf.push(b);
          if (buf.length === 1 && b !== 255) { buf = []; continue }
          if (buf.length === 2 && b !== 85) { buf = b === 255 ? [255] : []; continue }
          const n = buf.length; if (n >= 4 && buf[n - 2] === 13 && buf[n - 1] === 10) { const pkt = buf; buf = []; link.packets++; const type = pkt[3]; if (type === 8 && pkt.length >= 21) { link.readSensors(pkt); continue } const now = performance.now(), i = waiters.findIndex(w => pkt.length === 4 || (type >= 1 && type <= 6) || w.after <= now); if (i >= 0) waiters.splice(i, 1)[0](pkt) }   // replies (types 1-6, like PictoBlox) end a command; type 8 is the sensor stream
          if (buf.length > 512) buf = [];
        }
      },
      // one packet at a time with a gap between them (PictoBlox waits 50-150 ms too): flooding the firmware makes it drop or reset
      write(action, device, data, waitMs, minMs) {
        const job = link._q.then(async () => {
          if (dead) throw new Error("the robot is disconnected");
          const gap = 90 - (performance.now() - link._last); if (gap > 0) await sleepRaw(gap);
          let f = null;
          const p = action === 1 ? new Promise(res => { const t = setTimeout(() => { const i = waiters.indexOf(f); if (i >= 0) waiters.splice(i, 1); res(null) }, waitMs || 4000); f = pk => { clearTimeout(t); res(pk) }; f.after = performance.now() + (minMs || 0); waiters.push(f) }) : null;
          const pk = qPacket(action, device, data); rawLog(pk, true); await writeBytes(pk); link._last = performance.now();
          return p ? await p : null;
        });
        link._q = job.catch(() => { }); return job;
      },
      _q: Promise.resolve(), _last: 0,
      // Stop jumps the queue: sent at once, and whatever was waiting for "done" gives up
      async stopNow() { if (dead) return; const pk = qPacket(2, 145, []); rawLog(pk, true); waiters.splice(0).forEach(w => w(null)); try { await writeBytes(pk) } catch (e) { await sleepRaw(80); try { await writeBytes(pk) } catch (x) { } } link._last = performance.now() },   // a Bluetooth write may be busy for a moment: try once more
      kill() { dead = true; waiters.splice(0).forEach(w => w(null)) },
      // the text commands the rest of the Studio speaks, turned into Quarky packets
      async send(line, timeout) {
        const [c, a = "", ...rest] = String(line).trim().split(/\s+/), b = rest.join(" "), C = c.toUpperCase();
        const run = async (dir, secs) => { await link.write(1, 155, [dir, Math.max(10, Math.min(100, link.speed)), f32(secs)], secs * 1000 + 3000, Math.max(0, secs * 1000 - 60)); return "OK" };
        if (C === "PING") { await link.write(2, 145, []); return "OK Quarky" }
        if (C === "M") return run(a.toUpperCase() === "B" ? 2 : 1, Math.max(0, +b || 1000) / 1000);
        if (C === "T") return run(a.toUpperCase() === "L" ? 3 : 4, Math.max(0, +b || 90) / 90 * 0.5);   // about 0.5 s per quarter turn at full speed
        if (C === "GO") { await link.write(2, 147, [{ F: 1, B: 2, L: 3, R: 4 }[a.toUpperCase()] || 1, Math.max(0, Math.min(100, +b || link.speed))]); return "OK" }   // keep going until stop
        if (C === "S") { await link.stopNow(); return "OK" }
        if (C === "V") { link.speed = Math.max(10, Math.min(100, +a || 100)); return "OK" }
        // the 7x5 screen: one packet with 35 color letters (PictoBlox 'display matrix'): a white b red c green d blue e orange f cyan g magenta h yellow i dark green j off
        if (C === "LED") { if (a === "0" || a.toUpperCase() === "OFF") { await link.write(2, 138, []); return "OK" } await link.write(2, 143, [qLetters(qLetter(b || "white").repeat(35))]); return "OK" }
        if (C === "CLR") { await link.write(2, 138, []); return "OK" }
        if (C === "FRAME") { await link.write(2, 143, [qLetters(String(a).padEnd(35, "j").slice(0, 35))]); return "OK" }   // FRAME <35 letters>
        if (C === "PX") { const x = +a, y = +rest[0], col = QCOL[(rest[1] || "red").toLowerCase()] || [0, 0, 0]; await link.write(2, 136, [x, y, col[1], col[0], col[2]]); return "OK" }
        if (C === "MX") {   // MX <5 rows of 7 "0/1" joined by ","> <color>
          const rows = a.split(","), L = qLetter(b || "red"); let f = "";
          for (let y = 0; y < 5; y++) for (let x = 0; x < 7; x++) f += (rows[y] || "")[x] === "1" ? L : "j";
          await link.write(2, 143, [qLetters(f)]); return "OK";
        }
        if (C === "EMO") { const n = QEMO[a.toLowerCase()]; if (n) await link.write(2, 152, [n]); return n ? "OK" : "ERR no such emotion" }
        if (C === "ANIM") { const n = QANIM[a.toLowerCase()] || 6; await link.write(1, 153, [n], 6000, 300); return "OK" }
        if (C === "PATTERN") { const n = Math.max(1, Math.min(7, +a || 1)), ms = Math.max(50, Math.min(60000, +b || 1000)); await link.write(1, 142, [n, ms & 255, ms >> 8], ms + 4000, 100); return "OK" }
        if (C === "SAY" || C === "TXT") {
          const text = (a + (b ? " " + b : "")).replace(/[^\x20-\x7e]/g, "").slice(0, 60) || " ", col = QCOL[link.textColor] || QCOL.blue;
          if (text.length === 1) { await link.write(2, 158, [col[0], col[1], col[2], text.charCodeAt(0)]); return "OK" }
          // speed is in tenths of a second per column (PictoBlox sends 3 in its easy blocks); 100 would scroll for minutes
          await link.write(1, 156, [link.textSpeed, col[0], col[1], col[2], [...text].map(ch => ch.charCodeAt(0))], 3000 + (text.length * 6 + 8) * link.textSpeed * 110, 0); return "OK";
        }
        // speaker: 35 = play frequencies [count, Hz (2 bytes)…, ms (2 bytes)], 34 = note ["C4", length 1/2/4/8/16], 148 = built-in sound name, 150 = stop sound
        if (C === "BEEP") { const ms = Math.max(20, Math.min(5000, +a || 200)); await link.write(2, 35, [1, 880 & 255, 880 >> 8, ms & 255, ms >> 8]); await sleepRaw(ms); return "OK" }
        if (C === "TONE") { const hz = Math.max(31, Math.min(8000, Math.round(+a || 440))), ms = Math.max(20, Math.min(5000, +b || 200)); await link.write(2, 35, [1, hz & 255, hz >> 8, ms & 255, ms >> 8]); await sleepRaw(ms); return "OK" }
        if (C === "SND") { const name = String(a || "QuarkyIntro").replace(/[^A-Za-z]/g, ""); await link.write(2, 148, [[...name].map(ch => ch.charCodeAt(0))]); return "OK" }
        if (C === "SNDSTOP") { await link.write(2, 150, []); return "OK" }
        // sensors come from the stream
        if (C === "D?") return "D " + (link.sensors.ultrasonic > 0 && link.sensors.ultrasonic < 400 ? link.sensors.ultrasonic : 999);
        if (C === "TOUCH?") { const k = Math.max(1, Math.min(5, +a || 1)) - 1; return "D " + (a === "" ? (link.sensors.touch.some(Boolean) ? 1 : 0) : link.sensors.touch[k]) }
        if (C === "IR?") return "D " + (a.toUpperCase() === "R" ? link.sensors.irR : link.sensors.irL);
        if (C === "IRA?") return "D " + (a.toUpperCase() === "R" ? link.sensors.irRA : link.sensors.irLA);
        if (C === "BTN?") return "D " + (/^(R|B)$/i.test(a) ? link.sensors.buttonR : link.sensors.buttonL);
        if (C === "CAPS?") return "CAPS wheels,matrix,speaker,touch,ir,buttons";
        return "ERR not on Quarky";
      }
    };
    return link;
  }
  /* ---- USB cable (Web Serial) ---- */
  const portInfo = p => { try { const i = p.getInfo(); return { v: i.usbVendorId || 0, p: i.usbProductId || 0 } } catch (e) { return { v: 0, p: 0 } } };
  const BOARDS = { 0x0d28: "micro:bit", 0x1a86: "CH340 USB chip", 0x10c4: "CP210x USB chip", 0x0403: "FTDI USB chip", 0x2341: "Arduino", 0x2a03: "Arduino", 0x303a: "ESP32", 0x2e8a: "Raspberry Pi Pico", 0x239a: "Adafruit board", 0x1366: "SEGGER J-Link" };
  async function serialConnect(auto, opts) {
    if (!("serial" in navigator)) { if (!auto) { H.toast("USB needs Chrome or Edge on a computer. Try 🔵 Bluetooth instead."); H.showHelp("nousb") } return null }
    let port = null;
    const saved = (() => { try { return JSON.parse(L.getItem("yrs-port") || "null") } catch (e) { return null } })();
    const granted = await navigator.serial.getPorts().catch(() => []);
    if (granted.length) port = (saved && granted.find(p => { const i = portInfo(p); return i.v === saved.v && i.p === saved.p })) || (granted.length === 1 ? granted[0] : null);
    if (!port) {
      if (auto) return null;
      try { port = await navigator.serial.requestPort(opts && opts.filters ? { filters: opts.filters } : undefined) }   // no filters: every serial port shows up (opts.filters: e.g. only Bluetooth Classic serial ports)
      catch (e) { if (e.name === "NotFoundError") { H.log("No USB robot found. Quarky or another Bluetooth robot? Switch to 🔵 Bluetooth and press Connect (no cable needed).", "e"); H.showHelp("nodevice"); return "cancel" } if (e.name === "SecurityError") { H.log("The browser blocked USB here. Allow “Serial ports” for this site in the address bar's site settings.", "e"); return null } throw e }
    }
    const info = portInfo(port); L.setItem("yrs-port", JSON.stringify(info));
    try { await withTimeout(port.open({ baudRate: 115200 }), 8000, "the port didn't open") }
    catch (e) {
      if (e.name === "InvalidStateError" && port.readable && port.writable) { /* already open in this page: use it */ }
      else if (e.name === "InvalidStateError" || e.name === "NetworkError") { H.log("That USB port is busy. Close other tabs with Robot Studio, the Arduino Serial Monitor or any app using the robot, then press Connect again.", "e"); H.showHelp("busy"); return null }
      else throw e;
    }
    // ESP32 boards (Quarky) reset when DTR/RTS change: set both off once, right after opening, and never touch them again
    try { await port.setSignals({ dataTerminalReady: false, requestToSend: false }) } catch (e) { }
    const enc = new TextEncoder(); let writer = null, reader = null, closed = false, rawTap = null;
    try { writer = port.writable.getWriter() } catch (e) { H.log("That USB port is busy in another part of this page. Reload the page and connect again.", "e"); return null }
    const link = lineLink(t => writer.write(enc.encode(t)));
    (async () => {
      try { reader = port.readable.getReader(); const dec = new TextDecoder(); while (!closed) { const { value, done } = await reader.read(); if (done) break; if (rawTap) rawTap(value); else link.feed(dec.decode(value, { stream: true })) } }
      catch (e) { if (!closed) H.lost("USB disconnected", port) }
    })();
    const close = async () => { closed = true; link.kill(); try { await reader.cancel() } catch (e) { } try { reader.releaseLock() } catch (e) { } try { writer.releaseLock() } catch (e) { } try { await port.close() } catch (e) { } };
    // listen first: a Quarky (stock PictoBlox firmware) talks in binary FF 55 … packets, a Yathin Robot board in text lines
    const early = []; rawTap = bytes => { for (const b of bytes) if (early.length < 4096) early.push(b) };
    await sleepRaw(2000);   // most Arduinos and ESP32s restart when the port opens: let them boot
    const ff55 = a => { for (let i = 0; i + 1 < a.length; i++) if (a[i] === 255 && a[i + 1] === 85) return true; return false };
    const board = BOARDS[info.v] || "USB robot";
    const asQuarky = q => { rawTap = b => q.feed(b); H.setProfile("quarky"); H.log("🤖 Quarky connected over USB (stock PictoBlox firmware): Run drives the real robot.", "s"); return { kind: "quarky", port, link: q, label: "Quarky connected (USB)", send: (l, t) => q.send(l, t), close: async () => { q.kill(); await close() } } };
    if (ff55(early)) { const q = quarkyLink(b => writer.write(b)); return asQuarky(q) }
    const pre = early.splice(0); rawTap = null;
    if (pre.length && isText(new TextDecoder().decode(new Uint8Array(pre)))) link.feed(new TextDecoder().decode(new Uint8Array(pre)) + "\n");
    let hello = ""; try { hello = await link.send("PING", 2500) } catch (e) { }
    if (!hello) {   // maybe a quiet Quarky: ask it for a pin reading (harmless) in its own packets
      let got = false; const q = quarkyLink(b => writer.write(b)); const seen = [];
      rawTap = bytes => { for (const b of bytes) seen.push(b); q.feed(bytes); if (ff55(seen)) got = true };
      try { await q.write(1, 130, [], 1500) } catch (e) { }   // PictoBlox's firmware check: FF 55 03 00 01 82
      if (got) return asQuarky(q);
      rawTap = null;
    }
    const RS = H.RS();
    if (hello) { let caps = ""; try { caps = await link.send("CAPS?", 1500) } catch (e) { } if (caps && /^CAPS/.test(caps) && RS.capsProfile) RS.capsProfile(caps) }
    if (RS.detectProfile) { const pid = RS.detectProfile({ usbVendorId: info.v }); if (pid && RS.profile && RS.profile.id !== pid && RS.profile.id !== "custom" && true) H.setProfile(pid) }
    return { kind: "serial", port, link, label: hello ? board + " connected" : board + " (no reply yet)", send: (l, t) => link.send(l, t), close };
  }
  /* ---- Bluetooth (Web Bluetooth: Nordic UART or micro:bit UART) ---- */
  async function bleConnect(auto) {
    if (!navigator.bluetooth) { if (!auto) { H.toast("Bluetooth needs Chrome or Edge on Windows, Android, ChromeOS or Mac."); H.showHelp("noble") } return null }
    let dev = null;
    if (auto) {
      if (!navigator.bluetooth.getDevices) return null;
      const id = L.getItem("yrs-ble"), list = await navigator.bluetooth.getDevices().catch(() => []);
      dev = list.find(d => d.id === id) || null; if (!dev) return null;
    } else {
      try { if (navigator.bluetooth.getAvailability && !(await navigator.bluetooth.getAvailability())) { H.log("Bluetooth is off or this computer has none. Turn Bluetooth on in Windows Settings › Bluetooth & devices, then press Connect.", "e"); H.showHelp("noble"); return null } } catch (e) { }
      try { dev = await navigator.bluetooth.requestDevice({ acceptAllDevices: true, optionalServices: [NUS, MB_UART, QUARKY_SVC, 0xffe0].concat(MB_SERVICES) }) }
      catch (e) { if (e.name === "NotFoundError") { H.showHelp("noble"); return "cancel" } if (e.name === "SecurityError") { H.log("The browser blocked Bluetooth here. Allow it in the site settings.", "e"); return null } throw e }
    }
    L.setItem("yrs-ble", dev.id);
    const server = await withTimeout(dev.gatt.connect(), 15000, "the robot didn't answer over Bluetooth");
    // list what the robot really offers (only services the page asked for are visible to the browser)
    try {
      const svcs = await server.getPrimaryServices();
      const lines = [];
      for (const sv of svcs) { let ch = []; try { ch = (await sv.getCharacteristics()).map(c => c.uuid.slice(0, 8) + "(" + ["read", "write", "writeWithoutResponse", "notify", "indicate"].filter(k => c.properties[k]).join("/") + ")") } catch (e) { } lines.push(sv.uuid + (ch.length ? " → " + ch.join(", ") : "")) }
      H.log("🔎 " + (dev.name || "Device") + " Bluetooth services: " + (lines.length ? lines.join(" | ") : "none the browser may see"));
    } catch (e) { H.log("🔎 Couldn't list Bluetooth services: " + e.message) }
    let rx = null, tx = null, kindName = "", isQuarky = false;
    try { const s = await server.getPrimaryService(QUARKY_SVC); rx = await s.getCharacteristic(QUARKY_WRITE); tx = await s.getCharacteristic(QUARKY_NOTIFY); kindName = "Quarky"; isQuarky = true } catch (e) { }
    if (!rx) try { const s = await server.getPrimaryService(NUS); rx = await s.getCharacteristic(NUS_RX); tx = await s.getCharacteristic(NUS_TX); kindName = "Bluetooth robot" } catch (e) { }
    if (!rx) try { const s = await server.getPrimaryService(MB_UART); rx = await s.getCharacteristic(MB_RX); tx = await s.getCharacteristic(MB_TX); kindName = "micro:bit (Bluetooth)" } catch (e) { }
    if (!rx) {   // stay connected so the services stay listed, but say plainly it can't take commands
      H.log("Connected to “" + (dev.name || "the device") + "”, but it has no command service Robot Studio knows yet (Yathin Robot UART, micro:bit UART or Quarky). It stays connected; the simulator runs your program.", "e");
      const onGone0 = () => { H.lost("Bluetooth device disconnected", dev) };
      dev.addEventListener("gattserverdisconnected", onGone0);
      return { kind: "ble", dev, link: null, label: (dev.name || "Bluetooth device") + " (no command service)", send: async () => null, close: async () => { dev.removeEventListener("gattserverdisconnected", onGone0); try { dev.gatt.disconnect() } catch (e) { } } };
    }
    const dec = new TextDecoder(), enc = new TextEncoder();
    const writeRaw = async b => { for (let i = 0; i < b.length; i += 20) { const c = b.slice(i, i + 20); if (rx.properties.writeWithoutResponse && rx.writeValueWithoutResponse) await rx.writeValueWithoutResponse(c); else await rx.writeValue(c) } };
    const link = isQuarky ? quarkyLink(writeRaw) : lineLink(t => writeRaw(enc.encode(t)));
    tx.addEventListener("characteristicvaluechanged", e => isQuarky ? link.feed(new Uint8Array(e.target.value.buffer)) : link.feed(dec.decode(e.target.value)));
    try { await tx.startNotifications() } catch (e) { H.log("Couldn't turn on replies from the robot: " + e.message, "e") }
    const onGoneQ = () => { H.lost("Quarky disconnected (turned off or too far away)", dev) };
    if (isQuarky) dev.addEventListener("gattserverdisconnected", onGoneQ);
    if (isQuarky) { H.setProfile("quarky"); H.log("🤖 Quarky connected over Bluetooth (its own PictoBlox firmware): moves, 7×5 screen, text, sounds, touch pads and IR sensors.", "s"); return { kind: "quarky", dev, link, label: (dev.name || "Quarky") + " connected (Bluetooth)", send: (l, t) => link.send(l, t), close: async () => { dev.removeEventListener("gattserverdisconnected", onGoneQ); link.kill(); try { dev.gatt.disconnect() } catch (e) { } } } }
    const onGone = () => { H.lost("Bluetooth robot disconnected (turned off or too far away)", dev) };
    dev.addEventListener("gattserverdisconnected", onGone);
    let hello = ""; try { hello = await link.send("PING", 2500) } catch (e) { }
    const RS = H.RS();
    if (hello) { let caps = ""; try { caps = await link.send("CAPS?", 1500) } catch (e) { } if (caps && /^CAPS/.test(caps) && RS.capsProfile) RS.capsProfile(caps) }
    if (RS.detectProfile) { const pid = RS.detectProfile({ name: dev.name || "" }); if (pid && pid !== "quarky" && RS.profile && RS.profile.id !== pid && RS.profile.id !== "custom" && true) H.setProfile(pid) }
    return { kind: "ble", dev, link, label: (dev.name || kindName) + (hello ? " connected" : " (Bluetooth, no reply yet)"), send: (l, t) => link.send(l, t), close: async () => { dev.removeEventListener("gattserverdisconnected", onGone); link.kill(); try { dev.gatt.disconnect() } catch (e) { } } };
  }
  /* ---- Wi-Fi ---- */
  async function wifiConnect(host) {
    host = host.trim().replace(/^https?:\/\//, "").replace(/\/.*$/, "");
    if (!host) { H.toast("Type the robot's address first."); return null }
    L.setItem("yrs-host", host);
    const base = "http://" + host;
    const get = async (path, timeout) => { const c = new AbortController(), t = setTimeout(() => c.abort(), timeout || 5000); try { const r = await fetch(base + path, { signal: c.signal }); return await r.text() } finally { clearTimeout(t) } };
    let st;
    try { st = JSON.parse(await get("/status", 5000)) }
    catch (e) {
      if (location.protocol === "https:" && H.httpsBlocked) H.httpsBlocked(host);
      else if (location.protocol === "https:") H.log("Couldn't reach http://" + host + ". Browsers block secure pages from talking to robots on your network: open the Studio from the robot at http://" + host + "/ (Raspberry Pi), or allow “Insecure content” for this site in Chrome's Site settings, then try again.", "e");
      else H.log("Couldn't reach http://" + host + ". Check the address and that the robot is on the same Wi-Fi.", "e");
      return null;
    }
    const kind = "alarms" in st ? "pi" : "esp";
    return { kind, label: (kind === "pi" ? "Raspberry Pi robot" : "Wi-Fi robot") + " at " + host, send: async (line, timeout) => (await get("/cmd?c=" + encodeURIComponent(line), timeout || 5000)).trim().split("\n").pop(), close: async () => { } };

  }
  return { serialConnect, bleConnect, wifiConnect, lineLink, quarkyLink, qPacket, portInfo, BOARDS, isText, hex, withTimeout, NUS, NUS_RX, NUS_TX, MB_UART, QUARKY_SVC };
  }
  /* Bluetooth Classic serial (HC-05 / HC-06, Serial Port Profile): Chrome on a computer shows paired ones in the Web Serial picker */
  const SPP = "00001101-0000-1000-8000-00805f9b34fb";
  window.YRLink = { create, SPP, version: 1 };
})();
