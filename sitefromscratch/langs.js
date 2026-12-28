/* Site from Scratch: every language the app offers. Made by Yathin Pedamallu · Part of Yathin Looops.
   Only languages that really run in the browser are listed (each one was checked: hello world + a loop).
   kind "web": shown in the live Preview.  kind "run": runs in the Console.
   engine "sandrun:<lang>" = @browserrun/sandrun (MIT, vendor/sandrun);  engine "x:<lang>" = xrun-worker.js. */

const HELLO_LOOP = "hello + a loop";
export const LANGS = [
  /* ---------- websites (live preview) ---------- */
  { id: "web", name: "Website", sub: "HTML · CSS · JavaScript", logo: "html5", kind: "web", main: "index.html" },
  { id: "react", name: "React", sub: "JSX components", logo: "react", kind: "web", main: "index.html" },
  { id: "vue", name: "Vue", sub: "Vue 3 app", logo: "vuedotjs", kind: "web", main: "index.html" },
  { id: "svelte", name: "Svelte", sub: ".svelte components", logo: "svelte", kind: "web", main: "index.html" },
  { id: "tsweb", name: "TypeScript site", sub: "typed JavaScript", logo: "typescript", kind: "web", main: "index.html" },
  { id: "markdown", name: "Markdown", sub: "write a page in plain text", logo: "markdown", kind: "web", main: "index.md" },
  { id: "scss", name: "Sass / SCSS", sub: "CSS with superpowers", logo: "sass", kind: "web", main: "index.html" },
  { id: "less", name: "Less", sub: "CSS with variables", logo: "less", kind: "web", main: "index.html" },
  { id: "coffee", name: "CoffeeScript", sub: "short JavaScript", logo: "coffeescript", kind: "web", main: "index.html" },
  /* ---------- programs (console) ---------- */
  { id: "python", name: "Python", sub: "MicroPython, or full CPython (Pyodide) for big imports", logo: "python", kind: "run", engine: "sandrun:python", main: "main.py",
    code: 'print("Hello, world!")\n\nname = input("What is your name? ")\nprint("Nice to meet you,", name)\n\nfor i in range(1, 6):\n    print(i, "x 3 =", i * 3)\n' },
  { id: "javascript", name: "JavaScript", sub: "programs in the console", logo: "javascript", kind: "run", engine: "sandrun:javascript", main: "main.js",
    code: 'console.log("Hello, world!");\n\nfor (let i = 1; i <= 5; i++) {\n  console.log(i + " x 3 = " + i * 3);\n}\n' },
  { id: "typescript", name: "TypeScript", sub: "typed programs in the console", logo: "typescript", kind: "run", engine: "sandrun:typescript", main: "main.ts",
    code: 'const greet = (name: string): string => `Hello, ${name}!`;\nconsole.log(greet("world"));\n\nfor (let i: number = 1; i <= 5; i++) {\n  console.log(`${i} x 3 = ${i * 3}`);\n}\n' },
  { id: "ruby", name: "Ruby", sub: "mruby, or CRuby 3.4 with require", logo: "ruby", kind: "run", engine: "sandrun:ruby", main: "main.rb",
    code: 'puts "Hello, world!"\n\n(1..5).each do |i|\n  puts "#{i} x 3 = #{i * 3}"\nend\n' },
  { id: "php", name: "PHP", sub: "PHP 8.3", logo: "php", kind: "run", engine: "x:php", main: "index.php",
    code: '<?php\necho "Hello, world!\\n";\n\nfor ($i = 1; $i <= 5; $i++) {\n    echo "$i x 3 = " . ($i * 3) . "\\n";\n}\n' },
  { id: "lua", name: "Lua", sub: "Lua 5.4", logo: "lua", kind: "run", engine: "x:lua", main: "main.lua",
    code: 'print("Hello, world!")\n\nfor i = 1, 5 do\n  print(i .. " x 3 = " .. i * 3)\nend\n' },
  { id: "perl", name: "Perl", sub: "Perl 5", logo: "perl", kind: "run", engine: "x:perl", main: "main.pl",
    code: 'print "Hello, world!\\n";\n\nfor my $i (1..5) {\n    print "$i x 3 = ", $i * 3, "\\n";\n}\n' },
  { id: "r", name: "R", sub: "R for data and stats (webR)", logo: "r", kind: "run", engine: "x:r", main: "main.R",
    code: 'print("Hello, world!")\n\nfor (i in 1:5) {\n  cat(i, "x 3 =", i * 3, "\\n")\n}\n\nscores <- c(7, 9, 4, 10)\nmean(scores)\n' },
  { id: "sql", name: "SQL", sub: "SQLite database", logo: "sqlite", kind: "run", engine: "sandrun:sql", main: "main.sql",
    code: "CREATE TABLE pets (name TEXT, kind TEXT, age INTEGER);\nINSERT INTO pets VALUES ('Max', 'dog', 3), ('Luna', 'cat', 2), ('Rex', 'dinosaur', 65);\n\nSELECT 'Hello, world!' AS greeting;\nSELECT name, kind FROM pets WHERE age < 10 ORDER BY name;\n" },
  { id: "postgres", name: "PostgreSQL", sub: "real Postgres (PGlite)", logo: "postgresql", kind: "run", engine: "sandrun:postgres", main: "main.sql",
    code: "SELECT 'Hello, world!' AS greeting;\nSELECT n, n * 3 AS times_three FROM generate_series(1, 5) AS n;\n" },
  { id: "c", name: "C", sub: "compiled to WebAssembly", logo: "c", kind: "run", engine: "sandrun:c", main: "main.c",
    code: '#include <stdio.h>\n\nint main(void) {\n    printf("Hello, world!\\n");\n    for (int i = 1; i <= 5; i++) {\n        printf("%d x 3 = %d\\n", i, i * 3);\n    }\n    return 0;\n}\n' },
  { id: "cpp", name: "C++", sub: "Clang, C++20", logo: "cplusplus", kind: "run", engine: "sandrun:cpp", main: "main.cpp",
    code: '#include <iostream>\n\nint main() {\n    std::cout << "Hello, world!" << std::endl;\n    for (int i = 1; i <= 5; i++) {\n        std::cout << i << " x 3 = " << i * 3 << std::endl;\n    }\n    return 0;\n}\n' },
  { id: "go", name: "Go", sub: "Go interpreter (yaegi)", logo: "go", kind: "run", engine: "sandrun:go", main: "main.go",
    code: 'package main\n\nimport "fmt"\n\nfunc main() {\n\tfmt.Println("Hello, world!")\n\tfor i := 1; i <= 5; i++ {\n\t\tfmt.Println(i, "x 3 =", i*3)\n\t}\n}\n' },
  { id: "java", name: "Java", sub: "javac + TeaVM", logo: "openjdk", kind: "run", engine: "sandrun:java", main: "Main.java",
    code: 'public class Main {\n    public static void main(String[] args) {\n        System.out.println("Hello, world!");\n        for (int i = 1; i <= 5; i++) {\n            System.out.println(i + " x 3 = " + (i * 3));\n        }\n    }\n}\n' },
  { id: "scheme", name: "Scheme", sub: "BiwaScheme", logo: "scheme", kind: "run", engine: "x:scheme", main: "main.scm",
    code: '(display "Hello, world!")\n(newline)\n\n(do ((i 1 (+ i 1))) ((> i 5))\n  (display i) (display " x 3 = ") (display (* i 3)) (newline))\n' },
  { id: "clojure", name: "Clojure", sub: "Scittle (SCI)", logo: "clojure", kind: "run", engine: "x:clojure", main: "main.cljs",
    code: '(println "Hello, world!")\n\n(doseq [i (range 1 6)]\n  (println i "x 3 =" (* i 3)))\n' },
  { id: "prolog", name: "Prolog", sub: "Tau Prolog", logo: "prolog", kind: "run", engine: "x:prolog", main: "main.pro",
    code: "% facts\nlikes(max, bones).\nlikes(luna, fish).\nlikes(rex, everything).\n\n% a loop with between/3\ntable(I) :- between(1, 5, I), X is I * 3, write(I), write(' x 3 = '), write(X), nl, fail.\ntable(_).\n\n?- write('Hello, world!'), nl.\n?- table(_).\n?- likes(Who, fish).\n" },
  { id: "basic", name: "BASIC", sub: "Bywater BASIC", logo: "basic", kind: "run", engine: "x:basic", main: "main.bas",
    code: '10 PRINT "Hello, world!"\n20 FOR I = 1 TO 5\n30 PRINT I; " x 3 = "; I * 3\n40 NEXT I\n50 END\n' },
  { id: "wat", name: "WebAssembly", sub: "text format (.wat)", logo: "webassembly", kind: "run", engine: "x:wat", main: "main.wat",
    code: ';; env.print(offset, length) prints text from memory; console.log(n) prints a number\n(module\n  (import "env" "print" (func $print (param i32 i32)))\n  (import "console" "log" (func $log (param i32)))\n  (memory (export "memory") 1)\n  (data (i32.const 0) "Hello, world!\\n")\n  (func (export "main") (local $i i32)\n    (call $print (i32.const 0) (i32.const 14))\n    (local.set $i (i32.const 1))\n    (block $done\n      (loop $next\n        (br_if $done (i32.gt_s (local.get $i) (i32.const 5)))\n        (call $log (i32.mul (local.get $i) (i32.const 3)))\n        (local.set $i (i32.add (local.get $i) (i32.const 1)))\n        (br $next)))))\n' },
  { id: "bf", name: "Brainf*ck", sub: "8-command puzzle language", logo: "brainfuck", kind: "run", engine: "x:bf", main: "main.bf",
    code: "Prints Hello World!\n++++++++[>++++[>++>+++>+++>+<<<<-]>+>+>->>+[<]<-]>>.>---.+++++++..+++.>>.<-.<.+++.------.--------.>>+.>++.\n" },
  /* ---------- board code (🔌 Arduino & MicroPython mode): checked here, runs on a real board ---------- */
  { id: "arduino", name: "Arduino (C++)", sub: "sketches for Uno, Nano, ESP32", logo: "arduino", kind: "fw", main: "sketch.ino" },
  { id: "micropython", name: "MicroPython (board)", sub: "Raspberry Pi Pico, ESP32", logo: "micropython", kind: "fw", main: "main.py" },
];
export const BY_ID = Object.fromEntries(LANGS.map(l => [l.id, l]));
export const VERIFIED_NOTE = HELLO_LOOP;

