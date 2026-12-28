/*
  Yathin Robot firmware (Arduino Uno/Nano or ESP32)
  Drives an L298N-style motor driver (2 motors), an LED and an HC-SR04 distance sensor from simple text commands,
  sent by Yathin Robot Studio (Web Serial), yathin_robot.py (--serial), or the Serial Monitor (115200 baud, newline).

  Commands                  Reply
    M F 1000   forward 1000 ms     OK
    M B 1000   back 1000 ms        OK
    T L 90     turn left 90°       OK
    T R 90     turn right 90°      OK
    S          stop                OK
    LED 1 / LED 0                  OK
    D?         distance in cm      D 23   (999 = nothing in range)
    BEEP 200   buzzer for 200 ms   OK     (active buzzer on PIN_BUZZ; optional)
    PING                           OK Yathin Robot
    CAPS?      which parts         CAPS wheels,led,buzzer,distance
    V 60       speed 60%           OK
    GO F 60    keep going (F/B/L/R) at 60% until S    OK
    W 40 -40   left/right wheel speed -100..100       OK
    TONE 440 200   tone Hz for ms  OK     (passive buzzer)
  Sending S while a move is running stops it right away. Moving forward stops by itself if something is closer than SAFE_CM.

  ESP32 bonus: Bluetooth is on (USE_BLE): Robot Studio's 🔵 Bluetooth finds it as "Yathin Robot" (Nordic UART).
  Works with the ESP32 board package 2.x/3.x (BLEDevice) and 4.x (BLE library).
  ESP32 bonus: uncomment USE_WIFI to also take the same commands over Wi-Fi:  http://<esp32-ip>/cmd?c=M%20F%201000

  Wiring (L298N): ENA->PIN_ENA, IN1/IN2 -> left motor, IN3/IN4 -> right motor, ENB->PIN_ENB, motor battery to 12V/VS,
  battery - to GND AND Arduino GND (shared ground!). HC-SR04: VCC 5V, GND, TRIG->PIN_TRIG, ECHO->PIN_ECHO
  (on ESP32 put a 1k/2k voltage divider on ECHO: it's 5 V). LED: PIN_LED -> 220 ohm -> LED -> GND.

  Yathin AI · Part of Yathin Looops · Created by Yathin Pedamallu
*/
// #define USE_WIFI          // ESP32 only. Wi-Fi turns Bluetooth off: both don't fit in the ESP32's normal app space
// #define WIFI_AND_BLE      // keep both: also pick Tools > Partition Scheme > Huge APP in the Arduino IDE
#if defined(ESP32)
#define USE_BLE               // ESP32 only: Bluetooth (comment out to turn it off)
#else
#undef USE_WIFI               // Wi-Fi needs an ESP32
#endif
#if defined(USE_WIFI) && defined(USE_BLE) && !defined(WIFI_AND_BLE)
#undef USE_BLE
#endif
#if defined(ESP32)
const int PIN_ENA = 14, PIN_IN1 = 27, PIN_IN2 = 26, PIN_IN3 = 25, PIN_IN4 = 33, PIN_ENB = 32, PIN_LED = 2, PIN_TRIG = 5, PIN_ECHO = 18, PIN_BUZZ = 4;
#else
const int PIN_ENA = 5, PIN_IN1 = 7, PIN_IN2 = 8, PIN_IN3 = 9, PIN_IN4 = 10, PIN_ENB = 6, PIN_LED = 13, PIN_TRIG = 11, PIN_ECHO = 12, PIN_BUZZ = 4;
#endif
int SPEED = 200;            // 0-255
int MS_PER_90 = 600;        // how long a 90° spin takes: tune this for your robot
int SAFE_CM = 8;            // stop moving forward when something is this close (0 = off)

