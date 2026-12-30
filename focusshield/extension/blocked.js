"use strict";
const TIPS = ["You've got this! 💪", "Drink some water while you work. 💧", "One small step at a time. 🐢", "Your brain is getting stronger right now. 🧠", "Finish this, then enjoy your break! 🎉", "Sit up tall and take a deep breath. 🌬️"];
const q = new URLSearchParams(location.search);
const site = (q.get("site") || "").replace(/[^a-z0-9.-]/gi, "").slice(0, 120);
document.getElementById("site").textContent = site ? site + " is paused" : "";
document.getElementById("tip").textContent = TIPS[Math.floor(Math.random() * TIPS.length)];
let shown = false;
function fmt(ms) { const s = Math.max(0, Math.ceil(ms / 1000)); return s > 60 ? Math.ceil(s / 60) + " min left" : s + " sec left"; }
async function tick() {
  const { session } = await chrome.storage.local.get("session");
  const left = session ? session.endAt - Date.now() : 0;
  if (left > 0) {
    document.title = "Stay focused — " + Math.ceil(left / 60000) + " min left";
    document.getElementById("title").textContent = "Stay focused";
    document.getElementById("left").textContent = fmt(left);
  } else if (!shown) {
    shown = true;
    document.title = "Focus time is done!";
    document.getElementById("title").textContent = "Focus time is done! 🎉";
    document.getElementById("left").textContent = "Great job sticking with it.";
    if (site) { const a = document.createElement("a"); a.className = "btn"; a.href = "https://" + site + "/"; a.textContent = "Go to " + site; a.style.textDecoration = "none"; document.getElementById("row").appendChild(a); }
  }
}
tick(); setInterval(tick, 1000);
