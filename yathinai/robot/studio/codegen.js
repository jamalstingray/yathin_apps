/* Robot Studio code tabs: the same blocks as Python (yathin_robot.py), JavaScript, Arduino C++ and MicroPython.
   Robot blocks register their code per language with robotStudio.gen.add(type, { js, cpp, mpy }); every other block
   (loops, logic, math, text, variables, lists, functions) comes from Blockly's own JavaScript/Python generators.
   Robot Studio · made by Yathin Pedamallu · Part of Yathin Looops */
(function () {
  "use strict";
  const RS = window.robotStudio = window.robotStudio || {};
  const $ = s => document.querySelector(s);
  const J0 = javascript.javascriptGenerator, P0 = python.pythonGenerator;

  /* ---------- three generators cloned from Blockly's own ---------- */
  const JS = new javascript.JavascriptGenerator("RobotJS");
  const CPP = new javascript.JavascriptGenerator("Arduino");
  const MPY = new python.PythonGenerator("MicroPython");
  for (const k in J0.forBlock) { JS.forBlock[k] = J0.forBlock[k]; CPP.forBlock[k] = J0.forBlock[k] }
  for (const k in P0.forBlock) MPY.forBlock[k] = P0.forBlock[k];
  JS.INDENT = "  "; CPP.INDENT = "  "; MPY.INDENT = "    ";
  JS.addReservedWords("robot,main"); CPP.addReservedWords("setup,loop,robotMove,robotTurn,robotStop,robotLed,robotBeep,robotSay,robotDistance,robotWait,delay,millis,random,round,String");
  MPY.addReservedWords("robot,machine,time,Robot");
  const JO = javascript.Order, PO = python.Order;

  /* helpers for templates */
  const v = (G, b, name, order, dflt) => G.valueToCode(b, name, order) || String(dflt);
  const f = (b, name) => b.getFieldValue(name);
  const q = s => JSON.stringify(String(s));
  const ADD = {};
  /* add(type, { js(b,G), cpp(b,G), mpy(b,G) }): a template returns a statement string or [code, order] for value blocks */
  function add(type, t) {
    ADD[type] = t;
    if (t.js) JS.forBlock[type] = b => t.js(b, JS, JO);
    if (t.cpp) CPP.forBlock[type] = b => t.cpp(b, CPP, JO);
    if (t.mpy) MPY.forBlock[type] = b => t.mpy(b, MPY, PO);
  }
  RS.gen = { add, JS, CPP, MPY, v, f, q, uses: {} };

  /* ---------- Arduino C++ differences from JavaScript ---------- */
  CPP.quote_ = s => '"' + String(s).replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\n/g, "\\n") + '"';
  CPP.forBlock.text = b => [CPP.quote_(b.getFieldValue("TEXT")), JO.ATOMIC];
  CPP.forBlock.text_join = b => { const n = b.itemCount_ || 0; if (!n) return ['String("")', JO.ATOMIC]; const parts = []; for (let i = 0; i < n; i++) parts.push("String(" + (CPP.valueToCode(b, "ADD" + i, JO.NONE) || '""') + ")"); return [parts.join(" + "), JO.ADDITION] };
  CPP.forBlock.text_length = b => ["String(" + (CPP.valueToCode(b, "VALUE", JO.NONE) || '""') + ").length()", JO.MEMBER];
  CPP.forBlock.math_random_int = b => ["random(" + v(CPP, b, "FROM", JO.NONE, 0) + ", " + v(CPP, b, "TO", JO.ADDITION, 0) + " + 1)", JO.FUNCTION_CALL];
  CPP.forBlock.math_random_float = () => ["(random(0, 10000) / 10000.0)", JO.DIVISION];
  CPP.forBlock.controls_repeat_ext = (b) => { const n = v(CPP, b, "TIMES", JO.ASSIGNMENT, 0), body = CPP.statementToCode(b, "DO"), c = CPP.nameDB_.getDistinctName("count", Blockly.Names.NameType.VARIABLE); return `for (int ${c} = 0; ${c} < ${n}; ${c}++) {\n${body}}\n` };
  CPP.forBlock.controls_repeat = CPP.forBlock.controls_repeat_ext;
  CPP.forBlock.math_number = b => { const n = Number(b.getFieldValue("NUM")); return [String(n), n < 0 ? JO.UNARY_NEGATION : JO.ATOMIC] };
  CPP.forBlock.procedures_defreturn = CPP.forBlock.procedures_defnoreturn = function (b) {
    const name = CPP.getProcedureName(b.getFieldValue("NAME")), body = CPP.statementToCode(b, "STACK");
    const ret = b.getInput("RETURN") ? CPP.valueToCode(b, "RETURN", JO.NONE) : "";
    const args = (b.getVars ? b.getVars() : []).map(a => "double " + CPP.getVariableName(a));
    CPP.definitions_["%" + name] = `${ret ? "double" : "void"} ${name}(${args.join(", ")}) {\n${body}${ret ? "  return " + ret + ";\n" : ""}}`;
    return null;
  };
  CPP.forBlock.lists_create_with = b => { const n = b.itemCount_ || 0, it = []; for (let i = 0; i < n; i++) it.push(CPP.valueToCode(b, "ADD" + i, JO.NONE) || "0"); return ["{" + it.join(", ") + "}", JO.ATOMIC] };
  function cppTidy(code) {
    return code.replace(/\bMath\.(round|abs|floor|ceil|sqrt|pow|sin|cos|tan|log|exp|min|max)\(/g, "$1(").replace(/\bfor \(var /g, "for (int ").replace(/\bvar ([a-zA-Z_]\w*) = /g, "double $1 = ").replace(/\bwindow\.alert\(/g, "Serial.println(").replace(/ === /g, " == ").replace(/ !== /g, " != ");
  }

  /* ---------- the robot blocks in each language ---------- */
  const DIR = b => f(b, "DIR");
  add("robot_move", {
    js: (b, G, O) => `await robot.move(${q(DIR(b))}, ${v(G, b, "SECS", O.NONE, 1)});\n`,
    cpp: (b, G, O) => `robotMove(${DIR(b) === "back" ? -1 : 1}, ${v(G, b, "SECS", O.NONE, 1)});\n`,
    mpy: (b, G, O) => `robot.move(${q(DIR(b))}, ${v(G, b, "SECS", O.NONE, 1)})\n`
  });
  add("robot_turn", {
    js: (b, G, O) => `await robot.turn(${q(DIR(b))}, ${v(G, b, "SECS", O.NONE, 0.6)});\n`,
    cpp: (b, G, O) => `robotTurn(${DIR(b) === "left" ? -1 : 1}, ${v(G, b, "SECS", O.NONE, 0.6)});\n`,
    mpy: (b, G, O) => `robot.turn(${q(DIR(b))}, ${v(G, b, "SECS", O.NONE, 0.6)})\n`
  });
  add("robot_stop", { js: () => "await robot.stop();\n", cpp: () => "robotStop();\n", mpy: () => "robot.stop()\n" });
  add("robot_led", {
    js: b => `await robot.led(${q(f(b, "COLOR"))});\n`,
    cpp: b => `robotLed(${f(b, "COLOR") === "off" ? "false" : "true"});  // ${f(b, "COLOR")}\n`,
    mpy: b => `robot.led(${q(f(b, "COLOR"))})\n`
  });
  add("robot_beep", { js: () => "await robot.beep();\n", cpp: () => "robotBeep(880, 200);\n", mpy: () => "robot.beep()\n" });
  add("robot_say", {
    js: (b, G, O) => `await robot.say(${G.valueToCode(b, "TEXT", O.NONE) || '""'});\n`,
    cpp: (b, G, O) => `robotSay(String(${G.valueToCode(b, "TEXT", O.NONE) || '""'}));\n`,
    mpy: (b, G, O) => `robot.say(${G.valueToCode(b, "TEXT", O.NONE) || "''"})\n`
  });
  add("robot_ask", {
    js: (b, G, O) => `await robot.ask(${G.valueToCode(b, "TEXT", O.NONE) || '""'});\n`,
    cpp: (b, G, O) => `robotSay(String("Ask Yathin AI: ") + String(${G.valueToCode(b, "TEXT", O.NONE) || '""'}));  // asking AI needs Wi-Fi + an API key: see yathinai/api\n`,
    mpy: (b, G, O) => `answer = robot.ask(${G.valueToCode(b, "TEXT", O.NONE) || "''"})\n`
  });
  add("robot_answer", { js: (b, G, O) => ["robot.answer", O.MEMBER], cpp: (b, G, O) => ['String("")', O.ATOMIC], mpy: (b, G, O) => ["answer", O.ATOMIC] });
  add("robot_distance", { js: (b, G, O) => ["(await robot.distance())", O.ATOMIC], cpp: (b, G, O) => ["robotDistance()", O.FUNCTION_CALL], mpy: (b, G, O) => ["robot.distance()", O.FUNCTION_CALL] });
  add("robot_wait", { js: (b, G, O) => `await robot.wait(${v(G, b, "SECS", O.NONE, 1)});\n`, cpp: (b, G, O) => `robotWait(${v(G, b, "SECS", O.NONE, 1)});\n`, mpy: (b, G, O) => `robot.wait(${v(G, b, "SECS", O.NONE, 1)})\n` });
  add("robot_alarm", {
    js: b => `await robot.alarm(${q(f(b, "TIME"))}, ${q(f(b, "TEXT"))});\n`,
    cpp: b => `// alarm at ${f(b, "TIME")}: needs a clock module (RTC) on Arduino\n`,
    mpy: b => `robot.alarm(${q(f(b, "TIME"))}, ${q(f(b, "TEXT"))})\n`
  });

  /* ---------- whole programs ---------- */
  const ws = () => RS.workspace || window.yrsWorkspace;
  const title = () => (RS.name ? RS.name() : "My robot").replace(/\n/g, " ");
  const base = () => (RS.fileBase ? RS.fileBase() : "my_robot");
  const SITE = "https://yathinlooops.pages.dev/yathinai/robot/studio/";
  function genJS() {
    const body = JS.workspaceToCode(ws()).trim();
    return `// ${title()}: made with Robot Studio (${SITE}) · made by Yathin Pedamallu
// JavaScript for the Robot Studio robot API: every robot command is awaited, so loops never freeze the page.
// Paste it into Robot Studio's runner, or call main(robot) with any object that has the same methods.
async function main(robot) {
${(body || "// add some blocks").replace(/^/gm, "  ")}
}
`;
  }
  const PIN_NOTE = "// Pins match robot_firmware.ino (L298N motor driver, LED, HC-SR04, buzzer). Change them for your robot.";
  function genCPP() {
    const w = ws(); const vars = w.getAllVariables ? w.getAllVariables() : w.getVariableMap().getAllVariables();
    // a variable that is ever set to text becomes a String, every other one a double
    const strVar = new Set();
    w.getAllBlocks(false).forEach(b => { if (b.type === "variables_set") { const t = b.getInputTargetBlock("VALUE"); if (t && /^(text|text_join|robot_answer)/.test(t.type)) strVar.add(b.getFieldValue("VAR")) } });
    CPP.init(w);
    const tops = w.getTopBlocks(true), parts = [];
    for (const b of tops) { let c = CPP.blockToCode(b); if (Array.isArray(c)) c = c[0] + ";\n"; if (c) parts.push(c) }
    delete CPP.definitions_.variables;
    const defs = Object.keys(CPP.definitions_).filter(k => k[0] === "%").map(k => CPP.definitions_[k]);
    const decl = vars.map(x => { const n = CPP.nameDB_.getName(x.getId(), Blockly.Names.NameType.VARIABLE); return strVar.has(x.getId()) ? `String ${n} = "";` : `double ${n} = 0;` });
    CPP.nameDB_.reset();
    const body = cppTidy(parts.join("\n").trim());
    return `// ${title()}: made with Robot Studio (${SITE}) · made by Yathin Pedamallu
// Arduino C++ for an Arduino Uno/Nano or ESP32 robot. Open it in the Arduino IDE and press Upload.
${PIN_NOTE}
#if defined(ESP32)
const int PIN_ENA = 14, PIN_IN1 = 27, PIN_IN2 = 26, PIN_IN3 = 25, PIN_IN4 = 33, PIN_ENB = 32, PIN_LED = 2, PIN_TRIG = 5, PIN_ECHO = 18, PIN_BUZZ = 4;
#else
const int PIN_ENA = 5, PIN_IN1 = 7, PIN_IN2 = 8, PIN_IN3 = 9, PIN_IN4 = 10, PIN_ENB = 6, PIN_LED = 13, PIN_TRIG = 11, PIN_ECHO = 12, PIN_BUZZ = 4;
#endif
int MS_PER_90 = 600;   // how long a 90° spin takes: tune this for your robot
int SPEED = 200;       // motor speed 0-255

void motors(int l, int r) {
  digitalWrite(PIN_IN1, l > 0); digitalWrite(PIN_IN2, l < 0); digitalWrite(PIN_IN3, r > 0); digitalWrite(PIN_IN4, r < 0);
  analogWrite(PIN_ENA, l ? SPEED : 0); analogWrite(PIN_ENB, r ? SPEED : 0);
}
void robotStop() { motors(0, 0); }
void robotWait(double secs) { delay((unsigned long)(secs * 1000)); }
void robotMove(int dir, double secs) { motors(dir, dir); robotWait(secs); robotStop(); }
void robotTurn(int dir, double secs) { motors(dir, -dir); robotWait(secs); robotStop(); }
void robotLed(bool on) { digitalWrite(PIN_LED, on); }
void robotBeep(int hz, int ms) { tone(PIN_BUZZ, hz, ms); delay(ms); }
void robotSay(String text) { Serial.println(text); }
double robotDistance() {
  digitalWrite(PIN_TRIG, LOW); delayMicroseconds(2); digitalWrite(PIN_TRIG, HIGH); delayMicroseconds(10); digitalWrite(PIN_TRIG, LOW);
  unsigned long us = pulseIn(PIN_ECHO, HIGH, 30000); return us ? us / 58.0 : 999;
}
${decl.length ? "\n" + decl.join("\n") + "\n" : ""}${defs.length ? "\n" + defs.join("\n\n") + "\n" : ""}
void setup() {
  Serial.begin(115200);
  int outs[] = { PIN_ENA, PIN_IN1, PIN_IN2, PIN_IN3, PIN_IN4, PIN_ENB, PIN_LED, PIN_TRIG, PIN_BUZZ };
  for (int p : outs) pinMode(p, OUTPUT);
  pinMode(PIN_ECHO, INPUT);
  randomSeed(analogRead(0));
${(body || "// add some blocks").replace(/^/gm, "  ")}
}

void loop() {
  // the program above runs once; put a "repeat forever" block in it to keep going
}
`;
  }
  function genMPY() {
    let body = MPY.workspaceToCode(ws()).trim();
    const hasAnswer = ws().getAllBlocks(false).some(b => b.type === "robot_answer" || b.type === "robot_ask");
    return `# ${title()}: made with Robot Studio (${SITE}) · made by Yathin Pedamallu
# MicroPython for an ESP32 or Raspberry Pi Pico robot. Copy it to the board as main.py (Thonny: File > Save as > MicroPython device).
# Pins: L298N motor driver, LED, HC-SR04 distance sensor, buzzer. Change them for your robot.
from machine import Pin, PWM, time_pulse_us
import time, sys

ESP32 = sys.platform == "esp32"
PINS = dict(ena=14, in1=27, in2=26, in3=25, in4=33, enb=32, led=2, trig=5, echo=18, buzz=4) if ESP32 else \\
       dict(ena=2, in1=3, in2=4, in3=5, in4=6, enb=7, led=25, trig=14, echo=15, buzz=16)   # Raspberry Pi Pico
SECONDS_PER_90 = 0.6   # how long a 90 degree spin takes: tune this for your robot

class Robot:
    def __init__(self, p):
        self.ena, self.enb = PWM(Pin(p["ena"]), freq=1000), PWM(Pin(p["enb"]), freq=1000)
        self.ins = [Pin(p[k], Pin.OUT) for k in ("in1", "in2", "in3", "in4")]
        self.led_pin, self.trig, self.echo = Pin(p["led"], Pin.OUT), Pin(p["trig"], Pin.OUT), Pin(p["echo"], Pin.IN)
        self.buzz, self.speed = PWM(Pin(p["buzz"])), 50000
        self.buzz.duty_u16(0)
    def motors(self, l, r):
        for pin, on in zip(self.ins, (l > 0, l < 0, r > 0, r < 0)):
            pin.value(1 if on else 0)
        self.ena.duty_u16(self.speed if l else 0); self.enb.duty_u16(self.speed if r else 0)
    def stop(self): self.motors(0, 0)
    def wait(self, secs): time.sleep(secs)
    def move(self, d, secs):
        s = -1 if d == "back" else 1
        self.motors(s, s); time.sleep(secs); self.stop()
    def turn(self, d, secs):
        s = -1 if d == "left" else 1
        self.motors(s, -s); time.sleep(secs); self.stop()
    def led(self, color): self.led_pin.value(0 if color == "off" else 1)
    def beep(self, hz=880, ms=200):
        self.buzz.freq(hz); self.buzz.duty_u16(20000); time.sleep_ms(ms); self.buzz.duty_u16(0)
    def say(self, text): print(text)
    def ask(self, q):
        print("Ask Yathin AI:", q, "(needs Wi-Fi and an API key: https://yathinlooops.pages.dev/yathinai/api/)")
        return ""
    def alarm(self, hhmm, text=""): print("alarm", hhmm, text, "(set the board's clock to use alarms)")
    def distance(self):
        self.trig.value(0); time.sleep_us(2); self.trig.value(1); time.sleep_us(10); self.trig.value(0)
        us = time_pulse_us(self.echo, 1, 30000)
        return round(us / 58) if us > 0 else 999

robot = Robot(PINS)
${hasAnswer ? 'answer = ""\n' : ""}
${body || "pass"}
robot.stop()
`.replace(/\n{3,}/g, "\n\n");
  }
  const LANGS = {
    py: { name: "Python", ext: "py", type: "text/x-python", gen: () => RS.pyCode ? RS.pyCode() : "", note: 'Runs on a Raspberry Pi or computer next to <a href="https://yathinlooops.pages.dev/yathinai/robot/yathin_robot.py" download>yathin_robot.py</a>.' },
    js: { name: "JavaScript", ext: "js", type: "text/javascript", gen: genJS, note: "The same program as JavaScript for the Robot Studio robot API." },
    cpp: { name: "Arduino C++", ext: "ino", type: "text/plain", gen: genCPP, note: "Upload it to an Arduino Uno/Nano or ESP32 robot with the Arduino IDE." },
    mpy: { name: "MicroPython", ext: "py", type: "text/x-python", gen: genMPY, note: "Save it as main.py on an ESP32 or Raspberry Pi Pico robot (Thonny)." }
  };
  RS.code = lang => { try { return (LANGS[lang] || LANGS.py).gen() } catch (e) { console.error(e); return "// couldn't make " + lang + " code: " + e.message } };
  RS.languages = LANGS;
  let lang = localStorage.getItem("yrs-lang") || "py"; if (!LANGS[lang]) lang = "py";
  function render() {
    const pre = $("#py"); if (!pre) return;
    pre.textContent = RS.code(lang);
    const n = $("#codeNote"); if (n) n.innerHTML = LANGS[lang].note;
    document.querySelectorAll("#langChips [data-lang]").forEach(c => c.classList.toggle("on", c.dataset.lang === lang));
    const d = $("#codeDl"); if (d) d.lastChild.textContent = LANGS[lang].ext === "ino" ? ".ino" : "." + LANGS[lang].ext;
  }
  RS.renderCode = render;
  document.querySelectorAll("#langChips [data-lang]").forEach(c => c.onclick = () => { lang = c.dataset.lang; localStorage.setItem("yrs-lang", lang); render() });
  const dl = (name, text, type) => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove() }, 1000) };
  if ($("#codeDl")) $("#codeDl").onclick = () => { const L = LANGS[lang]; const name = lang === "cpp" ? base() + "/" + base() + ".ino" : lang === "mpy" ? "main.py" : base() + "." + L.ext; dl(name.split("/").pop(), RS.code(lang), L.type) };
  if ($("#pyCopy")) $("#pyCopy").onclick = async () => { try { await navigator.clipboard.writeText(RS.code(lang)); const t = $("#toast"); t.textContent = "Copied " + LANGS[lang].name; t.classList.add("on"); setTimeout(() => t.classList.remove("on"), 2000) } catch (e) { } };
  let tm = null; if (ws()) ws().addChangeListener(e => { if (e.isUiEvent) return; clearTimeout(tm); tm = setTimeout(render, 300) });
  render();
})();
