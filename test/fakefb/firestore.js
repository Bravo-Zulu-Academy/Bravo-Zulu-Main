// Stand-in for firebase/firestore (tests only). A local copy (like Firestore's offline cache)
// plus the test server as "the cloud", which enforces the same rule as firestore.rules.
const CACHE = "fakefb.cache";
export const persistentMultipleTabManager = () => ({});
export const persistentLocalCache = () => ({ kind: "persistent" });
export const memoryLocalCache = () => ({ kind: "memory" });
function readCache() { try { return JSON.parse(localStorage.getItem(CACHE) || "{}"); } catch (e) { return {}; } }
function writeCache(c) { try { localStorage.setItem(CACHE, JSON.stringify(c)); } catch (e) {} }
function fail(code) { const e = new Error(code); e.code = code; return e; }
function uid() { return window.__fakeAuth && window.__fakeAuth.currentUser ? window.__fakeAuth.currentUser.uid : ""; }
export function initializeFirestore(app) { const fs = { app, listeners: [], pending: [] }; window.__fakeFs = fs; return fs; }
export function collection(fs, ...path) { return { fs, path: path.join("/") }; }
export function doc(col, id) { return { fs: col.fs, path: col.path + "/" + id, col: col.path, id }; }
function snapshot(col, fromCache) {
  const cache = readCache(), docs = [];
  for (const p of Object.keys(cache)) if (p.startsWith(col + "/") && !p.slice(col.length + 1).includes("/")) {
    const id = p.slice(col.length + 1), data = cache[p];
    docs.push({ id, data: () => JSON.parse(JSON.stringify(data)) });
  }
  return { empty: !docs.length, docs, metadata: { fromCache, hasPendingWrites: false } };
}
export function onSnapshot(col, next, error) {
  const fs = col.fs;
  const L = { col: col.path, next, error, stopped: false };
  fs.listeners.push(L);
  setTimeout(() => !L.stopped && next(snapshot(col.path, true)), 10);
  const poll = async () => {
    if (L.stopped) return;
    try {
      const res = await fetch("/__docs?prefix=" + encodeURIComponent(col.path), { headers: { "x-uid": uid() } });
      if (res.status === 403) { L.stopped = true; error && error(fail("permission-denied")); return; }
      if (res.ok) {
        const list = await res.json(), cache = readCache();
        for (const p of Object.keys(cache)) if (p.startsWith(col.path + "/") && !fs.pending.some(w => w.path === p)) delete cache[p];
        for (const d of list) if (!fs.pending.some(w => w.path === d.path)) cache[d.path] = d.data;
        writeCache(cache);
        next(snapshot(col.path, false));
      }
    } catch (e) { /* offline: keep the local copy */ }
    setTimeout(poll, 400);
  };
  setTimeout(poll, 60);
  return () => { L.stopped = true; };
}
async function send(fs, w) {
  for (;;) {
    try {
      const res = await fetch("/__docs", { method: "POST", headers: { "content-type": "application/json", "x-uid": w.uid }, body: JSON.stringify({ path: w.path, data: w.data }) });
      if (res.status === 403) throw fail("permission-denied");
      if (res.ok) return;
    } catch (e) { if (e.code) throw e; }
    await new Promise(r => setTimeout(r, 500));   // offline: retry until the cloud answers
  }
}
export function setDoc(ref, data) {
  const fs = ref.fs, w = { path: ref.path, data: JSON.parse(JSON.stringify(data)), uid: uid() };
  const cache = readCache(); cache[ref.path] = w.data; writeCache(cache);
  fs.pending.push(w);
  for (const L of fs.listeners) if (!L.stopped && L.col === ref.col) setTimeout(() => L.next(snapshot(L.col, true)), 0);
  return send(fs, w).finally(() => { fs.pending = fs.pending.filter(x => x !== w); });
}
export async function getDocs(col) {
  const res = await fetch("/__docs?prefix=" + encodeURIComponent(col.path), { headers: { "x-uid": uid() } }).catch(() => null);
  if (!res) throw fail("unavailable");
  if (res.status === 403) throw fail("permission-denied");
  const list = await res.json();
  return { empty: !list.length, docs: list.map(d => ({ id: d.path.split("/").pop(), ref: { fs: col.fs, path: d.path, col: col.path, id: d.path.split("/").pop() }, data: () => d.data })) };
}
export async function deleteDoc(ref) {
  const res = await fetch("/__docs/delete", { method: "POST", headers: { "content-type": "application/json", "x-uid": uid() }, body: JSON.stringify({ path: ref.path }) }).catch(() => null);
  if (!res) throw fail("unavailable");
  if (res.status === 403) throw fail("permission-denied");
  const cache = readCache(); delete cache[ref.path]; writeCache(cache);
}
export async function terminate() {}
export async function clearIndexedDbPersistence() { writeCache({}); }
