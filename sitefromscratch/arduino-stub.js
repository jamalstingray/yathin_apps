/* Site from Scratch · Arduino check: a small pretend Arduino (pins, Serial, delay, millis…) in C++, so a sketch can be compiled by a real
   C++ compiler (clang, in the browser) and then run here on a pretend clock: delay() doesn't really wait, every pin change is printed.
   It checks the code; it does not make a file for the board (upload with the Arduino IDE). Made by Yathin Pedamallu · Part of Yathin Looops */
export const KNOWN_LIBS = ["Arduino.h", "Servo.h", "ESP32Servo.h", "Wire.h", "SPI.h", "Adafruit_NeoPixel.h", "math.h", "stdlib.h", "string.h", "avr/pgmspace.h"];

const STUB = String.raw`
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <cmath>
#include <string>
#include <cstdint>
#include <cctype>
typedef uint8_t byte; typedef bool boolean; typedef unsigned int word;
#define HIGH 1
#define LOW 0
#define INPUT 0
#define OUTPUT 1
#define INPUT_PULLUP 2
#define LED_BUILTIN __LED
#define A0 14
#define A1 15
#define A2 16
#define A3 17
#define A4 18
#define A5 19
#define A6 20
#define A7 21
#define PI 3.14159265358979
#define HALF_PI 1.5707963267949
#define TWO_PI 6.28318530717959
#define DEG_TO_RAD 0.0174532925199433
#define RAD_TO_DEG 57.2957795130823
#define DEC 10
#define HEX 16
#define BIN 2
#define F(s) (s)
#define PROGMEM
#define bitRead(v, b) (((v) >> (b)) & 1)
#define bitSet(v, b) ((v) |= (1UL << (b)))
#define bitClear(v, b) ((v) &= ~(1UL << (b)))
#define lowByte(w) ((uint8_t)((w) & 0xff))
#define highByte(w) ((uint8_t)((w) >> 8))
#define sq(x) ((x) * (x))
static unsigned long __now = 0; static long __steps = 0; static int __pins[64]; static int __mode[64];
static void __t() { std::printf("[%6.3fs] ", __now / 1000.0); }
static void __tick(unsigned long ms) { __now += ms; if (++__steps > 200000 || __now > __LIMIT) { std::printf("\n… pretend time is up (%lu s): the board would keep going.\n", __now / 1000); std::exit(0); } }
static const char* __pn(int p) { static char b[8]; if (p >= 14 && p <= 21) std::snprintf(b, 8, "A%d", p - 14); else std::snprintf(b, 8, "%d", p); return b; }
void pinMode(int p, int m) { if (p >= 0 && p < 64) __mode[p] = m; }
void digitalWrite(int p, int v) { if (p < 0 || p >= 64) return; if (__mode[p] != 1) { __t(); std::printf("⚠️ pin %s: digitalWrite but pinMode(%s, OUTPUT) was never set\n", __pn(p), __pn(p)); __mode[p] = 1; } if (__pins[p] != (v ? 1 : 0)) { __pins[p] = v ? 1 : 0; __t(); std::printf("pin %s → %s\n", __pn(p), v ? "HIGH" : "LOW"); } }
int digitalRead(int p) { __tick(0); return (p >= 0 && p < 64 && __mode[p] == 2) ? 1 : 0; }
int analogRead(int p) { __tick(0); return 512; }
void analogWrite(int p, int v) { __t(); std::printf("pin %s → PWM %d\n", __pn(p), v); }
void delay(unsigned long ms) { __tick(ms); }
void delayMicroseconds(unsigned int us) { __tick(us / 1000); }
unsigned long millis() { __tick(0); return __now; }
unsigned long micros() { __tick(0); return __now * 1000; }
unsigned long pulseIn(int, int, unsigned long = 1000000) { __tick(1); return 1160; }
void tone(int p, unsigned int f, unsigned long d = 0) { __t(); std::printf("🔔 tone on pin %s: %u Hz\n", __pn(p), f); }
void noTone(int) { }
long random(long a, long b) { return a + std::rand() % (b > a ? b - a : 1); }
long random(long b) { return random(0, b); }
void randomSeed(unsigned long s) { std::srand(s); }
long map(long x, long a, long b, long c, long d) { return (x - a) * (d - c) / (b - a) + c; }
template <class T, class L, class H> T constrain(T x, L a, H b) { return x < a ? a : (x > b ? b : x); }
template <class A, class B> auto min(A a, B b) -> decltype(a < b ? a : b) { return a < b ? a : b; }
template <class A, class B> auto max(A a, B b) -> decltype(a > b ? a : b) { return a > b ? a : b; }
class String {
 public: std::string s;
  String() {} String(const char* c) : s(c ? c : "") {} String(const std::string& x) : s(x) {} String(char c) : s(1, c) {}
  String(int v, int base = 10) { char b[40]; if (base == 16) std::snprintf(b, 40, "%x", v); else std::snprintf(b, 40, "%d", v); s = b; }
  String(unsigned int v) { s = std::to_string(v); } String(long v) { s = std::to_string(v); } String(unsigned long v) { s = std::to_string(v); }
  String(double v, int d = 2) { char b[40]; std::snprintf(b, 40, "%.*f", d, v); s = b; }
  unsigned int length() const { return s.size(); } const char* c_str() const { return s.c_str(); }
  String operator+(const String& o) const { return String(s + o.s); } String& operator+=(const String& o) { s += o.s; return *this; }
  bool operator==(const String& o) const { return s == o.s; } bool operator!=(const String& o) const { return s != o.s; }
  char operator[](unsigned int i) const { return i < s.size() ? s[i] : 0; } char charAt(unsigned int i) const { return (*this)[i]; }
  int toInt() const { return std::atoi(s.c_str()); } float toFloat() const { return std::atof(s.c_str()); }
  String substring(unsigned int a, unsigned int b = 1u << 30) const { if (a > s.size()) return String(); return String(s.substr(a, (b > s.size() ? s.size() : b) - a)); }
  int indexOf(char c) const { auto p = s.find(c); return p == std::string::npos ? -1 : (int)p; } int indexOf(const String& t) const { auto p = s.find(t.s); return p == std::string::npos ? -1 : (int)p; }
  void trim() { while (!s.empty() && std::isspace((unsigned char)s.back())) s.pop_back(); while (!s.empty() && std::isspace((unsigned char)s[0])) s.erase(0, 1); }
  void toUpperCase() { for (auto& c : s) c = std::toupper(c); } void toLowerCase() { for (auto& c : s) c = std::tolower(c); }
  bool startsWith(const String& t) const { return s.rfind(t.s, 0) == 0; } bool concat(const String& t) { s += t.s; return true; }
};
inline String operator+(const char* a, const String& b) { return String(a) + b; }
class __Serial {
  bool on = false; void need() { if (!on) { on = true; __t(); std::printf("⚠️ Serial used before Serial.begin(...)\n"); } }
 public:
  void begin(long b) { on = true; }
  void begin(long b, int) { on = true; }
  template <class T> void print(T v) { need(); out(v); std::fflush(stdout); }
  void print(double v, int d) { need(); std::printf("%.*f", d, v); }
  template <class T> void println(T v) { need(); out(v); std::printf("\n"); }
  void println(double v, int d) { need(); std::printf("%.*f\n", d, v); }
  void println() { std::printf("\n"); }
  void out(const char* v) { std::printf("%s", v); } void out(const String& v) { std::printf("%s", v.c_str()); } void out(char v) { std::printf("%c", v); }
  void out(int v) { std::printf("%d", v); } void out(unsigned int v) { std::printf("%u", v); } void out(long v) { std::printf("%ld", v); } void out(unsigned long v) { std::printf("%lu", v); }
  void out(double v) { std::printf("%.2f", v); } void out(float v) { std::printf("%.2f", v); } void out(bool v) { std::printf("%d", v ? 1 : 0); } void out(unsigned char v) { std::printf("%u", v); }
  int available() { __tick(0); return 0; } int read() { return -1; } int peek() { return -1; } long parseInt() { return 0; } float parseFloat() { return 0; }
  String readString() { return String(); } String readStringUntil(char) { return String(); } void write(int c) { std::printf("%c", c); } void flush() {}
  operator bool() { return true; }
} Serial;
class Servo { int p = -1; public: void attach(int pin, int = 0, int = 0) { p = pin; } void write(int a) { __t(); std::printf("🦾 servo on pin %s → %d°\n", __pn(p), a); } int read() { return 90; } void detach() {} bool attached() { return p >= 0; } };
class Adafruit_NeoPixel { int n; public: Adafruit_NeoPixel(int c, int, int = 0) : n(c) {} void begin() {} void show() { __t(); std::printf("🌈 LED strip updated (%d LEDs)\n", n); } void setPixelColor(int, uint32_t) {} void setPixelColor(int, int, int, int) {} void clear() {} void setBrightness(int) {} static uint32_t Color(int r, int g, int b) { return (r << 16) | (g << 8) | b; } int numPixels() { return n; } };
#define NEO_GRB 0
#define NEO_KHZ800 0
class __Wire { public: void begin(int = 0, int = 0) {} void beginTransmission(int) {} int endTransmission() { return 0; } void write(int) {} int requestFrom(int, int) { return 0; } int read() { return 0; } int available() { return 0; } } Wire;
void setup(); void loop();
`;
const MAIN = `
int main() { std::printf("▶ Pretend board started\\n"); setup(); for (;;) { loop(); __tick(0); } }
`;

