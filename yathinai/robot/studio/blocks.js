/* Robot Studio blocks: every block once, with its code in each language and the robot parts it needs.
   Loaded before studio.js. Defines the blocks, the runtime JavaScript + Python (yathin_robot.py) generators, the code for
   Arduino C++ / MicroPython (applied by codegen.js), a 7×5 LED grid field, and the toolbox for the chosen robot
   (blocks for parts the robot lacks are grey). Other files add blocks with robotStudio.registerBlocks().
   Robot Studio · made by Yathin Pedamallu · Part of Yathin Looops */
(function () {
  "use strict";
  const RS = window.robotStudio = window.robotStudio || {};
  const P_ = window.YRS_PARTS;
  const J = javascript.javascriptGenerator, JO = javascript.Order, P = python.pythonGenerator, PO = python.Order;
  const q = s => JSON.stringify(String(s));
  const pq = s => "'" + String(s).replace(/\\/g, "\\\\").replace(/'/g, "\\'") + "'";

  /* ---------- a 7×5 LED grid you click to draw ---------- */
  const GW = 7, GH = 5, CELL = 9, GAP = 2;
  class FieldLedGrid extends Blockly.Field {
    constructor(value, validator, config) { super(value || "0".repeat(GW * GH), validator, config); this.SERIALIZABLE = true; this.CURSOR = "pointer" }
    static fromJson(o) { return new FieldLedGrid(o.value) }
    doClassValidation_(v) { v = String(v || ""); return /^[01]{35}$/.test(v) ? v : null }
    initView() {
      this.size_ = new Blockly.utils.Size(GW * (CELL + GAP) + GAP, GH * (CELL + GAP) + GAP);
      this.bg_ = Blockly.utils.dom.createSvgElement("rect", { rx: 4, ry: 4, width: this.size_.width, height: this.size_.height, style: "fill:#1f1b24;stroke:none" }, this.fieldGroup_);
      this.cells_ = [];
      for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) this.cells_.push(Blockly.utils.dom.createSvgElement("rect", { x: GAP + x * (CELL + GAP), y: GAP + y * (CELL + GAP), width: CELL, height: CELL, rx: 2, ry: 2 }, this.fieldGroup_));
      this.render_();
    }
    render_() { const v = this.getValue() || ""; if (this.cells_) this.cells_.forEach((c, i) => { c.style.fill = v[i] === "1" ? "#ff4d6d" : "#4a4458"; c.style.stroke = "none" }) }
    updateSize_() { }
    showEditor_(e) {
      if (!e || !this.cells_) return;
      const r = this.bg_.getBoundingClientRect(), sx = r.width / this.size_.width, sy = r.height / this.size_.height;
      const x = Math.floor(((e.clientX - r.left) / sx - GAP / 2) / (CELL + GAP)), y = Math.floor(((e.clientY - r.top) / sy - GAP / 2) / (CELL + GAP));
      if (x < 0 || y < 0 || x >= GW || y >= GH) return;
      const v = (this.getValue() || "0".repeat(35)).split(""), i = y * GW + x; v[i] = v[i] === "1" ? "0" : "1"; this.setValue(v.join(""));
    }
    getText_() { return "LED picture" }
  }
  Blockly.fieldRegistry.register("field_ledgrid", FieldLedGrid);
  const iconGrid = name => (P_.ICONS[name] || P_.ICONS.happy).join("");

  /* ---------- block specs ---------- */
  const C = { move: "#7c3aed", look: "#db2777", screen: "#e11d48", sound: "#c026d3", sense: "#0891b2", time: "#d97706", ai: "#9333ea", control: "#ea8c00" };
  const SPECS = [];   // { json, needs, js(b,G,O), py(b,G,O), cpp, mpy, cppUses, mpyUses }
  const dd = (name, opts) => ({ type: "field_dropdown", name, options: opts });
  const num = (name) => ({ type: "input_value", name, check: "Number" });
  const val = (name, check) => ({ type: "input_value", name, check });
  const stmt = (type, message0, args0, colour, tooltip, extra) => Object.assign({ type, message0, args0: args0 || [], inputsInline: true, previousStatement: null, nextStatement: null, colour, tooltip }, extra || {});
  const rep = (type, message0, args0, colour, tooltip, output) => ({ type, message0, args0: args0 || [], inputsInline: true, output: output || "Number", colour, tooltip });
  const DIR4 = [["forward ⬆️", "forward"], ["back ⬇️", "back"], ["left ↩️", "left"], ["right ↪️", "right"]], LR = [["left ↩️", "left"], ["right ↪️", "right"]], FB = [["forward ⬆️", "forward"], ["back ⬇️", "back"]];
  const v = (G, b, n, O, d) => G.valueToCode(b, n, O) || String(d);
  function spec(s) { SPECS.push(s); return s }

  /* ===== Move ===== */
  spec({ json: stmt("rs_move_speed", "move %1 at %2 %% speed for %3 seconds", [dd("DIR", FB), num("SPEED"), num("SECS")], C.move, "Drive at a speed (0-100%), then stop."), needs: ["wheels"],
    js: (b, G, O) => `await robot.moveSpeed(${q(b.getFieldValue("DIR"))}, ${v(G, b, "SPEED", O.NONE, 60)}, ${v(G, b, "SECS", O.NONE, 1)});\n`,
    py: (b, G, O) => `move_speed(${pq(b.getFieldValue("DIR"))}, ${v(G, b, "SPEED", O.NONE, 60)}, ${v(G, b, "SECS", O.NONE, 1)})\n`,
    cpp: (b, G, O) => `robotSetSpeed(${v(G, b, "SPEED", O.NONE, 60)}); robotMove(${b.getFieldValue("DIR") === "back" ? -1 : 1}, ${v(G, b, "SECS", O.NONE, 1)});\n`,
    mpy: (b, G, O) => `robot.set_speed(${v(G, b, "SPEED", O.NONE, 60)}); robot.move(${q(b.getFieldValue("DIR"))}, ${v(G, b, "SECS", O.NONE, 1)})\n` });
  spec({ json: stmt("rs_go", "go %1 at %2 %% speed", [dd("DIR", DIR4), num("SPEED")], C.move, "Start driving and keep going until a stop block (or another move)."), needs: ["wheels"],
    js: (b, G, O) => `await robot.go(${q(b.getFieldValue("DIR"))}, ${v(G, b, "SPEED", O.NONE, 60)});\n`,
    py: (b, G, O) => `go(${pq(b.getFieldValue("DIR"))}, ${v(G, b, "SPEED", O.NONE, 60)})\n`,
    cpp: (b, G, O) => { const d = b.getFieldValue("DIR"); return `robotSetSpeed(${v(G, b, "SPEED", O.NONE, 60)}); motors(${{ forward: "1, 1", back: "-1, -1", left: "-1, 1", right: "1, -1" }[d]});\n` },
    mpy: (b, G, O) => `robot.go(${q(b.getFieldValue("DIR"))}, ${v(G, b, "SPEED", O.NONE, 60)})\n` });
  spec({ json: stmt("rs_turn_deg", "turn %1 %2 degrees", [dd("DIR", LR), num("DEG")], C.move, "Spin in place by about this many degrees (tune the robot's turn time to make it exact)."), needs: ["wheels"],
    js: (b, G, O) => `await robot.turnDeg(${q(b.getFieldValue("DIR"))}, ${v(G, b, "DEG", O.NONE, 90)});\n`,
    py: (b, G, O) => `turn(${pq(b.getFieldValue("DIR"))}, ${v(G, b, "DEG", O.NONE, 90)})\n`,
    cpp: (b, G, O) => `robotTurn(${b.getFieldValue("DIR") === "left" ? -1 : 1}, (${v(G, b, "DEG", O.NONE, 90)}) / 90.0 * MS_PER_90 / 1000.0);\n`,
    mpy: (b, G, O) => `robot.turn(${q(b.getFieldValue("DIR"))}, (${v(G, b, "DEG", O.NONE, 90)}) / 90 * SECONDS_PER_90)\n` });
  spec({ json: stmt("rs_spin", "spin %1 for %2 seconds", [dd("DIR", LR), num("SECS")], C.move, "Spin around fast in place."), needs: ["wheels"],
    js: (b, G, O) => `await robot.spin(${q(b.getFieldValue("DIR"))}, ${v(G, b, "SECS", O.NONE, 1)});\n`,
    py: (b, G, O) => `spin(${pq(b.getFieldValue("DIR"))}, ${v(G, b, "SECS", O.NONE, 1)})\n`,
    cpp: (b, G, O) => `robotSetSpeed(100); robotTurn(${b.getFieldValue("DIR") === "left" ? -1 : 1}, ${v(G, b, "SECS", O.NONE, 1)});\n`,
    mpy: (b, G, O) => `robot.set_speed(100); robot.turn(${q(b.getFieldValue("DIR"))}, ${v(G, b, "SECS", O.NONE, 1)})\n` });
  spec({ json: stmt("rs_arc", "curve %1 for %2 seconds", [dd("DIR", LR), num("SECS")], C.move, "Drive forward in a curve (one wheel faster than the other)."), needs: ["wheels"],
    js: (b, G, O) => `await robot.arc(${q(b.getFieldValue("DIR"))}, ${v(G, b, "SECS", O.NONE, 1)});\n`,
    py: (b, G, O) => `arc(${pq(b.getFieldValue("DIR"))}, ${v(G, b, "SECS", O.NONE, 1)})\n`,
    cpp: (b, G, O) => `robotWheels(${b.getFieldValue("DIR") === "left" ? "30, 100" : "100, 30"}); robotWait(${v(G, b, "SECS", O.NONE, 1)}); robotStop();\n`,
    mpy: (b, G, O) => `robot.wheels(${b.getFieldValue("DIR") === "left" ? "30, 100" : "100, 30"}); robot.wait(${v(G, b, "SECS", O.NONE, 1)}); robot.stop()\n` });
  spec({ json: stmt("rs_wheels", "set wheels left %1 %% right %2 %%", [num("L"), num("R")], C.move, "Each wheel's speed from -100 (backward) to 100 (forward). Keeps going until stop."), needs: ["wheels"],
    js: (b, G, O) => `await robot.wheels(${v(G, b, "L", O.NONE, 50)}, ${v(G, b, "R", O.NONE, 50)});\n`,
    py: (b, G, O) => `wheels(${v(G, b, "L", O.NONE, 50)}, ${v(G, b, "R", O.NONE, 50)})\n`,
    cpp: (b, G, O) => `robotWheels(${v(G, b, "L", O.NONE, 50)}, ${v(G, b, "R", O.NONE, 50)});\n`,
    mpy: (b, G, O) => `robot.wheels(${v(G, b, "L", O.NONE, 50)}, ${v(G, b, "R", O.NONE, 50)})\n` });
  spec({ json: stmt("rs_speed", "set speed to %1 %%", [num("SPEED")], C.move, "How fast the next moves go (0-100%)."), needs: ["wheels"],
    js: (b, G, O) => `await robot.setSpeed(${v(G, b, "SPEED", O.NONE, 60)});\n`, py: (b, G, O) => `set_speed(${v(G, b, "SPEED", O.NONE, 60)})\n`,
    cpp: (b, G, O) => `robotSetSpeed(${v(G, b, "SPEED", O.NONE, 60)});\n`, mpy: (b, G, O) => `robot.set_speed(${v(G, b, "SPEED", O.NONE, 60)})\n` });
  spec({ json: stmt("rs_wiggle", "wiggle %1 times", [num("N")], C.move, "Shake left and right, like a happy pet."), needs: ["wheels"],
    js: (b, G, O) => `await robot.wiggle(${v(G, b, "N", O.NONE, 3)});\n`, py: (b, G, O) => `wiggle(${v(G, b, "N", O.NONE, 3)})\n`,
    cpp: (b, G, O) => `for (int w = 0; w < ${v(G, b, "N", O.NONE, 3)}; w++) { robotTurn(-1, 0.12); robotTurn(1, 0.12); }\n`, mpy: (b, G, O) => `for _ in range(int(${v(G, b, "N", O.NONE, 3)})):\n    robot.turn("left", 0.12); robot.turn("right", 0.12)\n` });
  spec({ json: stmt("rs_goto", "go to x %1 y %2 (cm)", [num("X"), num("Y")], C.move, "Turn toward a spot and drive there. The room is 300 × 210 cm; the robot starts at x 150, y 150."), needs: ["wheels"],
    js: (b, G, O) => `await robot.goTo(${v(G, b, "X", O.NONE, 150)}, ${v(G, b, "Y", O.NONE, 100)});\n`, py: (b, G, O) => `go_to(${v(G, b, "X", O.NONE, 150)}, ${v(G, b, "Y", O.NONE, 100)})\n`,
    cpp: (b, G, O) => `// go to x ${v(G, b, "X", O.NONE, 150)}, y ${v(G, b, "Y", O.NONE, 100)}: needs position tracking (simulator only)\n`, mpy: (b, G, O) => `# go to x ${v(G, b, "X", O.NONE, 150)}, y ${v(G, b, "Y", O.NONE, 100)}: needs position tracking (simulator only)\n` });
  spec({ json: rep("rs_pos", "robot %1", [dd("WHAT", [["x (cm)", "x"], ["y (cm)", "y"], ["heading (°)", "heading"]])], C.move, "Where the robot is in the simulator room."), needs: ["wheels"],
    js: (b, G, O) => [`robot.pos(${q(b.getFieldValue("WHAT"))})`, O.FUNCTION_CALL], py: (b, G, O) => [`position(${pq(b.getFieldValue("WHAT"))})`, PO.FUNCTION_CALL], cpp: (b, G, O) => ["0", O.ATOMIC], mpy: (b, G, O) => ["0", PO.ATOMIC] });

  /* ===== Lights ===== */
  spec({ json: stmt("rs_led_brightness", "set LED brightness to %1 %%", [num("N")], C.look, "Dim or brighten the LED (0-100%)."), needs: ["led"],
    js: (b, G, O) => `await robot.ledBrightness(${v(G, b, "N", O.NONE, 50)});\n`, py: (b, G, O) => `led_brightness(${v(G, b, "N", O.NONE, 50)})\n`,
    cpp: (b, G, O) => `analogWrite(PIN_LED, constrain((int)(${v(G, b, "N", O.NONE, 50)}) * 255 / 100, 0, 255));\n`, mpy: (b, G, O) => `robot.led_brightness(${v(G, b, "N", O.NONE, 50)})\n` });
  spec({ json: stmt("rs_blink", "blink LED %1 %2 times", [dd("COLOR", P_.COLOR_NAMES.filter(c => c[1] !== "off")), num("N")], C.look, "Flash the LED on and off."), needs: ["led"],
    js: (b, G, O) => `await robot.blink(${q(b.getFieldValue("COLOR"))}, ${v(G, b, "N", O.NONE, 3)});\n`, py: (b, G, O) => `blink(${v(G, b, "N", O.NONE, 3)})\n`,
    cpp: (b, G, O) => `for (int k = 0; k < ${v(G, b, "N", O.NONE, 3)}; k++) { robotLed(true); delay(200); robotLed(false); delay(200); }\n`, mpy: (b, G, O) => `robot.blink(${v(G, b, "N", O.NONE, 3)})\n` });
  spec({ json: stmt("rs_rainbow", "rainbow lights for %1 seconds", [num("SECS")], C.look, "Cycle through all the colors."), needs: ["led"],
    js: (b, G, O) => `await robot.rainbow(${v(G, b, "SECS", O.NONE, 2)});\n`, py: (b, G, O) => `rainbow(${v(G, b, "SECS", O.NONE, 2)})\n`,
    cpp: (b, G, O) => `for (int k = 0; k < (int)(${v(G, b, "SECS", O.NONE, 2)} * 4); k++) { robotLed(k % 2); delay(250); }\n`, mpy: (b, G, O) => `robot.blink(int(${v(G, b, "SECS", O.NONE, 2)} * 2))\n` });

  /* ===== Screen (LED matrix) ===== */
  const used = { icons: new Set() };
  spec({ json: stmt("rs_icon", "show picture %1 in %2", [dd("ICON", P_.ICON_NAMES), dd("COLOR", P_.COLOR_NAMES.filter(c => c[1] !== "off"))], C.screen, "Show a face or picture on the LED screen."), needs: ["matrix"],
    js: (b, G, O) => `await robot.icon(${q(b.getFieldValue("ICON"))}, ${q(b.getFieldValue("COLOR"))});\n`, py: (b, G, O) => `show_icon(${pq(b.getFieldValue("ICON"))}, ${pq(b.getFieldValue("COLOR"))})\n`,
    cpp: (b, G, O) => `screenShow("${iconGrid(b.getFieldValue("ICON"))}", ${colorHex(b.getFieldValue("COLOR"))});\n`, mpy: (b, G, O) => `robot.show(${pq(iconGrid(b.getFieldValue("ICON")))}, ${colorTuple(b.getFieldValue("COLOR"))})\n`, uses: "screen" });
  spec({ json: stmt("rs_draw", "draw %1 in %2", [{ type: "field_ledgrid", name: "GRID", value: iconGrid("heart") }, dd("COLOR", P_.COLOR_NAMES.filter(c => c[1] !== "off"))], C.screen, "Click the dots to draw your own picture.", { inputsInline: true }), needs: ["matrix"],
    js: (b, G, O) => `await robot.grid(${q(b.getFieldValue("GRID"))}, ${q(b.getFieldValue("COLOR"))});\n`, py: (b, G, O) => `show_grid(${pq(b.getFieldValue("GRID"))}, ${pq(b.getFieldValue("COLOR"))})\n`,
    cpp: (b, G, O) => `screenShow("${b.getFieldValue("GRID")}", ${colorHex(b.getFieldValue("COLOR"))});\n`, mpy: (b, G, O) => `robot.show(${pq(b.getFieldValue("GRID"))}, ${colorTuple(b.getFieldValue("COLOR"))})\n`, uses: "screen" });
  spec({ json: stmt("rs_pixel", "turn %1 light x %2 y %3 in %4", [dd("ON", [["on", "on"], ["off", "off"]]), num("X"), num("Y"), dd("COLOR", P_.COLOR_NAMES.filter(c => c[1] !== "off"))], C.screen, "One dot on the screen. x is 1-7 (left to right), y is 1-5 (top to bottom)."), needs: ["matrix"],
    js: (b, G, O) => `await robot.pixel(${v(G, b, "X", O.NONE, 1)}, ${v(G, b, "Y", O.NONE, 1)}, ${b.getFieldValue("ON") === "on"}, ${q(b.getFieldValue("COLOR"))});\n`,
    py: (b, G, O) => `set_pixel(${v(G, b, "X", O.NONE, 1)}, ${v(G, b, "Y", O.NONE, 1)}, ${b.getFieldValue("ON") === "on" ? "True" : "False"})\n`,
    cpp: (b, G, O) => `screenPixel(${v(G, b, "X", O.NONE, 1)}, ${v(G, b, "Y", O.NONE, 1)}, ${b.getFieldValue("ON") === "on" ? colorHex(b.getFieldValue("COLOR")) : "0"});\n`,
    mpy: (b, G, O) => `robot.pixel(${v(G, b, "X", O.NONE, 1)}, ${v(G, b, "Y", O.NONE, 1)}, ${b.getFieldValue("ON") === "on" ? colorTuple(b.getFieldValue("COLOR")) : "(0, 0, 0)"})\n`, uses: "screen" });
  spec({ json: stmt("rs_scroll", "scroll %1 in %2", [val("TEXT"), dd("COLOR", P_.COLOR_NAMES.filter(c => c[1] !== "off"))], C.screen, "Scroll words across the screen."), needs: ["matrix"],
    js: (b, G, O) => `await robot.scroll(${G.valueToCode(b, "TEXT", O.NONE) || '""'}, ${q(b.getFieldValue("COLOR"))});\n`, py: (b, G, O) => `scroll(${G.valueToCode(b, "TEXT", O.NONE) || "''"})\n`,
    cpp: (b, G, O) => `Serial.println(String(${G.valueToCode(b, "TEXT", O.NONE) || '""'}));  // scrolling text: the screen shows it on Quarky / micro:bit\n`, mpy: (b, G, O) => `robot.scroll(str(${G.valueToCode(b, "TEXT", O.NONE) || "''"}))\n` });
  spec({ json: stmt("rs_anim", "play animation %1 %2 times", [dd("ANIM", P_.ANIM_NAMES), num("N")], C.screen, "Animated faces: blink, look around, heartbeat…"), needs: ["matrix"],
    js: (b, G, O) => `await robot.animate(${q(b.getFieldValue("ANIM"))}, ${v(G, b, "N", O.NONE, 1)});\n`, py: (b, G, O) => `animate(${pq(b.getFieldValue("ANIM"))}, ${v(G, b, "N", O.NONE, 1)})\n`,
    cpp: (b, G, O) => { const a = P_.ANIMS[b.getFieldValue("ANIM")] || P_.ANIMS.blink, s = Array.isArray(a.secs) ? a.secs : a.frames.map(() => a.secs); return `for (int k = 0; k < ${v(G, b, "N", O.NONE, 1)}; k++) {\n${a.frames.map((f, i) => `  screenShow("${iconGrid(f)}", 0xff2040); delay(${Math.round(s[i] * 1000)});\n`).join("")}}\n` },
    mpy: (b, G, O) => { const a = P_.ANIMS[b.getFieldValue("ANIM")] || P_.ANIMS.blink, s = Array.isArray(a.secs) ? a.secs : a.frames.map(() => a.secs); return `for _ in range(int(${v(G, b, "N", O.NONE, 1)})):\n${a.frames.map((f, i) => `    robot.show(${pq(iconGrid(f))}, (255, 32, 64)); time.sleep(${s[i]})\n`).join("")}` }, uses: "screen" });
  spec({ json: stmt("rs_frames", "animate %1 %2 every %3 seconds, %4 times", [{ type: "field_ledgrid", name: "A", value: iconGrid("heart") }, { type: "field_ledgrid", name: "B", value: iconGrid("small_heart") }, num("SECS"), num("N")], C.screen, "Your own two-frame animation."), needs: ["matrix"],
    js: (b, G, O) => `for (let k = 0; k < ${v(G, b, "N", O.NONE, 3)}; k++) { await robot.grid(${q(b.getFieldValue("A"))}, "red"); await robot.wait(${v(G, b, "SECS", O.NONE, 0.3)}); await robot.grid(${q(b.getFieldValue("B"))}, "red"); await robot.wait(${v(G, b, "SECS", O.NONE, 0.3)}); }\n`,
    py: (b, G, O) => `for _ in range(int(${v(G, b, "N", O.NONE, 3)})):\n    show_grid(${pq(b.getFieldValue("A"))}); wait(${v(G, b, "SECS", O.NONE, 0.3)}); show_grid(${pq(b.getFieldValue("B"))}); wait(${v(G, b, "SECS", O.NONE, 0.3)})\n`,
    cpp: (b, G, O) => `for (int k = 0; k < ${v(G, b, "N", O.NONE, 3)}; k++) { screenShow("${b.getFieldValue("A")}", 0xff2040); robotWait(${v(G, b, "SECS", O.NONE, 0.3)}); screenShow("${b.getFieldValue("B")}", 0xff2040); robotWait(${v(G, b, "SECS", O.NONE, 0.3)}); }\n`,
    mpy: (b, G, O) => `for _ in range(int(${v(G, b, "N", O.NONE, 3)})):\n    robot.show(${pq(b.getFieldValue("A"))}, (255, 32, 64)); time.sleep(${v(G, b, "SECS", O.NONE, 0.3)}); robot.show(${pq(b.getFieldValue("B"))}, (255, 32, 64)); time.sleep(${v(G, b, "SECS", O.NONE, 0.3)})\n`, uses: "screen" });
  spec({ json: stmt("rs_clear", "clear screen", [], C.screen, "Turn every dot off."), needs: ["matrix"],
    js: () => "await robot.clearScreen();\n", py: () => "clear_screen()\n", cpp: () => "screenClear();\n", mpy: () => "robot.clear()\n", uses: "screen" });
  spec({ json: stmt("rs_screen_brightness", "set screen brightness to %1 %%", [num("N")], C.screen, "Dim or brighten the LED screen."), needs: ["matrix"],
    js: (b, G, O) => `await robot.screenBrightness(${v(G, b, "N", O.NONE, 60)});\n`, py: (b, G, O) => `screen_brightness(${v(G, b, "N", O.NONE, 60)})\n`,
    cpp: (b, G, O) => `screenBrightness(${v(G, b, "N", O.NONE, 60)});\n`, mpy: (b, G, O) => `robot.brightness = ${v(G, b, "N", O.NONE, 60)} / 100\n`, uses: "screen" });

  /* ===== Sound ===== */
  const tone = ["buzzer", "speaker"];
  spec({ json: stmt("rs_tone", "play tone %1 Hz for %2 seconds", [num("HZ"), num("SECS")], C.sound, "A beep at any pitch (440 Hz is the note A)."), needs: tone, any: true,
    js: (b, G, O) => `await robot.tone(${v(G, b, "HZ", O.NONE, 440)}, ${v(G, b, "SECS", O.NONE, 0.5)});\n`, py: (b, G, O) => `tone(${v(G, b, "HZ", O.NONE, 440)}, ${v(G, b, "SECS", O.NONE, 0.5)})\n`,
    cpp: (b, G, O) => `robotBeep(${v(G, b, "HZ", O.NONE, 440)}, (int)(${v(G, b, "SECS", O.NONE, 0.5)} * 1000));\n`, mpy: (b, G, O) => `robot.beep(int(${v(G, b, "HZ", O.NONE, 440)}), int(${v(G, b, "SECS", O.NONE, 0.5)} * 1000))\n` });
  spec({ json: stmt("rs_note", "play note %1 for %2 beats", [dd("NOTE", P_.NOTE_NAMES.map(n => [n, n])), num("BEATS")], C.sound, "Play a music note."), needs: tone, any: true,
    js: (b, G, O) => `await robot.note(${q(b.getFieldValue("NOTE"))}, ${v(G, b, "BEATS", O.NONE, 1)});\n`, py: (b, G, O) => `note(${pq(b.getFieldValue("NOTE"))}, ${v(G, b, "BEATS", O.NONE, 1)})\n`,
    cpp: (b, G, O) => `robotBeep(${P_.noteHz(b.getFieldValue("NOTE"))}, (int)(${v(G, b, "BEATS", O.NONE, 1)} * 60000.0 / TEMPO));\n`, mpy: (b, G, O) => `robot.beep(${P_.noteHz(b.getFieldValue("NOTE"))}, int(${v(G, b, "BEATS", O.NONE, 1)} * 60000 / TEMPO))\n`, uses: "tempo" });
  spec({ json: stmt("rs_rest", "rest for %1 beats", [num("BEATS")], C.sound, "Silence for a moment in a song."), needs: tone, any: true,
    js: (b, G, O) => `await robot.rest(${v(G, b, "BEATS", O.NONE, 1)});\n`, py: (b, G, O) => `wait(${v(G, b, "BEATS", O.NONE, 1)} * 60 / tempo_bpm)\n`,
    cpp: (b, G, O) => `delay((int)(${v(G, b, "BEATS", O.NONE, 1)} * 60000.0 / TEMPO));\n`, mpy: (b, G, O) => `time.sleep(${v(G, b, "BEATS", O.NONE, 1)} * 60 / TEMPO)\n`, uses: "tempo" });
  spec({ json: stmt("rs_melody", "play melody %1", [dd("MEL", P_.MELODY_NAMES)], C.sound, "A whole little song."), needs: tone, any: true,
    js: b => `await robot.melody(${q(b.getFieldValue("MEL"))});\n`, py: b => `melody(${pq(b.getFieldValue("MEL"))})\n`,
    cpp: b => P_.melodyNotes(b.getFieldValue("MEL")).map(([n, bt]) => n === "R" ? `delay((int)(${bt} * 60000.0 / TEMPO));\n` : `robotBeep(${P_.noteHz(n)}, (int)(${bt} * 60000.0 / TEMPO));\n`).join(""),
    mpy: b => `for hz, beats in ${JSON.stringify(P_.melodyNotes(b.getFieldValue("MEL")).map(([n, bt]) => [n === "R" ? 0 : P_.noteHz(n), bt]))}:\n    robot.beep(hz, int(beats * 60000 / TEMPO)) if hz else time.sleep(beats * 60 / TEMPO)\n`, uses: "tempo" });
  spec({ json: stmt("rs_sound", "play sound %1", [dd("SND", P_.SOUND_NAMES)], C.sound, "A sound effect."), needs: tone, any: true,
    js: b => `await robot.sound(${q(b.getFieldValue("SND"))});\n`, py: b => `sound(${pq(b.getFieldValue("SND"))})\n`,
    cpp: b => (P_.SOUNDS[b.getFieldValue("SND")] || []).map(([a, z, s]) => `robotSweep(${a}, ${z}, ${Math.round(s * 1000)});\n`).join(""),
    mpy: b => (P_.SOUNDS[b.getFieldValue("SND")] || []).map(([a, z, s]) => `robot.sweep(${a}, ${z}, ${Math.round(s * 1000)})\n`).join(""), uses: "sweep" });
  spec({ json: stmt("rs_tempo", "set tempo to %1 beats per minute", [num("BPM")], C.sound, "How fast notes and melodies play."), needs: tone, any: true,
    js: (b, G, O) => `await robot.tempo(${v(G, b, "BPM", O.NONE, 120)});\n`, py: (b, G, O) => `tempo_bpm = ${v(G, b, "BPM", O.NONE, 120)}\n`,
    cpp: (b, G, O) => `TEMPO = ${v(G, b, "BPM", O.NONE, 120)};\n`, mpy: (b, G, O) => `TEMPO = ${v(G, b, "BPM", O.NONE, 120)}\n`, uses: "tempo" });
  spec({ json: stmt("rs_volume", "set volume to %1 %%", [num("N")], C.sound, "Louder or quieter (the simulator and speakers that can change volume)."), needs: ["speaker"],
    js: (b, G, O) => `await robot.volume(${v(G, b, "N", O.NONE, 60)});\n`, py: (b, G, O) => `# volume ${v(G, b, "N", O.NONE, 60)}%\n`, cpp: (b, G, O) => `// volume ${v(G, b, "N", O.NONE, 60)}%\n`, mpy: (b, G, O) => `# volume ${v(G, b, "N", O.NONE, 60)}%\n` });

  /* ===== Sensors ===== */
  spec({ json: rep("rs_obstacle", "obstacle closer than %1 cm?", [num("CM")], C.sense, "True when something is in front of the distance sensor.", "Boolean"), needs: ["distance"],
    js: (b, G, O) => [`((await robot.distance()) < ${v(G, b, "CM", O.RELATIONAL, 20)})`, O.ATOMIC], py: (b, G, O) => [`obstacle(${v(G, b, "CM", PO.NONE, 20)})`, PO.FUNCTION_CALL],
    cpp: (b, G, O) => [`(robotDistance() < ${v(G, b, "CM", O.RELATIONAL, 20)})`, O.ATOMIC], mpy: (b, G, O) => [`(robot.distance() < ${v(G, b, "CM", PO.RELATIONAL, 20)})`, PO.ATOMIC] });
  spec({ json: rep("rs_line", "%1 line sensor sees dark?", [dd("SIDE", [["left", "left"], ["right", "right"]])], C.sense, "True when that IR/line sensor is over a dark line.", "Boolean"), needs: ["line"],
    js: b => [`(await robot.line(${q(b.getFieldValue("SIDE"))}))`, JO.ATOMIC], py: b => [`line_sensor(${pq(b.getFieldValue("SIDE"))})`, PO.FUNCTION_CALL],
    cpp: b => [`robotLine(${b.getFieldValue("SIDE") === "left" ? 0 : 1})`, JO.FUNCTION_CALL], mpy: b => [`robot.line(${q(b.getFieldValue("SIDE"))})`, PO.FUNCTION_CALL], uses: "sensors" });
  spec({ json: rep("rs_light", "light level (0-100)", [], C.sense, "How bright it is around the robot."), needs: ["light"],
    js: () => ["(await robot.light())", JO.ATOMIC], py: () => ["light_level()", PO.FUNCTION_CALL], cpp: () => ["robotLight()", JO.FUNCTION_CALL], mpy: () => ["robot.light()", PO.FUNCTION_CALL], uses: "sensors" });
  spec({ json: rep("rs_touched", "touched %1 ?", [dd("PAD", [["anywhere", "0"], ["pad 1", "1"], ["pad 2", "2"], ["pad 3", "3"], ["pad 4", "4"], ["pad 5", "5"]])], C.sense, "True while the robot is touched. In the simulator, click the robot.", "Boolean"), needs: ["touch"],
    js: b => [`(await robot.touched(${b.getFieldValue("PAD")}))`, JO.ATOMIC], py: b => [`touched(${b.getFieldValue("PAD")})`, PO.FUNCTION_CALL], cpp: () => ["robotTouched()", JO.FUNCTION_CALL], mpy: b => [`robot.touched(${b.getFieldValue("PAD")})`, PO.FUNCTION_CALL], uses: "sensors" });
  spec({ json: rep("rs_button", "button %1 pressed?", [dd("BTN", [["A (left)", "A"], ["B (right)", "B"]])], C.sense, "True while the button is held. In the simulator, press the A or B key.", "Boolean"), needs: ["buttons"],
    js: b => [`(await robot.button(${q(b.getFieldValue("BTN"))}))`, JO.ATOMIC], py: b => [`button_pressed(${pq(b.getFieldValue("BTN"))})`, PO.FUNCTION_CALL], cpp: b => [`robotButton(${b.getFieldValue("BTN") === "A" ? 0 : 1})`, JO.FUNCTION_CALL], mpy: b => [`robot.button(${q(b.getFieldValue("BTN"))})`, PO.FUNCTION_CALL], uses: "sensors" });
  spec({ json: rep("rs_tilt", "tilted %1 ?", [dd("DIR", [["left", "left"], ["right", "right"], ["forward", "forward"], ["back", "back"]])], C.sense, "True when the robot leans that way. In the simulator, pick the tilt under the room.", "Boolean"), needs: ["tilt"],
    js: b => [`(await robot.tilted(${q(b.getFieldValue("DIR"))}))`, JO.ATOMIC], py: b => [`tilted(${pq(b.getFieldValue("DIR"))})`, PO.FUNCTION_CALL], cpp: () => ["false", JO.ATOMIC], mpy: b => [`robot.tilted(${q(b.getFieldValue("DIR"))})`, PO.FUNCTION_CALL] });

  /* ===== Time & control ===== */
  spec({ json: stmt("rs_forever", "forever %1 %2", [{ type: "input_dummy" }, { type: "input_statement", name: "DO" }], C.control, "Repeat the blocks inside forever (press Stop to end). Never freezes the page.", { previousStatement: null, nextStatement: undefined, inputsInline: false }),
    js: (b, G) => `while (true) {\n${G.statementToCode(b, "DO")}${G.INDENT}await robot.frame();\n}\n`, py: (b, G) => `while True:\n${G.statementToCode(b, "DO") || G.INDENT + "pass\n"}`,
    cpp: (b, G) => `while (true) {\n${G.statementToCode(b, "DO")}${G.INDENT}delay(1);\n}\n`, mpy: (b, G) => `while True:\n${G.statementToCode(b, "DO")}${G.INDENT}time.sleep_ms(1)\n` });
  spec({ json: stmt("rs_wait_until", "wait until %1", [val("COND", "Boolean")], C.time, "Pause until something becomes true."),
    js: (b, G, O) => `while (!(${G.valueToCode(b, "COND", O.LOGICAL_NOT) || "false"})) { await robot.frame(); }\n`, py: (b, G, O) => `while not (${G.valueToCode(b, "COND", PO.LOGICAL_NOT) || "False"}):\n    wait(0.02)\n`,
    cpp: (b, G, O) => `while (!(${G.valueToCode(b, "COND", O.LOGICAL_NOT) || "false"})) { delay(10); }\n`, mpy: (b, G, O) => `while not (${G.valueToCode(b, "COND", PO.LOGICAL_NOT) || "False"}):\n    time.sleep_ms(10)\n` });
  spec({ json: rep("rs_timer", "timer (seconds)", [], C.time, "Seconds since Run (or since reset timer)."),
    js: () => ["robot.timer()", JO.FUNCTION_CALL], py: () => ["timer()", PO.FUNCTION_CALL], cpp: () => ["((millis() - rsTimerStart) / 1000.0)", JO.DIVISION], mpy: () => ["(time.ticks_diff(time.ticks_ms(), TIMER0) / 1000)", PO.MULTIPLICATIVE], uses: "timer" });
  spec({ json: stmt("rs_reset_timer", "reset timer", [], C.time, "Start the timer from 0 again."),
    js: () => "robot.resetTimer();\n", py: () => "reset_timer()\n", cpp: () => "rsTimerStart = millis();\n", mpy: () => "TIMER0 = time.ticks_ms()\n", uses: "timer" });
  spec({ json: stmt("rs_log", "print %1", [val("TEXT")], C.time, "Write a message in the log (Serial Monitor on a board)."),
    js: (b, G, O) => `robot.print(${G.valueToCode(b, "TEXT", O.NONE) || '""'});\n`, py: (b, G, O) => `print(${G.valueToCode(b, "TEXT", PO.NONE) || "''"})\n`,
    cpp: (b, G, O) => `Serial.println(String(${G.valueToCode(b, "TEXT", O.NONE) || '""'}));\n`, mpy: (b, G, O) => `print(${G.valueToCode(b, "TEXT", PO.NONE) || "''"})\n` });

  /* ===== Math & text extras ===== */
  spec({ json: rep("rs_minmax", "%1 of %2 and %3", [dd("OP", [["smaller", "min"], ["bigger", "max"]]), num("A"), num("B")], "#5b67a5", "The smaller or bigger of two numbers."),
    js: (b, G, O) => [`Math.${b.getFieldValue("OP")}(${v(G, b, "A", O.NONE, 0)}, ${v(G, b, "B", O.NONE, 0)})`, O.FUNCTION_CALL], py: (b, G, O) => [`${b.getFieldValue("OP")}(${v(G, b, "A", PO.NONE, 0)}, ${v(G, b, "B", PO.NONE, 0)})`, PO.FUNCTION_CALL],
    cpp: (b, G, O) => [`${b.getFieldValue("OP")}(${v(G, b, "A", O.NONE, 0)}, ${v(G, b, "B", O.NONE, 0)})`, O.FUNCTION_CALL], mpy: (b, G, O) => [`${b.getFieldValue("OP")}(${v(G, b, "A", PO.NONE, 0)}, ${v(G, b, "B", PO.NONE, 0)})`, PO.FUNCTION_CALL] });
  spec({ json: rep("rs_contains", "%1 contains %2 ?", [val("A"), val("B")], "#5ba58c", "True if the first text has the second text in it.", "Boolean"),
    js: (b, G, O) => [`String(${v(G, b, "A", O.NONE, '""')}).toLowerCase().includes(String(${v(G, b, "B", O.NONE, '""')}).toLowerCase())`, O.FUNCTION_CALL],
    py: (b, G, O) => [`(str(${v(G, b, "B", PO.NONE, "''")}).lower() in str(${v(G, b, "A", PO.NONE, "''")}).lower())`, PO.ATOMIC],
    cpp: (b, G, O) => [`(String(${v(G, b, "A", O.NONE, '""')}).indexOf(String(${v(G, b, "B", O.NONE, '""')})) >= 0)`, O.ATOMIC],
    mpy: (b, G, O) => [`(str(${v(G, b, "B", PO.NONE, "''")}).lower() in str(${v(G, b, "A", PO.NONE, "''")}).lower())`, PO.ATOMIC] });

  /* colors for generated board code */
  const RGB = { red: [255, 0, 0], orange: [255, 100, 0], yellow: [255, 200, 0], green: [0, 220, 0], cyan: [0, 220, 220], blue: [0, 60, 255], purple: [160, 0, 255], pink: [255, 40, 140], white: [255, 255, 255] };
  function colorHex(c) { const r = RGB[c] || RGB.red; return "0x" + r.map(x => x.toString(16).padStart(2, "0")).join("") }
  function colorTuple(c) { const r = RGB[c] || RGB.red; return "(" + r.join(", ") + ")" }

  /* ---------- define + register ---------- */
  const extra = [];   // blocks other files add
  function defineAll(list) {
    Blockly.common.defineBlocksWithJsonArray(list.map(s => s.json));
    for (const s of list) {
      const t = s.json.type;
      if (s.js) J.forBlock[t] = b => s.js(b, J, JO);
      if (s.py) P.forBlock[t] = b => s.py(b, P, PO);
    }
  }
  defineAll(SPECS);
  RS.blockSpecs = SPECS;
  /* other files: robotStudio.registerBlocks({ category: { name, colour }, blocks: [{ json, js, py, cpp, mpy, needs }] }) */
  RS.registerBlocks = function (pack) {
    const list = (pack.blocks || []).map(b => Object.assign({}, b));
    defineAll(list); SPECS.push(...list);
    if (RS.gen) list.forEach(s => RS.gen.add(s.json.type, { js: s.js && ((b, G, O) => s.js(b, G, O)), cpp: s.cpp && ((b, G, O) => s.cpp(b, G, O)), mpy: s.mpy && ((b, G, O) => s.mpy(b, G, O)) }));
    if (pack.category) extra.push({ name: pack.category.name, colour: pack.category.colour, types: list.map(s => s.json.type), contents: pack.contents });
    if (RS.refreshToolbox) RS.refreshToolbox();
  };

  /* ---------- toolbox for the chosen robot ---------- */
  const N = n => ({ shadow: { type: "math_number", fields: { NUM: n } } }), T = t => ({ shadow: { type: "text", fields: { TEXT: t } } });
  const needsOf = {}; SPECS.forEach(s => needsOf[s.json.type] = s);
  const OLD_NEEDS = { robot_move: ["wheels"], robot_turn: ["wheels"], robot_stop: ["wheels"], robot_led: ["led"], robot_beep: ["buzzer", "speaker"], robot_distance: ["distance"] };
  function okFor(type, parts) {
    const s = needsOf[type] || (SPECS.find(x => x.json.type === type));
    const need = s ? s.needs : OLD_NEEDS[type]; if (!need || !need.length) return true;
    return (s && s.any) || type === "robot_beep" ? need.some(n => parts.includes(n)) : need.every(n => parts.includes(n));
  }
  const B = (type, more) => Object.assign({ kind: "block", type }, more || {});
  function toolbox(profile) {
    const parts = (profile && profile.parts) || RS.ALL_PARTS || [];
    const cat = (name, colour, items, more) => Object.assign({ kind: "category", name, colour, contents: items.map(it => it.kind === "block" && !okFor(it.type, parts) ? Object.assign({}, it, { disabled: true }) : it) }, more || {});
    const cats = [
      cat("Move", C.move, [
        B("robot_move", { inputs: { SECS: N(1) } }), B("robot_move", { fields: { DIR: "back" }, inputs: { SECS: N(1) } }), B("rs_move_speed", { inputs: { SPEED: N(60), SECS: N(1) } }),
        B("rs_turn_deg", { inputs: { DEG: N(90) } }), B("rs_turn_deg", { fields: { DIR: "right" }, inputs: { DEG: N(90) } }), B("robot_turn", { inputs: { SECS: N(0.6) } }),
        B("rs_go", { inputs: { SPEED: N(60) } }), B("robot_stop"), B("rs_spin", { inputs: { SECS: N(1) } }), B("rs_arc", { inputs: { SECS: N(2) } }),
        B("rs_wheels", { inputs: { L: N(50), R: N(80) } }), B("rs_speed", { inputs: { SPEED: N(60) } }), B("rs_wiggle", { inputs: { N: N(3) } }),
        B("rs_goto", { inputs: { X: N(150), Y: N(60) } }), B("rs_pos")]),
      cat("Lights", C.look, [B("robot_led", { fields: { COLOR: "green" } }), B("robot_led", { fields: { COLOR: "off" } }), B("rs_blink", { inputs: { N: N(3) } }), B("rs_led_brightness", { inputs: { N: N(50) } }), B("rs_rainbow", { inputs: { SECS: N(2) } })]),
      cat("Screen", C.screen, [B("rs_icon"), B("rs_draw"), B("rs_anim", { inputs: { N: N(1) } }), B("rs_frames", { inputs: { SECS: N(0.3), N: N(3) } }), B("rs_scroll", { inputs: { TEXT: T("HI") } }), B("rs_pixel", { inputs: { X: N(4), Y: N(3) } }), B("rs_clear"), B("rs_screen_brightness", { inputs: { N: N(60) } })]),
      cat("Sound", C.sound, [B("robot_beep"), B("rs_note", { inputs: { BEATS: N(1) } }), B("rs_melody"), B("rs_sound"), B("rs_tone", { inputs: { HZ: N(440), SECS: N(0.5) } }), B("rs_rest", { inputs: { BEATS: N(1) } }), B("rs_tempo", { inputs: { BPM: N(120) } }), B("rs_volume", { inputs: { N: N(60) } }), B("robot_say", { inputs: { TEXT: T("Hello! I'm a robot.") } })]),
      cat("Sensors", C.sense, [B("robot_distance"), B("rs_obstacle", { inputs: { CM: N(20) } }), B("rs_line"), B("rs_line", { fields: { SIDE: "right" } }), B("rs_light"), B("rs_touched"), B("rs_button"), B("rs_tilt"),
        B("controls_if", { inputs: { IF0: { block: { type: "rs_obstacle", inputs: { CM: N(20) } } } } })]),
      cat("Time", C.time, [B("robot_wait", { inputs: { SECS: N(1) } }), B("rs_wait_until"), B("rs_timer"), B("rs_reset_timer"), B("rs_log", { inputs: { TEXT: T("Hello") } }), B("robot_alarm")]),
      cat("AI", C.ai, [B("robot_ask", { inputs: { TEXT: T("Tell me a fun fact about space") } }), B("robot_ask", { inputs: { TEXT: T("Drive forward and turn on your light") } }), B("robot_answer"), B("robot_say", { inputs: { TEXT: { block: { type: "robot_answer" } } } })]),
      { kind: "sep" },
      cat("Loops", "#5ba55b", [B("rs_forever"), B("controls_repeat_ext", { inputs: { TIMES: N(4) } }), B("controls_whileUntil", { fields: { MODE: "UNTIL" } }), B("controls_whileUntil", { inputs: { BOOL: { shadow: { type: "logic_boolean", fields: { BOOL: "TRUE" } } } } }), B("controls_for", { inputs: { FROM: N(1), TO: N(10), BY: N(1) } }), B("controls_forEach"), B("controls_flow_statements")]),
      cat("Logic", "#5b80a5", [B("controls_if"), B("controls_if", { extraState: { hasElse: true } }), B("controls_if", { extraState: { elseIfCount: 1, hasElse: true } }), B("logic_compare"), B("logic_operation"), B("logic_negate"), B("logic_boolean"), B("logic_ternary")]),
      cat("Math", "#5b67a5", [B("math_number", { fields: { NUM: 1 } }), B("math_arithmetic", { inputs: { A: N(1), B: N(1) } }), B("math_random_int", { inputs: { FROM: N(1), TO: N(6) } }), B("math_round", { inputs: { NUM: N(3.1) } }), B("math_single", { fields: { OP: "ABS" }, inputs: { NUM: N(-5) } }), B("rs_minmax", { inputs: { A: N(3), B: N(7) } }), B("math_modulo", { inputs: { DIVIDEND: N(10), DIVISOR: N(3) } }), B("math_constrain", { inputs: { VALUE: N(150), LOW: N(0), HIGH: N(100) } }), B("math_number_property", { inputs: { NUMBER_TO_CHECK: N(4) } }), B("math_random_float")]),
      cat("Text", "#5ba58c", [B("text"), B("text_join"), B("text_length", { inputs: { VALUE: T("robot") } }), B("rs_contains", { inputs: { A: T("hello robot"), B: T("robot") } }), B("text_changeCase", { inputs: { TEXT: T("hi") } }), B("text_indexOf", { inputs: { VALUE: { block: { type: "variables_get", fields: { VAR: { name: "text" } } } }, FIND: T("o") } }), B("text_charAt")]),
      cat("Lists", "#745ba5", [B("lists_create_with", { extraState: { itemCount: 3 } }), B("lists_create_with", { extraState: { itemCount: 0 } }), B("lists_repeat", { inputs: { NUM: N(5) } }), B("lists_length"), B("lists_isEmpty"), B("lists_indexOf"), B("lists_getIndex"), B("lists_setIndex"), B("lists_getSublist"), B("lists_sort")]),
      { kind: "category", name: "Variables", colour: "#a55b80", custom: "VARIABLE" },
      { kind: "category", name: "My Blocks", colour: "#995ba5", custom: "PROCEDURE" }
    ];
    for (const e of extra) cats.splice(cats.length - 2, 0, e.contents ? { kind: "category", name: e.name, colour: e.colour, contents: e.contents } : cat(e.name, e.colour, e.types.map(t => B(t))));
    return { kind: "categoryToolbox", contents: cats };
  }
  /* blocks in the program that the robot can't do: a warning on the block (it still runs in the simulator) */
  function markUnsupported(ws) {
    const parts = (RS.profile && RS.profile.parts) || []; const sim = !RS.profile || RS.profile.id === "sim";
    ws.getAllBlocks(false).forEach(b => {
      if (b.isInFlyout) return;
      const ok = sim || okFor(b.type, parts);
      const s = needsOf[b.type] || SPECS.find(x => x.json.type === b.type), need = s ? s.needs : OLD_NEEDS[b.type];
      try { b.setWarningText(ok ? null : "Your robot (" + RS.profile.name + ") doesn't have: " + (need || []).map(n => (RS.PART_NAMES && RS.PART_NAMES[n]) || n).join(" or ") + ". It still runs in the simulator.") } catch (e) { }
    });
  }
  window.YRS_BLOCKS = { toolbox, okFor, markUnsupported, specs: SPECS, colorHex, colorTuple, RGB, iconGrid };
})();
