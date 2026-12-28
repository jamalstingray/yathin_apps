/* Site from Scratch · Arduino & MicroPython mode: code that lives on a board.
   Arduino: ▶ Run compiles the sketch with a real C++ compiler (clang in the browser) against a pretend Arduino and runs it on a pretend clock
   (pins + Serial printed); ⬇ Download the .ino and Upload it with the Arduino IDE; 📟 Serial monitor over USB (Web Serial).
   MicroPython: 🔌 Connect board (Web Serial) · ▶ Run on the board (raw REPL: Ctrl-A, code, Ctrl-D, like mpremote) · ⚡ Put on board as main.py ·
   ■ Stop (Ctrl-C) · without a board ▶ Run checks the code with MicroPython's own compiler. Made by Yathin Pedamallu · Part of Yathin Looops */
import { buildCheck } from "./arduino-stub.js";

const sleep = ms => new Promise(r => setTimeout(r, ms));
const enc = new TextEncoder();

/* ---------- one USB serial session to a board (also used by Homemade Bot to put firmware on a Pico / ESP32) ---------- */
export class BoardSerial {
  constructor(onText) { this.onText = onText || (() => { }); this.buf = ""; this.port = null; this.waiters = [] }
  get open() { return !!this.port }
  async connect() {
    if (!("serial" in navigator)) throw new Error("USB needs Chrome or Edge on a computer (not phones or Safari).");
    let port; try { port = await navigator.serial.requestPort() } catch (e) { if (e.name === "NotFoundError") return false; throw e }
    try { await port.open({ baudRate: 115200 }) } catch (e) { if (!(e.name === "InvalidStateError" && port.readable)) throw new Error(e.name === "NetworkError" || e.name === "InvalidStateError" ? "That port is busy: close Thonny, the Arduino Serial Monitor or other tabs using the board." : e.message) }
    this.port = port; this.writer = port.writable.getWriter(); this.closed = false;
    (async () => { const dec = new TextDecoder(); try { this.reader = port.readable.getReader(); while (!this.closed) { const { value, done } = await this.reader.read(); if (done) break; const t = dec.decode(value, { stream: true }); this.buf += t; if (!this.raw) this.onText(t); this.waiters.slice().forEach(w => w()) } } catch (e) { if (!this.closed) { this.port = null; this.onText("\n⚠️ The board was unplugged.\n") } } })();
    return true;
  }
  async write(s) { await this.writer.write(typeof s === "string" ? enc.encode(s) : s) }
  async close() { this.closed = true; try { await this.reader.cancel() } catch (e) { } try { this.reader.releaseLock() } catch (e) { } try { this.writer.releaseLock() } catch (e) { } try { await this.port.close() } catch (e) { } this.port = null }
  // wait until the board has sent `text` (after position `from` in what it sent)
  until(text, ms, from = 0) {
    return new Promise((res, rej) => {
      const t0 = Date.now();
      const chk = () => { const i = this.buf.indexOf(text, from); if (i >= 0) { done(); res(i + text.length) } else if (Date.now() - t0 > ms) { done(); rej(new Error("the board didn't answer (is MicroPython on it?)")) } };
      const iv = setInterval(chk, 100), w = chk, done = () => { clearInterval(iv); this.waiters = this.waiters.filter(x => x !== w) };
      this.waiters.push(w); chk();
    });
  }
  /* MicroPython raw REPL */
  async enterRaw() { this.raw = true; await this.write("\r\x03\x03"); await sleep(150); this.buf = ""; await this.write("\r\x01"); await this.until("raw REPL; CTRL-B to exit\r\n>", 4000); this.buf = "" }
  async exitRaw() { await this.write("\r\x02"); this.raw = false }
  // run code; stream what it prints; resolves with { out, err }
  async exec(code, onOut, timeoutMs = 3600000) {
    this.buf = ""; const b = enc.encode(code);
    for (let i = 0; i < b.length; i += 256) { await this.write(b.slice(i, i + 256)); await sleep(8) }
    await this.write("\x04");
    await this.until("OK", 5000);
    let shown = 2, start = this.buf.indexOf("OK") + 2;
    shown = start;
    const end1 = await new Promise((res, rej) => {
      const t0 = Date.now();
      const iv = setInterval(() => {
        const i = this.buf.indexOf("\x04", start);
        const upto = i >= 0 ? i : this.buf.length;
        if (upto > shown && onOut) { onOut(this.buf.slice(shown, upto)); shown = upto }
        if (i >= 0) { clearInterval(iv); res(i) } else if (Date.now() - t0 > timeoutMs) { clearInterval(iv); rej(new Error("took too long")) }
      }, 40);
      this.cancel = () => { clearInterval(iv); rej(new Error("stopped")) };
    });
    const end2 = await this.until("\x04", 5000, end1 + 1) - 1;
    const err = this.buf.slice(end1 + 1, end2);
    await this.until(">", 3000, end2).catch(() => { });
    return { out: this.buf.slice(start, end1), err };
  }
  async interrupt() { if (this.cancel) try { this.cancel() } catch (e) { } await this.write("\x03\x03") }
  // save a file on the board (main.py runs when it turns on)
  async putFile(name, text, onProgress) {
    const data = enc.encode(text), pyb = u => "b'" + Array.from(u, c => c >= 32 && c < 127 && c !== 39 && c !== 92 ? String.fromCharCode(c) : "\\x" + c.toString(16).padStart(2, "0")).join("") + "'";
    await this.enterRaw();
    try {
      let r = await this.exec("f=open(" + JSON.stringify(name) + ",'wb')\nw=f.write\n"); if (r.err) throw new Error(r.err);
      for (let i = 0; i < data.length; i += 1024) {
        let code = ""; for (let j = i; j < Math.min(data.length, i + 1024); j += 128) code += "w(" + pyb(data.slice(j, Math.min(j + 128, i + 1024, data.length))) + ")\n";
        r = await this.exec(code); if (r.err) throw new Error(r.err); onProgress && onProgress(Math.min(1, (i + 1024) / data.length));
      }
      r = await this.exec("f.close()\nimport os\nprint(os.stat(" + JSON.stringify(name) + ")[6])\n"); if (r.err) throw new Error(r.err);
      if (+r.out.trim() !== data.length) throw new Error("the file on the board has " + r.out.trim() + " bytes, not " + data.length);
    } finally { await this.exitRaw() }
  }
  async softReset() { await this.write("\x04") }
}

