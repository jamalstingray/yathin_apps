/* Site from Scratch · Homemade Bot mode: pick your board, parts and pins (Robot Studio's builder data), and Site from Scratch writes the
   robot's firmware into your project (Arduino .ino or MicroPython main.py) where you can read and change it, shows the pin table, downloads it,
   puts MicroPython firmware on a Pico / ESP32 over USB, and then you connect (USB, Bluetooth, Wi-Fi) and drive it with your own code.
   Made by Yathin Pedamallu · Part of Yathin Looops */
export function createBotMode(app) {
  const { $, esc, toast } = app;
  const FW = () => (window.robotStudio || {}).firmware;
  const fname = c => (c.name || "my_robot").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "") || "my_robot";
  function cfg() {
    const P = app.project(), F = FW(); if (!F) return null;
    if (!P.bot) P.bot = { name: "My robot", board: "uno", parts: ["wheels", "led", "buzzer", "distance"], pins: Object.assign({}, F.BOARDS.uno.pins), ble: false, lang: "ino" };
    const c = P.bot; c.pins = Object.assign({}, F.BOARDS[c.board].pins, c.pins);
    if (!F.BOARDS[c.board].lang.includes(c.lang)) c.lang = F.BOARDS[c.board].lang[0];
    return c;
  }
  function fwPath(c) { return c.lang === "mpy" ? "firmware/main.py" : "firmware/" + fname(c) + ".ino" }
  function profile() {
    const c = cfg(); if (!c) return null;
    const F = FW(), parts = c.parts.concat(c.parts.includes("matrix") && !c.parts.includes("led") ? ["led"] : []).concat(["voice"]);
    const conn = c.board === "esp32" ? ["serial"].concat(c.lang === "ino" && c.ble ? ["ble"] : []).concat(["wifi"]) : c.board === "uno" ? ["serial", "ble"] : ["serial"];
    return { id: "custom", icon: "🛠️", name: c.name || "My robot", sub: F.BOARDS[c.board].name, parts, conn, how: "", builder: c, matrix: c.parts.includes("matrix") ? { w: 7, h: 5 } : null };
  }
  function draw() {
    const box = $("#rbBuild"); if (!box) return; const c = cfg(), F = FW();
    if (!c) { box.innerHTML = '<p class="bnote">Couldn\'t load the robot parts list. Are you online?</p>'; return }
    const B = F.BOARDS[c.board], conf = F.pinConflicts(c), path = fwPath(c), have = app.project().files[path];
    box.innerHTML = `<div class="bwrap">
      <div class="brow"><label>Name <input id="bName" type="text" maxlength="30" value="${esc(c.name)}"></label>
        <label>Board <select id="bBoard">${Object.entries(F.BOARDS).map(([k, b]) => `<option value="${k}"${k === c.board ? " selected" : ""}>${esc(b.name)}</option>`).join("")}</select></label>
        ${B.lang.length > 1 ? `<label>Firmware <select id="bLang"><option value="ino"${c.lang === "ino" ? " selected" : ""}>Arduino (.ino)</option><option value="mpy"${c.lang === "mpy" ? " selected" : ""}>MicroPython (main.py)</option></select></label>` : ""}
        ${c.board === "esp32" && c.lang === "ino" ? `<label class="bchk"><input type="checkbox" id="bBle"${c.ble ? " checked" : ""}> 🔵 Bluetooth</label>` : ""}</div>
      <div class="bparts">${F.PARTS.map(p => `<div class="bpart${c.parts.includes(p.id) ? " on" : ""}"><label class="bchk"><input type="checkbox" data-part="${p.id}"${c.parts.includes(p.id) ? " checked" : ""}> <b>${esc(p.name)}</b></label>
        <div class="bpins">${p.pins.map(([k, l]) => `<label>${esc(l)} <input type="text" data-pin="${k}" value="${esc(c.pins[k])}" size="4"></label>`).join("")}</div>${p.note ? `<small>${esc(p.note)}</small>` : ""}</div>`).join("")}</div>
      <div class="bwarn" role="status">${conf.map(x => `⚠️ Pin <b>${esc(x.pin)}</b> is used by ${x.uses.map(esc).join(" and ")}. Change one so both work.`).join("<br>")}</div>
      <div class="brow"><button class="btn" id="bMake" type="button">✨ ${have ? "Make firmware again" : "Make firmware"}</button>
        <button class="btn tonal" id="bDl" type="button">⬇ Download firmware</button>
        ${c.lang === "mpy" ? '<button class="btn tonal" id="bPut" type="button">⚡ Put on board (USB)</button>' : ""}
        <button class="btn tonal" id="bCsv" type="button">⬇ Pin table</button></div>
      <p class="bnote">${c.lang === "mpy" ? "⚡ Put on board saves the firmware as main.py on a " + esc(B.name) + " that has MicroPython (USB, Chrome or Edge on a computer). Then press 🎮 Control, pick 🔌 USB and Connect." : "Open the .ino in the Arduino IDE (it makes a folder with the same name) and press Upload. Then press 🎮 Control, pick how it connects and Connect."} The firmware opens in the editor (${esc(path)}) so you can read and change it.</p>
      <table class="btable"><thead><tr><th>Part</th><th>Pin name</th><th>Board pin</th></tr></thead><tbody>${F.pinTable(c).slice(1).map(r => `<tr><td>${esc(r[0])}</td><td>${esc(r[1])}</td><td><b>${esc(r[2])}</b></td></tr>`).join("") || '<tr><td colspan="3">Pick some parts above.</td></tr>'}</tbody></table></div>`;
    const read = () => {
      if (!box.contains($("#bName"))) return;
      c.name = $("#bName").value.trim() || "My robot";
      c.parts = [...box.querySelectorAll("[data-part]")].filter(x => x.checked).map(x => x.dataset.part);
      box.querySelectorAll("[data-pin]").forEach(i => { const v = i.value.trim(); c.pins[i.dataset.pin] = /^-?\d+$/.test(v) ? +v : v });
      const b = $("#bBle"); c.ble = !!(b && b.checked); app.save();
    };
    box.querySelectorAll("[data-part]").forEach(x => x.onchange = () => { read(); setTimeout(draw); app.redrawRobot() });
    box.querySelectorAll("[data-pin]").forEach(x => x.onchange = () => { read(); setTimeout(draw) });
    $("#bName").onchange = () => { read(); app.redrawRobot() };
    $("#bBoard").onchange = e => { read(); c.board = e.target.value; c.pins = Object.assign({}, F.BOARDS[c.board].pins); setTimeout(draw); app.redrawRobot() };
    const bl = $("#bLang"); if (bl) bl.onchange = e => { read(); c.lang = e.target.value; setTimeout(draw); app.redrawRobot() };
    const bb = $("#bBle"); if (bb) bb.onchange = () => { read(); app.redrawRobot() };
    $("#bMake").onclick = () => { read(); make() };
    $("#bDl").onclick = () => { read(); const P = app.project(), p = fwPath(c), text = P.files[p] ? P.files[p].text : firmware(c); app.download(new Blob([text], { type: "text/plain" }), c.lang === "mpy" ? "main.py" : fname(c) + ".ino"); toast("⬇ Saved the firmware") };
    $("#bCsv").onclick = () => { read(); app.download(new Blob([F.pinTable(c).map(r => r.map(x => '"' + String(x).replace(/"/g, '""') + '"').join(",")).join("\n") + "\n"], { type: "text/csv" }), fname(c) + "_pins.csv") };
    const bp = $("#bPut"); if (bp) bp.onclick = async () => { read(); const P = app.project(), p = fwPath(c); if (!P.files[p]) make(); await app.robo.disconnect(); app.redrawRobot(); await app.board.putMain("main.py", P.files[p].text) };
  }
  function firmware(c) { const F = FW(); return c.lang === "mpy" ? F.mpy(c) : F.ino(c) }
  function make() {
    const c = cfg(), P = app.project(), p = fwPath(c);
    P.files[p] = { text: firmware(c) }; app.forgetState(p);
    if (!(P.folders || []).includes("firmware")) P.folders = [...(P.folders || []), "firmware"];
    app.openFile(p); app.save(); draw();
    toast("✨ Made " + p + ": " + (c.lang === "mpy" ? "⚡ Put on board next" : "upload it with the Arduino IDE"));
  }
  return { draw, profile, make, cfg };
}
