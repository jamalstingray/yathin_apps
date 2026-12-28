/* Robot Studio Stage: paint editor for costumes and backdrops.
   Pen, eraser, line, rectangle, ellipse, fill bucket, text, move, color picker, undo/redo and simple layers.
   YPaint.open({ title, name, backdrop, costume: {data, cx, cy, layers} }) -> Promise<{name, data, cx, cy, w, h, layers} | null> */
(function () {
  "use strict";
  const W = 480, H = 360, MAXL = 6;
  const $ = s => document.querySelector(s);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const TOOLS = [["pen", "✏️", "Pen"], ["eraser", "🧽", "Eraser"], ["line", "╱", "Line"], ["rect", "▭", "Rectangle"], ["ellipse", "◯", "Circle"], ["fill", "🪣", "Fill"], ["text", "T", "Text"], ["move", "✋", "Move layer"], ["pick", "💧", "Pick a color"]];
  let dlg, st = null;

  function build() {
    dlg = document.createElement("dialog"); dlg.id = "ysPaint"; dlg.className = "yp";
    dlg.innerHTML = `<div class="yp-top"><b class="yp-title">Paint</b><input id="ypName" type="text" maxlength="40" aria-label="Name">
      <button class="sb rp" id="ypUndo" title="Undo (Ctrl+Z)">↶<span class="hide-s"> Undo</span></button><button class="sb rp" id="ypRedo" title="Redo (Ctrl+Y)">↷<span class="hide-s"> Redo</span></button><button class="sb rp" id="ypClear" title="Clear this layer">🗑<span class="hide-s"> Clear layer</span></button>
      <span style="flex:1"></span><button class="db" id="ypCancel">Cancel</button><button class="db pri" id="ypDone">Done</button></div>
      <div class="yp-body">
        <div class="yp-tools" role="toolbar" aria-label="Paint tools">${TOOLS.map(t => `<button class="rp" data-tool="${t[0]}" title="${t[2]}" aria-label="${t[2]}">${t[1]}</button>`).join("")}</div>
        <div class="yp-wrap"><div class="yp-stack" id="ypStack"></div></div>
        <div class="yp-side">
          <div class="yp-sec">Color</div><div class="yp-pal" id="ypPal"></div>
          <label class="yp-row">More <input type="color" id="ypColor" value="#ef4444"></label>
          <label class="yp-row">Size <input type="range" id="ypSize" min="1" max="60" value="8"><span id="ypSizeV">8</span></label>
          <label class="yp-row"><input type="checkbox" id="ypFilled" checked> Filled shapes</label>
          <div class="yp-sec">Layers <span class="yp-lbtns"><button class="sb" id="ypLAdd" title="Add a layer">➕</button><button class="sb" id="ypLUp" title="Move layer up">↑</button><button class="sb" id="ypLDown" title="Move layer down">↓</button><button class="sb" id="ypLDel" title="Delete layer">🗑</button></span></div>
          <div class="yp-layers" id="ypLayers"></div>
          <p class="yp-tip" id="ypTip"></p>
        </div>
      </div>`;
    document.body.append(dlg);
    $("#ypPal").innerHTML = (window.YS && YS.PALETTE || []).map(([n, h]) => `<button style="background:${h}" data-c="${h}" title="${n}" aria-label="${n}"></button>`).join("");
    $("#ypPal").onclick = e => { const b = e.target.closest("[data-c]"); if (b) setColor(b.dataset.c) };
    $("#ypColor").oninput = e => setColor(e.target.value);
    $("#ypSize").oninput = e => { st.size = +e.target.value; $("#ypSizeV").textContent = st.size };
    $("#ypFilled").onchange = e => st.filled = e.target.checked;
    dlg.querySelector(".yp-tools").onclick = e => { const b = e.target.closest("[data-tool]"); if (b) setTool(b.dataset.tool) };
    $("#ypUndo").onclick = undo; $("#ypRedo").onclick = redo;
    $("#ypClear").onclick = () => { snap(); const L = st.layers[st.act]; L.c.getContext("2d").clearRect(0, 0, W, H); if (st.backdrop && st.act === 0) fillWhite(L.c) };
    $("#ypLAdd").onclick = () => { if (st.layers.length >= MAXL) return; st.layers.splice(st.act + 1, 0, newLayer("Layer " + (st.layers.length + 1))); st.act++; drawLayers() };
    $("#ypLDel").onclick = () => { if (st.layers.length < 2) return; st.layers.splice(st.act, 1); st.act = Math.max(0, st.act - 1); st.undo = []; st.redo = []; drawLayers() };
    $("#ypLUp").onclick = () => moveLayer(1); $("#ypLDown").onclick = () => moveLayer(-1);
    $("#ypCancel").onclick = () => finish(null);
    $("#ypDone").onclick = () => finish(result());
    dlg.addEventListener("cancel", e => { e.preventDefault(); finish(null) });
    dlg.addEventListener("keydown", e => {
      if (e.target.tagName === "INPUT" && e.target.type === "text") return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") { e.preventDefault(); e.shiftKey ? redo() : undo() }
      else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") { e.preventDefault(); redo() }
    });
  }
  const newLayer = (name) => { const c = document.createElement("canvas"); c.width = W; c.height = H; return { c, name, vis: true } };
  const fillWhite = c => { const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, W, H) };
  function setColor(c) { st.color = c; $("#ypColor").value = /^#[0-9a-f]{6}$/i.test(c) ? c : "#000000"; dlg.querySelectorAll("#ypPal button").forEach(b => b.classList.toggle("on", b.dataset.c.toLowerCase() === c.toLowerCase())) }
  function setTool(t) {
    st.tool = t; dlg.querySelectorAll("[data-tool]").forEach(b => b.classList.toggle("on", b.dataset.tool === t));
    $("#ypTip").textContent = { pen: "Draw with your finger or mouse.", eraser: "Rub out on this layer.", line: "Drag to draw a straight line.", rect: "Drag to draw a rectangle.", ellipse: "Drag to draw a circle or oval.", fill: "Tap an area to fill it with the color.", text: "Tap where the words should go.", move: "Drag to move everything on this layer.", pick: "Tap the picture to pick its color." }[t] || "";
    st.ov.style.cursor = t === "move" ? "move" : "crosshair";
  }
  function drawLayers() {
    const S = $("#ypStack"); S.querySelectorAll("canvas.lay").forEach(c => c.remove());
    st.layers.forEach(L => { L.c.className = "lay"; L.c.style.display = L.vis ? "" : "none"; S.insertBefore(L.c, st.ov) });
    $("#ypLayers").innerHTML = st.layers.map((L, i) => ({ L, i })).reverse().map(({ L, i }) => `<div class="yp-l${i === st.act ? " on" : ""}" data-i="${i}"><button class="yp-eye" data-eye="${i}" aria-label="Show or hide">${L.vis ? "👁" : "🚫"}</button><span>${esc(L.name)}</span></div>`).join("");
    $("#ypLayers").querySelectorAll(".yp-l").forEach(d => d.onclick = e => { const i = +d.dataset.i; if (e.target.closest("[data-eye]")) { st.layers[i].vis = !st.layers[i].vis } else st.act = i; drawLayers() });
  }
  function moveLayer(d) { const i = st.act, j = i + d; if (j < 0 || j >= st.layers.length) return; const t = st.layers[i]; st.layers[i] = st.layers[j]; st.layers[j] = t; st.act = j; drawLayers() }
  function snap() { const L = st.layers[st.act]; st.undo.push({ L, d: L.c.getContext("2d").getImageData(0, 0, W, H) }); if (st.undo.length > 40) st.undo.shift(); st.redo = [] }
  function undo() { const u = st.undo.pop(); if (!u || !st.layers.includes(u.L)) return; const g = u.L.c.getContext("2d"); st.redo.push({ L: u.L, d: g.getImageData(0, 0, W, H) }); g.putImageData(u.d, 0, 0) }
  function redo() { const u = st.redo.pop(); if (!u || !st.layers.includes(u.L)) return; const g = u.L.c.getContext("2d"); st.undo.push({ L: u.L, d: g.getImageData(0, 0, W, H) }); g.putImageData(u.d, 0, 0) }
  function pos(e) { const r = st.ov.getBoundingClientRect(); return [(e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height] }
  function hexRGB(h) { const m = /^#?([0-9a-f]{6})$/i.exec(h); const n = m ? parseInt(m[1], 16) : 0; return [n >> 16 & 255, n >> 8 & 255, n & 255] }
  function shape(g, t, a, b) {
    g.strokeStyle = g.fillStyle = st.color; g.lineWidth = st.size; g.lineCap = g.lineJoin = "round";
    if (t === "line") { g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); return }
    const x = Math.min(a[0], b[0]), y = Math.min(a[1], b[1]), w = Math.abs(b[0] - a[0]), h = Math.abs(b[1] - a[1]);
    g.beginPath(); if (t === "rect") g.rect(x, y, w, h); else g.ellipse(x + w / 2, y + h / 2, w / 2 || .5, h / 2 || .5, 0, 0, Math.PI * 2);
    st.filled ? g.fill() : g.stroke();
  }
  function flood(g, x, y) {
    x |= 0; y |= 0; if (x < 0 || y < 0 || x >= W || y >= H) return;
    const im = g.getImageData(0, 0, W, H), d = im.data, i0 = (y * W + x) * 4, t = [d[i0], d[i0 + 1], d[i0 + 2], d[i0 + 3]], c = hexRGB(st.color), tol = 40;
    if (t[3] === 255 && Math.abs(t[0] - c[0]) + Math.abs(t[1] - c[1]) + Math.abs(t[2] - c[2]) < 3) return;
    const same = i => Math.abs(d[i] - t[0]) + Math.abs(d[i + 1] - t[1]) + Math.abs(d[i + 2] - t[2]) + Math.abs(d[i + 3] - t[3]) <= tol;
    const seen = new Uint8Array(W * H), stack = [x, y];
    while (stack.length) {
      const py = stack.pop(), px0 = stack.pop(); let px = px0;
      while (px >= 0 && !seen[py * W + px] && same((py * W + px) * 4)) px--;
      px++; let up = false, dn = false;
      while (px < W && !seen[py * W + px] && same((py * W + px) * 4)) {
        const k = py * W + px, i = k * 4; seen[k] = 1; d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255;
        if (py > 0) { const u = !seen[k - W] && same(i - W * 4); if (u && !up) stack.push(px, py - 1); up = u }
        if (py < H - 1) { const v = !seen[k + W] && same(i + W * 4); if (v && !dn) stack.push(px, py + 1); dn = v }
        px++;
      }
    }
    g.putImageData(im, 0, 0);
  }
  function composite(white) { const c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d"); if (white) fillWhite(c); st.layers.forEach(L => { if (L.vis) g.drawImage(L.c, 0, 0) }); return c }
  function bindPointer() {
    const ov = st.ov; let down = null, last = null, snapC = null;
    ov.onpointerdown = e => {
      e.preventDefault(); ov.setPointerCapture(e.pointerId); const p = pos(e), L = st.layers[st.act], g = L.c.getContext("2d");
      if (!L.vis) { L.vis = true; drawLayers() }
      if (st.tool === "pick") { const d = composite(st.backdrop).getContext("2d").getImageData(p[0] | 0, p[1] | 0, 1, 1).data; if (d[3]) setColor("#" + [d[0], d[1], d[2]].map(v => v.toString(16).padStart(2, "0")).join("")); setTool("pen"); return }
      if (st.tool === "fill") { snap(); flood(g, p[0], p[1]); return }
      if (st.tool === "text") {
        const t = prompt("Type your words:"); if (!t) return; snap();
        g.fillStyle = st.color; g.font = `bold ${Math.round(st.size * 2.5 + 10)}px Roboto, system-ui, sans-serif`; g.textBaseline = "middle"; g.fillText(t, p[0], p[1]); return;
      }
      snap(); down = p; last = p;
      if (st.tool === "move") { snapC = document.createElement("canvas"); snapC.width = W; snapC.height = H; snapC.getContext("2d").drawImage(L.c, 0, 0) }
      if (st.tool === "pen" || st.tool === "eraser") { g.save(); g.globalCompositeOperation = st.tool === "eraser" ? "destination-out" : "source-over"; g.fillStyle = st.color; g.beginPath(); g.arc(p[0], p[1], st.size / 2, 0, 7); g.fill(); g.restore() }
    };
    ov.onpointermove = e => {
      if (!down) return; const p = pos(e), L = st.layers[st.act], g = L.c.getContext("2d"), o = ov.getContext("2d");
      if (st.tool === "pen" || st.tool === "eraser") { g.save(); g.globalCompositeOperation = st.tool === "eraser" ? "destination-out" : "source-over"; g.strokeStyle = st.color; g.lineWidth = st.size; g.lineCap = g.lineJoin = "round"; g.beginPath(); g.moveTo(last[0], last[1]); g.lineTo(p[0], p[1]); g.stroke(); g.restore() }
      else if (st.tool === "move") { g.clearRect(0, 0, W, H); g.drawImage(snapC, p[0] - down[0], p[1] - down[1]) }
      else { o.clearRect(0, 0, W, H); shape(o, st.tool, down, p) }
      last = p;
    };
    const up = e => { if (!down) return; const p = last || pos(e), g = st.layers[st.act].c.getContext("2d"); st.ov.getContext("2d").clearRect(0, 0, W, H); if (/^(line|rect|ellipse)$/.test(st.tool)) shape(g, st.tool, down, p); down = null; snapC = null };
    ov.onpointerup = up; ov.onpointercancel = up;
  }
  function loadImg(src) { return new Promise(r => { if (!src) return r(null); const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src }) }
  function result() {
    const name = ($("#ypName").value || "").trim() || (st.backdrop ? "backdrop" : "costume");
    const layers = st.layers.map(L => ({ name: L.name, vis: L.vis, data: L.c.toDataURL("image/png") }));
    if (st.backdrop) return { name, data: composite(true).toDataURL("image/png"), layers };
    const c = composite(false), d = c.getContext("2d").getImageData(0, 0, W, H).data; let x0 = W, y0 = H, x1 = -1, y1 = -1;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (d[(y * W + x) * 4 + 3] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y }
    if (x1 < 0) { alert("The costume is empty. Draw something first!"); return undefined }
    const w = x1 - x0 + 1, h = y1 - y0 + 1, o = document.createElement("canvas"); o.width = w; o.height = h; o.getContext("2d").drawImage(c, -x0, -y0);
    return { name, data: o.toDataURL("image/png"), cx: W / 2 - x0, cy: H / 2 - y0, w, h, layers };
  }
  function finish(r) { if (r === undefined) return; const f = st && st.resolve; dlg.close(); st = null; if (f) f(r) }
  async function open(o) {
    o = o || {}; if (!dlg) build(); if (st) finish(null);
    st = { tool: "pen", color: "#ef4444", size: 8, filled: true, layers: [], act: 0, undo: [], redo: [], backdrop: !!o.backdrop };
    const S = $("#ypStack"); S.innerHTML = ""; S.classList.toggle("bd", st.backdrop);
    st.ov = document.createElement("canvas"); st.ov.width = W; st.ov.height = H; st.ov.className = "ov"; S.append(st.ov);
    const co = o.costume;
    if (co && co.layers && co.layers.length) { for (const l of co.layers) { const L = newLayer(l.name || "Layer"); L.vis = l.vis !== false; const im = await loadImg(l.data); if (im) L.c.getContext("2d").drawImage(im, 0, 0); st.layers.push(L) } }
    else if (co && co.data) { const L = newLayer(st.backdrop ? "Background" : "Layer 1"), im = await loadImg(co.data); if (im) { const g = L.c.getContext("2d"); if (st.backdrop) g.drawImage(im, 0, 0, W, H); else g.drawImage(im, W / 2 - (co.cx ?? im.width / 2), H / 2 - (co.cy ?? im.height / 2)) } st.layers.push(L) }
    else { const L = newLayer(st.backdrop ? "Background" : "Layer 1"); if (st.backdrop) fillWhite(L.c); st.layers.push(L) }
    st.act = st.layers.length - 1;
    dlg.querySelector(".yp-title").textContent = o.title || (st.backdrop ? "🖌 Paint a backdrop" : "🖌 Paint a costume");
    $("#ypName").value = o.name || (co && co.name) || ""; $("#ypSize").value = st.size; $("#ypSizeV").textContent = st.size; $("#ypFilled").checked = true;
    setColor(st.color); setTool("pen"); drawLayers(); bindPointer();
    dlg.showModal();
    return new Promise(res => st.resolve = res);
  }
  window.YPaint = { open };
})();
