/* Site from Scratch modes: what you are making. Made by Yathin Pedamallu · Part of Yathin Looops.
   🌐 Website (live preview) · 🖥️ Program (console) · 🤖 Robot (code a real robot or the simulator) · 🛠️ Homemade Bot (pick board + parts +
   pins, get firmware, then drive it) · 🎮 Game (canvas games in the preview) · 🔌 Arduino & MicroPython (board code: check, download, put on a board) ·
   📊 Data (SQL notebook). A project remembers its mode; old projects are Website or Program by their language. */
import { LANGS, BY_ID } from "./langs.js";

export const MODES = [
  { id: "web", icon: "🌐", name: "Website", short: "Website", sub: "Pages with a live preview", langs: () => LANGS.filter(l => l.kind === "web").map(l => l.id), lang: "web" },
  { id: "program", icon: "🖥️", name: "Program", short: "Program", sub: "Python, C++, Java… in the console", langs: () => LANGS.filter(l => l.kind === "run").map(l => l.id), lang: "python" },
  { id: "robot", icon: "🤖", name: "Robot", short: "Robot", sub: "Connect a robot and code it", langs: () => ["python", "javascript"], lang: "python" },
  { id: "bot", icon: "🛠️", name: "Homemade Bot", short: "Homemade Bot", sub: "Your board, parts and pins", langs: () => ["python", "javascript"], lang: "python" },
  { id: "game", icon: "🎮", name: "Game", short: "Game", sub: "Canvas games: keys and touch", langs: () => ["web"], lang: "web" },
  { id: "firmware", icon: "🔌", name: "Arduino & MicroPython", short: "Arduino", sub: "Code that lives on a board", langs: () => ["arduino", "micropython"], lang: "arduino" },
  { id: "data", icon: "📊", name: "Data notebook", short: "Data", sub: "SQL cells with tables", langs: () => ["sql"], lang: "sql" }
];
export const MODE = Object.fromEntries(MODES.map(m => [m.id, m]));
export function modeOf(p) { if (p && p.mode && MODE[p.mode]) return p.mode; const L = p && BY_ID[p.lang]; return L && L.kind === "run" ? "program" : L && L.kind === "fw" ? "firmware" : "web" }
export const isRobotMode = m => m === "robot" || m === "bot";