// Arduino makes the function prototypes for you, so a function can be used before it is written: do the same
function prototypes(src) {
  const noC = src.replace(/\/\*[\s\S]*?\*\//g, m => m.replace(/[^\n]/g, " ")).replace(/\/\/.*$/gm, "").replace(/"(?:\\.|[^"\\])*"/g, '""');
  const out = [], re = /^[ \t]*((?:static\s+|inline\s+|unsigned\s+|const\s+)*[A-Za-z_][\w:<>]*[\s*&]+)([A-Za-z_]\w*)\s*\(([^;{}()]*)\)\s*\{/gm;
  let m, depth = 0, last = 0;
  while ((m = re.exec(noC))) {
    for (let i = last; i < m.index; i++) { if (noC[i] === "{") depth++; else if (noC[i] === "}") depth-- } last = m.index;
    if (depth !== 0) continue;
    const ret = m[1].trim(), name = m[2];
    if (/^(if|for|while|switch|return|else|do)$/.test(name) || /^(return|else|new)\b/.test(ret) || name === "setup" || name === "loop") continue;
    out.push(ret + " " + name + "(" + m[3].replace(/=\s*[^,]+/g, "") + ");");
  }
  return out.join("\n");
}

/* the whole C++ program: pretend Arduino + your sketch (errors point at your sketch's own lines) */
export function buildCheck(sketch, opts = {}) {
  const unknown = [];
  const body = sketch.replace(/^\s*#\s*include\s*[<"]([^>"]+)[>"].*$/gm, (m, lib) => { if (!KNOWN_LIBS.includes(lib)) unknown.push(lib); return "" });
  const led = opts.board === "esp32" ? 2 : opts.board === "pico" ? 25 : 13;
  const src = "#define __LED " + led + "\n#define __LIMIT " + (opts.seconds || 10) * 1000 + "UL\n" + STUB + prototypes(body) + '\n#line 1 "' + (opts.name || "sketch.ino") + '"\n' + body + "\n" + MAIN;
  return { src, unknown, hasSetup: /\bvoid\s+setup\s*\(/.test(body), hasLoop: /\bvoid\s+loop\s*\(/.test(body) };
}