/* file extension -> editor language + which program language runs it */
export const EXT = {
  html: { cm: "html", icon: "html5" }, htm: { cm: "html", icon: "html5" }, css: { cm: "css", icon: "css" },
  js: { cm: "js", icon: "javascript", run: "javascript" }, mjs: { cm: "js", icon: "javascript", run: "javascript" }, jsx: { cm: "jsx", icon: "react" }, tsx: { cm: "tsx", icon: "react" },
  ts: { cm: "ts", icon: "typescript", run: "typescript" }, json: { cm: "json", icon: "javascript" }, md: { cm: "markdown", icon: "markdown" }, markdown: { cm: "markdown", icon: "markdown" },
  vue: { cm: "vue", icon: "vuedotjs" }, svelte: { cm: "svelte", icon: "svelte" }, scss: { cm: "scss", icon: "sass" }, sass: { cm: "sass", icon: "sass" }, less: { cm: "less", icon: "less" },
  coffee: { cm: "coffeescript", icon: "coffeescript" }, py: { cm: "python", icon: "python", run: "python" }, rb: { cm: "ruby", icon: "ruby", run: "ruby" },
  php: { cm: "php", icon: "php", run: "php" }, lua: { cm: "lua", icon: "lua", run: "lua" }, pl: { cm: "perl", icon: "perl", run: "perl" }, pm: { cm: "perl", icon: "perl" },
  r: { cm: "r", icon: "r", run: "r" }, sql: { cm: "sql", icon: "sqlite", run: "sql" }, c: { cm: "cpp", icon: "c", run: "c" }, h: { cm: "cpp", icon: "c" },
  cpp: { cm: "cpp", icon: "cplusplus", run: "cpp" }, cc: { cm: "cpp", icon: "cplusplus", run: "cpp" }, hpp: { cm: "cpp", icon: "cplusplus" }, go: { cm: "go", icon: "go", run: "go" },
  java: { cm: "java", icon: "openjdk", run: "java" }, scm: { cm: "scheme", icon: "scheme", run: "scheme" }, ss: { cm: "scheme", icon: "scheme", run: "scheme" },
  clj: { cm: "clojure", icon: "clojure", run: "clojure" }, cljs: { cm: "clojure", icon: "clojure", run: "clojure" }, pro: { cm: "prolog", icon: "prolog", run: "prolog" },
  bas: { cm: "basic", icon: "basic", run: "basic" }, wat: { cm: "wast", icon: "webassembly", run: "wat" }, bf: { cm: "brainfuck", icon: "brainfuck", run: "bf" }, ino: { cm: "cpp", icon: "arduino" },
  xml: { cm: "xml", icon: "html5" }, svg: { cm: "xml", icon: "html5" }, txt: { cm: "text" }, yml: { cm: "yaml" }, yaml: { cm: "yaml" }, toml: { cm: "toml" }, sh: { cm: "shell" }
};
export function extOf(path) { const m = /\.([^./]+)$/.exec(path || ""); return m ? m[1].toLowerCase() : "" }
export const BINARY_EXT = /\.(png|jpe?g|gif|webp|avif|ico|bmp|svgz|mp3|wav|ogg|m4a|mp4|webm|woff2?|ttf|otf|pdf|zip|glb|gltf|bin|wasm)$/i;