/* ---------- starters ---------- */
const ROBOT_PY = `# 🤖 Robot mode: this code drives a real robot, or the simulator on the right.
# Pick your robot and how it connects (USB cable, Bluetooth or Wi-Fi), press Connect, then ▶ Run.
# The robot: robot.forward(secs) robot.back(secs) robot.left(deg) robot.right(deg) robot.stop()
#   robot.led("green") robot.beep() robot.say("hi") robot.distance() robot.line("left") robot.wait(secs)

robot.led("green")
robot.say("Hello! I am a robot.")
robot.beep()

# drive a square
for i in range(4):
    robot.forward(0.8)
    robot.left(90)

# look in front of you
d = robot.distance()
print("Distance:", d, "cm")
if d < 30:
    robot.say("Something is close!")
    robot.back(0.5)

robot.led("off")
`;
const ROBOT_JS = `// 🤖 Robot mode: this code drives a real robot, or the simulator on the right.
// Pick your robot and how it connects (USB cable, Bluetooth or Wi-Fi), press Connect, then ▶ Run.
// The robot: robot.forward(secs) robot.back(secs) robot.left(deg) robot.right(deg) robot.stop()
//   robot.led("green") robot.beep() robot.say("hi") robot.distance() robot.line("left") robot.wait(secs)

robot.led("green");
robot.say("Hello! I am a robot.");
robot.beep();

// drive a square
for (let i = 0; i < 4; i++) {
  robot.forward(0.8);
  robot.left(90);
}

// look in front of you
let d = robot.distance();
console.log("Distance: " + d + " cm");
if (d < 30) {
  robot.say("Something is close!");
  robot.back(0.5);
}

robot.led("off");
`;
const BOT_PY = `# 🛠️ Homemade Bot: build your robot on the right (board, parts, pins),
# press ✨ Make firmware and put it on your board once. Then connect and ▶ Run this code.

robot.led("blue")
robot.beep()

# drive until something is close, then turn away (10 times)
for i in range(10):
    if robot.distance() < 25:
        robot.beep()
        robot.back(0.3)
        robot.right(90)
    else:
        robot.forward(0.5)

robot.stop()
robot.led("off")
`;
const BOT_JS = `// 🛠️ Homemade Bot: build your robot on the right (board, parts, pins),
// press ✨ Make firmware and put it on your board once. Then connect and ▶ Run this code.

robot.led("blue");
robot.beep();

// drive until something is close, then turn away (10 times)
for (let i = 0; i < 10; i++) {
  if (robot.distance() < 25) {
    robot.beep();
    robot.back(0.3);
    robot.right(90);
  } else {
    robot.forward(0.5);
  }
}

robot.stop();
robot.led("off");
`;
export const ARDUINO_SKETCH = `// 🔌 Arduino: this code runs on the board itself.
// ▶ Run checks it with a real C++ compiler and simulates it here (pins and Serial).
// Then ⬇ Download it and press Upload in the Arduino IDE.

const int LED = LED_BUILTIN;   // pin 13 on an Uno or Nano

void setup() {
  pinMode(LED, OUTPUT);
  Serial.begin(115200);
  Serial.println("Hello from my Arduino!");
}

int count = 0;

void loop() {
  digitalWrite(LED, HIGH);   // light on
  delay(500);
  digitalWrite(LED, LOW);    // light off
  delay(500);
  count = count + 1;
  Serial.print("Blinks: ");
  Serial.println(count);
}
`;
export const MPY_MAIN = `# 🔌 MicroPython: this code runs on a Raspberry Pi Pico or an ESP32.
# ▶ Run checks it here, or runs it on the board when one is connected (🔌 Connect board).
# ⚡ Put on board saves it as main.py, so it runs every time the board turns on.
from machine import Pin
import time

led = Pin("LED", Pin.OUT)   # the Pico's own light (ESP32: Pin(2, Pin.OUT))

print("Hello from MicroPython!")
for i in range(5):
    led.on()
    time.sleep(0.3)
    led.off()
    time.sleep(0.3)
    print("Blink", i + 1)
`;
const DATA_SQL = `-- 📊 Data notebook: each cell starts with a line like  -- %% Cell name
-- ▶ Run runs every cell, top to bottom, and shows each answer as a table.

-- %% Make a table
CREATE TABLE pets (name TEXT, kind TEXT, age INTEGER, weight REAL);
INSERT INTO pets VALUES ('Max', 'dog', 3, 12.5), ('Luna', 'cat', 2, 4.1), ('Rex', 'dinosaur', 65, 7000), ('Bubbles', 'fish', 1, 0.1);
SELECT * FROM pets;

-- %% Oldest first
SELECT name, age FROM pets ORDER BY age DESC;

-- %% How many of each kind
SELECT kind, COUNT(*) AS how_many, ROUND(AVG(weight), 1) AS avg_kg FROM pets GROUP BY kind;
`;

