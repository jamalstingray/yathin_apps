/* Robot Studio robots: the robot picker, one profile per robot (which parts it has and how it connects), auto-detect by
   device name / USB chip / CAPS? reply, and a custom robot builder for home-made robots (see builder.js).
   Only robots that really work are listed: each one says what it needs on the robot side.
   Robot Studio · made by Yathin Pedamallu · Part of Yathin Looops */
(function () {
  "use strict";
  const RS = window.robotStudio = window.robotStudio || {};
  const $ = s => document.querySelector(s), L = (function () { var s = null, m = {}; try { s = window.localStorage; s.getItem("x") } catch (e) { s = null }   /* storage blocked: keep values in memory so the page still works */
    return { getItem: function (k) { try { return s ? s.getItem(k) : (k in m ? m[k] : null) } catch (e) { return k in m ? m[k] : null } }, setItem: function (k, v) { m[k] = String(v); try { if (s) s.setItem(k, v) } catch (e) { } }, removeItem: function (k) { delete m[k]; try { if (s) s.removeItem(k) } catch (e) { } } } })();
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  /* every part a block can need */
  const PART_NAMES = {
    wheels: "🛞 2 wheels (motors)", led: "💡 LED light", matrix: "🟩 LED screen", buzzer: "🔔 buzzer (tones)", speaker: "🔊 speaker (tones + sounds)",
    voice: "🗣️ talks out loud", distance: "📏 distance sensor", line: "〰️ line / IR sensors", light: "🌞 light sensor", touch: "✋ touch sensor",
    tilt: "📐 tilt sensor", buttons: "🔘 buttons", servo: "🦾 servo motor", neopixel: "🌈 RGB LED strip", oled: "🖥️ OLED screen"
  };
  const ALL = Object.keys(PART_NAMES).filter(k => k !== "oled");   // the simulator has every part but an OLED (it shows "say" in its own bubble)
  /* the robots. status: "works" = tested protocol, "beta" = written to the robot's documented protocol, not yet tried on the real robot here */
  const PROFILES = {
    sim: { id: "sim", icon: "🖥️", name: "Simulator", sub: "Every part, right here in the browser", parts: ALL, matrix: { w: 7, h: 5 }, conn: ["sim"], status: "works",
      how: "No robot needed. The simulator has wheels, an LED, a 7×5 LED screen, a speaker, and every sensor (click the robot to touch it)." },
    quarky: { id: "quarky", icon: "🤖", name: "STEMpedia Quarky", sub: "7×5 RGB screen, speaker, 2 wheels, touch pads, IR sensors", parts: ["wheels", "matrix", "led", "speaker", "touch", "line", "buttons", "distance", "voice"], matrix: { w: 7, h: 5 }, conn: ["ble", "serial"], status: "works", names: [/quarky/i],
      how: "Works with Quarky's own firmware (the one PictoBlox puts on it). Turn Quarky ON (the wheels need its battery), pick 🔵 Bluetooth or 🔌 USB and press Connect. Distance needs the ultrasonic add-on. “say” scrolls on the screen and the computer speaks it." },
    microbit: { id: "microbit", icon: "🟦", name: "BBC micro:bit car (Maqueen / Cutebot)", sub: "5×5 screen, buttons, tilt, light, buzzer, line + distance on the car", parts: ["wheels", "matrix", "led", "buzzer", "buttons", "tilt", "light", "line", "distance", "voice"], matrix: { w: 5, h: 5 }, conn: ["serial"], status: "beta", names: [/micro:?bit/i], usb: [0x0d28],
      how: "Put the Robot Studio micro:bit program on it once (⬇ below, then drag the .py into python.microbit.org and Send to micro:bit). Connect with 🔌 USB. Works on a micro:bit alone, a DFRobot Maqueen or an ElecFreaks Cutebot (pick the car at the top of the program).", firmware: "microbit" },
    yathin_uno: { id: "yathin_uno", icon: "🔵", name: "Arduino Uno / Nano robot", sub: "Motor driver, LED, buzzer, HC-SR04 distance", parts: ["wheels", "led", "buzzer", "distance", "voice"], conn: ["serial", "ble"], status: "works", usb: [0x2341, 0x2a03, 0x1a86, 0x0403],
      how: "Upload robot_firmware.ino (Arduino IDE) once, then connect with 🔌 USB. Add an HC-05/HM-10 module for Bluetooth. Different parts or pins? Use 🛠️ Build my own robot.", firmware: "ino" },
    yathin_esp32: { id: "yathin_esp32", icon: "📶", name: "ESP32 robot", sub: "Motor driver, LED, buzzer, distance; USB, Bluetooth or Wi-Fi", parts: ["wheels", "led", "buzzer", "distance", "voice"], conn: ["serial", "ble", "wifi"], status: "works", usb: [0x303a, 0x10c4],
      how: "Upload robot_firmware.ino (or esp32_yathin.ino) once with the Arduino IDE, then connect with 🔌 USB, 🔵 Bluetooth or 📶 Wi-Fi.", firmware: "ino" },
    pico: { id: "pico", icon: "🍓", name: "Raspberry Pi Pico robot (MicroPython)", sub: "Motor driver, LED, buzzer, distance over USB", parts: ["wheels", "led", "buzzer", "distance", "voice"], conn: ["serial"], status: "beta", usb: [0x2e8a],
      how: "Make its main.py with 🛠️ Build my own robot (pick Raspberry Pi Pico), save it on the Pico with Thonny, then connect with 🔌 USB.", firmware: "builder" },
    pi: { id: "pi", icon: "🥧", name: "Raspberry Pi robot", sub: "yathin_robot.py: motors, LED, buzzer, distance, talks, asks Yathin AI", parts: ["wheels", "led", "buzzer", "distance", "voice"], conn: ["wifi"], status: "works",
      how: "Run python yathin_robot.py --serve on the Pi, then pick 📶 Wi-Fi and type its address (or download the Python code and run it on the Pi)." },
    custom: { id: "custom", icon: "🛠️", name: "My own robot", sub: "Pick your board, parts and pins", parts: [], conn: ["serial", "ble", "wifi"], status: "works", custom: true,
      how: "Built with 🛠️ Build my own robot: download its starter firmware, upload it, and Robot Studio greys out blocks for parts it doesn't have." }
  };
  RS.PART_NAMES = PART_NAMES; RS.ALL_PARTS = ALL; RS.PROFILES = PROFILES;

  function customProfile() {
    let c = null; try { c = JSON.parse(L.getItem("yrs-custom") || "null") } catch (e) { }
    const p = Object.assign({}, PROFILES.custom);
    if (c) { p.name = c.name || "My own robot"; p.parts = c.parts || []; p.board = c.board; p.matrix = c.matrix; p.builder = c; p.sub = (c.boardName || c.board || "") + " · " + (c.parts || []).length + " parts" }
    return p;
  }
  function get(id) { return id === "custom" ? customProfile() : PROFILES[id] || PROFILES.sim }
  RS.getProfile = get;
  /* the current robot: blocks for parts it doesn't have turn grey (they still run in the simulator) */
  function apply(id, why) {
    const p = get(id); RS.profile = p; L.setItem("yrs-robot", p.id);
    const chip = $("#robotChip"); if (chip) { chip.querySelector(".t").textContent = p.name; chip.querySelector(".i").textContent = p.icon; chip.title = "Robot: " + p.name + " (" + p.parts.length + " parts). Click to change." }
    try { window.dispatchEvent(new CustomEvent("robotstudio:profile", { detail: p })) } catch (e) { }
    if (RS.refreshToolbox) RS.refreshToolbox();
    if (why && RS.log) RS.log("🤖 Robot: " + p.name + (why === "auto" ? " (found automatically)" : ""), "s");
  }
  RS.setProfile = apply;
  window.yrsSetProfile = id => { if (RS.profile && RS.profile.id === id) return; apply(id, "auto") };   // called by the connection code when it recognises a robot
  /* auto-detect from a Bluetooth name or a USB chip */
  RS.detectProfile = function (info) {
    const name = info && info.name || "", v = info && info.usbVendorId;
    for (const p of Object.values(PROFILES)) if (p.names && p.names.some(r => r.test(name))) return p.id;
    if (v === 0x0d28) return "microbit"; if (v === 0x2e8a) return "pico";
    return null;
  };
  /* a robot running Robot Studio firmware can say which parts it has: "CAPS wheels,led,buzzer" */
  RS.capsProfile = function (caps) {
    const parts = String(caps).replace(/^CAPS\s*/i, "").split(/[,\s]+/).map(s => s.trim().toLowerCase()).filter(s => PART_NAMES[s]);
    if (!parts.length) return;
    if (!parts.includes("voice")) parts.push("voice");   // "say" and "ask" also work through the computer's speaker
    const cur = RS.profile || get("sim");
    if (cur.id === "sim" || cur.id === "custom") { const c = Object.assign({ name: "My own robot" }, cur.builder || {}, { parts }); L.setItem("yrs-custom", JSON.stringify(c)); apply("custom", "auto") }
  };

  /* ---------- the picker ---------- */
  function picker() {
    let d = $("#robotDlg");
    if (!d) {
      d = document.createElement("dialog"); d.id = "robotDlg"; d.style.maxWidth = "min(720px,94vw)";
      document.body.append(d);
    }
    const cur = (RS.profile || get("sim")).id;
    const card = p => `<button class="rcard rp${p.id === cur ? " on" : ""}" data-id="${p.id}"><span class="ri">${p.icon}</span><span class="rt"><b>${esc(p.name)}</b>${p.status === "beta" ? ' <span class="beta" title="Written to the robot\'s documented protocol; not yet tried on a real robot by us">beta</span>' : ""}<br><small>${esc(p.sub)}</small></span></button>`;
    d.innerHTML = `<h3>🤖 Which robot?</h3>
      <p style="margin:-8px 0 12px;color:var(--md-on-surface-variant);font-size:14px">Blocks for parts your robot doesn't have turn grey. Everything still runs in the simulator.</p>
      <div class="rgrid">${["sim", "quarky", "microbit", "yathin_uno", "yathin_esp32", "pico", "pi"].map(id => card(PROFILES[id])).join("")}${card(customProfile())}</div>
      <div id="rhow" class="rhow"></div>
      <div class="row"><button class="db" id="rBuild">🛠️ Build my own robot</button><span style="flex:1"></span><button class="db" id="rClose">Close</button><button class="db pri" id="rUse">Use this robot</button></div>`;
    let sel = cur;
    const show = id => {
      sel = id; d.querySelectorAll(".rcard").forEach(c => c.classList.toggle("on", c.dataset.id === id));
      const p = get(id);
      const conn = { sim: "🖥️ Simulator", ble: "🔵 Bluetooth", serial: "🔌 USB", wifi: "📶 Wi-Fi" };
      $("#rhow").innerHTML = `<b>${esc(p.name)}</b> · ${p.conn.map(c => conn[c]).join(" · ")}<br>${esc(p.how)}<div class="rparts">${(p.parts.length ? p.parts : []).map(x => `<span>${esc(PART_NAMES[x] || x)}</span>`).join("") || "<i>No parts yet: press 🛠️ Build my own robot.</i>"}</div>${p.firmware ? `<div style="margin-top:8px"><button class="sb rp" id="rFw">⬇ ${p.firmware === "microbit" ? "Robot Studio micro:bit program (.py)" : p.firmware === "builder" ? "Make the firmware" : "robot_firmware.ino"}</button></div>` : ""}`;
      const fw = $("#rFw"); if (fw) fw.onclick = () => { if (p.firmware === "microbit" && RS.firmware) RS.firmware.microbit(); else if (p.firmware === "builder" && RS.openBuilder) { d.close(); RS.openBuilder(p.id === "pico" ? { board: "pico" } : null) } else { const a = document.createElement("a"); a.href = "https://yathinlooops.pages.dev/yathinai/robot/robot_firmware.ino"; a.download = "robot_firmware.ino"; a.click() } };
    };
    d.querySelectorAll(".rcard").forEach(c => { c.onclick = () => show(c.dataset.id); c.ondblclick = () => { show(c.dataset.id); $("#rUse").click() } });
    $("#rClose").onclick = () => d.close();
    $("#rUse").onclick = () => { if (sel === "custom" && !customProfile().parts.length) { d.close(); if (RS.openBuilder) RS.openBuilder(); return } apply(sel, "pick"); d.close(); const p = get(sel); const m = $("#mode"); if (m && !p.conn.includes(m.value) && p.conn[0] && m.value !== "sim") { /* keep the user's connection choice unless it can't work */ } };
    $("#rBuild").onclick = () => { d.close(); if (RS.openBuilder) RS.openBuilder() };
    show(cur);
    if (!d.open) d.showModal();
  }
  RS.openPicker = picker;
  /* the chip in the top bar */
  function addChip() {
    if ($("#robotChip")) return;
    const bar = document.querySelector("header .tools"); if (!bar) return;
    const b = document.createElement("button"); b.id = "robotChip"; b.className = "b tonal rp"; b.type = "button";
    b.innerHTML = '<span class="i" aria-hidden="true">🖥️</span><span class="t">Simulator</span><span aria-hidden="true" style="font-size:10px">▼</span>';
    b.onclick = picker; bar.insertBefore(b, bar.firstChild);
  }
  const css = document.createElement("style");
  css.textContent = `.rgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:8px;max-height:46vh;overflow:auto}
  .rcard{display:flex;gap:10px;align-items:flex-start;text-align:left;border:1px solid var(--md-outline-variant);background:var(--md-surface);color:var(--md-on-surface);border-radius:16px;padding:10px 12px;cursor:pointer;font:400 14px/1.35 var(--font)}
  .rcard small{color:var(--md-on-surface-variant);font-size:12px}.rcard .ri{font-size:24px;line-height:1}.rcard.on{border:2px solid var(--md-primary);background:var(--md-secondary-container);padding:9px 11px}
  .beta{font-size:10px;background:var(--md-tertiary-container);color:var(--md-on-tertiary-container);border-radius:6px;padding:1px 6px;vertical-align:middle}
  .rhow{margin-top:12px;background:var(--md-surface);border-radius:16px;padding:12px 14px;font-size:13.5px;line-height:1.5}
  .rparts{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}.rparts span{background:var(--md-sch);border-radius:8px;padding:2px 8px;font-size:12.5px}
  #robotChip .t{max-width:170px;overflow:hidden;text-overflow:ellipsis}
  @media (max-width:760px){#robotChip .t{max-width:90px}}`;
  document.head.append(css);
  // Site from Scratch loads this file too (window.robotStudio.embedded) for the robot list and auto-detect only: no chip, no picker, no saved choice
  if (!RS.embedded) {
    addChip();
    apply(L.getItem("yrs-robot") || "sim");
    // first visit: offer the picker once
    if (!L.getItem("yrs-robot-asked")) { L.setItem("yrs-robot-asked", "1"); setTimeout(() => { if (!document.querySelector("dialog[open]")) picker() }, 900) }
  }
})();
