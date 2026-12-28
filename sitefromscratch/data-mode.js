/* Site from Scratch · Data notebook mode: SQL cells (each starts with  -- %% name ) run top to bottom in one SQLite database
   (sql.js, in a Web Worker so a huge query never freezes the page and Stop always works); every answer shows as a table, and a
   name + number answer can show as a bar chart. Made by Yathin Pedamallu · Part of Yathin Looops */
const CDN = "https://cdn.jsdelivr.net/npm/sql.js@1.15.2/dist/";
const WORKER = `importScripts("${CDN}sql-wasm.js");
const ready = initSqlJs({ locateFile: f => "${CDN}" + f });
onmessage = async e => {
  const SQL = await ready, db = new SQL.Database();
  for (const [i, sql] of e.data.cells.entries()) {
    const t0 = performance.now();
    try { const res = sql.trim() ? db.exec(sql) : []; postMessage({ i, res, ms: performance.now() - t0 }) }
    catch (err) { postMessage({ i, err: String(err.message || err) }); }
  }
  postMessage({ done: true });
};`;

export function splitCells(code) {
  const cells = []; let cur = { name: "", sql: "", line: 1 };
  code.split("\n").forEach((ln, i) => {
    const m = /^\s*--\s*%%\s*(.*)$/.exec(ln);
    if (m) { if (cur.sql.trim() || cur.name) cells.push(cur); cur = { name: m[1].trim(), sql: "", line: i + 2 } }
    else cur.sql += ln + "\n";
  });
  if (cur.sql.trim() || cur.name) cells.push(cur);
  return cells.filter(c => c.sql.replace(/--.*$/gm, "").trim() || c.name);
}

export function createDataMode(app) {
  const { $, esc } = app;
  let w = null;
  const SHOW = 200;   // rows shown at first (all rows are kept: "Show all" shows the rest)
  function table(r) {
    const tb = document.createElement("div"); tb.className = "dtab";
    const render = n => {
      const rows = r.values.slice(0, n);
      tb.innerHTML = `<table><thead><tr>${r.columns.map(c => `<th>${esc(c)}</th>`).join("")}</tr></thead><tbody>${rows.map(v => `<tr>${v.map(x => `<td${typeof x === "number" ? ' class="n"' : ""}>${x == null ? '<i>NULL</i>' : esc(x)}</td>`).join("")}</tr>`).join("")}</tbody></table>
        <div class="dmeta">${r.values.length} row${r.values.length === 1 ? "" : "s"}${r.values.length > n ? ` · <button type="button" class="chip dmore">Show all ${r.values.length}</button>` : ""}${chartable(r) ? ' <button type="button" class="chip dchart">📊 Chart</button>' : ""}</div>`;
      const mo = tb.querySelector(".dmore"); if (mo) mo.onclick = () => render(r.values.length);
      const ch = tb.querySelector(".dchart"); if (ch) ch.onclick = () => { const c = tb.querySelector(".dbars"); if (c) c.remove(); else tb.append(bars(r)) };
    };
    render(SHOW); return tb;
  }
  const chartable = r => r.columns.length >= 2 && r.values.length > 0 && r.values.length <= 60 && r.values.every(v => typeof v[1] === "number");
  function bars(r) {
    const d = document.createElement("div"); d.className = "dbars"; const max = Math.max(...r.values.map(v => Math.abs(v[1]))) || 1;
    d.innerHTML = r.values.map(v => `<div class="dbar"><span class="dl">${esc(v[0])}</span><span class="db" style="width:${Math.max(2, Math.abs(v[1]) / max * 100)}%"></span><span class="dv">${esc(v[1])}</span></div>`).join("");
    return d;
  }
  function run(code) {
    stop();
    const cells = splitCells(code), box = $("#dataOut"); box.innerHTML = "";
    if (!cells.length) { box.innerHTML = '<p class="dempty">Write some SQL first. Start each cell with a line like <code>-- %% My cell</code>.</p>'; return Promise.resolve() }
    const cards = cells.map((c, i) => { const d = document.createElement("section"); d.className = "dcell"; d.innerHTML = `<h4><span class="dn">[${i + 1}]</span> ${esc(c.name || "Cell " + (i + 1))}<span class="dst">running…</span></h4>`; box.append(d); return d });
    app.line("info", "▶ Running " + cells.length + " cell" + (cells.length === 1 ? "" : "s") + " in SQLite…");
    return new Promise(res => {
      w = new Worker(URL.createObjectURL(new Blob([WORKER], { type: "text/javascript" })));
      let bad = 0;
      w.onmessage = e => {
        const m = e.data;
        if (m.done) { app.line(bad ? "err" : "ok", bad ? "✗ " + bad + " cell" + (bad > 1 ? "s have" : " has") + " a problem (see the red text)\n" : "✓ All cells ran"); if (bad) app.askAI(); w.terminate(); w = null; res(); return }
        const card = cards[m.i], st = card.querySelector(".dst");
        if (m.err) { bad++; st.textContent = "error"; st.classList.add("bad"); card.append(Object.assign(document.createElement("pre"), { className: "derr", textContent: m.err + " (cell starts at line " + cells[m.i].line + ")" })); app.line("err", "Cell " + (m.i + 1) + ": " + m.err + "\n") }
        else { st.textContent = Math.round(m.ms) + " ms"; if (!m.res.length) card.append(Object.assign(document.createElement("p"), { className: "dok", textContent: "✓ Done (nothing to show)" })); m.res.forEach(r => card.append(table(r))) }
      };
      w.onerror = e => { app.line("err", "Couldn't start SQLite: " + (e.message || "are you online?") + "\n"); w = null; res() };
      w.postMessage({ cells: cells.map(c => c.sql) });
      run.res = res;
    });
  }
  function stop() { if (w) { w.terminate(); w = null; app.line("info", "■ Stopped."); if (run.res) run.res() } }
  function mount() { const p = $("#dataPane"); if (p && !p.dataset.ready) { p.dataset.ready = "1"; p.innerHTML = '<div class="ph"><b>📊 Results</b><span class="sp"></span></div><div id="dataOut"><p class="dempty">Press ▶ Run to run every cell.</p></div>' } }
  return { run, stop, mount };
}