export function createBoardMode(app) {
  const { $, el, esc, toast } = app;
  let board = null, running = false;
  const out = t => app.line("out", t), info = t => app.line("info", t);

  function isArduino() { return app.project().lang === "arduino" }
  function draw() {
    const pane = $("#fwPane"); if (!pane) return; const P = app.project(); if (!P || P.mode !== "firmware") return;
    const ard = isArduino(), b = P.board || (ard ? "uno" : "pico");
    pane.innerHTML = `<div class="fwrow">
        <label class="fwsel">Board <select id="fwBoard">${(ard ? [["uno", "Arduino Uno / Nano"], ["esp32", "ESP32 (Arduino)"]] : [["pico", "Raspberry Pi Pico"], ["esp32", "ESP32 (MicroPython)"]]).map(([k, n]) => `<option value="${k}"${k === b ? " selected" : ""}>${n}</option>`).join("")}</select></label>
        <button class="btn tonal" id="fwConnect" type="button">${board && board.open ? "🔌 Disconnect" : ard ? "📟 Serial monitor" : "🔌 Connect board"}</button>
        ${ard ? "" : `<button class="btn tonal" id="fwPut" type="button" ${board && board.open ? "" : "disabled"}>⚡ Put on board</button>`}
        <button class="btn tonal" id="fwDl" type="button">⬇ Download ${ard ? ".ino" : ".py"}</button>
        <span class="fwst"><i class="rbdot${board && board.open ? " on" : ""}"></i>${board && board.open ? "Board connected (USB)" : "No board"}</span></div>
      ${board && board.open ? `<div class="fwrow"><input id="fwSend" type="text" placeholder="${ard ? "Send a line to the board" : "Type a MicroPython line, like print(1+1)"}" spellcheck="false" autocomplete="off"></div>` : ""}
      <div class="fwhelp">${ard ? "▶ Run checks your sketch with a real C++ compiler and runs it on a pretend board (pins and Serial show below; delay() doesn't really wait). To put it on your board: ⬇ Download, open it in the Arduino IDE and press Upload. A browser can't upload Arduino code by itself." : "▶ Run checks your code with MicroPython. Connect a Pico or ESP32 that has MicroPython (USB, Chrome or Edge on a computer) and ▶ Run runs it on the board; ⚡ Put on board saves it as main.py, so it runs every time the board turns on."}</div>`;
    $("#fwBoard").onchange = e => { P.board = e.target.value; app.save() };
    $("#fwConnect").onclick = connect;
    const put = $("#fwPut"); if (put) put.onclick = () => putMain();
    $("#fwDl").onclick = () => { const f = P.main; app.download(new Blob([P.files[f].text || ""], { type: "text/plain" }), ard ? (app.slug(P.name).replace(/-/g, "_") || "sketch") + ".ino" : "main.py") };
    const s = $("#fwSend"); if (s) s.onkeydown = async e => { if (e.key !== "Enter" || !board || !board.open) return; const v = s.value; s.value = ""; app.line("info", "› " + v); await board.write(v + "\r\n") };
  }
  async function connect() {
    if (board && board.open) { await board.close(); board = null; info("Disconnected."); draw(); return }
    try {
      const b = new BoardSerial(t => out(t));
      if (!(await b.connect())) { info("No board picked."); return }
      board = b; app.line("ok", "✓ Board connected over USB." + (isArduino() ? " What it prints shows here." : " ▶ Run now runs your code on the board."));
    } catch (e) { app.line("err", (e.message || e) + "\n") }
    draw();
  }
  async function putMain(name, text) {
    const P = app.project(); name = name || "main.py"; text = text != null ? text : P.files[P.main].text;
    if (!board || !board.open) { await connect(); if (!board || !board.open) return false }
    info("⚡ Saving " + name + " on the board…");
    try { await board.putFile(name, text, p => app.status(Math.round(p * 100) + "%")); app.status(""); app.line("ok", "✓ Saved " + name + " (" + text.length + " bytes). Restarting the board so it runs…"); await board.softReset(); return true }
    catch (e) { app.status(""); app.line("err", "Couldn't save it: " + (e.message || e) + "\n"); return false }
  }

  async function run() {
    const P = app.project(), code = P.files[P.main] ? P.files[P.main].text || "" : "";
    if (running) return; running = true; app.setRunning(true);
    try {
      if (isArduino()) await checkArduino(code, P);
      else if (board && board.open) {
        info("▶ Running " + P.main + " on the board…");
        await board.enterRaw();
        try { const r = await board.exec(code, t => out(t.replace(/\r\n/g, "\n"))); if (r.err.trim()) { app.line("err", r.err.replace(/\r\n/g, "\n")); app.askAI() } else app.line("ok", "✓ Finished on the board") }
        finally { await board.exitRaw().catch(() => { }) }
      } else await checkMpy(code, P);
    } catch (e) { app.line(/stopped/.test(e.message) ? "info" : "err", /stopped/.test(e.message) ? "■ Stopped." : (e.message || e) + "\n") }
    finally { running = false; app.setRunning(false) }
  }
  async function stop() { if (board && board.open) { await board.interrupt(); info("■ Stop (Ctrl-C) sent to the board.") } else app.stopRunner() }
  async function checkArduino(code, P) {
    const c = buildCheck(code, { board: P.board || "uno", name: P.main, seconds: 10 });
    if (!c.hasSetup || !c.hasLoop) { app.line("err", "An Arduino sketch needs both void setup() { … } and void loop() { … }.\n"); app.askAI(); return }
    if (c.unknown.length) { app.line("warn", "This sketch uses " + c.unknown.join(", ") + ", which the in-browser check doesn't know, so it can't be checked here. Check and upload it with the Arduino IDE.\n"); return }
    info("✓ Checking " + P.main + " with the C++ compiler (clang), then running it on a pretend " + (P.board === "esp32" ? "ESP32" : "Arduino Uno") + "…");
    let errText = "";
    const r = await app.runner.run(app.BY_ID.cpp, { files: [{ name: "main.cpp", content: c.src }], main: "main.cpp", stdin: "", onOutput: (s, t) => { if (s === "stderr") errText += t; else out(t) }, onStatus: t => app.status(t) });
    app.status("");
    if (errText) {
      const clean = errText.split("\n").filter(l => !/main\.cpp|^\s*$|generated\.|^In file included/.test(l) || /sketch|\.ino/.test(l)).join("\n");
      if (r.exitCode !== 0) { app.line("err", "✗ The compiler found a problem:\n" + (clean || errText).slice(0, 3000) + "\n"); app.askAI(); return }
    }
    app.line("ok", "✓ Your sketch compiles. Ready to ⬇ Download and Upload with the Arduino IDE.");
  }
  async function checkMpy(code, P) {
    info("✓ Checking " + P.main + " with MicroPython (no board connected, so it isn't run: 🔌 Connect board to run it for real)…");
    const prog = "src = " + JSON.stringify(code) + "\ntry:\n    compile(src, " + JSON.stringify(P.main) + ", 'exec')\n    print('OK_COMPILES')\nexcept SyntaxError as e:\n    print('SYNTAX', e)\n";
    let txt = "";
    await app.runner.run(app.BY_ID.python, { files: [{ name: "check.py", content: prog }], main: "check.py", stdin: "", onOutput: (s, t) => { txt += t }, onStatus: t => app.status(t) });
    app.status("");
    if (/OK_COMPILES/.test(txt)) app.line("ok", "✓ No mistakes found by MicroPython's compiler. Connect a board to run it.");
    else { app.line("err", "✗ " + txt.replace("SYNTAX", "Syntax error:").trim() + "\n"); app.askAI() }
  }
  function onProject() { const P = app.project(); if (P.mode !== "firmware" && board && board.open && !app.keepBoard) { board.close(); board = null } draw() }
  return { run, stop, draw, onProject, putMain, connect, board: () => board, isRunning: () => running };
}