#ifdef USE_WIFI
#include <WiFi.h>
#include <WebServer.h>
const char* WIFI_NAME = "your-wifi";
const char* WIFI_PASS = "your-password";
WebServer server(80);
#endif
#ifdef USE_BLE
#if ESP_ARDUINO_VERSION_MAJOR >= 4
#include <BLE.h>
BLEStream bleSerial;   // Nordic UART service
void bleReply(String r) { bleSerial.print(r + "\n"); }
#else
#include <BLEDevice.h>
#include <BLEServer.h>
#include <BLE2902.h>
#define NUS "6e400001-b5a3-f393-e0a9-e50e24dcca9e"
#define NUS_RX "6e400002-b5a3-f393-e0a9-e50e24dcca9e"
#define NUS_TX "6e400003-b5a3-f393-e0a9-e50e24dcca9e"
BLECharacteristic* txChar = nullptr; bool bleOn = false; String bleIn;
class ServerCB : public BLEServerCallbacks { void onConnect(BLEServer*) { bleOn = true; } void onDisconnect(BLEServer* s) { bleOn = false; s->getAdvertising()->start(); } };
class RxCB : public BLECharacteristicCallbacks { void onWrite(BLECharacteristic* ch) { String v = ch->getValue().c_str(); bleIn += v; } };
void bleReply(String r) { if (!bleOn || !txChar) return; r += "\n"; for (unsigned int i = 0; i < r.length(); i += 20) { String part = r.substring(i, i + 20); txChar->setValue((uint8_t*)part.c_str(), part.length()); txChar->notify(); delay(5); } }
#endif
String bleBuf;
#endif

void motors(int l, int r) {   // -1 back, 0 stop, 1 forward for each side
  digitalWrite(PIN_IN1, l > 0); digitalWrite(PIN_IN2, l < 0);
  digitalWrite(PIN_IN3, r > 0); digitalWrite(PIN_IN4, r < 0);
  analogWrite(PIN_ENA, l ? SPEED : 0); analogWrite(PIN_ENB, r ? SPEED : 0);
}

void wheels(int l, int r) {   // -100..100 for each side
  digitalWrite(PIN_IN1, l > 0); digitalWrite(PIN_IN2, l < 0);
  digitalWrite(PIN_IN3, r > 0); digitalWrite(PIN_IN4, r < 0);
  analogWrite(PIN_ENA, constrain(abs(l), 0, 100) * 255 / 100); analogWrite(PIN_ENB, constrain(abs(r), 0, 100) * 255 / 100);
}

long distanceCm() {
  digitalWrite(PIN_TRIG, LOW); delayMicroseconds(2);
  digitalWrite(PIN_TRIG, HIGH); delayMicroseconds(10); digitalWrite(PIN_TRIG, LOW);
  long us = pulseIn(PIN_ECHO, HIGH, 25000);   // ~4 m max
  return us == 0 ? 999 : us / 58;
}

bool stopRequested() {   // an "S" waiting on the serial line cancels the current move
  if (Serial.available() && Serial.peek() == 'S') return true;
  return false;
}

String runFor(int l, int r, unsigned long ms, bool forward) {
  motors(l, r);
  unsigned long t0 = millis();
  while (millis() - t0 < ms) {
    if (stopRequested()) break;
    if (forward && SAFE_CM > 0 && distanceCm() < SAFE_CM) { motors(0, 0); return "OK obstacle"; }
#ifdef USE_WIFI
    server.handleClient();
#endif
    delay(10);
  }
  motors(0, 0);
  return "OK";
}

String command(String line) {
  line.trim();
  if (!line.length()) return "";
  String c = line, a = "", b = "";
  int s1 = line.indexOf(' ');
  if (s1 > 0) { c = line.substring(0, s1); String rest = line.substring(s1 + 1); rest.trim(); int s2 = rest.indexOf(' '); a = s2 > 0 ? rest.substring(0, s2) : rest; b = s2 > 0 ? rest.substring(s2 + 1) : ""; }
  c.toUpperCase(); a.toUpperCase();
  if (c == "M") { unsigned long ms = constrain(b.toInt(), 0, 10000); return a == "F" ? runFor(1, 1, ms, true) : runFor(-1, -1, ms, false); }
  if (c == "T") { unsigned long ms = (unsigned long)constrain(b.toInt(), 0, 360) * MS_PER_90 / 90; return a == "L" ? runFor(-1, 1, ms, false) : runFor(1, -1, ms, false); }
  if (c == "S") { motors(0, 0); return "OK"; }
  if (c == "LED") { digitalWrite(PIN_LED, a == "1" || a == "ON" ? HIGH : LOW); return "OK"; }
  if (c == "D?") return "D " + String(distanceCm());
  if (c == "BEEP") { digitalWrite(PIN_BUZZ, HIGH); delay(constrain(a.length() ? a.toInt() : 200, 10, 2000)); digitalWrite(PIN_BUZZ, LOW); return "OK"; }
  if (c == "PING") return "OK Yathin Robot";
  if (c == "CAPS?") return "CAPS wheels,led,buzzer,distance";
  if (c == "V") { SPEED = constrain(a.toInt(), 0, 100) * 255 / 100; return "OK"; }
  if (c == "GO") { int s = b.length() ? constrain(b.toInt(), 0, 100) : SPEED * 100 / 255; if (a == "F") wheels(s, s); else if (a == "B") wheels(-s, -s); else if (a == "L") wheels(-s, s); else wheels(s, -s); return "OK"; }
  if (c == "W") { wheels(constrain(a.toInt(), -100, 100), constrain(b.toInt(), -100, 100)); return "OK"; }
  if (c == "TONE") { tone(PIN_BUZZ, constrain(a.toInt(), 31, 10000), constrain(b.toInt(), 10, 5000)); delay(constrain(b.toInt(), 10, 5000)); noTone(PIN_BUZZ); return "OK"; }
  if (c == "LB") { analogWrite(PIN_LED, constrain(a.toInt(), 0, 100) * 255 / 100); return "OK"; }
  return "ERR unknown command";
}

