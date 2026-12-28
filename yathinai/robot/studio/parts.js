/* Robot Studio shared data: 7×5 LED screen pictures (7 wide, 5 tall, like STEMpedia Quarky), animations, a 5-row font
   for scrolling text, notes, melodies and sound effects. Used by blocks.js, studio.js and robots.js.
   Robot Studio · made by Yathin Pedamallu · Part of Yathin Looops */
(function () {
  "use strict";
  const R = s => s.trim().split(/\s+/);   // 5 rows of 7 "0/1"
  const W = 7, H = 5;
  /* ---------- pictures: 5 rows × 7 columns ---------- */
  const ICONS = {
    happy:      R("0100010 0100010 0000000 1000001 0111110"),
    sad:        R("0100010 0100010 0000000 0111110 1000001"),
    big_smile:  R("0100010 0000000 1111111 1000001 0111110"),
    blink:      R("0000000 1100011 0000000 1000001 0111110"),
    sleepy:     R("0000000 1100011 0000000 0000000 0011100"),
    wink:       R("0100000 0100011 0000000 1000001 0111110"),
    surprised:  R("0100010 0000000 0011100 0100010 0011100"),
    angry:      R("1000001 0100010 0000000 0111110 1000001"),
    curious:    R("0110000 0110011 0000000 0000110 0000000"),
    look_left:  R("1100110 1100110 0000000 0000000 0011100"),
    look_right: R("0110011 0110011 0000000 0000000 0011100"),
    look_up:    R("1100011 1100011 0000000 0000000 0011100"),
    love:       R("0110110 1111111 0111110 0011100 0001000"),
    heart:      R("0110110 1111111 1111111 0111110 0001000"),
    small_heart:R("0000000 0010100 0011100 0001000 0000000"),
    excited:    R("1010101 0100010 0000000 1111111 0111110"),
    zzz:        R("1111000 0010000 0100111 1111001 0000111"),
    yes:        R("0000001 0000010 1000100 0101000 0010000"),
    no:         R("1000001 0100010 0011100 0100010 1000001"),
    arrow_up:   R("0001000 0011100 0101010 0001000 0001000"),
    arrow_down: R("0001000 0001000 0101010 0011100 0001000"),
    arrow_left: R("0010000 0100000 1111111 0100000 0010000"),
    arrow_right:R("0000100 0000010 1111111 0000010 0000100"),
    star:       R("0001000 1111111 0111110 0110110 1000001"),
    music:      R("0011110 0010010 0010010 1110110 1100110"),
    square:     R("1111111 1000001 1000001 1000001 1111111"),
    diamond:    R("0001000 0010100 0100010 0010100 0001000"),
    dog:        R("1100011 1011101 0000000 0010100 0001000"),
    cat:        R("1000001 1100011 0000000 0101010 0010100"),
    ghost:      R("0111110 1101011 1111111 1111111 1010101"),
    smile_eyes: R("0000000 1110111 0000000 0100010 0011100"),
    full:       R("1111111 1111111 1111111 1111111 1111111"),
    off:        R("0000000 0000000 0000000 0000000 0000000")
  };
  const ICON_NAMES = [["😊 happy", "happy"], ["😁 big smile", "big_smile"], ["😢 sad", "sad"], ["😑 blink", "blink"], ["😴 sleepy", "sleepy"], ["😉 wink", "wink"], ["😮 surprised", "surprised"], ["😠 angry", "angry"], ["🤔 curious", "curious"], ["👈 look left", "look_left"], ["👉 look right", "look_right"], ["👆 look up", "look_up"], ["😍 love", "love"], ["❤️ heart", "heart"], ["🩷 small heart", "small_heart"], ["🤩 excited", "excited"], ["💤 zzz", "zzz"], ["✔️ yes", "yes"], ["✖️ no", "no"], ["⬆️ arrow up", "arrow_up"], ["⬇️ arrow down", "arrow_down"], ["⬅️ arrow left", "arrow_left"], ["➡️ arrow right", "arrow_right"], ["⭐ star", "star"], ["🎵 music", "music"], ["⬜ square", "square"], ["🔷 diamond", "diamond"], ["🐶 dog", "dog"], ["🐱 cat", "cat"], ["👻 ghost", "ghost"], ["☺️ smiling eyes", "smile_eyes"], ["🟥 all on", "full"], ["⬛ off", "off"]];
  /* ---------- animations: frames + seconds per frame ---------- */
  const ANIMS = {
    blink:     { frames: ["happy", "blink", "happy"], secs: [0.7, 0.15, 0.4] },
    happy:     { frames: ["happy", "big_smile", "happy", "big_smile"], secs: 0.25 },
    sleepy:    { frames: ["blink", "sleepy", "zzz", "sleepy"], secs: 0.5 },
    look:      { frames: ["look_left", "happy", "look_right", "happy"], secs: 0.4 },
    curious:   { frames: ["curious", "look_left", "curious", "look_right"], secs: 0.35 },
    heartbeat: { frames: ["heart", "small_heart", "heart", "small_heart"], secs: 0.25 },
    surprised: { frames: ["surprised", "excited", "surprised"], secs: 0.3 },
    sad:       { frames: ["sad", "blink", "sad"], secs: 0.5 },
    wink:      { frames: ["happy", "wink", "happy"], secs: [0.4, 0.3, 0.3] },
    excited:   { frames: ["excited", "big_smile", "excited", "big_smile"], secs: 0.18 }
  };
  const ANIM_NAMES = [["😑 blink", "blink"], ["😊 happy bounce", "happy"], ["😴 fall asleep", "sleepy"], ["👀 look around", "look"], ["🤔 curious", "curious"], ["💓 heartbeat", "heartbeat"], ["😮 surprised", "surprised"], ["😢 sad", "sad"], ["😉 wink", "wink"], ["🤩 excited", "excited"]];
  /* ---------- 5-row font (3-5 columns wide) for scrolling text ---------- */
  const F = {
    A: "010 101 111 101 101", B: "110 101 110 101 110", C: "011 100 100 100 011", D: "110 101 101 101 110", E: "111 100 110 100 111",
    F: "111 100 110 100 100", G: "0111 1000 1011 1001 0111", H: "101 101 111 101 101", I: "111 010 010 010 111", J: "001 001 001 101 010",
    K: "101 101 110 101 101", L: "100 100 100 100 111", M: "10001 11011 10101 10001 10001", N: "1001 1101 1011 1001 1001", O: "010 101 101 101 010",
    P: "110 101 110 100 100", Q: "0110 1001 1001 1010 0101", R: "110 101 110 101 101", S: "011 100 010 001 110", T: "111 010 010 010 010",
    U: "101 101 101 101 111", V: "101 101 101 101 010", W: "10001 10001 10101 11011 10001", X: "101 101 010 101 101", Y: "101 101 010 010 010",
    Z: "111 001 010 100 111",
    "0": "111 101 101 101 111", "1": "010 110 010 010 111", "2": "110 001 010 100 111", "3": "110 001 010 001 110", "4": "101 101 111 001 001",
    "5": "111 100 110 001 110", "6": "011 100 111 101 111", "7": "111 001 010 010 010", "8": "111 101 111 101 111", "9": "111 101 111 001 110",
    " ": "00 00 00 00 00", "!": "1 1 1 0 1", "?": "110 001 010 000 010", ".": "0 0 0 0 1", ",": "00 00 00 01 10", "-": "000 000 111 000 000",
    "+": "000 010 111 010 000", ":": "0 1 0 1 0", "'": "1 1 0 0 0", "=": "000 111 000 111 000", "/": "001 001 010 100 100", "*": "000 101 010 101 000",
    "(": "01 10 10 10 01", ")": "10 01 01 01 10", "#": "01010 11111 01010 11111 01010", "<": "001 010 100 010 001", ">": "100 010 001 010 100",
    "❤": "01010 11111 11111 01110 00100"
  };
  const FONT = {}; for (const k in F) FONT[k] = R(F[k]);
  /* text as one long 5-row strip, one blank column between letters */
  function textStrip(text) {
    const rows = ["", "", "", "", ""];
    for (const ch of String(text).toUpperCase()) { const g = FONT[ch] || FONT["?"]; for (let r = 0; r < 5; r++) rows[r] += g[r] + "0" }
    return rows;
  }
  /* ---------- notes + melodies + sound effects ---------- */
  const NOTE_NAMES = ["C4", "C#4", "D4", "D#4", "E4", "F4", "F#4", "G4", "G#4", "A4", "A#4", "B4", "C5", "C#5", "D5", "D#5", "E5", "F5", "F#5", "G5", "G#5", "A5", "A#5", "B5", "C6"];
  const SEMI = { C: -9, "C#": -8, D: -7, "D#": -6, E: -5, F: -4, "F#": -3, G: -2, "G#": -1, A: 0, "A#": 1, B: 2 };
  function noteHz(n) { const m = String(n).toUpperCase().match(/^([A-G]#?)(\d)$/); if (!m) return 440; return Math.round(440 * Math.pow(2, (SEMI[m[1]] + (+m[2] - 4) * 12) / 12)) }
  // pairs of note + beats ("R" = rest); 1 beat = 60 / tempo seconds
  const MELODIES = {
    happy: "C5 0.5 E5 0.5 G5 0.5 C6 1", sad: "G4 1 E4 1 C4 2",
    birthday: "C4 0.75 C4 0.25 D4 1 C4 1 F4 1 E4 2 C4 0.75 C4 0.25 D4 1 C4 1 G4 1 F4 2",
    twinkle: "C4 1 C4 1 G4 1 G4 1 A4 1 A4 1 G4 2 F4 1 F4 1 E4 1 E4 1 D4 1 D4 1 C4 2",
    jingle: "E5 0.5 E5 0.5 E5 1 E5 0.5 E5 0.5 E5 1 E5 0.5 G5 0.5 C5 0.75 D5 0.25 E5 2",
    alarm: "A5 0.25 R 0.25 A5 0.25 R 0.25 A5 0.25 R 0.25 A5 0.5",
    powerup: "C5 0.25 E5 0.25 G5 0.25 C6 0.5", powerdown: "G5 0.25 E5 0.25 C5 0.25 G4 0.25 C4 0.75",
    bark: "A5 0.15 R 0.1 E5 0.2 R 0.2 A5 0.15 R 0.1 E5 0.2", purr: "C4 0.2 D4 0.2 C4 0.2 D4 0.2 C4 0.4",
    whistle: "C6 0.25 G5 0.25 C6 0.5", ode: "E4 1 E4 1 F4 1 G4 1 G4 1 F4 1 E4 1 D4 1 C4 1 C4 1 D4 1 E4 1 E4 1.5 D4 0.5 D4 2"
  };
  const MELODY_NAMES = [["😀 happy", "happy"], ["😢 sad", "sad"], ["🎂 happy birthday", "birthday"], ["⭐ twinkle twinkle", "twinkle"], ["🔔 jingle bells", "jingle"], ["🎼 ode to joy", "ode"], ["⏰ alarm", "alarm"], ["⬆️ power up", "powerup"], ["⬇️ power down", "powerdown"], ["🐶 bark", "bark"], ["🐱 purr", "purr"], ["😗 whistle", "whistle"]];
  function melodyNotes(name) { const t = (MELODIES[name] || MELODIES.happy).split(/\s+/), out = []; for (let i = 0; i + 1 < t.length; i += 2) out.push([t[i], +t[i + 1]]); return out }
  // sound effects: frequency sweeps [startHz, endHz, seconds, wave]
  const SOUNDS = { boing: [[300, 900, 0.25, "sine"], [900, 300, 0.2, "sine"]], laser: [[1800, 200, 0.3, "sawtooth"]], chirp: [[2000, 3200, 0.08, "sine"], [2400, 3600, 0.08, "sine"]], siren: [[600, 1200, 0.4, "triangle"], [1200, 600, 0.4, "triangle"]], whoosh: [[200, 60, 0.35, "sawtooth"]], ding: [[1568, 1568, 0.35, "sine"]], oops: [[500, 250, 0.3, "square"]], yay: [[523, 523, 0.12, "square"], [659, 659, 0.12, "square"], [784, 784, 0.25, "square"]] };
  const SOUND_NAMES = [["🦘 boing", "boing"], ["🔫 laser", "laser"], ["🐦 chirp", "chirp"], ["🚨 siren", "siren"], ["💨 whoosh", "whoosh"], ["🛎️ ding", "ding"], ["😬 oops", "oops"], ["🎉 yay", "yay"]];
  const COLORS = { red: "#ef4444", orange: "#f97316", yellow: "#facc15", green: "#22c55e", cyan: "#22d3ee", blue: "#3b82f6", purple: "#a855f7", pink: "#ec4899", white: "#ffffff", off: null };
  const COLOR_NAMES = [["🔴 red", "red"], ["🟠 orange", "orange"], ["🟡 yellow", "yellow"], ["🟢 green", "green"], ["🩵 cyan", "cyan"], ["🔵 blue", "blue"], ["🟣 purple", "purple"], ["🩷 pink", "pink"], ["⚪ white", "white"], ["⚫ off", "off"]];
  window.YRS_PARTS = { W, H, ICONS, ICON_NAMES, ANIMS, ANIM_NAMES, FONT, textStrip, NOTE_NAMES, noteHz, MELODIES, MELODY_NAMES, melodyNotes, SOUNDS, SOUND_NAMES, COLORS, COLOR_NAMES };
})();
