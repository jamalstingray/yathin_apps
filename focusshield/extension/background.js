/* Focus Shield extension (Manifest V3) · Yathin Looops
   While a focus session runs, declarativeNetRequest dynamic rules redirect the chosen sites
   to blocked.html ("Stay focused — X min left"). The Focus Shield web page
   (https://yathinlooops.com/focusshield/, and the older yathinlooops.pages.dev page) talks to this worker through externally_connectable. */
"use strict";

const DEFAULT_SITES = ["youtube.com", "tiktok.com", "roblox.com", "instagram.com", "reddit.com"];
const MAX_SITES = 100;
const MAX_MIN = 240;

function cleanSite(s) {
  s = String(s || "").trim().toLowerCase();
  s = s.replace(/^[a-z]+:\/\//, "").replace(/^www\./, "").split(/[\/?#:]/)[0].replace(/\.+$/, "");
  return /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(s) && s.length <= 120 ? s : "";
}
function cleanList(list) {
  const out = [];
  (Array.isArray(list) ? list : []).forEach(x => { const c = cleanSite(x); if (c && !out.includes(c)) out.push(c); });
  return out.slice(0, MAX_SITES);
}

async function getState() {
  const st = await chrome.storage.local.get(["sites", "session"]);
  return { sites: Array.isArray(st.sites) ? st.sites : DEFAULT_SITES.slice(), session: st.session || null };
}

async function sha256hex(text) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join("");
}
async function pinOk(session, pin) {
  if (!session || !session.pinHash) return true;
  if (!pin) return false;
  return (await sha256hex(session.pinSalt + ":" + String(pin))) === session.pinHash;
}

async function applyRules(sites) {
  const old = await chrome.declarativeNetRequest.getDynamicRules();
  const addRules = sites.map((site, i) => ({
    id: i + 1,
    priority: 1,
    action: { type: "redirect", redirect: { extensionPath: "/blocked.html?site=" + encodeURIComponent(site) } },
    condition: { requestDomains: [site], resourceTypes: ["main_frame", "sub_frame"] }
  }));
  await chrome.declarativeNetRequest.updateDynamicRules({ removeRuleIds: old.map(r => r.id), addRules });
}
async function clearRules() {
  const old = await chrome.declarativeNetRequest.getDynamicRules();
  if (old.length) await chrome.declarativeNetRequest.updateDynamicRules({ removeRuleIds: old.map(r => r.id) });
}

function hostMatches(url, sites) {
  try {
    const h = new URL(url).hostname.toLowerCase();
    return sites.find(s => h === s || h.endsWith("." + s)) || "";
  } catch (e) { return ""; }
}

// tabs already open on a blocked site move to the "Stay focused" page too
async function sweepTabs(sites) {
  try {
    const tabs = await chrome.tabs.query({});
    for (const t of tabs) {
      const s = t.url && hostMatches(t.url, sites);
      if (s) chrome.tabs.update(t.id, { url: chrome.runtime.getURL("/blocked.html?site=" + encodeURIComponent(s)) }).catch(() => {});
    }
  } catch (e) { }
}

async function badge(session) {
  try {
    if (!session) { await chrome.action.setBadgeText({ text: "" }); return; }
    const left = Math.max(0, Math.ceil((session.endAt - Date.now()) / 60000));
    await chrome.action.setBadgeBackgroundColor({ color: "#7c3aed" });
    await chrome.action.setBadgeText({ text: left + "m" });
  } catch (e) { }
}

async function endSession() {
  await chrome.storage.local.set({ session: null });
  await clearRules();
  chrome.alarms.clear("fs-end"); chrome.alarms.clear("fs-tick");
  badge(null);
}

