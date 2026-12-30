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

  /* ---------- JavaScript: robot commands are awaited, so "My Blocks" functions are async and their calls awaited ---------- */
  ["procedures_defreturn", "procedures_defnoreturn"].forEach(t => {
    JS.forBlock[t] = function (b, G) {
      const r = J0.forBlock[t].call(G || JS, b, G || JS), name = JS.getProcedureName(b.getFieldValue("NAME")), k = "%" + name;
      if (JS.definitions_[k]) JS.definitions_[k] = JS.definitions_[k].replace(/^((?:\/\/.*\n)*)function /, "$1async function ");
      return r;
    };
  });
  JS.forBlock.procedures_callreturn = function (b, G) { const r = J0.forBlock.procedures_callreturn.call(G || JS, b, G || JS); return ["(await " + r[0] + ")", JO.ATOMIC] };
  JS.forBlock.procedures_callnoreturn = function (b, G) { return "await " + J0.forBlock.procedures_callreturn.call(G || JS, b, G || JS)[0] + ";\n" };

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
  /* text, lists and number helpers for Arduino C++: lists hold numbers (RList), text is Arduino's String */
  const cppVarType = {};   // variable id -> "String" | "RList" | "double" (set by genCPP before it makes code)
  const outType = t => { if (!t || !t.outputConnection) return "double"; const c = t.outputConnection.getCheck() || []; if (t.type === "variables_get") return cppVarType[t.getFieldValue("VAR")] || "double"; return c.includes("Array") ? "RList" : c.includes("String") ? "String" : "double" };
  const S = (b, name) => "String(" + (CPP.valueToCode(b, name, JO.NONE) || '""') + ")";
  const N = (b, name, d) => "rsNum(" + ((b.getInput(name) && CPP.valueToCode(b, name, JO.NONE)) || String(d == null ? 0 : d)) + ")";
  const LST = (b, name) => CPP.valueToCode(b, name, JO.NONE) || "RList()";
  const isVar = (b, name) => { const t = b.getInputTargetBlock(name); return t && t.type === "variables_get" };
  const WH = { FROM_START: 0, FROM_END: 1, FIRST: 2, LAST: 3, RANDOM: 4 };
  const at = (b, name) => (b.getInput(name) && CPP.valueToCode(b, name, JO.NONE)) || "1";
  CPP.forBlock.variables_set = b => {
    const id = b.getFieldValue("VAR"), name = CPP.getVariableName(id), want = cppVarType[id] || "double", t = b.getInputTargetBlock("VALUE"), got = outType(t);
    let val = CPP.valueToCode(b, "VALUE", JO.ASSIGNMENT) || (want === "String" ? '""' : want === "RList" ? "RList()" : "0");
    if (t && want !== got) val = want === "String" ? `String(${val})` : want === "RList" ? `rlOf(1, rsNum(${val}))` : got === "RList" ? `${val}.n` : `rsNum(${val})`;
    return `${name} = ${val};\n`;
  };
  CPP.forBlock.math_change = b => { const name = CPP.getVariableName(b.getFieldValue("VAR")); return (cppVarType[b.getFieldValue("VAR")] === "String" ? `${name} = String(rsNum(${name}) + ${N(b, "DELTA", 1)});\n` : `${name} += ${N(b, "DELTA", 1)};\n`) };
  CPP.forBlock.text = b => [CPP.quote_(b.getFieldValue("TEXT")), JO.ATOMIC];
  CPP.forBlock.text_changeCase = b => [`rsCase(${S(b, "TEXT")}, ${{ UPPERCASE: 0, LOWERCASE: 1, TITLECASE: 2 }[b.getFieldValue("CASE")] || 0})`, JO.FUNCTION_CALL];
  CPP.forBlock.text_indexOf = b => [`(${S(b, "VALUE")}.${b.getFieldValue("END") === "LAST" ? "lastIndexOf" : "indexOf"}(${S(b, "FIND")}) + 1)`, JO.ADDITION];
  CPP.forBlock.text_charAt = b => [`rsCharAt(${S(b, "VALUE")}, ${WH[b.getFieldValue("WHERE")] || 0}, ${at(b, "AT")})`, JO.FUNCTION_CALL];
  CPP.forBlock.text_isEmpty = b => [`(${S(b, "VALUE")}.length() == 0)`, JO.EQUALITY];
  CPP.forBlock.math_number_property = b => {
    const n = N(b, "NUMBER_TO_CHECK", 0), p = b.getFieldValue("PROPERTY");
    const m = { EVEN: `(fmod(${n}, 2) == 0)`, ODD: `(fabs(fmod(${n}, 2)) == 1)`, PRIME: `rsIsPrime(${n})`, WHOLE: `(fmod(${n}, 1) == 0)`, POSITIVE: `(${n} > 0)`, NEGATIVE: `(${n} < 0)`, DIVISIBLE_BY: () => `(fmod(${n}, ${N(b, "DIVISOR", 1)}) == 0)` };
    const r = m[p]; return [typeof r === "function" ? r() : r || "false", JO.EQUALITY];
  };
  CPP.forBlock.math_modulo = b => [`fmod(${N(b, "DIVIDEND", 0)}, ${N(b, "DIVISOR", 1)})`, JO.FUNCTION_CALL];
  CPP.forBlock.math_constrain = b => [`rsClamp(${N(b, "VALUE", 0)}, ${N(b, "LOW", 0)}, ${N(b, "HIGH", 100)})`, JO.FUNCTION_CALL];
  CPP.forBlock.logic_null = () => ["0", JO.ATOMIC];
  CPP.forBlock.logic_ternary = b => [`(${CPP.valueToCode(b, "IF", JO.CONDITIONAL) || "false"} ? ${CPP.valueToCode(b, "THEN", JO.CONDITIONAL) || "0"} : ${CPP.valueToCode(b, "ELSE", JO.CONDITIONAL) || "0"})`, JO.CONDITIONAL];
  CPP.forBlock.lists_create_empty = () => ["RList()", JO.FUNCTION_CALL];
  CPP.forBlock.lists_create_with = b => { const n = b.itemCount_ || 0, it = []; for (let i = 0; i < n; i++) it.push(N(b, "ADD" + i, 0)); return [`rlOf(${it.length}${it.length ? ", " + it.join(", ") : ""})`, JO.FUNCTION_CALL] };
  CPP.forBlock.lists_repeat = b => [`rlRepeat(${N(b, "ITEM", 0)}, ${N(b, "NUM", 1)})`, JO.FUNCTION_CALL];
  CPP.forBlock.lists_length = b => [`rlLen(${LST(b, "VALUE")})`, JO.FUNCTION_CALL];
  CPP.forBlock.lists_isEmpty = b => [`(rlLen(${LST(b, "VALUE")}) == 0)`, JO.EQUALITY];
  CPP.forBlock.lists_indexOf = b => [`rlIndexOf(${LST(b, "VALUE")}, ${N(b, "FIND", 0)}, ${b.getFieldValue("END") === "LAST" ? 1 : 0})`, JO.FUNCTION_CALL];
  CPP.forBlock.lists_getIndex = b => {
    const mode = b.getFieldValue("MODE") || "GET", w = WH[b.getFieldValue("WHERE")] || 0, list = LST(b, "VALUE"), a = at(b, "AT");
    if (mode === "GET") return [`rlGet(${list}, ${w}, ${a})`, JO.FUNCTION_CALL];
    const call = l => `rlTake(${l}, ${w}, ${a})`, ref = isVar(b, "VALUE");
    if (mode === "GET_REMOVE") return [ref ? call(list) : `rlGet(${list}, ${w}, ${a})`, JO.FUNCTION_CALL];
    return ref ? call(list) + ";\n" : "";   // removing from a list that isn't in a variable changes nothing
  };
  CPP.forBlock.lists_setIndex = b => {
    const w = WH[b.getFieldValue("WHERE")] || 0, list = LST(b, "LIST"), ins = b.getFieldValue("MODE") === "INSERT" ? 1 : 0;
    return isVar(b, "LIST") ? `rlSet(${list}, ${w}, ${at(b, "AT")}, ${N(b, "TO", 0)}, ${ins});\n` : "";
  };
  CPP.forBlock.lists_getSublist = b => [`rlSub(${LST(b, "LIST")}, ${WH[b.getFieldValue("WHERE1")] || 0}, ${at(b, "AT1")}, ${WH[b.getFieldValue("WHERE2")] || 0}, ${at(b, "AT2")})`, JO.FUNCTION_CALL];
  CPP.forBlock.lists_sort = b => [`rlSort(${LST(b, "LIST")}, ${b.getFieldValue("DIRECTION") === "-1" ? -1 : 1})`, JO.FUNCTION_CALL];
  CPP.forBlock.lists_reverse = b => [`rlReverse(${LST(b, "LIST")})`, JO.FUNCTION_CALL];
  CPP.forBlock.controls_forEach = b => {
    const v = CPP.getVariableName(b.getFieldValue("VAR")), i = CPP.nameDB_.getDistinctName(v + "_i", Blockly.Names.NameType.VARIABLE), l = CPP.nameDB_.getDistinctName(v + "_list", Blockly.Names.NameType.VARIABLE);
    const set = cppVarType[b.getFieldValue("VAR")] === "String" ? `String(${l}.v[${i}])` : `${l}.v[${i}]`;
    return `{ RList ${l} = ${LST(b, "LIST")};\nfor (int ${i} = 0; ${i} < ${l}.n; ${i}++) {\n  ${v} = ${set};\n${CPP.statementToCode(b, "DO")}}\n}\n`;
  };
  const CPP_RUNTIME = `
// ---- helpers for text and lists (Arduino lists hold numbers) ----
double rsNum(double x) { return x; }
double rsNum(int x) { return x; }
double rsNum(long x) { return x; }
double rsNum(unsigned long x) { return x; }
double rsNum(const String& s) { return s.toDouble(); }
double rsNum(const char* s) { return atof(s); }
double rsClamp(double x, double lo, double hi) { return x < lo ? lo : x > hi ? hi : x; }
bool rsIsPrime(double d) { long n = (long)d; if (n != d || n < 2) return false; for (long k = 2; k * k <= n; k++) if (n % k == 0) return false; return true; }
String rsCase(String s, int how) { if (how == 0) s.toUpperCase(); else if (how == 1) s.toLowerCase(); else { s.toLowerCase(); bool up = true; for (unsigned int i = 0; i < s.length(); i++) { if (up && isalpha(s[i])) s[i] = toupper(s[i]); up = s[i] == ' '; } } return s; }
int rsWhere(int n, int where, double at) { int i = where == 0 ? (int)at - 1 : where == 1 ? n - (int)at : where == 2 ? 0 : where == 3 ? n - 1 : (n ? random(n) : 0); return i; }
String rsCharAt(String s, int where, double at) { int i = rsWhere(s.length(), where, at); return i >= 0 && i < (int)s.length() ? String(s[i]) : String(""); }
RList rlOf(int count, ...) { RList l; va_list ap; va_start(ap, count); for (int i = 0; i < count; i++) { double x = va_arg(ap, double); if (l.n < RL_MAX) l.v[l.n++] = x; } va_end(ap); return l; }
RList rlRepeat(double x, double times) { RList l; for (int i = 0; i < (int)times && l.n < RL_MAX; i++) l.v[l.n++] = x; return l; }
int rlLen(const RList& l) { return l.n; }
int rlIndexOf(const RList& l, double x, int last) { if (last) { for (int i = l.n - 1; i >= 0; i--) if (l.v[i] == x) return i + 1; } else { for (int i = 0; i < l.n; i++) if (l.v[i] == x) return i + 1; } return 0; }
double rlGet(const RList& l, int where, double at) { int i = rsWhere(l.n, where, at); return i >= 0 && i < l.n ? l.v[i] : 0; }
double rlTake(RList& l, int where, double at) { int i = rsWhere(l.n, where, at); if (i < 0 || i >= l.n) return 0; double x = l.v[i]; for (int k = i; k < l.n - 1; k++) l.v[k] = l.v[k + 1]; l.n--; return x; }
void rlSet(RList& l, int where, double at, double x, int insert) { int i = rsWhere(l.n + (insert && where == 3 ? 1 : 0), where, at); if (i < 0) return; if (insert) { if (l.n >= RL_MAX || i > l.n) return; for (int k = l.n; k > i; k--) l.v[k] = l.v[k - 1]; l.v[i] = x; l.n++; } else if (i < l.n) l.v[i] = x; }
RList rlSub(const RList& l, int w1, double a1, int w2, double a2) { RList r; int i = rsWhere(l.n, w1, a1), j = rsWhere(l.n, w2, a2); for (int k = max(i, 0); k <= j && k < l.n; k++) r.v[r.n++] = l.v[k]; return r; }
RList rlSort(RList l, int dir) { for (int i = 1; i < l.n; i++) { double x = l.v[i]; int k = i - 1; while (k >= 0 && (dir > 0 ? l.v[k] > x : l.v[k] < x)) { l.v[k + 1] = l.v[k]; k--; } l.v[k + 1] = x; } return l; }
RList rlReverse(RList l) { for (int i = 0; i < l.n / 2; i++) { double t = l.v[i]; l.v[i] = l.v[l.n - 1 - i]; l.v[l.n - 1 - i] = t; } return l; }
`;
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

  // every block in blocks.js (and blocks other files register) brings its own code for each language
  if (window.YRS_BLOCKS) window.YRS_BLOCKS.specs.forEach(sp => add(sp.json.type, { js: sp.js, cpp: sp.cpp, mpy: sp.mpy }));
  const usesOf = () => { const u = new Set(), specs = window.YRS_BLOCKS ? window.YRS_BLOCKS.specs : []; ws().getAllBlocks(false).forEach(b => { const sp = specs.find(x => x.json.type === b.type); if (sp && sp.uses) u.add(sp.uses) }); return u };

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
    // a variable that is ever set to a list becomes a list (RList), one set to text a String, every other one a double
    for (const k in cppVarType) delete cppVarType[k];
    const rank = { double: 0, String: 1, RList: 2 }, setType = (id, t) => { if (!cppVarType[id] || rank[t] > rank[cppVarType[id]]) cppVarType[id] = t };
    for (let pass = 0; pass < 3; pass++) w.getAllBlocks(false).forEach(b => { if (b.type === "variables_set") { const t = b.getInputTargetBlock("VALUE"); if (t && t.type !== "variables_get") setType(b.getFieldValue("VAR"), outType(t)); else if (t) setType(b.getFieldValue("VAR"), cppVarType[t.getFieldValue("VAR")] || "double") } });
    const uses = new Set(w.getAllBlocks(false).map(b => b.type)), lists = [...uses].some(t => /^lists_|^controls_forEach$/.test(t)) || Object.values(cppVarType).includes("RList");
    CPP.init(w);
    const tops = w.getTopBlocks(true), parts = [];
    for (const b of tops) { let c = CPP.blockToCode(b); if (Array.isArray(c)) c = c[0] + ";\n"; if (c) parts.push(c) }
    delete CPP.definitions_.variables;
    const defs = Object.keys(CPP.definitions_).filter(k => k[0] === "%").map(k => CPP.definitions_[k]);
    const decl = vars.map(x => { const n = CPP.nameDB_.getName(x.getId(), Blockly.Names.NameType.VARIABLE); const t = cppVarType[x.getId()] || "double"; return t === "String" ? `String ${n} = "";` : t === "RList" ? `RList ${n};` : `double ${n} = 0;` });
    CPP.nameDB_.reset();
    const body = cppTidy(parts.join("\n").trim()), scr = usesOf().has("screen");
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
#if defined(ESP32)
const int PIN_LINE_L = 34, PIN_LINE_R = 35, PIN_LIGHT = 36, PIN_TOUCH = 13, PIN_BTN_A = 0, PIN_BTN_B = 15;   // optional sensors
const double ADC_MAX = 4095;
#else
const int PIN_LINE_L = A0, PIN_LINE_R = A1, PIN_LIGHT = A2, PIN_TOUCH = 2, PIN_BTN_A = 3, PIN_BTN_B = A3;   // optional sensors
const double ADC_MAX = 1023;
#endif
double TEMPO = 120;
unsigned long rsTimerStart = 0;
#include <stdarg.h>
#if defined(ESP32)
const int RL_MAX = 64;
#else
const int RL_MAX = 16;   // an Uno has little memory: a list keeps up to 16 numbers
#endif
struct RList { double v[RL_MAX]; int n; RList() : n(0) {} };
${scr ? `#include <Adafruit_NeoPixel.h>   // Library Manager: "Adafruit NeoPixel"
const int PIN_MATRIX = ${"A4"}, MATRIX_W = 7, MATRIX_H = 5;   // a 7×5 NeoPixel (WS2812) grid, wired row by row
Adafruit_NeoPixel screen(MATRIX_W * MATRIX_H, PIN_MATRIX, NEO_GRB + NEO_KHZ800);
void screenClear() { screen.clear(); screen.show(); }
void screenBrightness(double pct) { screen.setBrightness(constrain((int)(pct * 2.55), 1, 255)); screen.show(); }
void screenPixel(int x, int y, unsigned long rgb) { if (x < 1 || y < 1 || x > MATRIX_W || y > MATRIX_H) return; screen.setPixelColor((y - 1) * MATRIX_W + (x - 1), rgb >> 16, (rgb >> 8) & 255, rgb & 255); screen.show(); }
void screenShow(const char* bits, unsigned long rgb) { for (int i = 0; i < MATRIX_W * MATRIX_H; i++) screen.setPixelColor(i, bits[i] == '1' ? screen.Color(rgb >> 16, (rgb >> 8) & 255, rgb & 255) : 0); screen.show(); }
` : ""}
void motors(int l, int r) {
  digitalWrite(PIN_IN1, l > 0); digitalWrite(PIN_IN2, l < 0); digitalWrite(PIN_IN3, r > 0); digitalWrite(PIN_IN4, r < 0);
  analogWrite(PIN_ENA, l ? SPEED : 0); analogWrite(PIN_ENB, r ? SPEED : 0);
}
void robotStop() { motors(0, 0); }
void robotSetSpeed(double pct) { SPEED = constrain((int)(pct * 2.55), 0, 255); }
void robotWheels(double l, double r) {   // -100..100 each
  digitalWrite(PIN_IN1, l > 0); digitalWrite(PIN_IN2, l < 0); digitalWrite(PIN_IN3, r > 0); digitalWrite(PIN_IN4, r < 0);
  analogWrite(PIN_ENA, constrain((int)(fabs(l) * 2.55), 0, 255)); analogWrite(PIN_ENB, constrain((int)(fabs(r) * 2.55), 0, 255));
}
void robotSweep(int f1, int f2, int ms) { for (int t = 0; t < ms; t += 10) { tone(PIN_BUZZ, f1 + (long)(f2 - f1) * t / ms, 12); delay(10); } noTone(PIN_BUZZ); }
bool robotLine(int side) { return analogRead(side ? PIN_LINE_R : PIN_LINE_L) > ADC_MAX * 0.6; }   // dark line = high reading on most IR modules
double robotLight() { return analogRead(PIN_LIGHT) * 100.0 / ADC_MAX; }
bool robotTouched() { return digitalRead(PIN_TOUCH) == HIGH; }
bool robotButton(int b) { return digitalRead(b ? PIN_BTN_B : PIN_BTN_A) == LOW; }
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
${CPP_RUNTIME}${decl.length ? "\n" + decl.join("\n") + "\n" : ""}${defs.length ? "\n" + defs.join("\n\n") + "\n" : ""}
void setup() {
  Serial.begin(115200);
  int outs[] = { PIN_ENA, PIN_IN1, PIN_IN2, PIN_IN3, PIN_IN4, PIN_ENB, PIN_LED, PIN_TRIG, PIN_BUZZ };
  for (int p : outs) pinMode(p, OUTPUT);
  pinMode(PIN_ECHO, INPUT); pinMode(PIN_TOUCH, INPUT); pinMode(PIN_BTN_A, INPUT_PULLUP); pinMode(PIN_BTN_B, INPUT_PULLUP);
  randomSeed(analogRead(0));${scr ? "\n  screen.begin(); screen.setBrightness(60); screen.show();" : ""}
  rsTimerStart = millis();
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
TEMPO = 120
TIMER0 = time.ticks_ms()
# optional parts: set a pin to use it (None = not fitted)
EXTRA = dict(line_l=None, line_r=None, light=None, touch=None, btn_a=None, btn_b=None, matrix=None)   # matrix = pin of a 7x5 NeoPixel grid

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
    def set_speed(self, pct): self.speed = int(max(0, min(100, pct)) * 655)
    def wheels(self, l, r):
        for pin, on in zip(self.ins, (l > 0, l < 0, r > 0, r < 0)):
            pin.value(1 if on else 0)
        self.ena.duty_u16(int(min(100, abs(l)) * 655)); self.enb.duty_u16(int(min(100, abs(r)) * 655))
    def go(self, d, speed=60):
        self.set_speed(speed); s = {"forward": (1, 1), "back": (-1, -1), "left": (-1, 1), "right": (1, -1)}.get(d, (1, 1)); self.motors(*s)
    def led_brightness(self, pct):
        try:
            self._ledpwm = getattr(self, "_ledpwm", None) or PWM(self.led_pin, freq=1000); self._ledpwm.duty_u16(int(max(0, min(100, pct)) * 655))
        except Exception: self.led_pin.value(1 if pct > 0 else 0)
    def blink(self, n):
        for _ in range(int(n)):
            self.led_pin.value(1); time.sleep(0.2); self.led_pin.value(0); time.sleep(0.2)
    def sweep(self, f1, f2, ms):
        for t in range(0, ms, 10):
            self.buzz.freq(int(f1 + (f2 - f1) * t / ms)); self.buzz.duty_u16(20000); time.sleep_ms(10)
        self.buzz.duty_u16(0)
    def _pin(self, k, mode=Pin.IN):
        return Pin(EXTRA[k], mode) if EXTRA.get(k) is not None else None
    def line(self, side):
        p = self._pin("line_l" if side == "left" else "line_r"); return bool(p and p.value())
    def light(self):
        from machine import ADC
        return round(ADC(Pin(EXTRA["light"])).read_u16() * 100 / 65535) if EXTRA.get("light") is not None else 50
    def touched(self, pad=0):
        p = self._pin("touch"); return bool(p and p.value())
    def button(self, b):
        p = self._pin("btn_a" if b == "A" else "btn_b", Pin.IN); return bool(p and not p.value())
    def tilted(self, d): return False
    # the 7x5 LED screen (a NeoPixel grid wired row by row)
    brightness = 0.6
    def _np(self):
        if EXTRA.get("matrix") is None: return None
        if not hasattr(self, "_npx"):
            import neopixel
            self._npx = neopixel.NeoPixel(Pin(EXTRA["matrix"]), 35)
        return self._npx
    def show(self, bits, rgb=(255, 0, 0)):
        n = self._np()
        if not n:
            print("[screen]", bits); return
        c = tuple(int(v * self.brightness) for v in rgb)
        for i in range(35): n[i] = c if bits[i] == "1" else (0, 0, 0)
        n.write()
    def pixel(self, x, y, rgb):
        n = self._np()
        if n and 1 <= x <= 7 and 1 <= y <= 5:
            n[(int(y) - 1) * 7 + int(x) - 1] = tuple(int(v * self.brightness) for v in rgb); n.write()
    def clear(self): self.show("0" * 35)
    def scroll(self, text): print("[scroll]", text)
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
  let lang = (() => { try { return localStorage.getItem("yrs-lang") } catch (e) { return null } })() || "py"; if (!LANGS[lang]) lang = "py";
  function render() {
    const pre = $("#py"); if (!pre) return;
    pre.textContent = RS.code(lang);
    const n = $("#codeNote"); if (n) n.innerHTML = LANGS[lang].note;
    document.querySelectorAll("#langChips [data-lang]").forEach(c => c.classList.toggle("on", c.dataset.lang === lang));
    const d = $("#codeDl"); if (d) d.lastChild.textContent = LANGS[lang].ext === "ino" ? ".ino" : "." + LANGS[lang].ext;
  }
  RS.renderCode = render;
  document.querySelectorAll("#langChips [data-lang]").forEach(c => c.onclick = () => { lang = c.dataset.lang; try { localStorage.setItem("yrs-lang", lang) } catch (e) { } render() });
  const dl = (name, text, type) => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove() }, 1000) };
  if ($("#codeDl")) $("#codeDl").onclick = () => { const L = LANGS[lang]; const name = lang === "cpp" ? base() + "/" + base() + ".ino" : lang === "mpy" ? "main.py" : base() + "." + L.ext; dl(name.split("/").pop(), RS.code(lang), L.type) };
  if ($("#pyCopy")) $("#pyCopy").onclick = async () => { try { await navigator.clipboard.writeText(RS.code(lang)); const t = $("#toast"); t.textContent = "Copied " + LANGS[lang].name; t.classList.add("on"); setTimeout(() => t.classList.remove("on"), 2000) } catch (e) { } };
  let tm = null; if (ws()) ws().addChangeListener(e => { if (e.isUiEvent) return; clearTimeout(tm); tm = setTimeout(render, 300) });
  render();
})();