/* games: everything is in index.html + game.js, keys on a computer, big buttons on a phone */
const GAME_HTML = (title, help) => `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, user-scalable=no">
  <title>${title}</title>
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <h1>${title}</h1>
  <p class="help">${help}</p>
  <canvas id="game" width="480" height="320" tabindex="0"></canvas>
  <p id="score">Score: 0</p>
  <!-- touch buttons (phones and tablets) -->
  <div class="pad">
    <button data-key="ArrowLeft">◀</button>
    <button data-key="ArrowUp">▲</button>
    <button data-key="ArrowDown">▼</button>
    <button data-key="ArrowRight">▶</button>
    <button data-key=" " class="big">Jump</button>
  </div>
  <script src="game.js"></script>
</body>
</html>
`;
const GAME_CSS = `body {
  margin: 0;
  font-family: system-ui, sans-serif;
  background: #1d1b20;
  color: #fff;
  text-align: center;
  touch-action: manipulation;
}
h1 { margin: 12px 0 4px; font-size: 24px; }
.help { margin: 0 0 8px; color: #cac4d0; font-size: 14px; }
canvas {
  width: min(96vw, 480px);
  border-radius: 12px;
  background: #87ceeb;
  outline: none;
}
#score { font-size: 18px; margin: 6px; }
.pad { display: flex; gap: 8px; justify-content: center; flex-wrap: wrap; margin: 6px; }
.pad button {
  width: 56px; height: 56px; font-size: 22px; border: 0; border-radius: 16px;
  background: #4f378b; color: #fff; user-select: none; -webkit-user-select: none;
}
.pad .big { width: 96px; font-size: 18px; }
`;
const KEYS_JS = `// ---- keys: the keyboard and the touch buttons both set keys[...] ----
const keys = {};
addEventListener("keydown", e => { keys[e.key] = true; if (e.key.startsWith("Arrow") || e.key === " ") e.preventDefault(); });
addEventListener("keyup", e => { keys[e.key] = false; });
document.querySelectorAll(".pad button").forEach(b => {
  const k = b.dataset.key;
  b.addEventListener("pointerdown", e => { e.preventDefault(); keys[k] = true; });
  for (const ev of ["pointerup", "pointerleave", "pointercancel"]) b.addEventListener(ev, () => { keys[k] = false; });
});
const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
canvas.focus();
`;
const PLATFORMER_JS = `// 🎮 Platformer: run with ◀ ▶ (or A / D), jump with Space or ▲. Collect the coins!
${KEYS_JS}
const player = { x: 40, y: 200, w: 26, h: 32, vx: 0, vy: 0, onGround: false };
const GRAVITY = 0.6, JUMP = -11, SPEED = 3.5;

// platforms: x, y, width, height
const platforms = [
  { x: 0, y: 300, w: 480, h: 20 },
  { x: 90, y: 240, w: 100, h: 12 },
  { x: 230, y: 190, w: 100, h: 12 },
  { x: 360, y: 140, w: 100, h: 12 },
  { x: 160, y: 110, w: 80, h: 12 }
];
let coins = [{ x: 140, y: 215 }, { x: 280, y: 165 }, { x: 410, y: 115 }, { x: 200, y: 85 }, { x: 440, y: 275 }];
let score = 0;

function update() {
  const left = keys["ArrowLeft"] || keys["a"], right = keys["ArrowRight"] || keys["d"];
  player.vx = (right ? SPEED : 0) - (left ? SPEED : 0);
  if ((keys[" "] || keys["ArrowUp"] || keys["w"]) && player.onGround) { player.vy = JUMP; player.onGround = false; }
  player.vy += GRAVITY;
  player.x += player.vx;
  player.y += player.vy;
  player.x = Math.max(0, Math.min(canvas.width - player.w, player.x));

  // land on platforms
  player.onGround = false;
  for (const p of platforms) {
    const wasAbove = player.y + player.h - player.vy <= p.y + 1;
    if (player.x + player.w > p.x && player.x < p.x + p.w && player.y + player.h >= p.y && player.y + player.h <= p.y + p.h + 12 && wasAbove && player.vy >= 0) {
      player.y = p.y - player.h; player.vy = 0; player.onGround = true;
    }
  }
  if (player.y > canvas.height) { player.x = 40; player.y = 200; player.vy = 0; } // fell off: start again

  // coins
  coins = coins.filter(c => {
    const hit = Math.abs(player.x + player.w / 2 - c.x) < 20 && Math.abs(player.y + player.h / 2 - c.y) < 24;
    if (hit) score++;
    return !hit;
  });
  document.getElementById("score").textContent = coins.length ? "Score: " + score : "🎉 You got all the coins! Score: " + score;
}

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#4caf50";
  for (const p of platforms) ctx.fillRect(p.x, p.y, p.w, p.h);
  ctx.fillStyle = "#ffd54f";
  for (const c of coins) { ctx.beginPath(); ctx.arc(c.x, c.y, 8, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = "#e91e63";
  ctx.fillRect(player.x, player.y, player.w, player.h);
  ctx.fillStyle = "#fff"; // eyes
  ctx.fillRect(player.x + 6, player.y + 8, 5, 5);
  ctx.fillRect(player.x + 16, player.y + 8, 5, 5);
}

function loop() { update(); draw(); requestAnimationFrame(loop); }
loop();
`;
const SNAKE_JS = `// 🐍 Snake: steer with the arrow keys (or the buttons). Eat the apples, don't bite yourself!
${KEYS_JS}
const CELL = 20, COLS = canvas.width / CELL, ROWS = canvas.height / CELL;
let snake = [{ x: 5, y: 8 }, { x: 4, y: 8 }, { x: 3, y: 8 }];
let dir = { x: 1, y: 0 };
let apple = { x: 15, y: 8 };
let score = 0, alive = true, last = 0;
const SPEED_MS = 130; // smaller = faster

function placeApple() {
  do { apple = { x: Math.floor(Math.random() * COLS), y: Math.floor(Math.random() * ROWS) }; }
  while (snake.some(s => s.x === apple.x && s.y === apple.y));
}

function step() {
  if (keys["ArrowUp"] && dir.y === 0) dir = { x: 0, y: -1 };
  if (keys["ArrowDown"] && dir.y === 0) dir = { x: 0, y: 1 };
  if (keys["ArrowLeft"] && dir.x === 0) dir = { x: -1, y: 0 };
  if (keys["ArrowRight"] && dir.x === 0) dir = { x: 1, y: 0 };
  const head = { x: (snake[0].x + dir.x + COLS) % COLS, y: (snake[0].y + dir.y + ROWS) % ROWS };
  if (snake.some(s => s.x === head.x && s.y === head.y)) { alive = false; return; }
  snake.unshift(head);
  if (head.x === apple.x && head.y === apple.y) { score++; placeApple(); }
  else snake.pop();
}

function draw() {
  ctx.fillStyle = "#1b5e20";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#ff5252";
  ctx.fillRect(apple.x * CELL + 2, apple.y * CELL + 2, CELL - 4, CELL - 4);
  snake.forEach((s, i) => {
    ctx.fillStyle = i === 0 ? "#ffeb3b" : "#8bc34a";
    ctx.fillRect(s.x * CELL + 1, s.y * CELL + 1, CELL - 2, CELL - 2);
  });
  document.getElementById("score").textContent = alive ? "Score: " + score : "Game over! Score: " + score + " (press Jump to play again)";
}

function loop(t) {
  if (!alive && keys[" "]) { snake = [{ x: 5, y: 8 }, { x: 4, y: 8 }, { x: 3, y: 8 }]; dir = { x: 1, y: 0 }; score = 0; alive = true; }
  if (alive && t - last > SPEED_MS) { last = t; step(); }
  draw();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
`;
const CATCH_JS = `// ⭐ Catch the stars: move the basket with ◀ ▶. Don't miss 3!
${KEYS_JS}
const basket = { x: 210, w: 70, h: 14 };
let stars = [], score = 0, missed = 0, t = 0;

function update() {
  if (missed >= 3) { if (keys[" "]) { stars = []; score = 0; missed = 0; } return; }
  if (keys["ArrowLeft"] || keys["a"]) basket.x -= 6;
  if (keys["ArrowRight"] || keys["d"]) basket.x += 6;
  basket.x = Math.max(0, Math.min(canvas.width - basket.w, basket.x));
  if (++t % 45 === 0) stars.push({ x: 20 + Math.random() * (canvas.width - 40), y: -10, v: 2 + Math.random() * 2 + score / 10 });
  for (const s of stars) s.y += s.v;
  stars = stars.filter(s => {
    if (s.y > canvas.height - 30 && s.y < canvas.height - 10 && s.x > basket.x && s.x < basket.x + basket.w) { score++; return false; }
    if (s.y > canvas.height) { missed++; return false; }
    return true;
  });
}

function draw() {
  ctx.fillStyle = "#0d1b3d";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.font = "22px serif";
  for (const s of stars) ctx.fillText("⭐", s.x - 11, s.y + 8);
  ctx.fillStyle = "#ffb74d";
  ctx.fillRect(basket.x, canvas.height - 24, basket.w, basket.h);
  document.getElementById("score").textContent = missed >= 3 ? "Game over! Score: " + score + " (press Jump to play again)" : "Score: " + score + " · Missed: " + missed + " / 3";
}

function loop() { update(); draw(); requestAnimationFrame(loop); }
loop();
`;
export const GAME_TEMPLATES = {
  platformer: { name: "Platformer", desc: "Run, jump on platforms, collect coins", icon: "🏃", js: PLATFORMER_JS, help: "◀ ▶ to run, Space or ▲ to jump. Click the game first on a computer." },
  snake: { name: "Snake", desc: "Eat apples, grow longer", icon: "🐍", js: SNAKE_JS, help: "Arrow keys or the buttons to steer. Click the game first on a computer." },
  catch: { name: "Catch the stars", desc: "Move the basket, catch what falls", icon: "⭐", js: CATCH_JS, help: "◀ ▶ to move the basket. Click the game first on a computer." }
};