async function start(msg) {
  const st = await getState();
  if (st.session && st.session.endAt > Date.now()) return { ok: false, error: "A focus session is already running.", session: publicSession(st.session) };
  const minutes = Math.round(Number(msg.minutes));
  if (!(minutes >= 1 && minutes <= MAX_MIN)) return { ok: false, error: "Minutes must be 1 to " + MAX_MIN + "." };
  let sites = msg.sites ? cleanList(msg.sites) : st.sites;
  if (msg.sites) await chrome.storage.local.set({ sites });
  if (!sites.length) return { ok: false, error: "Add at least one site to block." };
  const session = { startAt: Date.now(), endAt: Date.now() + minutes * 60000, minutes, sites, from: msg.from || "popup" };
  if (msg.pinHash && msg.pinSalt && /^[0-9a-f]{64}$/.test(msg.pinHash)) { session.pinHash = msg.pinHash; session.pinSalt = String(msg.pinSalt).slice(0, 64); }
  await chrome.storage.local.set({ session });
  await applyRules(sites);
  chrome.alarms.create("fs-end", { when: session.endAt });
  chrome.alarms.create("fs-tick", { periodInMinutes: 0.5 });
  badge(session);
  sweepTabs(sites);
  return { ok: true, session: publicSession(session) };
}

async function stop(msg) {
  const st = await getState();
  if (!st.session) return { ok: true };
  const finished = Date.now() >= st.session.endAt - 3000;
  if (!finished && !(await pinOk(st.session, msg.pin))) return { ok: false, error: "That parent PIN isn't right.", needPin: true };
  await endSession();
  return { ok: true };
}

async function setSites(msg) {
  const sites = cleanList(msg.sites);
  await chrome.storage.local.set({ sites });
  const st = await getState();
  if (st.session && st.session.endAt > Date.now()) {
    // during a session you can add sites, but removing one waits until the session ends
    const merged = cleanList(st.session.sites.concat(sites));
    st.session.sites = merged;
    await chrome.storage.local.set({ session: st.session });
    await applyRules(merged);
    return { ok: true, sites, activeSites: merged, note: "Removed sites stay blocked until this session ends." };
  }
  return { ok: true, sites };
}

function publicSession(s) { return s ? { startAt: s.startAt, endAt: s.endAt, minutes: s.minutes, sites: s.sites, locked: !!s.pinHash } : null; }

async function handle(msg, external) {
  msg = msg && typeof msg === "object" ? msg : {};
  const st = await getState();
  if (st.session && st.session.endAt <= Date.now()) { await endSession(); st.session = null; }
  switch (msg.type) {
    case "ping": return { ok: true, app: "focusshield", version: chrome.runtime.getManifest().version, session: publicSession(st.session), sites: st.sites };
    case "start": return start(Object.assign({}, msg, { from: external ? "web" : "popup" }));
    case "stop": return stop(msg);
    case "setSites": return setSites(msg);
    case "getSites": return { ok: true, sites: st.sites };
    default: return { ok: false, error: "Unknown request." };
  }
}

chrome.runtime.onMessage.addListener((msg, sender, reply) => { handle(msg, false).then(reply, e => reply({ ok: false, error: String(e && e.message || e) })); return true; });
chrome.runtime.onMessageExternal.addListener((msg, sender, reply) => {
  // externally_connectable already limits this to yathinlooops.com, www.yathinlooops.com and yathinlooops.pages.dev; check again
  if (!sender || !/^https:\/\/(yathinlooops\.pages\.dev|yathinlooops\.com|www\.yathinlooops\.com)\//.test(sender.url || "")) { reply({ ok: false, error: "Not allowed." }); return; }
  handle(msg, true).then(reply, e => reply({ ok: false, error: String(e && e.message || e) }));
  return true;
});

chrome.alarms.onAlarm.addListener(async a => {
  const st = await getState();
  if (!st.session || st.session.endAt <= Date.now() + 1000) { if (a.name === "fs-end" || !st.session || st.session.endAt <= Date.now()) await endSession(); return; }
  badge(st.session);
});

async function boot() {
  const st = await getState();
  const got = await chrome.storage.local.get("sites");
  if (!Array.isArray(got.sites)) await chrome.storage.local.set({ sites: DEFAULT_SITES.slice() });
  if (!st.session || st.session.endAt <= Date.now()) await endSession();
  else { await applyRules(st.session.sites); chrome.alarms.create("fs-end", { when: st.session.endAt }); badge(st.session); }
}
chrome.runtime.onInstalled.addListener(boot);
chrome.runtime.onStartup.addListener(boot);
