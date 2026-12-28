/* Yathin Robot Studio: Blockly blocks -> (1) JavaScript that drives the simulator / a real robot, (2) Python for yathin_robot.py.
   Robots: Simulator (2D canvas), USB (Web Serial, robot_firmware.ino), Wi-Fi (HTTP /cmd on robot_firmware.ino USE_WIFI or yathin_robot.py --serve).
   Command language (same as the firmware): M F 1000 | M B 1000 | T L 90 | T R 90 | S | LED 1 | LED 0 | BEEP 200 | D? | PING
   yathin_robot.py --serve also takes SAY text | ASK text | ALARM 07:30 text.
   Yathin AI · Part of Yathin Looops · Created by Yathin Pedamallu */
(function () {
  "use strict";
  const $ = s => document.querySelector(s), L = localStorage;
  const TURN_DEG_PER_SEC = 150;          // 90° in 0.6 s: matches MS_PER_90 = 600 in the firmware and TURN_SECONDS_PER_90 = 0.6 in yathin_robot.py
  const SIM_CM_PER_SEC = 25;
  const COLORS = { red: "#ef4444", orange: "#f97316", yellow: "#facc15", green: "#22c55e", blue: "#3b82f6", purple: "#a855f7", pink: "#ec4899", white: "#ffffff", off: null };
  const AUTOSAVE = "yrs-autosave", PROJECTS = "yrs-projects";
  const toast = (t, ms) => { const el = $("#toast"); el.textContent = t; el.classList.add("on"); clearTimeout(toast._t); toast._t = setTimeout(() => el.classList.remove("on"), ms || 2600) };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const sleepRaw = ms => new Promise(r => setTimeout(r, ms));

  /* ================= log ================= */
  function log(text, cls) {
    const el = $("#log"), d = document.createElement("div"); if (cls) d.className = cls; d.textContent = text; el.append(d);
    while (el.childNodes.length > 300) el.firstChild.remove();
    el.scrollTop = el.scrollHeight;
  }

  /* ================= blocks ================= */
  const C_MOVE = "#7c3aed", C_LOOK = "#db2777", C_AI = "#9333ea", C_SENSE = "#0891b2", C_TIME = "#d97706";
  Blockly.common.defineBlocksWithJsonArray([
    { type: "robot_move", message0: "move %1 for %2 seconds", args0: [{ type: "field_dropdown", name: "DIR", options: [["forward ⬆️", "forward"], ["back ⬇️", "back"]] }, { type: "input_value", name: "SECS", check: "Number" }], inputsInline: true, previousStatement: null, nextStatement: null, colour: C_MOVE, tooltip: "Drive forward or backward, then stop." },
    { type: "robot_turn", message0: "turn %1 for %2 seconds", args0: [{ type: "field_dropdown", name: "DIR", options: [["left ↩️", "left"], ["right ↪️", "right"]] }, { type: "input_value", name: "SECS", check: "Number" }], inputsInline: true, previousStatement: null, nextStatement: null, colour: C_MOVE, tooltip: "Spin in place. 0.6 seconds is about a quarter turn (90°) on a robot tuned like the kit." },
    { type: "robot_stop", message0: "stop motors ✋", previousStatement: null, nextStatement: null, colour: C_MOVE, tooltip: "Stop both motors." },
    { type: "robot_led", message0: "set LED to %1", args0: [{ type: "field_dropdown", name: "COLOR", options: [["🔴 red", "red"], ["🟠 orange", "orange"], ["🟡 yellow", "yellow"], ["🟢 green", "green"], ["🔵 blue", "blue"], ["🟣 purple", "purple"], ["🩷 pink", "pink"], ["⚪ white", "white"], ["⚫ off", "off"]] }], previousStatement: null, nextStatement: null, colour: C_LOOK, tooltip: "Light the LED. A one-color LED on a real robot just turns on (any color) or off." },
    { type: "robot_beep", message0: "beep 🔔", previousStatement: null, nextStatement: null, colour: C_LOOK, tooltip: "Make a short beep." },
    { type: "robot_say", message0: "say %1", args0: [{ type: "input_value", name: "TEXT" }], previousStatement: null, nextStatement: null, colour: C_LOOK, tooltip: "Say something out loud." },
    { type: "robot_ask", message0: "ask Yathin AI %1 and say the answer", args0: [{ type: "input_value", name: "TEXT" }], previousStatement: null, nextStatement: null, colour: C_AI, tooltip: "Ask Yathin AI a question. The robot says the answer, and does any moves Yathin AI asks for." },
    { type: "robot_answer", message0: "Yathin AI's answer", output: "String", colour: C_AI, tooltip: "The last answer from Yathin AI." },
    { type: "robot_distance", message0: "distance to obstacle (cm)", output: "Number", colour: C_SENSE, tooltip: "How far away the nearest thing in front is, in centimeters (needs an HC-SR04 sensor on a real robot; 999 = nothing)." },
    { type: "robot_wait", message0: "wait %1 seconds", args0: [{ type: "input_value", name: "SECS", check: "Number" }], inputsInline: true, previousStatement: null, nextStatement: null, colour: C_TIME, tooltip: "Pause." },
    { type: "robot_alarm", message0: "set alarm at %1 %2", args0: [{ type: "field_input", name: "TIME", text: "07:30" }, { type: "field_input", name: "TEXT", text: "time to wake up!" }], previousStatement: null, nextStatement: null, colour: C_TIME, tooltip: "Set an alarm (24-hour time, like 07:30 or 18:00). In the browser it rings in Yathin AI Voice; on a Raspberry Pi, yathin_robot.py rings it." }
  ]);
  // keep the alarm time valid
  const timeOk = v => { const m = String(v).trim().match(/^(\d{1,2}):(\d{2})$/); return m && +m[1] < 24 && +m[2] < 60 ? m[1].padStart(2, "0") + ":" + m[2] : null };
  const origInitAlarm = Blockly.Blocks.robot_alarm.init;
  Blockly.Blocks.robot_alarm.init = function () { origInitAlarm.call(this); this.getField("TIME").setValidator(v => timeOk(v)) };

  /* ---------- JavaScript (runs here) ---------- */
  const J = javascript.javascriptGenerator, JO = javascript.Order;
  J.addReservedWords("robot");
  const jNum = (b, n, d) => J.valueToCode(b, n, JO.NONE) || String(d);
  J.forBlock.robot_move = b => `await robot.move(${JSON.stringify(b.getFieldValue("DIR"))}, ${jNum(b, "SECS", 1)});\n`;
  J.forBlock.robot_turn = b => `await robot.turn(${JSON.stringify(b.getFieldValue("DIR"))}, ${jNum(b, "SECS", 0.6)});\n`;
  J.forBlock.robot_stop = () => "await robot.stop();\n";
  J.forBlock.robot_led = b => `await robot.led(${JSON.stringify(b.getFieldValue("COLOR"))});\n`;
  J.forBlock.robot_beep = () => "await robot.beep();\n";
  J.forBlock.robot_say = b => `await robot.say(${J.valueToCode(b, "TEXT", JO.NONE) || '""'});\n`;
  J.forBlock.robot_ask = b => `await robot.ask(${J.valueToCode(b, "TEXT", JO.NONE) || '""'});\n`;
  J.forBlock.robot_answer = () => ["robot.answer", JO.MEMBER];
  J.forBlock.robot_distance = () => ["(await robot.distance())", JO.ATOMIC];
  J.forBlock.robot_wait = b => `await robot.wait(${jNum(b, "SECS", 1)});\n`;
  J.forBlock.robot_alarm = b => `await robot.alarm(${JSON.stringify(b.getFieldValue("TIME"))}, ${JSON.stringify(b.getFieldValue("TEXT"))});\n`;

  /* ---------- Python (for yathin_robot.py) ---------- */
  const P = python.pythonGenerator, PO = python.Order;
  P.INDENT = "    ";
  P.addReservedWords("answer,move,turn,stop,led,beep,wait,say,ask,alarm,distance_cm,robot_start,keep_running,TURN_SECONDS_PER_90");
  const pNum = (b, n, d) => P.valueToCode(b, n, PO.NONE) || String(d);
  const pStr = (b, n) => { const c = P.valueToCode(b, n, PO.NONE) || "''"; return /^(['"]).*\1$/.test(c) ? c : `str(${c})` };
  P.forBlock.robot_move = b => `move("${b.getFieldValue("DIR")}", ${pNum(b, "SECS", 1)})\n`;
  P.forBlock.robot_turn = b => { const s = pNum(b, "SECS", 0.6); return `turn("${b.getFieldValue("DIR")}", ${/^[\d.]+$/.test(s) ? s : "(" + s + ")"} * 90 / TURN_SECONDS_PER_90)\n` };
  P.forBlock.robot_stop = () => "stop()\n";
  P.forBlock.robot_led = b => { const c = b.getFieldValue("COLOR"); return c === "off" ? "led(False)\n" : `led(True)  # ${c}\n` };
  P.forBlock.robot_beep = () => "beep()\n";
  P.forBlock.robot_say = b => `say(${pStr(b, "TEXT")})\n`;
  P.forBlock.robot_ask = b => `answer = ask(${pStr(b, "TEXT")})\n`;
  P.forBlock.robot_answer = () => ["answer", PO.ATOMIC];
  P.forBlock.robot_distance = () => ["distance_cm()", PO.FUNCTION_CALL];
  P.forBlock.robot_wait = b => `wait(${pNum(b, "SECS", 1)})\n`;
  P.forBlock.robot_alarm = b => `alarm(${JSON.stringify(b.getFieldValue("TIME"))}, ${JSON.stringify(b.getFieldValue("TEXT"))})\n`;

  /* ---------- toolbox ---------- */
  const num = n => ({ shadow: { type: "math_number", fields: { NUM: n } } });
  const txt = t => ({ shadow: { type: "text", fields: { TEXT: t } } });
  const toolbox = {
    kind: "categoryToolbox", contents: [
      { kind: "category", name: "Move", colour: C_MOVE, contents: [
        { kind: "block", type: "robot_move", inputs: { SECS: num(1) } },
        { kind: "block", type: "robot_move", fields: { DIR: "back" }, inputs: { SECS: num(1) } },
        { kind: "block", type: "robot_turn", inputs: { SECS: num(0.6) } },
        { kind: "block", type: "robot_turn", fields: { DIR: "right" }, inputs: { SECS: num(0.6) } },
        { kind: "block", type: "robot_stop" }] },
      { kind: "category", name: "Lights & sound", colour: C_LOOK, contents: [
        { kind: "block", type: "robot_led", fields: { COLOR: "green" } },
        { kind: "block", type: "robot_led", fields: { COLOR: "off" } },
        { kind: "block", type: "robot_beep" },
        { kind: "block", type: "robot_say", inputs: { TEXT: txt("Hello! I'm Yathin Robot.") } }] },
      { kind: "category", name: "Yathin AI", colour: C_AI, contents: [
        { kind: "block", type: "robot_ask", inputs: { TEXT: txt("Tell me a fun fact about space") } },
        { kind: "block", type: "robot_ask", inputs: { TEXT: txt("Drive forward and turn on your light") } },
        { kind: "block", type: "robot_answer" },
        { kind: "block", type: "robot_say", inputs: { TEXT: { block: { type: "robot_answer" } } } }] },
      { kind: "category", name: "Sensors", colour: C_SENSE, contents: [
        { kind: "block", type: "robot_distance" },
        { kind: "block", type: "controls_if", inputs: { IF0: { block: { type: "logic_compare", fields: { OP: "LT" }, inputs: { A: { block: { type: "robot_distance" } }, B: num(20) } } } } }] },
      { kind: "category", name: "Time", colour: C_TIME, contents: [
        { kind: "block", type: "robot_wait", inputs: { SECS: num(1) } },
        { kind: "block", type: "robot_alarm" }] },
      { kind: "sep" },
      { kind: "category", name: "Loops", categorystyle: "loop_category", contents: [
        { kind: "block", type: "controls_repeat_ext", inputs: { TIMES: num(4) } },
        { kind: "block", type: "controls_whileUntil", inputs: { BOOL: { shadow: { type: "logic_boolean", fields: { BOOL: "TRUE" } } } } },
        { kind: "block", type: "controls_for", inputs: { FROM: num(1), TO: num(10), BY: num(1) } },
        { kind: "block", type: "controls_flow_statements" }] },
      { kind: "category", name: "Logic", categorystyle: "logic_category", contents: [
        { kind: "block", type: "controls_if" },
        { kind: "block", type: "controls_if", extraState: { hasElse: true } },
        { kind: "block", type: "logic_compare" },
        { kind: "block", type: "logic_operation" },
        { kind: "block", type: "logic_negate" },
        { kind: "block", type: "logic_boolean" }] },
      { kind: "category", name: "Math", categorystyle: "math_category", contents: [
        { kind: "block", type: "math_number", fields: { NUM: 1 } },
        { kind: "block", type: "math_arithmetic", inputs: { A: num(1), B: num(1) } },
        { kind: "block", type: "math_random_int", inputs: { FROM: num(1), TO: num(6) } },
        { kind: "block", type: "math_round", inputs: { NUM: num(3.1) } }] },
      { kind: "category", name: "Text", categorystyle: "text_category", contents: [
        { kind: "block", type: "text" },
        { kind: "block", type: "text_join" }] },
      { kind: "category", name: "Variables", categorystyle: "variable_category", custom: "VARIABLE" }
    ]
  };

  /* ---------- workspace ---------- */
  const ws = Blockly.inject("blocklyDiv", {
    toolbox, media: "blockly/media/", renderer: "zelos", trashcan: true, sounds: true,
    theme: Blockly.Theme.defineTheme("yrs-m3", { base: Blockly.Themes.Classic, fontStyle: { family: "Roboto, 'Google Sans', system-ui, sans-serif", weight: "500", size: 12 }, componentStyles: { workspaceBackgroundColour: "#fef7ff", toolboxBackgroundColour: "#f7f2fa", flyoutBackgroundColour: "#f3edf7", flyoutOpacity: 0.98, scrollbarColour: "#cac4d0", insertionMarkerColour: "#6750a4" } }),
    grid: { spacing: 24, length: 2, colour: "#e7e0ec", snap: true },
    zoom: { controls: true, wheel: true, startScale: innerWidth < 600 ? 0.62 : 0.85, maxScale: 2, minScale: 0.35, scaleSpeed: 1.15 },
    move: { scrollbars: true, drag: true, wheel: false }
  });
  window.yrsWorkspace = ws;
  // Material rail: each category gets a colored dot (its color is on the row's left border, which the CSS hides)
  function catDots() { document.querySelectorAll(".blocklyTreeRow").forEach(r => { const c = r.style.borderLeftColor; const i = r.querySelector(".blocklyTreeIcon,.blocklyToolboxCategoryIcon"); if (c && i) i.style.setProperty("--cat", c) }) }
  catDots(); setTimeout(catDots, 300);
  // starter program: a square, built as a chain so it's easy to read
  const n = v => ({ shadow: { type: "math_number", fields: { NUM: v } } }), tx = v => ({ shadow: { type: "text", fields: { TEXT: v } } });
  const chain = list => { for (let i = list.length - 2; i >= 0; i--) list[i].next = { block: list[i + 1] }; return list[0] };
  const STARTER = { blocks: { languageVersion: 0, blocks: [Object.assign(chain([
    { type: "robot_led", fields: { COLOR: "green" } },
    { type: "robot_say", inputs: { TEXT: tx("Watch me draw a square!") } },
    { type: "controls_repeat_ext", inputs: { TIMES: n(4), DO: { block: chain([{ type: "robot_move", fields: { DIR: "forward" }, inputs: { SECS: n(2) } }, { type: "robot_turn", fields: { DIR: "right" }, inputs: { SECS: n(0.6) } }]) } } },
    { type: "robot_beep" },
    { type: "robot_led", fields: { COLOR: "purple" } },
    { type: "robot_say", inputs: { TEXT: tx("Ta-da!") } }
  ]), { x: 40, y: 40 })] } };
  function loadState(st) { ws.clear(); try { Blockly.serialization.workspaces.load(st, ws) } catch (e) { toast("That program couldn't be opened."); Blockly.serialization.workspaces.load(STARTER, ws) } }
  let cur = null; try { cur = JSON.parse(L.getItem(AUTOSAVE) || "null") } catch (e) { }
  loadState(cur && cur.workspace ? cur.workspace : STARTER);
  let curName = (cur && cur.name) || "My robot";
  addEventListener("resize", () => Blockly.svgResize(ws));

  function pyCode() {
    let body = P.workspaceToCode(ws).trim();
    const hasAlarm = ws.getAllBlocks(false).some(b => b.type === "robot_alarm");
    const hasAnswer = ws.getAllBlocks(false).some(b => b.type === "robot_answer");
    return `# ${curName.replace(/\n/g, " ")}: made with Robot Studio (https://yathinlooops.pages.dev/yathinai/robot/studio/)
# Put this file next to yathin_robot.py (in the robot kit) and run:
#   python ${fileBase()}.py            no hardware: the robot just prints what it does
#   python ${fileBase()}.py --gpio     Raspberry Pi pins drive the motors and LED
#   python ${fileBase()}.py --serial /dev/ttyUSB0    an Arduino/ESP32 running robot_firmware.ino (COM3 on Windows)
# "ask" needs a free key: export YATHIN_API_KEY=yai_...  (https://yathinlooops.pages.dev/yathinai/api/)
from yathin_robot import *

robot_start()
${hasAnswer ? 'answer = ""\n' : ""}
${body || "pass"}
${hasAlarm ? "\nkeep_running()   # stay on so the alarm can ring (Ctrl+C to quit)\n" : ""}`.replace(/\n{3,}/g, "\n\n");
  }
  const fileBase = () => (curName.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "") || "my_robot");
  function refreshPy() { if (window.robotStudio && window.robotStudio.renderCode) window.robotStudio.renderCode(); else $("#py").textContent = pyCode() }
  let saveT = null;
  ws.addChangeListener(e => {
    if (e.isUiEvent) return;
    clearTimeout(saveT); saveT = setTimeout(() => { L.setItem(AUTOSAVE, JSON.stringify({ name: curName, workspace: Blockly.serialization.workspaces.save(ws) })); refreshPy() }, 250);
  });
  refreshPy();

  /* ================= simulator ================= */
  const cv = $("#sim"), g = cv.getContext("2d");
  const ROOM = { w: 300, h: 210 };   // cm
  const R = 9;                        // robot radius, cm
  const sim = { x: 150, y: 150, a: -90, led: null, trail: [], bubble: "", bubbleUntil: 0, bump: 0, box: { x: 225, y: 35, w: 40, h: 32 } };
  function simReset() { Object.assign(sim, { x: 150, y: 150, a: -90, led: null, trail: [[150, 150]], bubble: "", bump: 0 }) }
  simReset();
  const rad = d => d * Math.PI / 180;
  function blocked(x, y) {
    if (x < R || y < R || x > ROOM.w - R || y > ROOM.h - R) return true;
    const b = sim.box, cx = Math.max(b.x, Math.min(x, b.x + b.w)), cy = Math.max(b.y, Math.min(y, b.y + b.h));
    return (x - cx) ** 2 + (y - cy) ** 2 < R * R;
  }
  function simDistance() {   // from the robot's front, like an HC-SR04
    const dx = Math.cos(rad(sim.a)), dy = Math.sin(rad(sim.a));
    for (let d = 0; d < 500; d += 0.5) {
      const x = sim.x + dx * (R + d), y = sim.y + dy * (R + d), b = sim.box;
      if (x < 0 || y < 0 || x > ROOM.w || y > ROOM.h || (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h)) return Math.round(d);
    }
    return 999;
  }
  function draw() {
    const W = cv.width, H = cv.height, s = Math.min(W / ROOM.w, H / ROOM.h), ox = (W - ROOM.w * s) / 2, oy = (H - ROOM.h * s) / 2;
    g.clearRect(0, 0, W, H);
    g.save(); g.translate(ox, oy); g.scale(s, s);
    g.fillStyle = "#fbf9ff"; g.fillRect(0, 0, ROOM.w, ROOM.h);
    g.strokeStyle = "#efe7fb"; g.lineWidth = 0.6;
    for (let x = 0; x <= ROOM.w; x += 20) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, ROOM.h); g.stroke() }
    for (let y = 0; y <= ROOM.h; y += 20) { g.beginPath(); g.moveTo(0, y); g.lineTo(ROOM.w, y); g.stroke() }
    g.strokeStyle = "#c4b5fd"; g.lineWidth = 3; g.strokeRect(0, 0, ROOM.w, ROOM.h);
    const b = sim.box; g.fillStyle = "#fde68a"; g.strokeStyle = "#d97706"; g.lineWidth = 1.5; g.fillRect(b.x, b.y, b.w, b.h); g.strokeRect(b.x, b.y, b.w, b.h);
    g.fillStyle = "#92400e"; g.font = "9px system-ui"; g.textAlign = "center"; g.fillText("📦 box", b.x + b.w / 2, b.y + b.h / 2 + 3);
    if (sim.trail.length > 1) { g.strokeStyle = "rgba(124,58,237,.55)"; g.lineWidth = 1.6; g.lineJoin = "round"; g.beginPath(); sim.trail.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.stroke() }
    g.save(); g.translate(sim.x, sim.y); g.rotate(rad(sim.a));
    if (sim.led) { g.fillStyle = sim.led; g.globalAlpha = .28; g.beginPath(); g.arc(0, 0, R * 2.1, 0, 7); g.fill(); g.globalAlpha = 1 }
    g.fillStyle = "#1f2937"; g.fillRect(-R * .7, -R - 2.5, R * 1.4, 3.5); g.fillRect(-R * .7, R - 1, R * 1.4, 3.5);   // wheels
    g.fillStyle = sim.bump > performance.now() ? "#fecaca" : "#ede9fe"; g.strokeStyle = "#7c3aed"; g.lineWidth = 1.8; g.beginPath(); g.arc(0, 0, R, 0, 7); g.fill(); g.stroke();
    g.fillStyle = "#7c3aed"; g.beginPath(); g.moveTo(R + 4, 0); g.lineTo(R - 2, -4); g.lineTo(R - 2, 4); g.closePath(); g.fill();   // nose
    g.fillStyle = sim.led || "#d4d4d8"; g.strokeStyle = "#555"; g.lineWidth = .6; g.beginPath(); g.arc(-2, 0, 3, 0, 7); g.fill(); g.stroke();   // LED
    g.restore();
    if (sim.bubble && performance.now() < sim.bubbleUntil) {
      const t = sim.bubble.length > 70 ? sim.bubble.slice(0, 68) + "…" : sim.bubble;
      g.font = "8.5px system-ui"; const w = Math.min(190, g.measureText(t).width + 12), lines = wrap(t, w - 10), h = lines.length * 10 + 8;
      let bx = Math.min(Math.max(sim.x - w / 2, 2), ROOM.w - w - 2), by = sim.y - R - h - 8; if (by < 2) by = sim.y + R + 8;
      g.fillStyle = "#fff"; g.strokeStyle = "#a78bfa"; g.lineWidth = 1; roundRect(bx, by, w, h, 6); g.fill(); g.stroke();
      g.fillStyle = "#1d1d1f"; g.textAlign = "left"; lines.forEach((l, i) => g.fillText(l, bx + 6, by + 12 + i * 10));
    }
    g.restore();
    $("#simInfo").textContent = `x ${Math.round(sim.x)} cm · y ${Math.round(sim.y)} cm · heading ${(((Math.round(sim.a) + 90) % 360) + 360) % 360}° · distance ${simDistance()} cm`;
  }
  function wrap(t, w) { const words = t.split(" "), out = []; let line = ""; for (const x of words) { const n = line ? line + " " + x : x; if (g.measureText(n).width > w && line) { out.push(line); line = x } else line = n } if (line) out.push(line); return out.slice(0, 4) }
  function roundRect(x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath() }
  (function frame() { draw(); requestAnimationFrame(frame) })();
  setInterval(() => { if (document.hidden) draw() }, 500);
  // Reset always works: it stops a running program first. (Stop alone never moves the robot.)
  $("#simReset").onclick = () => { if (running) stopProgram(); simReset(); log("Robot back at the start.") };
  $("#simClear").onclick = () => { sim.trail = [[sim.x, sim.y]] };
  $("#simBox").onclick = () => { const b = sim.box; for (let i = 0; i < 40; i++) { b.x = 20 + Math.random() * (ROOM.w - 90); b.y = 20 + Math.random() * (ROOM.h - 80); if (Math.hypot(sim.x - (b.x + b.w / 2), sim.y - (b.y + b.h / 2)) > 60) break } };

  // simulator motions (time-based, stop-aware)
  async function simMove(dir, secs) {
    const sign = dir === "forward" ? 1 : -1, end = performance.now() + secs * 1000; let last = performance.now();
    while (performance.now() < end) {
      await sleepRaw(16); if (stopped) return;
      const now = Math.min(performance.now(), end), dt = (now - last) / 1000; last = now;
      const nx = sim.x + Math.cos(rad(sim.a)) * SIM_CM_PER_SEC * dt * sign, ny = sim.y + Math.sin(rad(sim.a)) * SIM_CM_PER_SEC * dt * sign;
      if (blocked(nx, ny)) { if (sim.bump < performance.now()) log("💥 Bump! The robot hit something and stopped.", "e"); sim.bump = performance.now() + 600; return "bump" }
      sim.x = nx; sim.y = ny; sim.trail.push([nx, ny]); if (sim.trail.length > 4000) sim.trail.splice(0, 1000);
    }
  }
  async function simTurn(dir, secs) {
    const sign = dir === "right" ? 1 : -1, end = performance.now() + secs * 1000; let last = performance.now();
    while (performance.now() < end) { await sleepRaw(16); if (stopped) return; const now = Math.min(performance.now(), end); sim.a += sign * TURN_DEG_PER_SEC * (now - last) / 1000; last = now }
  }

  /* ================= sound + speech in the browser ================= */
  let ac = null;
  function tone(f, dur) { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === "suspended") ac.resume(); const o = ac.createOscillator(), gn = ac.createGain(); o.frequency.value = f; o.type = "square"; gn.gain.setValueAtTime(.12, ac.currentTime); gn.gain.exponentialRampToValueAtTime(.001, ac.currentTime + dur); o.connect(gn); gn.connect(ac.destination); o.start(); o.stop(ac.currentTime + dur + .02) } catch (e) { } }
  function speak(text) {
    return new Promise(res => {
      if (!window.speechSynthesis || !text) return res();
      speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.rate = 1.02; u.pitch = 1.15;
      let done = false; const end = () => { if (!done) { done = true; clearInterval(chk); res() } };
      u.onend = end; u.onerror = end; speechSynthesis.speak(u);
      const t0 = Date.now(), chk = setInterval(() => { if (stopped || (Date.now() - t0 > 600 && !speechSynthesis.speaking) || Date.now() - t0 > 4000 + text.length * 110) { end() } }, 150);
    });
  }

  /* ================= robots: Bluetooth, USB cable (Web Serial), Wi-Fi ================= */
  let mode = "sim", hw = null, connecting = 0;   // hw = { send(line, timeoutMs) -> reply, close(), kind: "serial"|"ble"|"esp"|"pi", label }
  const NUS = "6e400001-b5a3-f393-e0a9-e50e24dcca9e", NUS_RX = "6e400002-b5a3-f393-e0a9-e50e24dcca9e", NUS_TX = "6e400003-b5a3-f393-e0a9-e50e24dcca9e";
  const MB_UART = "e95d93af-251d-470a-a062-fa1922dfa9a8", MB_TX = "e95d9775-251d-470a-a062-fa1922dfa9a8", MB_RX = "e95d23c4-251d-470a-a062-fa1922dfa9a8";
  const MB_SERVICES = ["e95dd91d-251d-470a-a062-fa1922dfa9a8", "e95d0753-251d-470a-a062-fa1922dfa9a8", "e95d9882-251d-470a-a062-fa1922dfa9a8", "e95d127b-251d-470a-a062-fa1922dfa9a8", "e95d6100-251d-470a-a062-fa1922dfa9a8", "0000180a-0000-1000-8000-00805f9b34fb"];
  const withTimeout = (p, ms, what) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error(what || "it took too long")), ms))]);
  // bytes that aren't text (a robot speaking a binary protocol) never fill the log; "Show TX/RX bytes" in the log shows them as hex
  const isText = t => { let bad = 0; for (const ch of t) { const c = ch.charCodeAt(0); if (c < 32 || c === 0xfffd || (c > 126 && c < 160)) bad++ } return bad <= t.length * 0.1 };
  const hex = a => Array.from(a, b => (typeof b === "string" ? b.charCodeAt(0) : b).toString(16).padStart(2, "0")).join(" ");
  let rawDebug = L.getItem("yrs-rawlog") === "1";
  function rawLog(data, tx) { if (rawDebug) log((tx ? "TX → " : "RX ← ") + hex(typeof data === "string" ? [...data] : data)) }
  if ($("#rawChk")) { $("#rawChk").checked = rawDebug; $("#rawChk").onchange = e => { rawDebug = e.target.checked; L.setItem("yrs-rawlog", rawDebug ? "1" : "0") } }
  // one text line in, one reply line out: shared by USB and Bluetooth
  function lineLink(write) {
    const waiting = []; let buf = "", dead = false;
    return {
      feed(text) {
        buf += text; let i;
        while ((i = buf.search(/[\r\n]/)) >= 0) {
          const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1); if (!line) continue;
          if (/^(OK|D |ERR|R |CAPS)/.test(line) && waiting.length) waiting.shift().res(line); else if (isText(line)) log("robot: " + line); else rawLog(line);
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
  function lost(why) {   // the robot went away (unplugged, turned off, out of range)
    if (!hw) return; const h = hw; hw = null; try { h.link && h.link.kill() } catch (e) { } try { h.close(true) } catch (e) { }
    if (running) stopProgram();
    log("⚠️ " + why, "e"); modeUI(); setConn(false, why.length < 40 ? why : "Disconnected");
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
      kill() { dead = true; waiters.splice(0).forEach(w => w(null)) },
      // the text commands the rest of the Studio speaks, turned into Quarky packets
      async send(line, timeout) {
        const [c, a = "", ...rest] = String(line).trim().split(/\s+/), b = rest.join(" "), C = c.toUpperCase();
        const run = async (dir, secs) => { await link.write(1, 155, [dir, Math.max(10, Math.min(100, link.speed)), f32(secs)], secs * 1000 + 3000, Math.max(0, secs * 1000 - 60)); return "OK" };
        if (C === "PING") { await link.write(2, 145, []); return "OK Quarky" }
        if (C === "M") return run(a.toUpperCase() === "B" ? 2 : 1, Math.max(0, +b || 1000) / 1000);
        if (C === "T") return run(a.toUpperCase() === "L" ? 3 : 4, Math.max(0, +b || 90) / 90 * 0.5);   // about 0.5 s per quarter turn at full speed
        if (C === "GO") { await link.write(2, 147, [{ F: 1, B: 2, L: 3, R: 4 }[a.toUpperCase()] || 1, Math.max(0, Math.min(100, +b || link.speed))]); return "OK" }   // keep going until stop
        if (C === "S") { await link.write(2, 145, []); return "OK" }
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
        if (C === "BTN?") return "D " + (a.toUpperCase() === "R" ? link.sensors.buttonR : link.sensors.buttonL);
        if (C === "CAPS?") return "CAPS wheels,matrix,speaker,touch,ir,buttons";
        return "ERR not on Quarky";
      }
    };
    return link;
  }
  /* ---- USB cable (Web Serial) ---- */
  const portInfo = p => { try { const i = p.getInfo(); return { v: i.usbVendorId || 0, p: i.usbProductId || 0 } } catch (e) { return { v: 0, p: 0 } } };
  const BOARDS = { 0x0d28: "micro:bit", 0x1a86: "CH340 USB chip", 0x10c4: "CP210x USB chip", 0x0403: "FTDI USB chip", 0x2341: "Arduino", 0x2a03: "Arduino", 0x303a: "ESP32", 0x2e8a: "Raspberry Pi Pico", 0x239a: "Adafruit board", 0x1366: "SEGGER J-Link" };
  async function serialConnect(auto) {
    if (!("serial" in navigator)) { if (!auto) { toast("USB needs Chrome or Edge on a computer. Try 🔵 Bluetooth instead."); showHelp("nousb") } return null }
    let port = null;
    const saved = (() => { try { return JSON.parse(L.getItem("yrs-port") || "null") } catch (e) { return null } })();
    const granted = await navigator.serial.getPorts().catch(() => []);
    if (granted.length) port = (saved && granted.find(p => { const i = portInfo(p); return i.v === saved.v && i.p === saved.p })) || (granted.length === 1 ? granted[0] : null);
    if (!port) {
      if (auto) return null;
      try { port = await navigator.serial.requestPort() }   // no filters: every serial port shows up
      catch (e) { if (e.name === "NotFoundError") { log("No USB robot found. Quarky or another Bluetooth robot? Switch to 🔵 Bluetooth and press Connect (no cable needed).", "e"); showHelp("nodevice"); return "cancel" } if (e.name === "SecurityError") { log("The browser blocked USB here. Allow “Serial ports” for this site in the address bar's site settings.", "e"); return null } throw e }
    }
    const info = portInfo(port); L.setItem("yrs-port", JSON.stringify(info));
    try { await withTimeout(port.open({ baudRate: 115200 }), 8000, "the port didn't open") }
    catch (e) {
      if (e.name === "InvalidStateError" && port.readable && port.writable) { /* already open in this page: use it */ }
      else if (e.name === "InvalidStateError" || e.name === "NetworkError") { log("That USB port is busy. Close other tabs with Robot Studio, the Arduino Serial Monitor or any app using the robot, then press Connect again.", "e"); showHelp("busy"); return null }
      else throw e;
    }
    // ESP32 boards (Quarky) reset when DTR/RTS change: set both off once, right after opening, and never touch them again
    try { await port.setSignals({ dataTerminalReady: false, requestToSend: false }) } catch (e) { }
    const enc = new TextEncoder(); let writer = null, reader = null, closed = false, rawTap = null;
    try { writer = port.writable.getWriter() } catch (e) { log("That USB port is busy in another part of this page. Reload the page and connect again.", "e"); return null }
    const link = lineLink(t => writer.write(enc.encode(t)));
    (async () => {
      try { reader = port.readable.getReader(); const dec = new TextDecoder(); while (!closed) { const { value, done } = await reader.read(); if (done) break; if (rawTap) rawTap(value); else link.feed(dec.decode(value, { stream: true })) } }
      catch (e) { if (!closed) lost("USB disconnected") }
    })();
    const close = async () => { closed = true; link.kill(); try { await reader.cancel() } catch (e) { } try { reader.releaseLock() } catch (e) { } try { writer.releaseLock() } catch (e) { } try { await port.close() } catch (e) { } };
    // listen first: a Quarky (stock PictoBlox firmware) talks in binary FF 55 … packets, a Yathin Robot board in text lines
    const early = []; rawTap = bytes => { for (const b of bytes) if (early.length < 4096) early.push(b) };
    await sleepRaw(2000);   // most Arduinos and ESP32s restart when the port opens: let them boot
    const ff55 = a => { for (let i = 0; i + 1 < a.length; i++) if (a[i] === 255 && a[i + 1] === 85) return true; return false };
    const board = BOARDS[info.v] || "USB robot";
    const asQuarky = q => { rawTap = b => q.feed(b); if (window.yrsSetProfile) window.yrsSetProfile("quarky"); log("🤖 Quarky connected over USB (stock PictoBlox firmware): Run drives the real robot.", "s"); return { kind: "quarky", port, link: q, label: "Quarky connected (USB)", send: (l, t) => q.send(l, t), close: async () => { q.kill(); await close() } } };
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
    return { kind: "serial", port, link, label: hello ? board + " connected" : board + " (no reply yet)", send: (l, t) => link.send(l, t), close };
  }
  if ("serial" in navigator) {
    navigator.serial.addEventListener("disconnect", e => { if (hw && hw.kind === "serial" && hw.port === e.target) lost("USB cable unplugged") });
    navigator.serial.addEventListener("connect", () => { if (mode === "serial" && !hw && !connecting) autoConnect() });
  }
  /* ---- Bluetooth (Web Bluetooth: Nordic UART or micro:bit UART) ---- */
  async function bleConnect(auto) {
    if (!navigator.bluetooth) { if (!auto) { toast("Bluetooth needs Chrome or Edge on Windows, Android, ChromeOS or Mac."); showHelp("noble") } return null }
    let dev = null;
    if (auto) {
      if (!navigator.bluetooth.getDevices) return null;
      const id = L.getItem("yrs-ble"), list = await navigator.bluetooth.getDevices().catch(() => []);
      dev = list.find(d => d.id === id) || null; if (!dev) return null;
    } else {
      try { if (navigator.bluetooth.getAvailability && !(await navigator.bluetooth.getAvailability())) { log("Bluetooth is off or this computer has none. Turn Bluetooth on in Windows Settings › Bluetooth & devices, then press Connect.", "e"); showHelp("noble"); return null } } catch (e) { }
      try { dev = await navigator.bluetooth.requestDevice({ acceptAllDevices: true, optionalServices: [NUS, MB_UART, QUARKY_SVC, 0xffe0].concat(MB_SERVICES) }) }
      catch (e) { if (e.name === "NotFoundError") { showHelp("noble"); return "cancel" } if (e.name === "SecurityError") { log("The browser blocked Bluetooth here. Allow it in the site settings.", "e"); return null } throw e }
    }
    L.setItem("yrs-ble", dev.id);
    const server = await withTimeout(dev.gatt.connect(), 15000, "the robot didn't answer over Bluetooth");
    // list what the robot really offers (only services the page asked for are visible to the browser)
    try {
      const svcs = await server.getPrimaryServices();
      const lines = [];
      for (const sv of svcs) { let ch = []; try { ch = (await sv.getCharacteristics()).map(c => c.uuid.slice(0, 8) + "(" + ["read", "write", "writeWithoutResponse", "notify", "indicate"].filter(k => c.properties[k]).join("/") + ")") } catch (e) { } lines.push(sv.uuid + (ch.length ? " → " + ch.join(", ") : "")) }
      log("🔎 " + (dev.name || "Device") + " Bluetooth services: " + (lines.length ? lines.join(" | ") : "none the browser may see"));
    } catch (e) { log("🔎 Couldn't list Bluetooth services: " + e.message) }
    let rx = null, tx = null, kindName = "", isQuarky = false;
    try { const s = await server.getPrimaryService(QUARKY_SVC); rx = await s.getCharacteristic(QUARKY_WRITE); tx = await s.getCharacteristic(QUARKY_NOTIFY); kindName = "Quarky"; isQuarky = true } catch (e) { }
    if (!rx) try { const s = await server.getPrimaryService(NUS); rx = await s.getCharacteristic(NUS_RX); tx = await s.getCharacteristic(NUS_TX); kindName = "Bluetooth robot" } catch (e) { }
    if (!rx) try { const s = await server.getPrimaryService(MB_UART); rx = await s.getCharacteristic(MB_RX); tx = await s.getCharacteristic(MB_TX); kindName = "micro:bit (Bluetooth)" } catch (e) { }
    if (!rx) {   // stay connected so the services stay listed, but say plainly it can't take commands
      log("Connected to “" + (dev.name || "the device") + "”, but it has no command service Robot Studio knows yet (Yathin Robot UART, micro:bit UART or Quarky). It stays connected; the simulator runs your program.", "e");
      const onGone0 = () => { if (hw && hw.dev === dev) lost("Bluetooth device disconnected") };
      dev.addEventListener("gattserverdisconnected", onGone0);
      return { kind: "ble", dev, link: null, label: (dev.name || "Bluetooth device") + " (no command service)", send: async () => null, close: async () => { dev.removeEventListener("gattserverdisconnected", onGone0); try { dev.gatt.disconnect() } catch (e) { } } };
    }
    const dec = new TextDecoder(), enc = new TextEncoder();
    const writeRaw = async b => { for (let i = 0; i < b.length; i += 20) { const c = b.slice(i, i + 20); if (rx.properties.writeWithoutResponse && rx.writeValueWithoutResponse) await rx.writeValueWithoutResponse(c); else await rx.writeValue(c) } };
    const link = isQuarky ? quarkyLink(writeRaw) : lineLink(t => writeRaw(enc.encode(t)));
    tx.addEventListener("characteristicvaluechanged", e => isQuarky ? link.feed(new Uint8Array(e.target.value.buffer)) : link.feed(dec.decode(e.target.value)));
    try { await tx.startNotifications() } catch (e) { log("Couldn't turn on replies from the robot: " + e.message, "e") }
    const onGoneQ = () => { if (hw && hw.dev === dev) lost("Quarky disconnected (turned off or too far away)") };
    if (isQuarky) dev.addEventListener("gattserverdisconnected", onGoneQ);
    if (isQuarky) { if (window.yrsSetProfile) window.yrsSetProfile("quarky"); log("🤖 Quarky found: moves, 5×7 screen, scrolling text, faces and animations work with the stock PictoBlox firmware. Speaker sounds and sensors aren't supported over Bluetooth yet.", "s"); return { kind: "quarky", dev, link, label: (dev.name || "Quarky") + " connected (Bluetooth)", send: (l, t) => link.send(l, t), close: async () => { dev.removeEventListener("gattserverdisconnected", onGoneQ); link.kill(); try { dev.gatt.disconnect() } catch (e) { } } } }
    const onGone = () => { if (hw && hw.dev === dev) lost("Bluetooth robot disconnected (turned off or too far away)") };
    dev.addEventListener("gattserverdisconnected", onGone);
    let hello = ""; try { hello = await link.send("PING", 2500) } catch (e) { }
    return { kind: "ble", dev, link, label: (dev.name || kindName) + (hello ? " connected" : " (Bluetooth, no reply yet)"), send: (l, t) => link.send(l, t), close: async () => { dev.removeEventListener("gattserverdisconnected", onGone); link.kill(); try { dev.gatt.disconnect() } catch (e) { } } };
  }
  /* ---- Wi-Fi ---- */
  async function wifiConnect(host) {
    host = host.trim().replace(/^https?:\/\//, "").replace(/\/.*$/, "");
    if (!host) { toast("Type the robot's address first."); return null }
    L.setItem("yrs-host", host);
    const base = "http://" + host;
    const get = async (path, timeout) => { const c = new AbortController(), t = setTimeout(() => c.abort(), timeout || 5000); try { const r = await fetch(base + path, { signal: c.signal }); return await r.text() } finally { clearTimeout(t) } };
    let st;
    try { st = JSON.parse(await get("/status", 5000)) }
    catch (e) {
      if (location.protocol === "https:") log("Couldn't reach http://" + host + ". Browsers block secure pages from talking to robots on your network: open the Studio from the robot at http://" + host + "/ (Raspberry Pi), or allow “Insecure content” for this site in Chrome's Site settings, then try again.", "e");
      else log("Couldn't reach http://" + host + ". Check the address and that the robot is on the same Wi-Fi.", "e");
      return null;
    }
    const kind = "alarms" in st ? "pi" : "esp";
    return { kind, label: (kind === "pi" ? "Raspberry Pi robot" : "Wi-Fi robot") + " at " + host, send: async (line, timeout) => (await get("/cmd?c=" + encodeURIComponent(line), timeout || 5000)).trim().split("\n").pop(), close: async () => { } };
  }
  /* ---- the connection switch ---- */
  function setConn(on, text, busy) { $("#dot").className = busy ? "busy" : on ? "on" : ""; $("#conn").textContent = text; $("#conn").title = text }
  async function disconnect() { connecting++; if (hw) { const h = hw; hw = null; try { await h.close() } catch (e) { } } }
  function modeUI() {
    mode = $("#mode").value; L.setItem("yrs-mode", mode);
    $("#host").style.display = mode === "wifi" ? "" : "none";
    $("#connect").style.display = mode === "sim" ? "none" : "";
    $("#connect").textContent = hw ? "Disconnect" : "Connect"; $("#connect").disabled = false;
    if (mode === "sim") setConn(true, "Simulator"); else if (hw) setConn(true, hw.label); else setConn(false, "Not connected");
  }
  async function doConnect(auto) {
    if (hw) return;
    const my = ++connecting, m = mode;
    setConn(false, auto ? "Reconnecting…" : "Connecting…", true); $("#connect").disabled = !auto;
    let h = null;
    try {
      h = m === "serial" ? await serialConnect(auto) : m === "ble" ? await bleConnect(auto) : await wifiConnect($("#host").value);
    } catch (e) { h = null; if (!auto) log("Couldn't connect: " + (e.message || e.name), "e"); if (!auto && m !== "wifi") showHelp(m === "ble" ? "noble" : "nodevice") }
    if (my !== connecting || m !== mode) { if (h && typeof h === "object") try { await h.close() } catch (e) { } return }   // switched mode or pressed again meanwhile
    if (h && typeof h === "object") { hw = h; modeUI(); log("✅ " + h.label + ". The simulator copies what the robot does.", "s") }
    else { modeUI(); if (h === "cancel") log("No robot picked.") }
  }
  async function autoConnect() { if ((mode === "serial" || mode === "ble") && !hw) await doConnect(true) }
  $("#mode").onchange = async () => { if (running) stopProgram(); await disconnect(); modeUI(); autoConnect() };
  $("#connect").onclick = async () => {
    if (hw) { await disconnect(); modeUI(); log("Disconnected."); return }
    connecting++; await doConnect(false);
  };
  /* help card when no robot shows up */
  function showHelp(why) {
    const d = $("#connHelp"); if (!d) return;
    d.querySelectorAll("[data-why]").forEach(x => x.style.display = x.dataset.why.split(" ").includes(why) ? "" : "none");
    if (!d.open) d.showModal();
  }
  if ($("#connHelpClose")) $("#connHelpClose").onclick = () => $("#connHelp").close();
  if ($("#connHelpBle")) $("#connHelpBle").onclick = () => { $("#connHelp").close(); $("#mode").value = "ble"; $("#mode").onchange() };
  if (!("serial" in navigator)) { const o = $("#mode").querySelector('[value="serial"]'); o.textContent = "🔌 USB cable (Chrome/Edge on a computer)" }
  if (!navigator.bluetooth) { const o = $("#mode").querySelector('[value="ble"]'); if (o) o.textContent = "🔵 Bluetooth (Chrome/Edge)" }
  $("#host").value = L.getItem("yrs-host") || "";
  $("#mode").value = L.getItem("yrs-mode") || "sim";
  if (location.protocol === "http:" && location.port === "8765") { $("#mode").value = "wifi"; $("#host").value = location.host }   // opened from yathin_robot.py --serve
  if (!$("#mode").value) $("#mode").value = "sim";
  modeUI(); autoConnect();
  $("#host").onkeydown = e => { if (e.key === "Enter") $("#connect").click() };

  let stopWake = null;   // resolves when Stop is pressed, so nothing waits on a robot that won't answer
  async function hwSend(line, timeout) {
    if (!hw) return null;
    const h = hw;
    try { const r = await Promise.race([h.send(line, timeout), new Promise(res => { stopWake = stopWake || []; stopWake.push(() => res(null)) })]); if (r && r.startsWith("ERR")) log("robot: " + r, "e"); return r }
    catch (e) { if (hw === h) log("Robot didn't answer “" + line + "”: " + e.message, "e"); return null }
  }

  /* ================= Yathin AI ================= */
  const TAG = /\[(move|turn|stop|led)(?::\s*([a-z]+)(?:\s+([0-9.]+)\s*(?:s|sec|seconds|deg|°)?)?)?\]/gi;
  async function askAI(q) {
    const sys = { role: "system", content: "You are the brain of Yathin Robot, a small toy robot on wheels with an LED, made with Robot Studio. Your reply is spoken out loud: answer in 1 to 3 short, friendly sentences (under 50 words), plain text, no markdown or emoji. If the person asks the robot to move or use its light, add action tags at the end: [move:forward 1s] [move:back 1s] [turn:left 90] [turn:right 90] [stop] [led:on] [led:off]. Never use tags otherwise." };
    if (!window.YAI) throw new Error("Yathin AI isn't loaded (are you online?)");
    return await window.YAI.ask([sys, { role: "user", content: q }], { kid: window.YAI.kid() });
  }

  /* ================= the robot API used by generated code ================= */
  const STOP = new Error("stopped");
  let running = false, stopped = false, runId = 0;
  const check = () => { if (stopped) throw STOP };
  async function wait(secs) { const end = Date.now() + secs * 1000; while (Date.now() < end) { check(); await sleepRaw(Math.min(50, end - Date.now())) } check() }
  const clampS = s => { s = Number(s); return isFinite(s) ? Math.max(0, Math.min(s, 60)) : 0 };
  const robot = {
    answer: "",
    async move(dir, secs) {
      check(); secs = clampS(secs); log(`➡️ move ${dir} ${secs} s`);
      const hwPart = (async () => { let left = secs; while (hw && left > 0 && !stopped) { const s = Math.min(left, 10); await hwSend(`M ${dir === "forward" ? "F" : "B"} ${Math.round(s * 1000)}`, s * 1000 + 5000); left -= s } })();
      await Promise.all([simMove(dir, secs), hwPart]); check();
    },
    async turn(dir, secs) {
      check(); secs = clampS(secs); const deg = Math.round(secs * TURN_DEG_PER_SEC); log(`🔄 turn ${dir} ${secs} s (about ${deg}°)`);
      const hwPart = (async () => { let left = deg; while (hw && left > 0 && !stopped) { const d = Math.min(left, 360); await hwSend(`T ${dir === "left" ? "L" : "R"} ${d}`, d / TURN_DEG_PER_SEC * 1000 + 5000); left -= d } })();
      await Promise.all([simTurn(dir, secs), hwPart]); check();
    },
    async stop() { check(); log("✋ stop"); await hwSend("S") },
    async led(color) { check(); sim.led = COLORS[color] || null; log(color === "off" ? "💡 LED off" : "💡 LED " + color); await hwSend(color === "off" ? "LED 0" : "LED 1 " + color) },
    async beep() { check(); log("🔔 beep"); tone(880, .18); await Promise.all([hw ? hwSend("BEEP 200") : null, wait(.25)]) },
    async say(text) {
      check(); text = String(text ?? ""); log("🗣️ " + text, "a");
      sim.bubble = text; sim.bubbleUntil = performance.now() + 2500 + text.length * 70;
      if (hw && hw.kind === "pi") { await hwSend("SAY " + text, 60000); check(); return }
      if (hw && hw.kind === "quarky") { await Promise.all([hwSend("SAY " + text, 60000), speak(text)]); check(); return }
      await speak(text); check();
    },
    async ask(q) {
      check(); q = String(q ?? ""); log("❓ ask Yathin AI: " + q);
      let raw = "";
      if (hw && hw.kind === "pi") {   // the Pi asks with its own API key, speaks and moves by itself
        const r = await hwSend("ASK " + q, 90000); raw = (r || "").replace(/^R\s*/, ""); robot.answer = raw.replace(TAG, "").trim(); log("🤖 " + robot.answer, "a"); sim.bubble = robot.answer; sim.bubbleUntil = performance.now() + 4000 + robot.answer.length * 60; return;
      }
      sim.bubble = "🤔 …"; sim.bubbleUntil = performance.now() + 60000;
      try { raw = await askAI(q) }
      catch (e) { raw = e.message === "limit" ? "I've used up my Yathin AI questions for now. Sign in with Google for more." : "I can't reach Yathin AI right now."; log(e.message === "limit" ? "Yathin AI limit reached. Sign in with Google (top right) for more." : "Yathin AI: " + e.message, "e") }
      check();
      const acts = [...raw.matchAll(TAG)];
      robot.answer = raw.replace(TAG, "").replace(/\s+/g, " ").trim() || "Okay!";
      await robot.say(robot.answer);
      for (const m of acts) {
        const a = m[1].toLowerCase(), d = (m[2] || "").toLowerCase(), n = parseFloat(m[3]);
        if (a === "move") await robot.move(d === "back" || d === "backward" ? "back" : "forward", isFinite(n) ? Math.min(n, 5) : 1);
        else if (a === "turn") await robot.turn(d === "right" ? "right" : "left", (isFinite(n) ? Math.min(n, 360) : 90) / TURN_DEG_PER_SEC);
        else if (a === "stop") await robot.stop();
        else if (a === "led") await robot.led(d === "off" ? "off" : (sim.led ? Object.keys(COLORS).find(k => COLORS[k] === sim.led) : "white"));
      }
    },
    async distance() { check(); let d = simDistance(); if (hw) { const r = await hwSend("D?"); const m = r && r.match(/^D\s+(-?\d+)/); if (m) d = +m[1] } log("📏 distance " + d + " cm"); return d },
    wait: async secs => { check(); secs = clampS(secs); log(`⏳ wait ${secs} s`); await wait(secs) },
    async alarm(hhmm, text) {
      check(); const t = timeOk(hhmm); if (!t) { log("⏰ “" + hhmm + "” isn't a time like 07:30", "e"); return }
      if (hw && hw.kind === "pi") { await hwSend(("ALARM " + t + " " + (text || "")).trim()); log("⏰ alarm set on the robot for " + t); return }
      const [h, m] = t.split(":").map(Number), d = new Date(); d.setHours(h, m, 0, 0); if (d <= new Date()) d.setDate(d.getDate() + 1);
      let a = []; try { a = JSON.parse(L.getItem("yv-alarms") || "[]") } catch (e) { }
      a.push({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 5), at: +d, text: text || "", kind: text ? "reminder" : "alarm" });
      L.setItem("yv-alarms", JSON.stringify(a));
      log(`⏰ alarm set for ${d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}${d.getDate() !== new Date().getDate() ? " tomorrow" : ""}. It rings in Yathin AI Voice (keep it open).`, "s");
    },
    async tick() { check(); if (++robot._ticks % 50 === 0) await sleepRaw(0) },
    _ticks: 0,
    hl(id) { if (running) try { ws.highlightBlock(id) } catch (e) { } }
  };

  /* ================= run / stop ================= */
  function jsCode() {
    J.STATEMENT_PREFIX = "robot.hl(%1);\n";
    J.INFINITE_LOOP_TRAP = "await robot.tick();\n";
    try { return J.workspaceToCode(ws) } finally { J.STATEMENT_PREFIX = null; J.INFINITE_LOOP_TRAP = null }
  }
  let runDone = null;
  let runReq = 0;
  async function runProgram() {
    const ticket = ++runReq;
    if (running) { stopProgram(); log("↻ Starting again from the top.") }   // Run while running: stop cleanly, then start over
    if (runDone) { await runDone; }   // the last run is still winding down after Stop
    if (ticket !== runReq || running) return;   // pressed Run again meanwhile: only the last press runs
    const code = jsCode();
    if (!code.trim()) { $("#run").disabled = false; toast("Add some blocks first!"); return }
    if (mode !== "sim" && !hw) { toast("Not connected to a robot, so this runs in the simulator. Press Connect first to run it on the robot.", 4000) }
    const AsyncFunction = Object.getPrototypeOf(async function () { }).constructor;
    let fn; try { fn = new AsyncFunction("robot", code) } catch (e) { $("#run").disabled = false; log("This program has a problem: " + e.message, "e"); return }
    running = true; stopped = false; stopWake = null; const my = ++runId; robot.answer = ""; robot._ticks = 0;
    tone(660, .08);
    log("▶ Running " + curName + (hw ? " on " + hw.label : " in the simulator"), "s");
    let fin; runDone = new Promise(r => fin = r);
    try { await fn(robot); if (my === runId) log("✅ Done!", "s") }
    catch (e) { if (e === STOP) log("■ Stopped.", "e"); else { log("Program error: " + e.message, "e"); console.error(e) } }
    finally { if (my === runId) { running = false; try { ws.highlightBlock(null) } catch (e) { } if (hw && !stopped) await hwSend("S") } runDone = null; fin() }
  }
  function stopProgram() {
    stopped = true; try { speechSynthesis.cancel() } catch (e) { }
    const w = stopWake; stopWake = null; if (w) w.forEach(f => f());
    if (hw) hw.send("S", 3000).catch(() => { });
    if (!running) log("■ Stop sent.");
    running = false; try { ws.highlightBlock(null) } catch (e) { }
  }
  $("#run").onclick = runProgram; $("#stop").onclick = stopProgram;
  addEventListener("keydown", e => {
    if (e.key === "Escape") stopProgram();
    else if (e.key === "F5" && !e.ctrlKey) { e.preventDefault(); runProgram() }
    else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") { e.preventDefault(); openSave() }
  });
  /* Test robot: light, beep and a small wiggle, without a program */
  async function testRobot() {
    if (running) stopProgram();
    if (!hw) { log("🧪 Test: not connected, so only the simulator wiggles. Pick Bluetooth or USB and press Connect first.", "e") }
    else log("🧪 Testing " + hw.label + ": light, beep, wiggle…", "s");
    stopped = false;
    sim.led = COLORS.red; tone(880, .15); await hwSend("LED 1 red"); await hwSend("BEEP 200");
    await Promise.all([simTurn("left", 0.2), hwSend("T L 30", 4000)]); await Promise.all([simTurn("right", 0.4), hwSend("T R 60", 4000)]); await Promise.all([simTurn("left", 0.2), hwSend("T L 30", 4000)]);
    sim.led = null; await hwSend("LED 0");
    if (hw) log(hw.kind === "quarky" ? "🧪 Done. Did Quarky's light turn red and did it wiggle? If not: switch Quarky ON (motors need its battery, USB alone can't turn the wheels), turn on “Show TX/RX bytes” and press Test again." : "🧪 Done. Did the robot's light blink and did it wiggle?", "s");
  }
  if ($("#testBtn")) $("#testBtn").onclick = testRobot;
  /* shared hooks for the stage and the AI helper: window.robotStudio.profile says which robot and parts are in use */
  const PROFILE_INFO = {
    sim: { id: "sim", name: "Simulator", board: "simulator", parts: ["wheels", "led", "buzzer", "speaker", "distance", "voice"] },
    quarky: { id: "quarky", name: "STEMpedia Quarky", board: "esp32", parts: ["wheels", "matrix7x5", "speaker", "touch", "ir"], matrix: { w: 7, h: 5 } },
    yathin: { id: "yathin", name: "Yathin Robot firmware (Arduino/ESP32/Pi)", board: "arduino", parts: ["wheels", "led", "buzzer", "distance"] }
  };
  window.robotStudio = window.robotStudio || {};
  Object.assign(window.robotStudio, { pyCode, name: () => curName, fileBase, profile: PROFILE_INFO.sim, workspace: ws, sim, robot, run: runProgram, stop: stopProgram, isRunning: () => running, connection: () => hw ? { kind: hw.kind, label: hw.label } : null });
  window.yrsSetProfile = id => { const p = PROFILE_INFO[id] || PROFILE_INFO.sim; window.robotStudio.profile = p; try { window.dispatchEvent(new CustomEvent("robotstudio:profile", { detail: p })) } catch (e) { } };
  window.yrsRun = runProgram; window.yrsStop = stopProgram; window.yrsSim = sim; window.yrsRunning = () => running;

  /* ================= save / open / new / download ================= */
  const projects = () => { try { return JSON.parse(L.getItem(PROJECTS) || "{}") } catch (e) { return {} } };
  function download(name, text, type) { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove() }, 1000) }
  function openSave() { $("#saveName").value = curName; $("#saveDlg").showModal(); $("#saveName").select() }
  $("#saveBtn").onclick = openSave;
  $("#saveCancel").onclick = () => $("#saveDlg").close();
  $("#saveOk").onclick = () => {
    curName = $("#saveName").value.trim() || "My robot";
    const data = { app: "yathin-robot-studio", v: 1, name: curName, saved: Date.now(), workspace: Blockly.serialization.workspaces.save(ws) };
    const p = projects(); p[curName] = data; L.setItem(PROJECTS, JSON.stringify(p)); L.setItem(AUTOSAVE, JSON.stringify({ name: curName, workspace: data.workspace }));
    if ($("#saveFile").checked) download(fileBase() + ".yrobot", JSON.stringify(data, null, 1), "application/json");
    $("#saveDlg").close(); refreshPy(); toast("Saved “" + curName + "”");
  };
  $("#saveName").onkeydown = e => { if (e.key === "Enter") { e.preventDefault(); $("#saveOk").click() } };
  function drawList() {
    const p = projects(), names = Object.keys(p).sort((a, b) => p[b].saved - p[a].saved);
    $("#plist").innerHTML = names.length ? names.map(n => `<div class="p"><span><b>${esc(n)}</b><br><small>${new Date(p[n].saved).toLocaleString()}</small></span><button class="db pri" data-o="${esc(n)}">Open</button><button class="db" data-d="${esc(n)}" aria-label="Delete">✕</button></div>`).join("") : '<p style="color:#777">No saved programs in this browser yet.</p>';
    $("#plist").querySelectorAll("[data-o]").forEach(b => b.onclick = () => { const d = projects()[b.dataset.o]; if (d) { stopProgram(); curName = d.name; loadState(d.workspace); refreshPy(); $("#openDlg").close(); toast("Opened “" + d.name + "”") } });
    $("#plist").querySelectorAll("[data-d]").forEach(b => b.onclick = () => { if (!confirm("Delete “" + b.dataset.d + "” from this browser?")) return; const q = projects(); delete q[b.dataset.d]; L.setItem(PROJECTS, JSON.stringify(q)); drawList() });
  }
  $("#openBtn").onclick = () => { drawList(); $("#openDlg").showModal() };
  $("#openClose").onclick = () => $("#openDlg").close();
  $("#fileBtn").onclick = () => $("#fileIn").click();
  $("#fileIn").onchange = async e => {
    const f = e.target.files[0]; e.target.value = ""; if (!f) return;
    try { const d = JSON.parse(await f.text()); if (!d.workspace) throw 0; stopProgram(); curName = d.name || f.name.replace(/\.(yrobot|json)$/i, ""); loadState(d.workspace); refreshPy(); $("#openDlg").close(); toast("Opened “" + curName + "”") }
    catch (x) { toast("That isn't a Robot Studio file.") }
  };
  $("#newBtn").onclick = () => { if (ws.getAllBlocks(false).length > 1 && !confirm("Start a new program? Save first if you want to keep this one.")) return; stopProgram(); curName = "My robot"; ws.clear(); simReset(); refreshPy(); toast("New program") };
  $("#pyBtn").onclick = () => { download(fileBase() + ".py", pyCode(), "text/x-python"); toast("Saved " + fileBase() + ".py. Run it next to yathin_robot.py.", 4000) };
  $("#pyCopy").onclick = async () => { try { await navigator.clipboard.writeText(pyCode()); toast("Copied") } catch (e) { toast("Select the code and copy it") } };

  /* ================= tabs, account, install ================= */
  document.querySelectorAll(".tabs button").forEach(b => b.onclick = () => {
    document.querySelectorAll(".tabs button").forEach(x => x.classList.toggle("on", x === b));
    document.querySelectorAll(".pane").forEach(p => p.classList.toggle("on", p.id === b.dataset.p));
    if (b.dataset.p === "pyP") refreshPy();
  });
  function acct() { const el = $("#acct"); if (!window.YAI) { el.textContent = ""; return } const u = YAI.user(); if (u) { el.textContent = u; el.title = "Signed in to Yathin AI"; return } el.innerHTML = '<div id="gb"></div>'; YAI.button($("#gb")) }
  function withYAI() { if (window.YAI) { YAI.onChange(acct); acct(); return } const s = document.createElement("script"); s.src = "https://yathinlooops.pages.dev/yathinai/yai-signin.js?v=1"; s.onload = () => { YAI.onChange(acct); acct() }; document.head.append(s) }   // opened from a Pi: load sign-in from the site
  withYAI();
  let deferred = null; addEventListener("beforeinstallprompt", e => { e.preventDefault(); deferred = e; $("#installBtn").style.display = "" });
  $("#installBtn").onclick = async () => { if (!deferred) return; deferred.prompt(); await deferred.userChoice; deferred = null; $("#installBtn").style.display = "none" };
  /* updates: the service worker always checks the network; when a newer version takes over, offer a Reload */
  const BUILD = "rs-2026-12-28-8"; window.yrsBuild = BUILD;
  function newVersionBar() {
    if ($("#yrsUpd")) return;
    const d = document.createElement("div"); d.id = "yrsUpd"; d.setAttribute("role", "status");
    d.style.cssText = "position:fixed;left:50%;top:12px;transform:translateX(-50%);z-index:50;background:var(--md-inverse-surface);color:var(--md-inverse-on-surface);border-radius:8px;padding:6px 6px 6px 16px;display:flex;gap:12px;align-items:center;box-shadow:var(--e3);font-size:14px";
    d.innerHTML = '<span>New version of Robot Studio</span><button style="border:0;background:none;color:#d0bcff;font-weight:500;height:36px;padding:0 12px;border-radius:999px;cursor:pointer">Reload</button>';
    d.querySelector("button").onclick = () => location.reload(); document.body.append(d);
  }
  if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1")) {
    navigator.serviceWorker.addEventListener("message", e => { const m = e.data || {}; if ((m.type === "yrs-updated" || m.type === "yrs-version") && m.version && m.version !== BUILD) newVersionBar() });
    navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).then(r => { r.update().catch(() => { }); setInterval(() => r.update().catch(() => { }), 30 * 60 * 1000) }).catch(() => { });
    // the page itself may be older than the site: compare with the live index.html
    fetch("index.html", { cache: "no-store" }).then(r => r.text()).then(t => { const m = t.match(/studio\.js\?v=([\w.-]+)/); const mine = [...document.scripts].map(x => x.src).find(x => /studio\.js\?v=/.test(x)); if (m && mine && !mine.endsWith("v=" + m[1])) newVersionBar() }).catch(() => { });
  }
  log("👋 Hi! Press ▶ Run to try the program in the simulator.");
})();
