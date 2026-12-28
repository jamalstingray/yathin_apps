/* Robot Studio Stage: starter costumes and backdrops, all drawn here in code by Robot Studio (no outside pictures).
   Each costume is {name, data (PNG data URL), cx, cy, w, h}; (cx, cy) is the turning center inside the picture. */
(function () {
  "use strict";
  function cv(w, h) { const c = document.createElement("canvas"); c.width = w; c.height = h; return [c, c.getContext("2d")] }
  function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath() }
  const out = (name, c, cx, cy) => ({ name, data: c.toDataURL("image/png"), cx: cx == null ? c.width / 2 : cx, cy: cy == null ? c.height / 2 : cy, w: c.width, h: c.height });

  // Buddy: a round friendly creature (eyes open / blink)
  function buddy(blink) {
    const [c, g] = cv(96, 104);
    g.fillStyle = "#7c3aed"; g.beginPath(); g.moveTo(30, 18); g.lineTo(22, 2); g.lineTo(40, 14); g.fill(); g.beginPath(); g.moveTo(66, 18); g.lineTo(74, 2); g.lineTo(56, 14); g.fill();
    const grd = g.createRadialGradient(38, 36, 8, 48, 54, 50); grd.addColorStop(0, "#c4b5fd"); grd.addColorStop(1, "#7c3aed");
    g.fillStyle = grd; g.beginPath(); g.ellipse(48, 56, 42, 44, 0, 0, 7); g.fill(); g.lineWidth = 3; g.strokeStyle = "#4c1d95"; g.stroke();
    g.fillStyle = "#fff"; g.beginPath(); g.ellipse(48, 66, 24, 20, 0, 0, 7); g.fill();
    if (blink) { g.strokeStyle = "#1e1b4b"; g.lineWidth = 4; g.lineCap = "round"; [34, 62].forEach(x => { g.beginPath(); g.moveTo(x - 8, 44); g.quadraticCurveTo(x, 50, x + 8, 44); g.stroke() }) }
    else[34, 62].forEach(x => { g.fillStyle = "#fff"; g.beginPath(); g.arc(x, 44, 10, 0, 7); g.fill(); g.fillStyle = "#1e1b4b"; g.beginPath(); g.arc(x + 2, 45, 5, 0, 7); g.fill(); g.fillStyle = "#fff"; g.beginPath(); g.arc(x + 4, 43, 1.8, 0, 7); g.fill() });
    g.strokeStyle = "#1e1b4b"; g.lineWidth = 3; g.lineCap = "round"; g.beginPath(); g.arc(48, 64, 9, .2, Math.PI - .2); g.stroke();
    g.fillStyle = "#f9a8d4"; g.globalAlpha = .7; g.beginPath(); g.arc(24, 60, 6, 0, 7); g.arc(72, 60, 6, 0, 7); g.fill();
    return out(blink ? "blink" : "buddy", c);
  }
  // Race car seen from above, pointing right (direction 90)
  function car(boost) {
    const [c, g] = cv(boost ? 98 : 76, 44), ox = boost ? 22 : 0;
    if (boost) { const fl = g.createLinearGradient(0, 0, 24, 0); fl.addColorStop(0, "rgba(250,204,21,0)"); fl.addColorStop(.5, "#facc15"); fl.addColorStop(1, "#f97316"); g.fillStyle = fl; g.beginPath(); g.moveTo(24, 12); g.lineTo(0, 22); g.lineTo(24, 32); g.fill() }
    g.fillStyle = "#111827"; [[ox + 10, 2], [ox + 50, 2], [ox + 10, 34], [ox + 50, 34]].forEach(([x, y]) => { rr(g, x, y, 16, 8, 3); g.fill() });
    g.fillStyle = "#dc2626"; rr(g, ox + 2, 8, 72, 28, 12); g.fill(); g.strokeStyle = "#7f1d1d"; g.lineWidth = 2; g.stroke();
    g.fillStyle = "#fff"; g.fillRect(ox + 4, 19, 68, 6);
    g.fillStyle = "#93c5fd"; rr(g, ox + 40, 12, 16, 20, 5); g.fill(); g.strokeStyle = "#1e3a8a"; g.lineWidth = 1.5; g.stroke();
    g.fillStyle = "#fde047"; g.beginPath(); g.arc(ox + 71, 13, 3, 0, 7); g.arc(ox + 71, 31, 3, 0, 7); g.fill();
    g.fillStyle = "#111827"; g.font = "bold 11px system-ui,sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = "#fff"; g.beginPath(); g.arc(ox + 22, 22, 8, 0, 7); g.fill(); g.fillStyle = "#111827"; g.fillText("7", ox + 22, 22.5);
    return out(boost ? "boost" : "car", c, ox + 38, 22);
  }
  // Traffic light: red / yellow / green
  function light(on) {
    const [c, g] = cv(44, 108);
    g.fillStyle = "#374151"; g.fillRect(18, 90, 8, 18); g.fillStyle = "#1f2937"; rr(g, 2, 2, 40, 92, 10); g.fill();
    [["red", "#ef4444", 18], ["yellow", "#facc15", 48], ["green", "#22c55e", 78]].forEach(([n, col, y]) => { g.fillStyle = n === on ? col : "#4b5563"; g.beginPath(); g.arc(22, y, 12, 0, 7); g.fill(); if (n === on) { g.fillStyle = "rgba(255,255,255,.5)"; g.beginPath(); g.arc(18, y - 4, 4, 0, 7); g.fill() } });
    return out(on, c, 22, 54);
  }
  function ball() { const [c, g] = cv(48, 48), gr = g.createRadialGradient(18, 16, 3, 24, 24, 24); gr.addColorStop(0, "#fde68a"); gr.addColorStop(1, "#f97316"); g.fillStyle = gr; g.beginPath(); g.arc(24, 24, 22, 0, 7); g.fill(); g.strokeStyle = "#9a3412"; g.lineWidth = 2; g.stroke(); return out("ball", c) }
  function star() { const [c, g] = cv(64, 64); g.beginPath(); for (let i = 0; i < 10; i++) { const a = Math.PI / 5 * i - Math.PI / 2, d = i % 2 ? 13 : 30; g.lineTo(32 + Math.cos(a) * d, 33 + Math.sin(a) * d) } g.closePath(); g.fillStyle = "#facc15"; g.fill(); g.strokeStyle = "#a16207"; g.lineWidth = 2.5; g.lineJoin = "round"; g.stroke(); return out("star", c) }
  function heart() { const [c, g] = cv(60, 56); g.beginPath(); g.moveTo(30, 52); g.bezierCurveTo(-8, 26, 8, -6, 30, 14); g.bezierCurveTo(52, -6, 68, 26, 30, 52); g.fillStyle = "#ec4899"; g.fill(); g.strokeStyle = "#9d174d"; g.lineWidth = 2.5; g.stroke(); return out("heart", c) }
  function arrow() { const [c, g] = cv(64, 40); g.beginPath(); g.moveTo(2, 14); g.lineTo(38, 14); g.lineTo(38, 3); g.lineTo(62, 20); g.lineTo(38, 37); g.lineTo(38, 26); g.lineTo(2, 26); g.closePath(); g.fillStyle = "#3b82f6"; g.fill(); g.strokeStyle = "#1e3a8a"; g.lineWidth = 2; g.stroke(); return out("arrow", c, 32, 20) }
  function rocket() { const [c, g] = cv(80, 44); g.fillStyle = "#f97316"; g.beginPath(); g.moveTo(14, 16); g.lineTo(0, 22); g.lineTo(14, 28); g.fill(); g.fillStyle = "#ef4444"; g.beginPath(); g.moveTo(18, 6); g.lineTo(30, 14); g.lineTo(30, 30); g.lineTo(18, 38); g.fill(); g.fillStyle = "#e5e7eb"; g.beginPath(); g.moveTo(14, 12); g.lineTo(56, 12); g.quadraticCurveTo(78, 22, 56, 32); g.lineTo(14, 32); g.closePath(); g.fill(); g.strokeStyle = "#475569"; g.lineWidth = 2; g.stroke(); g.fillStyle = "#38bdf8"; g.beginPath(); g.arc(46, 22, 6, 0, 7); g.fill(); g.stroke(); return out("rocket", c, 40, 22) }

  // Backdrops (480 x 360, the stage size)
  function track() {
    const [c, g] = cv(480, 360);
    g.fillStyle = "#22c55e"; g.fillRect(0, 0, 480, 360);                                  // grass (palette "green")
    g.fillStyle = "#15803d"; for (let i = 0; i < 70; i++) { const x = (i * 97) % 480, y = (i * 53) % 360; g.fillRect(x, y, 3, 3) }
    const R = 165, road = 92;                                                              // stadium-shaped loop
    const stadium = (x, y, w, h, r) => rr(g, x, y, w, h, r);
    g.fillStyle = "#ffffff"; stadium(14, 14, 452, 332, R); g.fill();                        // white edge lines
    g.fillStyle = "#6b7280"; stadium(18, 18, 444, 324, R - 4); g.fill();                    // road (palette "gray")
    g.fillStyle = "#ffffff"; stadium(14 + road, 14 + road, 452 - road * 2, 332 - road * 2, R - road); g.fill();
    g.fillStyle = "#22c55e"; stadium(18 + road, 18 + road, 444 - road * 2, 324 - road * 2, R - road - 4); g.fill();
    g.fillStyle = "#15803d"; g.font = "bold 22px system-ui,sans-serif"; g.textAlign = "center"; g.fillText("ROBOT STUDIO GP", 240, 186);
    // finish line across the bottom straight (palette "black" + "white")
    for (let r = 0; r < 9; r++) for (let k = 0; k < 2; k++) { g.fillStyle = (r + k) % 2 ? "#ffffff" : "#111827"; g.fillRect(232 + k * 8, 254 + r * 10, 8, 10) }
    return { name: "race track", data: c.toDataURL("image/png") };
  }
  function sky() { const [c, g] = cv(480, 360), gr = g.createLinearGradient(0, 0, 0, 360); gr.addColorStop(0, "#38bdf8"); gr.addColorStop(1, "#e0f2fe"); g.fillStyle = gr; g.fillRect(0, 0, 480, 360); g.fillStyle = "#fff"; [[90, 80], [330, 60], [240, 150]].forEach(([x, y]) => { g.beginPath(); g.arc(x, y, 22, 0, 7); g.arc(x + 26, y - 10, 26, 0, 7); g.arc(x + 54, y, 20, 0, 7); g.fill() }); g.fillStyle = "#4ade80"; g.fillRect(0, 320, 480, 40); return { name: "sky", data: c.toDataURL("image/png") } }
  function night() { const [c, g] = cv(480, 360), gr = g.createLinearGradient(0, 0, 0, 360); gr.addColorStop(0, "#0f172a"); gr.addColorStop(1, "#312e81"); g.fillStyle = gr; g.fillRect(0, 0, 480, 360); g.fillStyle = "#fff"; for (let i = 0; i < 90; i++) { const x = (i * 131) % 480, y = (i * 71) % 300; g.globalAlpha = .4 + (i % 5) / 8; g.fillRect(x, y, i % 7 ? 1.5 : 2.5, i % 7 ? 1.5 : 2.5) } g.globalAlpha = 1; g.fillStyle = "#fef9c3"; g.beginPath(); g.arc(400, 70, 30, 0, 7); g.fill(); g.fillStyle = "#1e1b4b"; g.beginPath(); g.arc(388, 62, 28, 0, 7); g.fill(); return { name: "night", data: c.toDataURL("image/png") } }
  function grid() { const [c, g] = cv(480, 360); g.fillStyle = "#fff"; g.fillRect(0, 0, 480, 360); g.strokeStyle = "#e5e7eb"; g.lineWidth = 1; for (let x = 0; x <= 480; x += 40) { g.beginPath(); g.moveTo(x + .5, 0); g.lineTo(x + .5, 360); g.stroke() } for (let y = 0; y <= 360; y += 40) { g.beginPath(); g.moveTo(0, y + .5); g.lineTo(480, y + .5); g.stroke() } g.strokeStyle = "#9ca3af"; g.beginPath(); g.moveTo(240.5, 0); g.lineTo(240.5, 360); g.moveTo(0, 180.5); g.lineTo(480, 180.5); g.stroke(); g.fillStyle = "#6b7280"; g.font = "11px system-ui"; g.fillText("x: 0, y: 0", 244, 176); return { name: "xy grid", data: c.toDataURL("image/png") } }
  function plain() { const [c, g] = cv(480, 360); g.fillStyle = "#fff"; g.fillRect(0, 0, 480, 360); return { name: "white", data: c.toDataURL("image/png") } }
  function room() { const [c, g] = cv(480, 360); g.fillStyle = "#fef3c7"; g.fillRect(0, 0, 480, 360); g.strokeStyle = "#fde68a"; g.lineWidth = 2; for (let x = 0; x < 480; x += 48) for (let y = 0; y < 360; y += 48) g.strokeRect(x + 1, y + 1, 46, 46); return { name: "floor", data: c.toDataURL("image/png") } }

  window.YArt = {
    costumes: { buddy: () => [buddy(false), buddy(true)], car: () => [car(false), car(true)], light: () => [light("red"), light("yellow"), light("green")], ball: () => [ball()], star: () => [star()], heart: () => [heart()], arrow: () => [arrow()], rocket: () => [rocket()] },
    backdrops: { white: plain, grid, sky, night, floor: room, track },
    starters: [["Buddy", "buddy"], ["Race car", "car"], ["Traffic light", "light"], ["Ball", "ball"], ["Star", "star"], ["Heart", "heart"], ["Arrow", "arrow"], ["Rocket", "rocket"]]
  };
})();