/* ---------- starter files ---------- */
const PAGE = (title, body, extraHead = "") => `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${title}</title>
  <link rel="stylesheet" href="style.css">${extraHead}
</head>
<body>
${body}
</body>
</html>
`;
const BASE_CSS = `* { box-sizing: border-box; }
body {
  margin: 0;
  font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
  background: #fef7ff;
  color: #1d1b20;
}
`;

export const TEMPLATES = {
  blank: { name: "Blank page", desc: "An empty page to start from scratch", files: () => ({
    "index.html": PAGE("My website", '  <h1>Hello, world!</h1>\n  <p>Start typing your website here.</p>\n  <script src="script.js"></script>'),
    "style.css": BASE_CSS + "h1 { color: #6750a4; }\nbody { padding: 24px; }\n",
    "script.js": 'console.log("My website is running!");\n' }) },
  portfolio: { name: "Portfolio", desc: "About me, my projects and how to say hi", files: () => ({
    "index.html": PAGE("My portfolio", `  <header class="hero">
    <div class="avatar">😎</div>
    <h1>Hi, I'm <span id="name">Your Name</span></h1>
    <p>I build websites and games.</p>
  </header>
  <main>
    <h2>My projects</h2>
    <div class="cards">
      <article class="card"><h3>🎮 Cool game</h3><p>A game I made with JavaScript.</p></article>
      <article class="card"><h3>🌐 First website</h3><p>The first page I ever coded.</p></article>
      <article class="card"><h3>🤖 Robot</h3><p>A robot that follows lines.</p></article>
    </div>
    <h2>Skills</h2>
    <ul class="skills"><li>HTML</li><li>CSS</li><li>JavaScript</li></ul>
  </main>
  <footer>Made from scratch with ❤️</footer>
  <script src="script.js"></script>`),
    "style.css": BASE_CSS + `.hero { text-align: center; padding: 56px 16px; background: linear-gradient(135deg, #eaddff, #ffd8e4); }
.avatar { font-size: 64px; }
h1 { margin: 8px 0; }
main { max-width: 900px; margin: auto; padding: 16px; }
.cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 16px; }
.card { background: #fff; border-radius: 20px; padding: 16px; box-shadow: 0 1px 3px rgba(0,0,0,.15); transition: transform .2s; }
.card:hover { transform: translateY(-4px); }
.skills { display: flex; gap: 8px; list-style: none; padding: 0; flex-wrap: wrap; }
.skills li { background: #e8def8; border-radius: 999px; padding: 6px 14px; }
footer { text-align: center; padding: 24px; color: #49454f; }
`,
    "script.js": `// Change this to your name!
document.getElementById("name").textContent = "Your Name";
document.querySelectorAll(".card").forEach(card => {
  card.addEventListener("click", () => console.log("You clicked " + card.querySelector("h3").textContent));
});
` }) },
  game: { name: "Game canvas", desc: "A tiny game: move with the arrow keys, catch the stars", files: () => ({
    "index.html": PAGE("My game", `  <h1>⭐ Star Catcher</h1>
  <p>Use the arrow keys (or tap the sides) to catch the stars. Score: <b id="score">0</b></p>
  <canvas id="game" width="480" height="320"></canvas>
  <script src="game.js"></script>`),
    "style.css": BASE_CSS + `body { text-align: center; background: #1d1b20; color: #fff; padding: 12px; }
canvas { background: #21005d; border-radius: 16px; max-width: 100%; touch-action: none; }
`,
    "game.js": `const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const player = { x: 220, y: 280, w: 40, h: 20, speed: 5 };
let star = { x: 100, y: 0, r: 10 };
let score = 0;
const keys = {};

addEventListener("keydown", e => keys[e.key] = true);
addEventListener("keyup", e => keys[e.key] = false);
canvas.addEventListener("pointerdown", e => {
  const left = e.offsetX < canvas.clientWidth / 2;
  keys[left ? "ArrowLeft" : "ArrowRight"] = true;
  setTimeout(() => keys.ArrowLeft = keys.ArrowRight = false, 150);
});

function update() {
  if (keys.ArrowLeft) player.x -= player.speed;
  if (keys.ArrowRight) player.x += player.speed;
  player.x = Math.max(0, Math.min(canvas.width - player.w, player.x));
  star.y += 3;
  const caught = star.y > player.y && star.x > player.x && star.x < player.x + player.w;
  if (caught) { score++; document.getElementById("score").textContent = score; }
  if (caught || star.y > canvas.height) star = { x: 20 + Math.random() * 440, y: 0, r: 10 };
}

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#ffd8e4";
  ctx.fillRect(player.x, player.y, player.w, player.h);
  ctx.font = "24px serif";
  ctx.fillText("⭐", star.x - 12, star.y + 8);
}

function loop() { update(); draw(); requestAnimationFrame(loop); }
loop();
console.log("Game started! Catch the stars.");
` }) },
  landing: { name: "Landing page", desc: "A big title, features and a sign-up button", files: () => ({
    "index.html": PAGE("My app", `  <nav><b>🚀 MyApp</b><a href="#features">Features</a></nav>
  <section class="hero">
    <h1>The coolest app ever made</h1>
    <p>It does amazing things. Really fast.</p>
    <button id="cta">Get started</button>
  </section>
  <section id="features" class="features">
    <div><span>⚡</span><h3>Fast</h3><p>Loads in a blink.</p></div>
    <div><span>🎨</span><h3>Pretty</h3><p>Looks great on every screen.</p></div>
    <div><span>🔒</span><h3>Safe</h3><p>Your stuff stays yours.</p></div>
  </section>
  <footer>© 2026 MyApp</footer>
  <script src="script.js"></script>`),
    "style.css": BASE_CSS + `nav { display: flex; justify-content: space-between; padding: 16px 24px; }
nav a { color: #6750a4; }
.hero { text-align: center; padding: 72px 16px; }
.hero h1 { font-size: clamp(32px, 6vw, 56px); margin: 0 0 12px; }
button { background: #6750a4; color: #fff; border: 0; border-radius: 999px; padding: 14px 28px; font-size: 18px; cursor: pointer; }
button:hover { background: #4f378b; }
.features { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 16px; max-width: 900px; margin: auto; padding: 24px; text-align: center; }
.features div { background: #f3edf7; border-radius: 24px; padding: 20px; }
.features span { font-size: 36px; }
footer { text-align: center; padding: 32px; color: #49454f; }
`,
    "script.js": `document.getElementById("cta").addEventListener("click", () => {
  alert("Thanks for signing up! 🎉");
  console.log("Someone clicked Get started");
});
` }) },
};