/* the files a new project in a mode starts with */
export function modeStarter(mode, lang, opt = {}) {
  if (mode === "robot") return lang === "javascript" ? { "robot.js": ROBOT_JS } : { "robot.py": ROBOT_PY };
  if (mode === "bot") return lang === "javascript" ? { "robot.js": BOT_JS } : { "robot.py": BOT_PY };
  if (mode === "firmware") return lang === "micropython" ? { "main.py": MPY_MAIN } : { "sketch.ino": ARDUINO_SKETCH };
  if (mode === "data") return { "notebook.sql": DATA_SQL };
  if (mode === "game") { const g = GAME_TEMPLATES[opt.template] || GAME_TEMPLATES.platformer; return { "index.html": GAME_HTML(g.name, g.help), "style.css": GAME_CSS, "game.js": g.js } }
  return null;
}
export function modeMain(mode, lang) {
  if (mode === "robot" || mode === "bot") return lang === "javascript" ? "robot.js" : "robot.py";
  if (mode === "firmware") return lang === "micropython" ? "main.py" : "sketch.ino";
  if (mode === "data") return "notebook.sql";
  if (mode === "game") return "game.js";
  return null;
}

/* what the AI helper should know about each mode */
export const ROBOT_API = "robot.forward(secs=1), robot.back(secs=1), robot.left(deg=90), robot.right(deg=90), robot.turn(dir,deg), robot.stop(), robot.speed(percent), robot.wheels(left%, right%) (keeps going), " +
  "robot.led(color or \"off\") colors: red orange yellow green blue purple pink white, robot.beep(ms=200), robot.tone(hz, ms), robot.say(text) (speaks + bubble), robot.show(text) (scrolls on an LED screen), " +
  "robot.servo(angle), robot.distance() -> cm, robot.line(\"left\"|\"right\") -> True/False, robot.light() -> 0-100, robot.touched() -> True/False, robot.button(\"A\"|\"B\") -> True/False, robot.tilted(\"left\"|\"right\"|\"forward\"|\"back\"), robot.wait(secs), print(...). " +
  "Robot calls are written like normal function calls with no await: Site from Scratch adds the waiting by itself. In Python use for/while/if/def as usual (no imports needed, time.sleep works). In JavaScript use function declarations (not arrow functions) for your own functions.";