void setup() {
  Serial.begin(115200);
  int outs[] = {PIN_ENA, PIN_IN1, PIN_IN2, PIN_IN3, PIN_IN4, PIN_ENB, PIN_LED, PIN_TRIG, PIN_BUZZ};
  for (int p : outs) pinMode(p, OUTPUT);
  pinMode(PIN_ECHO, INPUT);
  motors(0, 0);
#ifdef USE_WIFI
  WiFi.begin(WIFI_NAME, WIFI_PASS);
  for (int i = 0; i < 40 && WiFi.status() != WL_CONNECTED; i++) delay(250);
  server.on("/cmd", []() {
    String out = "";
    for (int i = 0; i < server.args(); i++) if (server.argName(i) == "c") out += command(server.arg(i)) + "\n";
    server.sendHeader("Access-Control-Allow-Origin", "*");
    server.sendHeader("Access-Control-Allow-Private-Network", "true");
    server.send(200, "text/plain", out.length() ? out : "ERR empty");
  });
  server.on("/status", []() { server.sendHeader("Access-Control-Allow-Origin", "*"); server.send(200, "application/json", "{\"ok\":true,\"name\":\"Yathin Robot\"}"); });
  server.begin();
  Serial.print("Wi-Fi IP: "); Serial.println(WiFi.localIP());
#endif
#ifdef USE_BLE
#if ESP_ARDUINO_VERSION_MAJOR >= 4
  bleSerial.begin("Yathin Robot");
#else
  BLEDevice::init("Yathin Robot");
  BLEServer* srv = BLEDevice::createServer(); srv->setCallbacks(new ServerCB());
  BLEService* svc = srv->createService(NUS);
  txChar = svc->createCharacteristic(NUS_TX, BLECharacteristic::PROPERTY_NOTIFY); txChar->addDescriptor(new BLE2902());
  BLECharacteristic* rx = svc->createCharacteristic(NUS_RX, BLECharacteristic::PROPERTY_WRITE | BLECharacteristic::PROPERTY_WRITE_NR); rx->setCallbacks(new RxCB());
  svc->start(); srv->getAdvertising()->addServiceUUID(NUS); srv->getAdvertising()->start();
#endif
#endif
  Serial.println("OK Yathin Robot ready");
}

void loop() {
  if (Serial.available()) {
    String line = Serial.readStringUntil('\n');
    String r = command(line);
    if (r.length()) Serial.println(r);
  }
#ifdef USE_WIFI
  server.handleClient();
#endif
#ifdef USE_BLE
#if ESP_ARDUINO_VERSION_MAJOR >= 4
  while (bleSerial.available()) { int ch = bleSerial.read(); if (ch >= 0 && bleBuf.length() < 200) bleBuf += (char)ch; }
#else
  if (bleIn.length()) { bleBuf += bleIn; bleIn = ""; }
#endif
  int nl = bleBuf.indexOf('\n');
  if (nl >= 0) { String line = bleBuf.substring(0, nl); bleBuf = bleBuf.substring(nl + 1); String r = command(line); if (r.length()) bleReply(r); }
#endif
}
