"use strict";
const $ = id => document.getElementById(id);
let mins = 25, sites = [], session = null;
const send = m => chrome.runtime.sendMessage(m);
function err(t) { $("err").textContent = t || ""; }
function drawSites() {
  const box = $("sites"); box.textContent = "";
  sites.forEach(s => {
    const sp = document.createElement("span"); sp.textContent = s;
    const x = document.createElement("button"); x.type = "button"; x.textContent = "✕"; x.title = "Remove " + s;
    x.onclick = async () => { const r = await send({ type: "setSites", sites: sites.filter(y => y !== s) }); if (!r || !r.ok) return err((r && r.error) || "Couldn't change the list. Try again."); sites = r.sites || sites; $("sitenote").textContent = r.note || ""; drawSites(); };
    sp.appendChild(x); box.appendChild(sp);
  });
  if (!sites.length) box.textContent = "No sites yet.";
}
function draw() {
  const on = session && session.endAt > Date.now();
  $("idle").hidden = !!on; $("busy").hidden = !on;
  $("pinrow").hidden = !(on && session.locked);
  if (on) { const s = Math.ceil((session.endAt - Date.now()) / 1000); $("left").textContent = Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); }
}
async function load() { const r = await send({ type: "ping" }); session = r.session; sites = r.sites || []; drawSites(); draw(); }
$("pre").onclick = e => { const b = e.target.closest("button"); if (!b) return; mins = +b.dataset.m; $("custom").value = ""; [...$("pre").children].forEach(x => x.classList.toggle("on", x === b)); };
$("start").onclick = async () => {
  err(""); const c = Math.round(+$("custom").value); const m = c ? c : mins;
  const r = await send({ type: "start", minutes: m });
  if (!r || !r.ok) return err((r && r.error) || "Couldn't start. Try again."); session = r.session; draw();
};
$("stop").onclick = async () => {
  err(""); const r = await send({ type: "stop", pin: $("pin").value });
  if (!r.ok) return err(r.error); session = null; $("pin").value = ""; draw();
};
$("addsite").onclick = async () => {
  err(""); const v = $("newsite").value.trim(); if (!v) return;
  const r = await send({ type: "setSites", sites: sites.concat([v]) });
  if (!r || !r.ok) return err((r && r.error) || "Couldn't change the list. Try again.");
  if ((r.sites || []).length === sites.length) err("Already on the list, or not a website like example.com");
  sites = r.sites; $("newsite").value = ""; $("sitenote").textContent = r.note || ""; drawSites();
};
$("custom").onkeydown = e => { if (e.key === "Enter") $("start").click(); };
$("newsite").onkeydown = e => { if (e.key === "Enter") $("addsite").click(); };
load(); setInterval(() => { if (session && session.endAt <= Date.now()) load(); else draw(); }, 1000);
