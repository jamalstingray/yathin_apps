/* Site from Scratch: saved projects and their versions, in IndexedDB on this device (no size limit beyond the browser's own storage).
   Made by Yathin Pedamallu · Part of Yathin Looops.
   project: {id, name, lang, template, files:{path:{text}|{data}}, open:[paths], active, main, created, updated, pub:{id,url,by}}
   version: {vid, pid, ts, msg, files} (a snapshot, like a git commit) */
const DB = "sitefromscratch", VER = 1;
let dbp = null;
function db() {
  return dbp || (dbp = new Promise((res, rej) => {
    const r = indexedDB.open(DB, VER);
    r.onupgradeneeded = () => {
      const d = r.result;
      if (!d.objectStoreNames.contains("projects")) d.createObjectStore("projects", { keyPath: "id" });
      if (!d.objectStoreNames.contains("versions")) { const v = d.createObjectStore("versions", { keyPath: "vid", autoIncrement: true }); v.createIndex("pid", "pid") }
      if (!d.objectStoreNames.contains("kv")) d.createObjectStore("kv");
    };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error || new Error("This browser can't save projects (private mode?)"));
  }));
}
function tx(store, mode, fn) {
  return db().then(d => new Promise((res, rej) => {
    const t = d.transaction(store, mode), s = t.objectStore(store); let out;
    Promise.resolve(fn(s)).then(v => { out = v });
    t.oncomplete = () => res(out); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error || new Error("Saving was stopped (storage full?)"));
  }));
}
const req = r => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error) });

export function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8) }
export const store = {
  async list() { const all = await tx("projects", "readonly", s => req(s.getAll())); return all.sort((a, b) => b.updated - a.updated) },
  get(id) { return tx("projects", "readonly", s => req(s.get(id))) },
  async put(p) { p.updated = Date.now(); await tx("projects", "readwrite", s => req(s.put(p))); return p },
  async remove(id) {
    await tx("projects", "readwrite", s => req(s.delete(id)));
    const vs = await this.versions(id);
    await tx("versions", "readwrite", s => Promise.all(vs.map(v => req(s.delete(v.vid)))));
  },
  async versions(pid) { const all = await tx("versions", "readonly", s => req(s.index("pid").getAll(pid))); return all.sort((a, b) => b.ts - a.ts) },
  async addVersion(pid, msg, files) { const v = { pid, ts: Date.now(), msg: String(msg || "").slice(0, 200) || "Saved a version", files: JSON.parse(JSON.stringify(files)) }; v.vid = await tx("versions", "readwrite", s => req(s.add(v))); return v },
  getVersion(vid) { return tx("versions", "readonly", s => req(s.get(vid))) },
  kvGet(k) { return tx("kv", "readonly", s => req(s.get(k))) },
  kvSet(k, v) { return tx("kv", "readwrite", s => req(s.put(v, k))) },
  async persist() { try { if (navigator.storage && navigator.storage.persist && !(await navigator.storage.persisted())) await navigator.storage.persist() } catch (e) { } },
  async usage() { try { const e = await navigator.storage.estimate(); return e } catch (e) { return null } }
};

/* line diff (LCS) between two texts -> [{t:" "|"+"|"-", s}] */
export function diffLines(a, b) {
  const A = String(a || "").split("\n"), B = String(b || "").split("\n");
  if (A.length * B.length > 4e6) return [{ t: "-", s: "(file too big to compare line by line)" }];
  const n = A.length, m = B.length, dp = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) dp[i][j] = A[i] === B[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const out = []; let i = 0, j = 0;
  while (i < n && j < m) { if (A[i] === B[j]) { out.push({ t: " ", s: A[i] }); i++; j++ } else if (dp[i + 1][j] >= dp[i][j + 1]) out.push({ t: "-", s: A[i++] }); else out.push({ t: "+", s: B[j++] }) }
  while (i < n) out.push({ t: "-", s: A[i++] }); while (j < m) out.push({ t: "+", s: B[j++] });
  return out;
}
/* which files changed between two snapshots */
export function changedFiles(oldF, newF) {
  const out = [], keys = new Set([...Object.keys(oldF || {}), ...Object.keys(newF || {})]);
  for (const k of keys) { const a = oldF && oldF[k], b = newF && newF[k]; if (!a) out.push({ path: k, kind: "added" }); else if (!b) out.push({ path: k, kind: "deleted" }); else if ((a.text || a.data) !== (b.text || b.data)) out.push({ path: k, kind: "changed" }) }
  return out.sort((x, y) => x.path.localeCompare(y.path));
}