/* starter files for each language */
export function starterFiles(langId, template = "blank") {
  const L = BY_ID[langId];
  if (!L) return TEMPLATES.blank.files();
  if (L.kind === "run") return { [L.main]: L.code };
  switch (langId) {
    case "web": return (TEMPLATES[template] || TEMPLATES.blank).files();
    case "react": return {
      "index.html": PAGE("My React app", '  <div id="root"></div>\n  <script type="module" src="main.jsx"></script>'),
      "style.css": BASE_CSS + "body { padding: 24px; }\nbutton { background: #6750a4; color: #fff; border: 0; border-radius: 999px; padding: 10px 20px; font-size: 16px; cursor: pointer; }\n",
      "main.jsx": 'import { createRoot } from "react-dom/client";\nimport App from "./App.jsx";\n\ncreateRoot(document.getElementById("root")).render(<App />);\n',
      "App.jsx": 'import { useState } from "react";\n\nexport default function App() {\n  const [count, setCount] = useState(0);\n  return (\n    <main>\n      <h1>Hello from React! ⚛️</h1>\n      <p>You clicked {count} times.</p>\n      <button onClick={() => setCount(count + 1)}>Click me</button>\n      <ul>\n        {[1, 2, 3, 4, 5].map(i => <li key={i}>{i} x 3 = {i * 3}</li>)}\n      </ul>\n    </main>\n  );\n}\n' };
    case "vue": return {
      "index.html": PAGE("My Vue app", '  <div id="app">\n    <h1>{{ message }}</h1>\n    <p>You clicked {{ count }} times.</p>\n    <button @click="count++">Click me</button>\n    <ul><li v-for="i in 5" :key="i">{{ i }} x 3 = {{ i * 3 }}</li></ul>\n  </div>\n  <script type="module" src="main.js"></script>'),
      "style.css": BASE_CSS + "body { padding: 24px; }\nbutton { background: #41b883; color: #fff; border: 0; border-radius: 999px; padding: 10px 20px; font-size: 16px; cursor: pointer; }\n",
      "main.js": 'import { createApp, ref } from "vue";\n\ncreateApp({\n  setup() {\n    const message = ref("Hello from Vue! 💚");\n    const count = ref(0);\n    return { message, count };\n  }\n}).mount("#app");\n' };
    case "svelte": return {
      "index.html": PAGE("My Svelte app", '  <div id="app"></div>\n  <script type="module" src="main.js"></script>'),
      "style.css": BASE_CSS + "body { padding: 24px; }\n",
      "main.js": 'import App from "./App.svelte";\n\nnew App({ target: document.getElementById("app") });\n',
      "App.svelte": '<script>\n  let count = 0;\n  const nums = [1, 2, 3, 4, 5];\n</script>\n\n<h1>Hello from Svelte! 🧡</h1>\n<p>You clicked {count} times.</p>\n<button on:click={() => count++}>Click me</button>\n<ul>\n  {#each nums as i}\n    <li>{i} x 3 = {i * 3}</li>\n  {/each}\n</ul>\n\n<style>\n  h1 { color: #ff3e00; }\n  button { background: #ff3e00; color: white; border: 0; border-radius: 999px; padding: 10px 20px; font-size: 16px; }\n</style>\n' };
    case "tsweb": return {
      "index.html": PAGE("My TypeScript site", '  <h1 id="title">Hello!</h1>\n  <button id="btn">Click me</button>\n  <ul id="list"></ul>\n  <script type="module" src="main.ts"></script>'),
      "style.css": BASE_CSS + "body { padding: 24px; }\nh1 { color: #3178c6; }\n",
      "main.ts": 'interface Pet { name: string; legs: number }\n\nconst pets: Pet[] = [{ name: "Max", legs: 4 }, { name: "Tweety", legs: 2 }];\nconst title = document.getElementById("title") as HTMLHeadingElement;\ntitle.textContent = "Hello from TypeScript! 🔷";\n\nlet clicks: number = 0;\ndocument.getElementById("btn")!.addEventListener("click", () => {\n  clicks++;\n  title.textContent = `Clicked ${clicks} times`;\n});\n\nconst list = document.getElementById("list")!;\nfor (const p of pets) {\n  const li = document.createElement("li");\n  li.textContent = `${p.name} has ${p.legs} legs`;\n  list.append(li);\n}\nconsole.log("TypeScript is running");\n' };
    case "markdown": return {
      "index.md": "# Hello, world! 👋\n\nThis page is written in **Markdown**. It turns into a website by itself.\n\n## My favorite things\n\n- Coding\n- Games\n- Pizza 🍕\n\n## A table\n\n| Number | x 3 |\n|---|---|\n| 1 | 3 |\n| 2 | 6 |\n| 3 | 9 |\n\n> Tip: use `#` for big titles and `-` for lists.\n\n[A link to Yathin Looops](https://yathinlooops.pages.dev/)\n" };
    case "scss": return {
      "index.html": PAGE("My Sass site", '  <div class="box">\n    <h1>Hello from Sass! 💅</h1>\n    <button>Hover me</button>\n  </div>').replace('href="style.css"', 'href="style.scss"'),
      "style.scss": '$main: #cc6699;\n$radius: 20px;\n\n@mixin center { display: flex; flex-direction: column; align-items: center; justify-content: center; }\n\nbody {\n  margin: 0; min-height: 100vh; font-family: system-ui, sans-serif;\n  @include center;\n  background: lighten($main, 35%);\n}\n.box {\n  @include center;\n  padding: 32px; border-radius: $radius; background: white;\n  h1 { color: $main; }\n  button {\n    background: $main; color: white; border: 0; border-radius: $radius; padding: 10px 20px;\n    &:hover { background: darken($main, 15%); }\n  }\n}\n@for $i from 1 through 3 {\n  .space-#{$i} { margin-top: #{$i * 8}px; }\n}\n' };
    case "less": return {
      "index.html": PAGE("My Less site", '  <div class="box">\n    <h1>Hello from Less! 🎨</h1>\n    <button>Hover me</button>\n  </div>').replace('href="style.css"', 'href="style.less"'),
      "style.less": '@main: #1d365d;\n@radius: 20px;\n\n.center() { display: flex; flex-direction: column; align-items: center; justify-content: center; }\n\nbody {\n  margin: 0; min-height: 100vh; font-family: system-ui, sans-serif;\n  .center();\n  background: lighten(@main, 65%);\n}\n.box {\n  .center();\n  padding: 32px; border-radius: @radius; background: white;\n  h1 { color: @main; }\n  button {\n    background: @main; color: white; border: 0; border-radius: @radius; padding: 10px 20px;\n    &:hover { background: lighten(@main, 15%); }\n  }\n}\n' };
    case "coffee": return {
      "index.html": PAGE("My CoffeeScript site", '  <h1 id="title">Hello!</h1>\n  <ul id="list"></ul>\n  <script src="main.coffee"></script>'),
      "style.css": BASE_CSS + "body { padding: 24px; }\n",
      "main.coffee": 'title = document.getElementById "title"\ntitle.textContent = "Hello from CoffeeScript! ☕"\n\nlist = document.getElementById "list"\nfor i in [1..5]\n  li = document.createElement "li"\n  li.textContent = "#{i} x 3 = #{i * 3}"\n  list.append li\n\nconsole.log "CoffeeScript is running"\n' };
  }
  return TEMPLATES.blank.files();
}
