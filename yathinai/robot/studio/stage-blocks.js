/* Robot Studio Stage: Scratch-style blocks for sprites, costumes, backdrops, sounds and games.
   Loaded after Blockly and BEFORE studio.js, so a saved program with stage blocks opens on reload.
   The stage itself (sprites, drawing, sounds, editors) is stage.js; this file only defines blocks + code.
   Generated code calls window.YS (stage.js). Blocks whose target is "Robot" drive the robot through
   the studio's own `robot` object (see YS.robotAdapter in stage.js). Made by Yathin Pedamallu. */
(function () {
  "use strict";
  const L = (function () { var s = null, m = {}; try { s = window.localStorage; s.getItem("x") } catch (e) { s = null }   /* storage blocked: keep values in memory so the page still works */
    return { getItem: function (k) { try { return s ? s.getItem(k) : (k in m ? m[k] : null) } catch (e) { return k in m ? m[k] : null } }, setItem: function (k, v) { m[k] = String(v); try { if (s) s.setItem(k, v) } catch (e) { } }, removeItem: function (k) { delete m[k]; try { if (s) s.removeItem(k) } catch (e) { } } } })(), YS = window.YS = window.YS || {};
  const ROBOT = "__robot";
  YS.ROBOT = ROBOT;
  // names for the dropdowns before stage.js has loaded the project from IndexedDB
  YS.meta = (() => { try { return JSON.parse(L.getItem("ystage-meta") || "null") } catch (e) { return null } })() || { sprites: [{ id: "s_buddy", name: "Buddy" }], sounds: ["Pop"], sel: "s_buddy" };
  YS.PALETTE = [["green", "#22c55e"], ["dark green", "#15803d"], ["gray", "#6b7280"], ["black", "#111827"], ["white", "#ffffff"], ["red", "#ef4444"], ["orange", "#f97316"], ["yellow", "#facc15"], ["blue", "#3b82f6"], ["sky", "#7dd3fc"], ["purple", "#a855f7"], ["pink", "#ec4899"], ["brown", "#92400e"], ["sand", "#fde68a"], ["dark blue", "#1e3a8a"], ["skin", "#f5c39b"]];
  const C = YS.COLORS = { motion: "#4C97FF", looks: "#9966FF", sound: "#CF63CF", events: "#FFBF00", game: "#FF8C1A", sense: "#5CB1D6" };

  /* ---------- a dropdown whose options come from the stage (sprites, sounds, colors) ---------- */
  const swatch = hex => "data:image/svg+xml," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22"><rect x="1" y="1" width="20" height="20" rx="6" fill="${hex}" stroke="#0004"/></svg>`);
  function spriteName(id) { if (id === ROBOT) return "🤖 Robot"; const s = (YS.meta.sprites || []).find(x => x.id === id); return s ? s.name : id ? "(gone) " + String(id).replace(/^s_/, "") : "?" }
  function options(kind, field) {
    const sp = (YS.meta.sprites || []).slice(), sel = YS.meta.sel;
    sp.sort((a, b) => (b.id === sel) - (a.id === sel));                          // the selected sprite is the default in the toolbox
    const S = sp.map(s => [s.name, s.id]);
    let o;
    if (kind === "motion") o = S.concat([["🤖 Robot", ROBOT]]);
    else if (kind === "sprite") o = S.length ? S : [["(add a sprite)", ""]];
    else if (kind === "goto") o = [["random position", "_random"], ["mouse-pointer", "_mouse"], ["🤖 Robot", ROBOT]].concat(S);
    else if (kind === "towards") o = [["mouse-pointer", "_mouse"], ["🤖 Robot", ROBOT]].concat(S);
    else if (kind === "touch") o = [["edge", "_edge"], ["mouse-pointer", "_mouse"], ["🤖 Robot", ROBOT]].concat(S);
    else if (kind === "sound") { const n = (YS.meta.sounds || []); o = n.length ? n.map(x => [x, x]) : [["(add a sound)", ""]] }
    else if (kind === "color") o = YS.PALETTE.map(([n, h]) => [{ src: swatch(h), width: 22, height: 22, alt: n }, h]);
    else o = [["?", ""]];
    const v = field && field.getValue && field.getValue();
    if (v != null && v !== "" && !o.some(x => x[1] === v)) o.push([kind === "color" ? { src: swatch(v), width: 22, height: 22, alt: v } : kind === "sound" ? v : spriteName(v), v]);
    return o;
  }
  class FieldYS extends Blockly.FieldDropdown {
    constructor(kind) { const k = kind; super(function () { return options(k, this) }); this.ysKind = kind }
    doClassValidation_(v) { return v == null ? null : String(v) }                // keep values for sprites that load later
    refresh() { try { this.doValueUpdate_(this.getValue()); this.forceRerender() } catch (e) { } }
    static fromJson(o) { return new FieldYS(o.kind) }
  }
  Blockly.fieldRegistry.register("field_ys", FieldYS);
  YS.FieldYS = FieldYS;
  YS.refreshFields = ws => { (ws || window.yrsWorkspace) && (ws || window.yrsWorkspace).getAllBlocks(false).forEach(b => b.inputList.forEach(i => i.fieldRow.forEach(f => { if (f instanceof FieldYS) f.refresh() }))) };

  /* ---------- block definitions ---------- */
  const T = k => ({ type: "field_ys", name: "T", kind: k || "motion" });
  const V = n => ({ type: "input_value", name: n });
  const N = n => ({ type: "input_value", name: n, check: "Number" });
  const D = (n, o) => ({ type: "field_dropdown", name: n, options: o });
  const KEYS = [["space", "space"], ["↑ up arrow", "up"], ["↓ down arrow", "down"], ["← left arrow", "left"], ["→ right arrow", "right"], ["any", "any"], ["enter", "enter"]].concat("abcdefghijklmnopqrstuvwxyz0123456789".split("").map(c => [c, c]));
  YS.KEYS = KEYS;
  const HATS = YS.HATS = new Set(["stage_when_flag", "stage_when_key", "stage_when_clicked", "stage_when_receive"]);
  const defs = [];
  const st = (type, msg, args, colour, tip, extra) => defs.push(Object.assign({ type, message0: msg, args0: args, inputsInline: true, previousStatement: null, nextStatement: null, colour, tooltip: tip }, extra || {}));
  const rep = (type, msg, args, colour, tip, out) => defs.push({ type, message0: msg, args0: args, inputsInline: true, output: out || "Number", colour, tooltip: tip });
  const hat = (type, msg, args, tip) => defs.push({ type, message0: msg, args0: args, nextStatement: null, colour: C.events, tooltip: tip });
  // Motion (pick "🤖 Robot" to drive the real robot's wheels)
  st("stage_move", "%1 move %2 steps", [T(), N("N")], C.motion, "Move forward in the direction it points. Pick 🤖 Robot to drive the robot's wheels.");
  st("stage_turn", "%1 turn %2 %3 degrees", [T(), D("DIR", [["↻ right", "right"], ["↺ left", "left"]]), N("DEG")], C.motion, "Turn. Pick 🤖 Robot to spin the real robot.");
  st("stage_goto_xy", "%1 go to x: %2 y: %3", [T(), N("X"), N("Y")], C.motion, "Jump to a spot. The stage is 480 wide (x −240 to 240) and 360 tall (y −180 to 180).");
  st("stage_goto", "%1 go to %2", [T(), { type: "field_ys", name: "W", kind: "goto" }], C.motion, "Jump to a random spot, the mouse, the robot or another sprite.");
  st("stage_glide", "%1 glide %2 secs to x: %3 y: %4", [T(), N("SECS"), N("X"), N("Y")], C.motion, "Slide smoothly to a spot.");
  st("stage_point_dir", "%1 point in direction %2", [T(), N("DIR")], C.motion, "90 = right, 0 = up, -90 = left, 180 = down.");
  st("stage_point_towards", "%1 point towards %2", [T(), { type: "field_ys", name: "W", kind: "towards" }], C.motion, "Turn to face the mouse, the robot or another sprite.");
  st("stage_change_xy", "%1 change %2 by %3", [T(), D("AX", [["x", "x"], ["y", "y"]]), N("N")], C.motion, "Move sideways (x) or up and down (y).");
  st("stage_set_xy", "%1 set %2 to %3", [T(), D("AX", [["x", "x"], ["y", "y"]]), N("N")], C.motion, "Set x or y.");
  st("stage_bounce", "%1 if on edge, bounce", [T()], C.motion, "Bounce back when it touches the edge of the stage (or the wall, for the robot).");
  st("stage_rot_style", "%1 set rotation style %2", [T("sprite"), D("ROT", [["all around", "all"], ["left-right", "lr"], ["don't rotate", "none"]])], C.motion, "How the picture turns when the sprite turns.");
  rep("stage_motion_prop", "%1 %2", [T(), D("P", [["x position", "x"], ["y position", "y"], ["direction", "dir"]])], C.motion, "Where it is and which way it points.");
  // Looks
  st("stage_say", "%1 %2 %3", [T("sprite"), D("K", [["say", "say"], ["think", "think"]]), V("TEXT")], C.looks, "Show a speech or thought bubble (empty text hides it).");
  st("stage_say_secs", "%1 %2 %3 for %4 seconds", [T("sprite"), D("K", [["say", "say"], ["think", "think"]]), V("TEXT"), N("SECS")], C.looks, "Show a bubble for a while.");
  st("stage_switch_costume", "%1 switch costume to %2", [T("sprite"), V("C")], C.looks, "Pick a costume by its name or number.");
  st("stage_next_costume", "%1 next costume", [T("sprite")], C.looks, "Change to the next costume (animation!).");
  st("stage_switch_backdrop", "switch backdrop to %1", [V("B")], C.looks, "Pick a backdrop by its name or number.");
  st("stage_next_backdrop", "next backdrop", [], C.looks, "Change to the next backdrop.");
  st("stage_set_size", "%1 set size to %2 %", [T("sprite"), N("N")], C.looks, "100 is normal size.");
  st("stage_change_size", "%1 change size by %2", [T("sprite"), N("N")], C.looks, "Grow (or shrink with a minus number).");
  st("stage_show", "%1 %2", [T("sprite"), D("S", [["show", "show"], ["hide", "hide"]])], C.looks, "Show or hide the sprite.");
  st("stage_set_effect", "%1 set %2 effect to %3", [T("sprite"), D("E", [["color", "color"], ["ghost", "ghost"], ["brightness", "brightness"]]), N("N")], C.looks, "Color shifts the colors, ghost makes it see-through (100 = invisible), brightness lightens or darkens.");
  st("stage_change_effect", "%1 change %2 effect by %3", [T("sprite"), D("E", [["color", "color"], ["ghost", "ghost"], ["brightness", "brightness"]]), N("N")], C.looks, "Change an effect a little.");
  st("stage_clear_effects", "%1 clear graphic effects", [T("sprite")], C.looks, "Back to normal colors.");
  st("stage_layer", "%1 go to %2 layer", [T("sprite"), D("W", [["front", "front"], ["back", "back"]])], C.looks, "Draw in front of (or behind) the other sprites.");
  rep("stage_looks_prop", "%1 %2", [T("sprite"), D("P", [["costume number", "cnum"], ["costume name", "cname"], ["size", "size"]])], C.looks, "Which costume it's wearing, or its size.", null);
  rep("stage_backdrop_prop", "backdrop %1", [D("P", [["number", "num"], ["name", "name"]])], C.looks, "Which backdrop is showing.", null);
  // Sound
  st("stage_play", "play sound %1", [{ type: "field_ys", name: "SND", kind: "sound" }], C.sound, "Start a sound and keep going.");
  st("stage_play_wait", "play sound %1 until done", [{ type: "field_ys", name: "SND", kind: "sound" }], C.sound, "Play a sound and wait for it to finish.");
  st("stage_stop_sounds", "stop all sounds", [], C.sound, "Stop every sound.");
  st("stage_volume", "set volume to %1 %", [N("N")], C.sound, "0 is silent, 100 is full volume.");
  // Events (hats)
  hat("stage_when_flag", "when ▶ Run clicked", [], "Starts when you press ▶ Run. You can have many of these; they all run at the same time.");
  hat("stage_when_key", "when %1 key pressed", [D("KEY", KEYS)], "Starts when a key is pressed (on phones, use the arrow buttons on the stage). Press ▶ Run first.");
  hat("stage_when_clicked", "when %1 clicked", [T("sprite")], "Starts when you click or tap this sprite. Press ▶ Run first.");
  hat("stage_when_receive", "when I receive %1", [{ type: "field_input", name: "MSG", text: "go" }], "Starts when a broadcast with this message is sent.");
  st("stage_broadcast", "broadcast %1", [{ type: "field_input", name: "MSG", text: "go" }], C.events, "Send a message to every 'when I receive' script.");
  st("stage_broadcast_wait", "broadcast %1 and wait", [{ type: "field_input", name: "MSG", text: "go" }], C.events, "Send a message and wait until those scripts finish.");
  // Game
  defs.push({ type: "stage_forever", message0: "forever %1 %2", args0: [{ type: "input_dummy" }, { type: "input_statement", name: "DO" }], previousStatement: null, colour: C.game, tooltip: "Do the blocks inside again and again, once every frame, until Stop." });
  st("stage_wait_until", "wait until %1", [{ type: "input_value", name: "COND", check: "Boolean" }], C.game, "Wait until something becomes true.");
  rep("stage_key_pressed", "key %1 pressed?", [D("KEY", KEYS)], C.sense, "True while a key is held down (great for driving).", "Boolean");
  rep("stage_touching", "%1 touching %2 ?", [T(), { type: "field_ys", name: "W", kind: "touch" }], C.sense, "True when it touches the edge, the mouse, the robot or another sprite.", "Boolean");
  rep("stage_touching_color", "%1 touching color %2 ?", [T("sprite"), { type: "field_ys", name: "COL", kind: "color" }], C.sense, "True when the sprite touches this color on the backdrop or another sprite. Paint with the same colors in the paint editor.", "Boolean");
  rep("stage_mouse", "mouse %1", [D("P", [["x", "x"], ["y", "y"]])], C.sense, "Where the mouse (or your finger) is on the stage.");
  rep("stage_mouse_down", "mouse down?", [], C.sense, "True while the mouse button (or a finger) is down on the stage.", "Boolean");
  rep("stage_timer", "timer", [], C.sense, "Seconds since ▶ Run (or since 'reset timer').");
  st("stage_reset_timer", "reset timer", [], C.sense, "Start the timer from 0.");
  rep("stage_score", "score", [], C.game, "The score.");
  st("stage_set_score", "set score to %1", [N("N")], C.game, "Set the score (it shows on the stage).");
  st("stage_change_score", "change score by %1", [N("N")], C.game, "Add to the score (use a minus number to take away).");
  st("stage_show_score", "%1 score", [D("S", [["show", "show"], ["hide", "hide"]])], C.game, "Show or hide the score on the stage.");
  defs.push({ type: "stage_stop_all", message0: "stop all ■", args0: [], previousStatement: null, colour: C.game, tooltip: "Stop everything, like the Stop button. Sprites stay where they are." });
  YS.VALUES = new Set(defs.filter(d => d.output).map(d => d.type));
  defs.forEach(d => {
    Blockly.Blocks[d.type] = { init() { this.jsonInit(d); if (HATS.has(d.type)) this.hat = "cap" } };
  });

  /* ---------- JavaScript: runs in the browser with the studio's robot ---------- */
  const J = javascript.javascriptGenerator, JO = javascript.Order;
  J.addReservedWords("YS");
  const v = (b, n, d) => J.valueToCode(b, n, JO.NONE) || String(d);
  const s = (b, n) => J.valueToCode(b, n, JO.NONE) || '""';
  const f = (b, n) => JSON.stringify(b.getFieldValue(n) || "");
  const F = J.forBlock;
  F.stage_move = b => `await YS.move(${f(b, "T")}, ${v(b, "N", 10)});\n`;
  F.stage_turn = b => `await YS.turn(${f(b, "T")}, ${b.getFieldValue("DIR") === "left" ? "-" : ""}(${v(b, "DEG", 15)}));\n`;
  F.stage_goto_xy = b => `await YS.gotoXY(${f(b, "T")}, ${v(b, "X", 0)}, ${v(b, "Y", 0)});\n`;
  F.stage_goto = b => `await YS.gotoTarget(${f(b, "T")}, ${f(b, "W")});\n`;
  F.stage_glide = b => `await YS.glide(${f(b, "T")}, ${v(b, "SECS", 1)}, ${v(b, "X", 0)}, ${v(b, "Y", 0)});\n`;
  F.stage_point_dir = b => `await YS.pointDir(${f(b, "T")}, ${v(b, "DIR", 90)});\n`;
  F.stage_point_towards = b => `await YS.pointTowards(${f(b, "T")}, ${f(b, "W")});\n`;
  F.stage_change_xy = b => `await YS.changeXY(${f(b, "T")}, ${f(b, "AX")}, ${v(b, "N", 10)});\n`;
  F.stage_set_xy = b => `await YS.setXY(${f(b, "T")}, ${f(b, "AX")}, ${v(b, "N", 0)});\n`;
  F.stage_bounce = b => `await YS.bounce(${f(b, "T")});\n`;
  F.stage_rot_style = b => `YS.rotStyle(${f(b, "T")}, ${f(b, "ROT")});\n`;
  F.stage_motion_prop = b => [`YS.prop(${f(b, "T")}, ${f(b, "P")})`, JO.FUNCTION_CALL];
  F.stage_say = b => `YS.say(${f(b, "T")}, ${f(b, "K")}, ${s(b, "TEXT")});\n`;
  F.stage_say_secs = b => `await YS.say(${f(b, "T")}, ${f(b, "K")}, ${s(b, "TEXT")}, ${v(b, "SECS", 2)});\n`;
  F.stage_switch_costume = b => `YS.costume(${f(b, "T")}, ${s(b, "C")});\n`;
  F.stage_next_costume = b => `YS.nextCostume(${f(b, "T")});\n`;
  F.stage_switch_backdrop = b => `YS.backdrop(${s(b, "B")});\n`;
  F.stage_next_backdrop = () => `YS.nextBackdrop();\n`;
  F.stage_set_size = b => `YS.size(${f(b, "T")}, ${v(b, "N", 100)}, false);\n`;
  F.stage_change_size = b => `YS.size(${f(b, "T")}, ${v(b, "N", 10)}, true);\n`;
  F.stage_show = b => `YS.show(${f(b, "T")}, ${b.getFieldValue("S") === "show"});\n`;
  F.stage_set_effect = b => `YS.effect(${f(b, "T")}, ${f(b, "E")}, ${v(b, "N", 0)}, false);\n`;
  F.stage_change_effect = b => `YS.effect(${f(b, "T")}, ${f(b, "E")}, ${v(b, "N", 25)}, true);\n`;
  F.stage_clear_effects = b => `YS.clearEffects(${f(b, "T")});\n`;
  F.stage_layer = b => `YS.layer(${f(b, "T")}, ${f(b, "W")});\n`;
  F.stage_looks_prop = b => [`YS.prop(${f(b, "T")}, ${f(b, "P")})`, JO.FUNCTION_CALL];
  F.stage_backdrop_prop = b => [`YS.backdropProp(${f(b, "P")})`, JO.FUNCTION_CALL];
  F.stage_play = b => `YS.play(${f(b, "SND")}, false);\n`;
  F.stage_play_wait = b => `await YS.play(${f(b, "SND")}, true);\n`;
  F.stage_stop_sounds = () => `YS.stopSounds();\n`;
  F.stage_volume = b => `YS.volume(${v(b, "N", 100)});\n`;
  function hatCode(b, type, key) {
    const nb = b.getNextBlock(); let body = nb ? J.blockToCode(nb) : ""; if (Array.isArray(body)) body = body[0];
    return `YS.on(${JSON.stringify(type)}, ${key}, async () => {\n${J.prefixLines(body || "", J.INDENT)}});\n`;
  }
  F.stage_when_flag = b => hatCode(b, "flag", '""');
  F.stage_when_key = b => hatCode(b, "key", f(b, "KEY"));
  F.stage_when_clicked = b => hatCode(b, "click", f(b, "T"));
  F.stage_when_receive = b => hatCode(b, "msg", JSON.stringify(String(b.getFieldValue("MSG") || "").trim().toLowerCase()));
  F.stage_broadcast = b => `YS.broadcast(${f(b, "MSG")}, false);\n`;
  F.stage_broadcast_wait = b => `await YS.broadcast(${f(b, "MSG")}, true);\n`;
  F.stage_forever = b => `while (true) {\n${J.statementToCode(b, "DO")}${J.INDENT}await YS.frame();\n}\n`;
  F.stage_wait_until = b => `while (!(${J.valueToCode(b, "COND", JO.LOGICAL_NOT) || "false"})) await YS.frame();\n`;
  F.stage_key_pressed = b => [`YS.keyPressed(${f(b, "KEY")})`, JO.FUNCTION_CALL];
  F.stage_touching = b => [`YS.touching(${f(b, "T")}, ${f(b, "W")})`, JO.FUNCTION_CALL];
  F.stage_touching_color = b => [`YS.touchingColor(${f(b, "T")}, ${f(b, "COL")})`, JO.FUNCTION_CALL];
  F.stage_mouse = b => [`YS.mouse(${f(b, "P")})`, JO.FUNCTION_CALL];
  F.stage_mouse_down = () => [`YS.mouseDown()`, JO.FUNCTION_CALL];
  F.stage_timer = () => [`YS.timer()`, JO.FUNCTION_CALL];
  F.stage_reset_timer = () => `YS.resetTimer();\n`;
  F.stage_score = () => [`YS.score()`, JO.FUNCTION_CALL];
  F.stage_set_score = b => `YS.setScore(${v(b, "N", 0)}, false);\n`;
  F.stage_change_score = b => `YS.setScore(${v(b, "N", 1)}, true);\n`;
  F.stage_show_score = b => `YS.showScore(${b.getFieldValue("S") === "show"});\n`;
  F.stage_stop_all = () => `await YS.stopAll();\n`;
  // a hat holds the blocks under it (they run when it fires), so they are not also run straight away
  const oScrub = J.scrub_;
  J.scrub_ = function (block, code, thisOnly) { return HATS.has(block.type) ? code : oScrub.call(this, block, code, thisOnly) };
  // programs that use the stage start it (YS.begin) and keep running while their scripts are alive (YS.end)
  const oInit = J.init, oFinish = J.finish;
  J.init = function (ws) { oInit.call(this, ws); this.ysUses = !!(ws && !ws.isFlyout && ws.getAllBlocks(false).some(b => /^stage_/.test(b.type) && b.isEnabled())) };
  J.finish = function (code) { const out = oFinish.call(this, code); return this.ysUses && out.trim() ? `YS.begin(robot);\n${out}\nawait YS.end();\n` : out };

  /* ---------- Python: the stage only exists in Robot Studio; blocks that drive the robot still work ---------- */
  const P = python.pythonGenerator, PO = python.Order, PF = P.forBlock;
  const pn = (b, n, d) => P.valueToCode(b, n, PO.NONE) || String(d);
  const isR = b => b.getFieldValue("T") === ROBOT;
  const txt = b => { try { return b.toString(70).replace(/\s+/g, " ").replace(/[\u0000-\u001f]/g, "") } catch (e) { return b.type } };
  const note = b => `pass  # ${txt(b)} (Stage only, in Robot Studio)\n`;     // "pass" keeps an if/while body valid Python
  defs.forEach(d => {
    if (d.output) PF[d.type] = () => [d.output === "Boolean" ? "False" : d.output === "Number" ? "0" : "''", PO.ATOMIC];
    else PF[d.type] = note;
  });
  PF.stage_move = b => isR(b) ? (n => /^-?[\d.]+$/.test(n) ? `move("${+n < 0 ? "back" : "forward"}", ${Math.abs(+n) / 40})\n` : `move("forward" if (${n}) >= 0 else "back", abs(${n}) / 40)\n`)(pn(b, "N", 10)) : note(b);
  PF.stage_turn = b => isR(b) ? `turn("${b.getFieldValue("DIR")}", ${pn(b, "DEG", 15)})\n` : note(b);
  PF.stage_forever = b => `while True:\n${P.statementToCode(b, "DO") || P.INDENT + "pass\n"}`;
  PF.stage_wait_until = b => `while not (${P.valueToCode(b, "COND", PO.LOGICAL_NOT) || "False"}):\n${P.INDENT}wait(0.05)\n`;
  ["stage_when_flag", "stage_when_key", "stage_when_clicked", "stage_when_receive"].forEach(t => PF[t] = b => `# ${txt(b)} (on the Stage these run at the same time)\n`);
  PF.stage_stop_all = () => "stop()\n";
})();
