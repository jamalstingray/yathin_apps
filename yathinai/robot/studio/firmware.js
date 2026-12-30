/* Robot Studio firmware + custom robot builder.
   Every robot here speaks the Robot Studio text protocol over USB serial (115200) or Bluetooth (Nordic UART):
   one command per line, one reply line:
     PING → OK RobotStudio · CAPS? → CAPS wheels,led,… · M F|B ms · T L|R degrees · S · V speed% · GO F|B|L|R speed% · W left% right%
     LED 1 color | LED 0 · LB brightness% · BEEP ms · TONE hz ms · D? → D cm · IR? L|R → D 0/1 · LIGHT? → D 0-100
     TOUCH? → D 0/1 · BTN? A|B → D 0/1 · TILT? left|right|forward|back → D 0/1 · MX row,row,… color · PX x y color|off · CLR · SB % · TXT text · SERVO n angle
   Generators: Arduino .ino (Uno/Nano/ESP32), MicroPython main.py (ESP32 / Raspberry Pi Pico), and the micro:bit program (micro:bit alone, Maqueen, Cutebot).
   Robot Studio · made by Yathin Pedamallu · Part of Yathin Looops */
(function () {
  "use strict";
  const RS = window.robotStudio = window.robotStudio || {};
  const $ = s => document.querySelector(s), L = (function () { var s = null, m = {}; try { s = window.localStorage; s.getItem("x") } catch (e) { s = null }   /* storage blocked: keep values in memory so the page still works */
    return { getItem: function (k) { try { return s ? s.getItem(k) : (k in m ? m[k] : null) } catch (e) { return k in m ? m[k] : null } }, setItem: function (k, v) { m[k] = String(v); try { if (s) s.setItem(k, v) } catch (e) { } }, removeItem: function (k) { delete m[k]; try { if (s) s.removeItem(k) } catch (e) { } } } })();
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const dl = (name, text, type) => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type: type || "text/plain" })); a.download = name; document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove() }, 1500) };
  const toast = t => { const el = $("#toast"); if (!el) return; el.textContent = t; el.classList.add("on"); clearTimeout(toast._t); toast._t = setTimeout(() => el.classList.remove("on"), 3200) };
  const HEAD = "Made with Robot Studio (https://yathinlooops.pages.dev/yathinai/robot/studio/) · made by Yathin Pedamallu";

  /* ---------- boards + default pins ---------- */
  const BOARDS = {
    uno:   { name: "Arduino Uno / Nano", lang: ["ino"], pins: { ena: 5, in1: 7, in2: 8, in3: 9, in4: 10, enb: 6, led: 13, buzzer: 4, trig: 11, echo: 12, line_l: "A0", line_r: "A1", light: "A2", touch: 2, btn_a: 3, btn_b: "A3", neopixel: "A4", servo: "A5", sda: "A4", scl: "A5" } },
    esp32: { name: "ESP32", lang: ["ino", "mpy"], pins: { ena: 14, in1: 27, in2: 26, in3: 25, in4: 33, enb: 32, led: 2, buzzer: 4, trig: 5, echo: 18, line_l: 34, line_r: 35, light: 36, touch: 13, btn_a: 0, btn_b: 15, neopixel: 23, servo: 19, sda: 21, scl: 22 } },
    pico:  { name: "Raspberry Pi Pico", lang: ["mpy"], pins: { ena: 2, in1: 3, in2: 4, in3: 5, in4: 6, enb: 7, led: 25, buzzer: 16, trig: 14, echo: 15, line_l: 10, line_r: 11, light: 26, touch: 12, btn_a: 13, btn_b: 17, neopixel: 22, servo: 18, sda: 20, scl: 21 } }
  };
  /* the parts a home-made robot can have, with the pins each needs */
  const PARTS = [
    { id: "wheels", name: "🛞 2 motors + driver", pins: [["ena", "Left speed (ENA)"], ["in1", "Left IN1"], ["in2", "Left IN2"], ["in3", "Right IN3"], ["in4", "Right IN4"], ["enb", "Right speed (ENB)"]], note: "L298N or TB6612 (EN + 2 pins per motor). L9110S/DRV8833: put the motor's 2 pins in IN1/IN2 and IN3/IN4 and set ENA/ENB to -1." },
    { id: "led", name: "💡 LED", pins: [["led", "LED pin"]] },
    { id: "buzzer", name: "🔔 Buzzer", pins: [["buzzer", "Buzzer pin"]], note: "A passive buzzer plays tunes; an active one only beeps." },
    { id: "distance", name: "📏 HC-SR04 distance sensor", pins: [["trig", "TRIG"], ["echo", "ECHO"]], note: "On a 3.3 V board (ESP32, Pico) put a divider on ECHO." },
    { id: "line", name: "〰️ 2 IR line sensors", pins: [["line_l", "Left OUT"], ["line_r", "Right OUT"]] },
    { id: "light", name: "🌞 Light sensor (LDR)", pins: [["light", "Analog pin"]] },
    { id: "touch", name: "✋ Touch sensor (TTP223)", pins: [["touch", "OUT pin"]] },
    { id: "buttons", name: "🔘 Buttons A/B", pins: [["btn_a", "Button A"], ["btn_b", "Button B"]], note: "Buttons to GND (the pin's pull-up is used)." },
    { id: "matrix", name: "🟩 7×5 NeoPixel LED screen", pins: [["neopixel", "DIN pin"]], note: "35 WS2812 LEDs wired row by row (top-left first). Arduino needs the Adafruit NeoPixel library." },
    { id: "servo", name: "🦾 Servo", pins: [["servo", "Signal pin"]], note: "ESP32 + Arduino needs the ESP32Servo library." },
    { id: "oled", name: "🖥️ OLED screen (SSD1306)", pins: [["sda", "SDA"], ["scl", "SCL"]], note: "128×64 I2C screen (address 0x3C): shows what the robot says. Arduino needs the Adafruit SSD1306 + Adafruit GFX libraries. Uno/Nano: SDA is always A4 and SCL A5." }
  ];
  const PART_BY = {}; PARTS.forEach(p => PART_BY[p.id] = p);
  const RGB = { red: [255, 0, 0], orange: [255, 100, 0], yellow: [255, 200, 0], green: [0, 220, 0], cyan: [0, 220, 220], blue: [0, 60, 255], purple: [160, 0, 255], pink: [255, 40, 140], white: [255, 255, 255] };

  /* ---------- Arduino .ino ---------- */
  function ino(cfg) {
    const has = id => cfg.parts.includes(id), P = Object.assign({}, BOARDS[cfg.board].pins, cfg.pins), esp = cfg.board === "esp32", ble = esp && cfg.ble;
    const caps = cfg.parts.concat(has("matrix") ? ["led"] : []).filter((x, i, a) => a.indexOf(x) === i);
    const pin = k => String(P[k]);
    const L = [];
    L.push(`// ${cfg.name || "My robot"}: Robot Studio firmware for ${BOARDS[cfg.board].name}`, `// ${HEAD}`, `// Upload with the Arduino IDE, then in Robot Studio pick 🔌 USB${ble ? " or 🔵 Bluetooth" : ""} and press Connect.`, `// Parts: ${cfg.parts.join(", ") || "none"}`, "");
    if (has("matrix")) L.push("#include <Adafruit_NeoPixel.h>   // Library Manager: Adafruit NeoPixel");
    if (has("servo")) L.push(esp ? "#include <ESP32Servo.h>          // Library Manager: ESP32Servo" : "#include <Servo.h>");
    if (has("oled")) L.push("#include <Wire.h>", "#include <Adafruit_GFX.h>       // Library Manager: Adafruit GFX Library", "#include <Adafruit_SSD1306.h>   // Library Manager: Adafruit SSD1306");
    if (ble) L.push("#if ESP_ARDUINO_VERSION_MAJOR >= 4   // ESP32 board package 4.x: the new BLE library", "#include <BLE.h>", "#define RS_BLE4 1", "#else", "#include <BLEDevice.h>", "#include <BLEServer.h>", "#include <BLE2902.h>", "#endif");
    L.push("");
    if (has("wheels")) L.push(`const int ENA = ${pin("ena")}, IN1 = ${pin("in1")}, IN2 = ${pin("in2")}, IN3 = ${pin("in3")}, IN4 = ${pin("in4")}, ENB = ${pin("enb")};`, "int MS_PER_90 = 600;   // how long a 90° spin takes: tune this", "int speedPct = 100;");
    if (has("led")) L.push(`const int LED = ${pin("led")};`);
    if (has("buzzer")) L.push(`const int BUZZ = ${pin("buzzer")};`);
    if (has("distance")) L.push(`const int TRIG = ${pin("trig")}, ECHO = ${pin("echo")};`);
    if (has("line")) L.push(`const int LINE_L = ${pin("line_l")}, LINE_R = ${pin("line_r")};`);
    if (has("light")) L.push(`const int LIGHT = ${pin("light")};`);
    if (has("touch")) L.push(`const int TOUCH = ${pin("touch")};`);
    if (has("buttons")) L.push(`const int BTN_A = ${pin("btn_a")}, BTN_B = ${pin("btn_b")};`);
    if (has("matrix")) L.push(`Adafruit_NeoPixel screen(35, ${pin("neopixel")}, NEO_GRB + NEO_KHZ800);`);
    if (has("servo")) L.push("Servo servo1;");
    if (has("oled")) L.push("Adafruit_SSD1306 oled(128, 64, &Wire, -1);", "bool oledOk = false;",
      "void oledText(String t) { if (!oledOk) return; oled.clearDisplay(); oled.setTextSize(t.length() <= 20 ? 2 : 1); oled.setTextColor(SSD1306_WHITE); oled.setCursor(0, 0); oled.print(t); oled.display(); }");
    L.push(`const char* CAPS = "CAPS ${caps.join(",")}";`, "");
    if (has("wheels")) L.push(
      "void motors(int l, int r) {   // -100..100",
      "  digitalWrite(IN1, l > 0); digitalWrite(IN2, l < 0); digitalWrite(IN3, r > 0); digitalWrite(IN4, r < 0);",
      "  if (ENA >= 0) analogWrite(ENA, constrain(abs(l) * 255 / 100, 0, 255));",
      "  if (ENB >= 0) analogWrite(ENB, constrain(abs(r) * 255 / 100, 0, 255));",
      "}",
      "void runFor(int l, int r, unsigned long ms) { motors(l, r); unsigned long t = millis(); while (millis() - t < ms) { if (Serial.available() && Serial.peek() == 'S') break; delay(2); } motors(0, 0); }", "");
    L.push("int colorRGB(String c, int* rgb) {",
      ...Object.entries(RGB).map(([n, v]) => `  if (c == "${n}") { rgb[0] = ${v[0]}; rgb[1] = ${v[1]}; rgb[2] = ${v[2]}; return 1; }`),
      "  rgb[0] = 255; rgb[1] = 255; rgb[2] = 255; return 0;", "}");
    if (has("distance")) L.push("long distanceCm() { digitalWrite(TRIG, LOW); delayMicroseconds(2); digitalWrite(TRIG, HIGH); delayMicroseconds(10); digitalWrite(TRIG, LOW); unsigned long us = pulseIn(ECHO, HIGH, 30000); return us ? us / 58 : 999; }");
    L.push("", "String handle(String line) {", "  line.trim(); int sp = line.indexOf(' '); String c = sp < 0 ? line : line.substring(0, sp), rest = sp < 0 ? \"\" : line.substring(sp + 1); c.toUpperCase();",
      "  int sp2 = rest.indexOf(' '); String a = sp2 < 0 ? rest : rest.substring(0, sp2), b = sp2 < 0 ? \"\" : rest.substring(sp2 + 1);",
      "  if (c == \"PING\") return \"OK RobotStudio\";", "  if (c == \"CAPS?\") return CAPS;");
    if (has("wheels")) L.push(
      "  if (c == \"M\") { int s = a == \"B\" ? -speedPct : speedPct; runFor(s, s, constrain(b.toInt(), 0, 60000)); return \"OK\"; }",
      "  if (c == \"T\") { unsigned long ms = (unsigned long)constrain(b.toInt(), 0, 3600) * MS_PER_90 / 90; if (a == \"L\") runFor(-speedPct, speedPct, ms); else runFor(speedPct, -speedPct, ms); return \"OK\"; }",
      "  if (c == \"S\") { motors(0, 0); return \"OK\"; }",
      "  if (c == \"V\") { speedPct = constrain(a.toInt(), 0, 100); return \"OK\"; }",
      "  if (c == \"GO\") { int s = b.length() ? constrain(b.toInt(), 0, 100) : speedPct; if (a == \"F\") motors(s, s); else if (a == \"B\") motors(-s, -s); else if (a == \"L\") motors(-s, s); else motors(s, -s); return \"OK\"; }",
      "  if (c == \"W\") { motors(constrain(a.toInt(), -100, 100), constrain(b.toInt(), -100, 100)); return \"OK\"; }");
    else L.push("  if (c == \"S\") return \"OK\";");
    if (has("led")) L.push("  if (c == \"LED\") { digitalWrite(LED, a == \"1\"); return \"OK\"; }", "  if (c == \"LB\") { analogWrite(LED, constrain(a.toInt(), 0, 100) * 255 / 100); return \"OK\"; }");
    else if (has("matrix")) L.push("  if (c == \"LED\") { int rgb[3]; colorRGB(b, rgb); for (int i = 0; i < 35; i++) screen.setPixelColor(i, a == \"1\" ? screen.Color(rgb[0], rgb[1], rgb[2]) : 0); screen.show(); return \"OK\"; }");
    if (has("buzzer")) L.push("  if (c == \"BEEP\") { int ms = a.length() ? constrain(a.toInt(), 10, 5000) : 200; tone(BUZZ, 880, ms); delay(ms); return \"OK\"; }", "  if (c == \"TONE\") { int hz = constrain(a.toInt(), 31, 10000), ms = constrain(b.toInt(), 10, 10000); tone(BUZZ, hz, ms); delay(ms); return \"OK\"; }");
    if (has("distance")) L.push("  if (c == \"D?\") return \"D \" + String(distanceCm());");
    if (has("line")) L.push("  if (c == \"IR?\") return \"D \" + String(digitalRead(a == \"R\" ? LINE_R : LINE_L) == HIGH ? 1 : 0);   // most IR modules: HIGH over a dark line");
    if (has("light")) L.push("  if (c == \"LIGHT?\") return \"D \" + String(analogRead(LIGHT) * 100L / " + (esp ? "4095" : "1023") + ");");
    if (has("touch")) L.push("  if (c == \"TOUCH?\") return \"D \" + String(digitalRead(TOUCH) == HIGH ? 1 : 0);");
    if (has("buttons")) L.push("  if (c == \"BTN?\") return \"D \" + String(digitalRead(a == \"B\" ? BTN_B : BTN_A) == LOW ? 1 : 0);");
    if (has("matrix")) L.push(
      "  if (c == \"MX\") { int rgb[3]; colorRGB(b.length() ? b : \"red\", rgb); int i = 0; for (unsigned int k = 0; k < a.length() && i < 35; k++) { char ch = a[k]; if (ch == ',') continue; screen.setPixelColor(i++, ch == '1' ? screen.Color(rgb[0], rgb[1], rgb[2]) : 0); } screen.show(); return \"OK\"; }",
      "  if (c == \"PX\") { int x = a.toInt(), sp3 = b.indexOf(' '); int y = b.substring(0, sp3).toInt(); String col = b.substring(sp3 + 1); int rgb[3]; colorRGB(col, rgb); if (x >= 1 && x <= 7 && y >= 1 && y <= 5) { screen.setPixelColor((y - 1) * 7 + x - 1, col == \"off\" ? 0 : screen.Color(rgb[0], rgb[1], rgb[2])); screen.show(); } return \"OK\"; }",
      has("oled") ? "  if (c == \"CLR\") { screen.clear(); screen.show(); if (oledOk) { oled.clearDisplay(); oled.display(); } return \"OK\"; }" : "  if (c == \"CLR\") { screen.clear(); screen.show(); return \"OK\"; }",
      "  if (c == \"SB\") { screen.setBrightness(constrain(a.toInt(), 1, 100) * 255 / 100); screen.show(); return \"OK\"; }");
    if (has("servo")) L.push("  if (c == \"SERVO\") { servo1.write(constrain(b.toInt(), 0, 180)); return \"OK\"; }");
    if (has("oled")) L.push("  if (c == \"SAY\" || c == \"TXT\") { oledText(rest); return \"OK\"; }", "  if (c == \"OCLR\" || c == \"CLR\") { if (oledOk) { oled.clearDisplay(); oled.display(); } return \"OK\"; }");
    L.push("  return \"ERR unknown \" + c;", "}", "");
    if (ble) L.push(
      "// Bluetooth: Nordic UART service, the same one Robot Studio looks for",
      "#define NUS \"6e400001-b5a3-f393-e0a9-e50e24dcca9e\"", "#define NUS_RX \"6e400002-b5a3-f393-e0a9-e50e24dcca9e\"", "#define NUS_TX \"6e400003-b5a3-f393-e0a9-e50e24dcca9e\"",
      "String bleBuf;",
      "#ifdef RS_BLE4",
      "BLEStream bleSerial;   // the Nordic UART service as a Stream",
      "void bleReply(String r) { bleSerial.print(r + \"\\n\"); }",
      "#else",
      "BLECharacteristic* txChar = nullptr; bool bleOn = false;",
      "class ServerCB : public BLEServerCallbacks { void onConnect(BLEServer*) { bleOn = true; } void onDisconnect(BLEServer* s) { bleOn = false; s->getAdvertising()->start(); } };",
      "class RxCB : public BLECharacteristicCallbacks { void onWrite(BLECharacteristic* ch) { String v = ch->getValue().c_str(); bleBuf += v; } };",
      "void bleReply(String r) { if (!bleOn || !txChar) return; r += \"\\n\"; for (unsigned int i = 0; i < r.length(); i += 20) { String part = r.substring(i, i + 20); txChar->setValue((uint8_t*)part.c_str(), part.length()); txChar->notify(); delay(5); } }", "#endif", "");
    L.push("String serialBuf;", "void setup() {", "  Serial.begin(115200);");
    if (has("wheels")) L.push("  pinMode(IN1, OUTPUT); pinMode(IN2, OUTPUT); pinMode(IN3, OUTPUT); pinMode(IN4, OUTPUT); if (ENA >= 0) pinMode(ENA, OUTPUT); if (ENB >= 0) pinMode(ENB, OUTPUT); motors(0, 0);");
    if (has("led")) L.push("  pinMode(LED, OUTPUT);");
    if (has("buzzer")) L.push("  pinMode(BUZZ, OUTPUT);");
    if (has("distance")) L.push("  pinMode(TRIG, OUTPUT); pinMode(ECHO, INPUT);");
    if (has("line")) L.push("  pinMode(LINE_L, INPUT); pinMode(LINE_R, INPUT);");
    if (has("touch")) L.push("  pinMode(TOUCH, INPUT);");
    if (has("buttons")) L.push("  pinMode(BTN_A, INPUT_PULLUP); pinMode(BTN_B, INPUT_PULLUP);");
    if (has("matrix")) L.push("  screen.begin(); screen.setBrightness(60); screen.show();");
    if (has("servo")) L.push(`  servo1.attach(${pin("servo")});`);
    if (has("oled")) L.push(esp ? `  Wire.begin(${pin("sda")}, ${pin("scl")});` : "  Wire.begin();   // Uno/Nano: SDA = A4, SCL = A5", "  oledOk = oled.begin(SSD1306_SWITCHCAPVCC, 0x3C);", `  oledText(${JSON.stringify((cfg.name || "Robot").replace(/[^\x20-\x7e]/g, "").slice(0, 20) || "Robot")});`);
    const bleName = (cfg.name || "Robot").replace(/[^\w -]/g, "").slice(0, 20) || "Robot";
    if (ble) L.push("#ifdef RS_BLE4", `  bleSerial.begin(${JSON.stringify(bleName)});`, "#else", `  BLEDevice::init(${JSON.stringify(bleName)});`, "  BLEServer* srv = BLEDevice::createServer(); srv->setCallbacks(new ServerCB());", "  BLEService* svc = srv->createService(NUS);",
      "  txChar = svc->createCharacteristic(NUS_TX, BLECharacteristic::PROPERTY_NOTIFY); txChar->addDescriptor(new BLE2902());",
      "  BLECharacteristic* rx = svc->createCharacteristic(NUS_RX, BLECharacteristic::PROPERTY_WRITE | BLECharacteristic::PROPERTY_WRITE_NR); rx->setCallbacks(new RxCB());",
      "  svc->start(); srv->getAdvertising()->addServiceUUID(NUS); srv->getAdvertising()->start();", "#endif");
    L.push("  Serial.println(\"Robot Studio robot ready\");", "}", "", "void loop() {",
      "  while (Serial.available()) { char ch = Serial.read(); if (ch == '\\n' || ch == '\\r') { if (serialBuf.length()) { Serial.println(handle(serialBuf)); serialBuf = \"\"; } } else if (serialBuf.length() < 200) serialBuf += ch; }");
    if (ble) L.push("#ifdef RS_BLE4", "  while (bleSerial.available()) { int ch = bleSerial.read(); if (ch >= 0 && bleBuf.length() < 200) bleBuf += (char)ch; }", "#endif");
    if (ble) L.push("  int nl = bleBuf.indexOf('\\n'); if (nl >= 0) { String line = bleBuf.substring(0, nl); bleBuf = bleBuf.substring(nl + 1); line.trim(); if (line.length()) bleReply(handle(line)); }");
    L.push("}");
    return L.join("\n") + "\n";
  }

  /* ---------- MicroPython main.py (ESP32 / Pico) ---------- */
  function mpy(cfg) {
    const has = id => cfg.parts.includes(id), P = Object.assign({}, BOARDS[cfg.board].pins, cfg.pins), pico = cfg.board === "pico";
    const caps = cfg.parts.concat(has("matrix") ? ["led"] : []).filter((x, i, a) => a.indexOf(x) === i);
    const p = k => { const v = P[k]; return /^\d+$/.test(String(v)) ? v : JSON.stringify(String(v)) };
    const L = [];
    L.push(`# ${cfg.name || "My robot"}: Robot Studio firmware for ${BOARDS[cfg.board].name} (MicroPython)`, `# ${HEAD}`,
      "# Save as main.py on the board (Thonny: File > Save as > MicroPython device), restart it, then in Robot Studio pick 🔌 USB and press Connect.",
      `# Parts: ${cfg.parts.join(", ") || "none"}`, "import sys, time", "from machine import Pin, PWM" + (has("distance") ? ", time_pulse_us" : "") + (has("light") ? ", ADC" : "") + (has("oled") ? ", SoftI2C" : ""), "");
    L.push(`CAPS = "CAPS ${caps.join(",")}"`);
    L.push("COLORS = " + JSON.stringify(RGB).replace(/\[/g, "(").replace(/\]/g, ")"));
    if (has("wheels")) L.push(`IN = [Pin(${p("in1")}, Pin.OUT), Pin(${p("in2")}, Pin.OUT), Pin(${p("in3")}, Pin.OUT), Pin(${p("in4")}, Pin.OUT)]`,
      `EN = [PWM(Pin(${p("ena")}), freq=1000) if ${p("ena")} != -1 else None, PWM(Pin(${p("enb")}), freq=1000) if ${p("enb")} != -1 else None]`,
      "MS_PER_90 = 600   # how long a 90 degree spin takes: tune this", "speed = 100",
      "def motors(l, r):", "    for pin, on in zip(IN, (l > 0, l < 0, r > 0, r < 0)): pin.value(1 if on else 0)",
      "    for e, v in zip(EN, (l, r)):", "        if e: e.duty_u16(int(min(100, abs(v)) * 655))",
      "def run_for(l, r, ms):", "    motors(l, r); time.sleep_ms(int(ms)); motors(0, 0)");
    if (has("led")) L.push(`LED = Pin(${p("led")}, Pin.OUT)`, "LEDPWM = None");
    if (has("buzzer")) L.push(`BUZZ = PWM(Pin(${p("buzzer")})); BUZZ.duty_u16(0)`, "def tone(hz, ms):", "    BUZZ.freq(max(31, int(hz))); BUZZ.duty_u16(20000); time.sleep_ms(int(ms)); BUZZ.duty_u16(0)");
    if (has("distance")) L.push(`TRIG, ECHO = Pin(${p("trig")}, Pin.OUT), Pin(${p("echo")}, Pin.IN)`, "def distance():", "    TRIG.value(0); time.sleep_us(2); TRIG.value(1); time.sleep_us(10); TRIG.value(0)", "    us = time_pulse_us(ECHO, 1, 30000)", "    return us // 58 if us > 0 else 999");
    if (has("line")) L.push(`LINE = {"L": Pin(${p("line_l")}, Pin.IN), "R": Pin(${p("line_r")}, Pin.IN)}`);
    if (has("light")) L.push(`LIGHT = ADC(Pin(${p("light")}))`);
    if (has("touch")) L.push(`TOUCH = Pin(${p("touch")}, Pin.IN)`);
    if (has("buttons")) L.push(`BTN = {"A": Pin(${p("btn_a")}, Pin.IN, Pin.PULL_UP), "B": Pin(${p("btn_b")}, Pin.IN, Pin.PULL_UP)}`);
    if (has("matrix")) L.push("import neopixel", `NP = neopixel.NeoPixel(Pin(${p("neopixel")}), 35)`, "BRIGHT = 0.6", "def col(name): return tuple(int(v * BRIGHT) for v in COLORS.get(name, (255, 0, 0)))");
    if (has("servo")) L.push(`SERVO = PWM(Pin(${p("servo")}), freq=50)`, "def servo(angle): SERVO.duty_u16(int(1638 + max(0, min(180, angle)) / 180 * 6553))");
    if (has("oled")) L.push("import framebuf", "class OLED(framebuf.FrameBuffer):   # a tiny SSD1306 128x64 driver, so no extra file is needed",
      "    def __init__(s, i2c, addr=0x3C):", "        s.i2c, s.addr, s.buf = i2c, addr, bytearray(1024)", "        super().__init__(s.buf, 128, 64, framebuf.MONO_VLSB)",
      "        for c in (0xAE, 0xD5, 0x80, 0xA8, 0x3F, 0xD3, 0x00, 0x40, 0x8D, 0x14, 0x20, 0x00, 0xA1, 0xC8, 0xDA, 0x12, 0x81, 0xCF, 0xD9, 0xF1, 0xDB, 0x40, 0xA4, 0xA6, 0xAF): s.cmd(c)",
      "    def cmd(s, c): s.i2c.writeto(s.addr, bytes((0x80, c)))",
      "    def show(s):", "        for c in (0x21, 0, 127, 0x22, 0, 7): s.cmd(c)", "        s.i2c.writeto(s.addr, b\"\\x40\" + s.buf)",
      "try:", `    SCREEN = OLED(SoftI2C(sda=Pin(${p("sda")}), scl=Pin(${p("scl")})))`, "except Exception as e:", "    SCREEN = None; print(\"OLED not found:\", e)",
      "def oled_text(t):", "    if not SCREEN: return", "    SCREEN.fill(0)", "    for i in range(8): SCREEN.text(t[i * 16:(i + 1) * 16], 0, i * 8, 1)", "    SCREEN.show()",
      `oled_text(${JSON.stringify((cfg.name || "Robot").replace(/[^\x20-\x7e]/g, "").slice(0, 16) || "Robot")})`);
    L.push("", "def handle(line):", "    global speed" + (has("led") ? ", LEDPWM" : "") + (has("matrix") ? ", BRIGHT" : ""),
      "    t = line.strip().split(\" \", 2); c = t[0].upper() if t else \"\"; a = t[1] if len(t) > 1 else \"\"; b = t[2] if len(t) > 2 else \"\"",
      "    if c == \"PING\": return \"OK RobotStudio\"", "    if c == \"CAPS?\": return CAPS");
    if (has("wheels")) L.push(
      "    if c == \"M\":", "        s = -speed if a == \"B\" else speed; run_for(s, s, min(60000, int(b or 1000))); return \"OK\"",
      "    if c == \"T\":", "        ms = min(3600, int(b or 90)) * MS_PER_90 / 90", "        run_for(-speed, speed, ms) if a == \"L\" else run_for(speed, -speed, ms); return \"OK\"",
      "    if c == \"S\": motors(0, 0); return \"OK\"", "    if c == \"V\": speed = max(0, min(100, int(a or 100))); return \"OK\"",
      "    if c == \"GO\":", "        s = max(0, min(100, int(b or speed))); motors(*{\"F\": (s, s), \"B\": (-s, -s), \"L\": (-s, s), \"R\": (s, -s)}.get(a, (s, s))); return \"OK\"",
      "    if c == \"W\": motors(max(-100, min(100, int(a or 0))), max(-100, min(100, int(b or 0)))); return \"OK\"");
    else L.push("    if c == \"S\": return \"OK\"");
    if (has("led")) L.push("    if c == \"LED\": LED.value(1 if a == \"1\" else 0); return \"OK\"",
      "    if c == \"LB\":", "        LEDPWM = LEDPWM or PWM(LED, freq=1000); LEDPWM.duty_u16(int(max(0, min(100, int(a or 0))) * 655)); return \"OK\"");
    else if (has("matrix")) L.push("    if c == \"LED\":", "        v = col(b or \"white\") if a == \"1\" else (0, 0, 0)", "        for i in range(35): NP[i] = v", "        NP.write(); return \"OK\"");
    if (has("buzzer")) L.push("    if c == \"BEEP\": tone(880, int(a or 200)); return \"OK\"", "    if c == \"TONE\": tone(int(a or 440), int(b or 200)); return \"OK\"");
    if (has("distance")) L.push("    if c == \"D?\": return \"D %d\" % distance()");
    if (has("line")) L.push("    if c == \"IR?\": return \"D %d\" % LINE.get(a.upper(), LINE[\"L\"]).value()");
    if (has("light")) L.push("    if c == \"LIGHT?\": return \"D %d\" % (LIGHT.read_u16() * 100 // 65535)");
    if (has("touch")) L.push("    if c == \"TOUCH?\": return \"D %d\" % TOUCH.value()");
    if (has("buttons")) L.push("    if c == \"BTN?\": return \"D %d\" % (0 if BTN.get(a.upper(), BTN[\"A\"]).value() else 1)");
    if (has("matrix")) L.push(
      "    if c == \"MX\":", "        bits = a.replace(\",\", \"\"); v = col(b or \"red\")", "        for i in range(35): NP[i] = v if i < len(bits) and bits[i] == \"1\" else (0, 0, 0)", "        NP.write(); return \"OK\"",
      "    if c == \"PX\":", "        x = int(a); y, cname = (b.split(\" \") + [\"red\"])[:2]; y = int(y)", "        if 1 <= x <= 7 and 1 <= y <= 5: NP[(y - 1) * 7 + x - 1] = (0, 0, 0) if cname == \"off\" else col(cname); NP.write()", "        return \"OK\"",
      "    if c == \"CLR\":", "        for i in range(35): NP[i] = (0, 0, 0)", "        NP.write(); return \"OK\"",
      "    if c == \"SB\": BRIGHT = max(1, min(100, int(a or 60))) / 100; return \"OK\"");
    if (has("servo")) L.push("    if c == \"SERVO\": servo(int(b or 90)); return \"OK\"");
    if (has("oled")) L.push("    if c in (\"SAY\", \"TXT\"): oled_text(line.strip().split(\" \", 1)[1] if \" \" in line.strip() else \"\"); return \"OK\"", "    if c in (\"OCLR\", \"CLR\"): oled_text(\"\"); return \"OK\"");
    L.push("    return \"ERR unknown \" + c", "", "print(\"Robot Studio robot ready\")", "while True:", "    try:", "        line = sys.stdin.readline()", "        if line and line.strip(): print(handle(line))",
      "    except KeyboardInterrupt:", "        raise", "    except Exception as e:", "        print(\"ERR\", e)");
    return L.join("\n") + "\n";
  }

  /* ---------- micro:bit program (MicroPython, USB serial) ---------- */
  function microbit() {
    return `# Robot Studio for BBC micro:bit (MicroPython) · ${HEAD}
# 1. Open https://python.microbit.org, load this file, plug in the micro:bit and press "Send to micro:bit".
# 2. In Robot Studio pick the micro:bit car robot, choose 🔌 USB and press Connect.
# Works on a micro:bit alone (screen, buttons, tilt, light, sound on V2 / pin 0) and on a car:
CAR = "maqueen"   # "maqueen" (DFRobot Maqueen), "cutebot" (ElecFreaks Cutebot) or "none"
from microbit import *
import music, machine, utime

uart.init(baudrate=115200)   # USB serial; the REPL is off while this runs
CAPS = "CAPS matrix,led,buzzer,buttons,tilt,light" + (",wheels,line,distance" if CAR != "none" else "")
MS_PER_90 = 500
speed = 100

def motors(l, r):   # -100..100
    if CAR == "maqueen":
        for reg, v in ((0x00, l), (0x02, r)):
            i2c.write(0x10, bytes([reg, 0 if v >= 0 else 1, min(255, abs(int(v)) * 255 // 100)]))
    elif CAR == "cutebot":
        for m, v in ((0x01, l), (0x02, r)):
            i2c.write(0x10, bytes([m, 0x02 if v >= 0 else 0x01, min(100, abs(int(v))), 0]))

def run_for(l, r, ms):
    motors(l, r); sleep(int(ms)); motors(0, 0)

def distance():
    trig, echo = (pin1, pin2) if CAR == "maqueen" else (pin8, pin12)
    trig.write_digital(0); utime.sleep_us(2); trig.write_digital(1); utime.sleep_us(10); trig.write_digital(0)
    us = machine.time_pulse_us(echo, 1, 30000)
    return us // 58 if us > 0 else 999

def lamp(on, rgb=(255, 255, 255)):
    if CAR == "maqueen":
        pin8.write_digital(1 if on else 0); pin12.write_digital(1 if on else 0)
    elif CAR == "cutebot":
        c = rgb if on else (0, 0, 0)
        for reg in (0x04, 0x08): i2c.write(0x10, bytes([reg, c[0], c[1], c[2]]))

COLORS = ${JSON.stringify(RGB).replace(/\[/g, "(").replace(/\]/g, ")")}
bright = 9

def show_rows(rows):   # 7-wide rows from Robot Studio: the middle 5 columns fit the 5x5 screen
    img = Image(5, 5)
    for y in range(min(5, len(rows))):
        r = (rows[y] + "0000000")[:7][1:6]
        for x in range(5):
            img.set_pixel(x, y, bright if r[x] == "1" else 0)
    display.show(img)

def handle(line):
    global speed, bright
    t = line.strip().split(" ", 2); c = t[0].upper() if t else ""; a = t[1] if len(t) > 1 else ""; b = t[2] if len(t) > 2 else ""
    if c == "PING": return "OK RobotStudio micro:bit"
    if c == "CAPS?": return CAPS
    if c == "M":
        s = -speed if a == "B" else speed; run_for(s, s, min(60000, int(b or 1000))); return "OK"
    if c == "T":
        ms = min(3600, int(b or 90)) * MS_PER_90 // 90
        if a == "L": run_for(-speed, speed, ms)
        else: run_for(speed, -speed, ms)
        return "OK"
    if c == "S": motors(0, 0); return "OK"
    if c == "V": speed = max(0, min(100, int(a or 100))); return "OK"
    if c == "GO":
        s = max(0, min(100, int(b or speed)))
        l, r = {"F": (s, s), "B": (-s, -s), "L": (-s, s), "R": (s, -s)}.get(a, (s, s)); motors(l, r); return "OK"
    if c == "W": motors(int(a or 0), int(b or 0)); return "OK"
    if c == "LED": lamp(a == "1", COLORS.get(b, (255, 255, 255))); return "OK"
    if c == "BEEP": music.pitch(880, int(a or 200)); return "OK"
    if c == "TONE": music.pitch(max(31, int(a or 440)), int(b or 200)); return "OK"
    if c == "D?": return "D %d" % (distance() if CAR != "none" else 999)
    if c == "IR?":
        p = pin14 if a.upper() == "R" else pin13
        return "D %d" % (1 if CAR != "none" and p.read_digital() == 0 else 0)   # 0 = over a dark line on both cars
    if c == "LIGHT?": return "D %d" % (display.read_light_level() * 100 // 255)
    if c == "BTN?": return "D %d" % (button_b.is_pressed() if a.upper() == "B" else button_a.is_pressed())
    if c == "TOUCH?": return "D %d" % (pin_logo.is_touched() if hasattr(globals().get("pin_logo"), "is_touched") else 0)
    if c == "TILT?":
        x, y = accelerometer.get_x(), accelerometer.get_y()
        return "D %d" % {"left": x < -300, "right": x > 300, "forward": y < -300, "back": y > 300}.get(a, False)
    if c == "MX": show_rows(a.split(",")); return "OK"
    if c == "PX":
        x = int(a) - 2; y = int(b.split(" ")[0]) - 1
        if 0 <= x < 5 and 0 <= y < 5: display.set_pixel(x, y, 0 if b.endswith("off") else bright)
        return "OK"
    if c == "CLR": display.clear(); return "OK"
    if c == "SB": bright = max(1, min(9, int(a or 60) * 9 // 100)); return "OK"
    if c == "TXT": display.scroll((a + " " + b).strip()); return "OK"
    return "ERR unknown " + c

display.show(Image.HAPPY)
buf = b""
while True:
    data = uart.read()
    if data:
        buf += data
        while b"\\n" in buf:
            line, buf = buf.split(b"\\n", 1)
            line = str(line, "utf-8").strip()
            if line:
                try: uart.write(handle(line) + "\\n")
                except Exception as e: uart.write("ERR " + str(e) + "\\n")
    sleep(5)
`;
  }

  function pinConflicts(cfg) {
    const by = {};
    cfg.parts.forEach(id => { const p = PART_BY[id]; if (p) p.pins.forEach(([k, label]) => { const v = String(cfg.pins[k] == null ? "" : cfg.pins[k]).trim().toUpperCase(); if (!v || v === "-1") return; (by[v] = by[v] || []).push(p.name.replace(/^\S+\s/, "") + " (" + label + ")") }) });
    return Object.keys(by).filter(k => by[k].length > 1).map(k => ({ pin: k, uses: by[k] }));
  }
  function pinTable(cfg) {
    const rows = [["Part", "Pin name", "Board pin"]];
    cfg.parts.forEach(id => { const p = PART_BY[id]; if (p) p.pins.forEach(([k, label]) => rows.push([p.name.replace(/^\S+\s/, ""), label, String(cfg.pins[k])])) });
    return rows;
  }
  RS.firmware = {
    BOARDS, PARTS, ino, mpy, pinTable, pinConflicts, microbitCode: microbit,
    microbit: () => { dl("robot_studio_microbit.py", microbit(), "text/x-python"); toast("Saved robot_studio_microbit.py: open python.microbit.org, load it and Send to micro:bit") }
  };

  /* ---------- the builder ---------- */
  function load() { try { return JSON.parse(L.getItem("yrs-custom") || "null") } catch (e) { return null } }
  function openBuilder(opts) {
    const saved = load(), board0 = (opts && opts.board) || (saved && saved.board) || "uno";
    let cfg = Object.assign({ name: "My robot", board: board0, parts: ["wheels", "led", "buzzer", "distance"], pins: Object.assign({}, BOARDS[board0].pins), ble: false }, saved && saved.board === board0 ? saved : {});
    cfg.pins = Object.assign({}, BOARDS[cfg.board].pins, cfg.pins);   // pins for parts added later (like the OLED) get their defaults
    let d = $("#builderDlg"); if (!d) { d = document.createElement("dialog"); d.id = "builderDlg"; d.style.maxWidth = "min(760px,95vw)"; document.body.append(d) }
    const render = () => {
      const B = BOARDS[cfg.board];
      d.innerHTML = `<h3>🛠️ Build my own robot</h3>
        <div class="bld-top"><label>Name <input type="text" id="bName" value="${esc(cfg.name)}" maxlength="30"></label>
        <label>Board <select id="bBoard">${Object.entries(BOARDS).map(([k, b]) => `<option value="${k}"${k === cfg.board ? " selected" : ""}>${esc(b.name)}</option>`).join("")}</select></label>
        ${cfg.board === "esp32" ? `<label class="bchk"><input type="checkbox" id="bBle"${cfg.ble ? " checked" : ""}> 🔵 Bluetooth (Arduino firmware)</label>` : ""}</div>
        <div class="bld-parts">${PARTS.map(p => `<div class="bpart${cfg.parts.includes(p.id) ? " on" : ""}"><label class="bchk"><input type="checkbox" data-part="${p.id}"${cfg.parts.includes(p.id) ? " checked" : ""}> <b>${esc(p.name)}</b></label>
          <div class="bpins">${p.pins.map(([k, label]) => `<label>${esc(label)} <input type="text" data-pin="${k}" value="${esc(cfg.pins[k])}" size="4"></label>`).join("")}</div>${p.note ? `<small>${esc(p.note)}</small>` : ""}</div>`).join("")}</div>
        <div id="bWarn" class="bwarn" role="status"></div>
        <div class="row" style="justify-content:flex-start">
          ${B.lang.includes("ino") ? '<button class="db" id="bIno">⬇ Arduino firmware (.ino)</button>' : ""}
          ${B.lang.includes("mpy") ? '<button class="db" id="bMpy">⬇ MicroPython firmware (main.py)</button>' : ""}
          <button class="db" id="bPins">⬇ Pin table</button><span style="flex:1"></span><button class="db" id="bClose">Close</button><button class="db pri" id="bUse">Use this robot</button></div>`;
      d.querySelectorAll("[data-pin]").forEach(i => i.oninput = () => { read(); warn() });
      warn();
      $("#bBoard").onchange = e => { read(); cfg.board = e.target.value; cfg.pins = Object.assign({}, BOARDS[cfg.board].pins); render() };
      d.querySelectorAll("[data-part]").forEach(c => c.onchange = () => { read(); render() });
      $("#bClose").onclick = () => d.close();
      if ($("#bIno")) $("#bIno").onclick = () => { read(); const f = fname() + ".ino"; dl(f, ino(cfg)); toast("Saved " + f + ": open it in the Arduino IDE (it makes a folder with the same name) and press Upload") };
      if ($("#bMpy")) $("#bMpy").onclick = () => { read(); dl("main.py", mpy(cfg), "text/x-python"); toast("Saved main.py: save it on the board with Thonny, then restart the board") };
      $("#bPins").onclick = () => { read(); const rows = pinTable(cfg); dl(fname() + "_pins.csv", rows.map(r => r.map(x => '"' + String(x).replace(/"/g, '""') + '"').join(",")).join("\n") + "\n", "text/csv"); toast("Saved the pin table (opens in Excel or Google Sheets)") };
      $("#bUse").onclick = () => { read(); save(); d.close(); if (RS.setProfile) RS.setProfile("custom", "pick"); toast("Using " + cfg.name + ". Upload its firmware, then press Connect.") };
    };
    // two parts on one pin don't work: say which ones (the OLED's SDA/SCL can share with other I2C parts only)
    const warn = () => {
      const w = $("#bWarn"); if (!w) return; const r = pinConflicts(cfg);
      w.innerHTML = r.length ? "⚠️ " + r.map(x => `Pin <b>${esc(x.pin)}</b> is used by ${x.uses.map(esc).join(" and ")}`).join("<br>⚠️ ") + ". Change one of them so both parts work." : "";
    };
    const fname = () => (cfg.name || "my_robot").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "") || "my_robot";
    const read = () => {
      const n = $("#bName"); if (n) cfg.name = n.value.trim() || "My robot";
      const b = $("#bBle"); cfg.ble = !!(b && b.checked);
      cfg.parts = [...d.querySelectorAll("[data-part]")].filter(c => c.checked).map(c => c.dataset.part);
      d.querySelectorAll("[data-pin]").forEach(i => { const v = i.value.trim(); cfg.pins[i.dataset.pin] = /^-?\d+$/.test(v) ? +v : v });
    };
    const save = () => { const parts = cfg.parts.concat(cfg.parts.includes("matrix") && !cfg.parts.includes("led") ? ["led"] : []).concat(["voice"]); L.setItem("yrs-custom", JSON.stringify(Object.assign({}, cfg, { parts, partsPicked: cfg.parts, boardName: BOARDS[cfg.board].name, matrix: cfg.parts.includes("matrix") ? { w: 7, h: 5 } : null }))) };
    if (saved && saved.partsPicked) cfg.parts = saved.partsPicked.slice();
    render(); if (!d.open) d.showModal();
  }
  RS.openBuilder = openBuilder;
  const css = document.createElement("style");
  css.textContent = `.bld-top{display:flex;gap:12px;flex-wrap:wrap;align-items:flex-end;margin-bottom:10px}.bld-top label{display:flex;flex-direction:column;font-size:12px;color:var(--md-on-surface-variant);gap:4px}
  dialog .bld-top input[type=text],.bld-top select{width:auto;min-width:200px;border-bottom:1px solid var(--md-outline);height:40px;border-radius:8px;border:1px solid var(--md-outline);padding:0 10px;background:var(--md-surface);color:var(--md-on-surface);font:400 14px var(--font)}
  .bld-parts{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:8px;max-height:52vh;overflow:auto}
  .bpart{background:var(--md-surface);border-radius:14px;padding:10px 12px;font-size:13px;border:1px solid var(--md-outline-variant)}.bpart.on{border-color:var(--md-primary)}
  .bpart small{display:block;color:var(--md-on-surface-variant);margin-top:6px;font-size:11.5px;line-height:1.35}.bpart:not(.on) .bpins{opacity:.45}
  .bpins{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}.bpins label{display:flex;gap:4px;align-items:center;font-size:12px;white-space:nowrap}dialog .bpins input[type=text]{width:52px;height:28px;font-size:13px;border-radius:6px;border:1px solid var(--md-outline-variant);padding:0 6px;background:var(--md-scl);color:var(--md-on-surface)}
  .bwarn{font-size:13px;color:var(--md-error,#b3261e);margin-top:8px;line-height:1.45}.bwarn:empty{display:none}
  .bchk{display:flex!important;flex-direction:row!important;gap:8px;align-items:center;font-size:13px!important;color:var(--md-on-surface)!important}.bchk input{accent-color:var(--md-primary);width:18px;height:18px}`;
  document.head.append(css);
})();
