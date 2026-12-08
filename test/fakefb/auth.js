// Stand-in for firebase/auth (tests only): email + password checked by the local test server.
export const indexedDBLocalPersistence = { type: "LOCAL" };
export const browserLocalPersistence = { type: "LOCAL" };
const KEY = "fakefb.user";
const listeners = [];
let state = null;
function load() { try { return JSON.parse(localStorage.getItem(KEY) || "null"); } catch (e) { return null; } }
function save(u) { try { u ? localStorage.setItem(KEY, JSON.stringify(u)) : localStorage.removeItem(KEY); } catch (e) {} }
function fail(code) { const e = new Error(code); e.code = code; return e; }
export function initializeAuth(app) { state = { app, currentUser: load() }; window.__fakeAuth = state; return state; }
export function onAuthStateChanged(auth, cb) { listeners.push(cb); setTimeout(() => cb(auth.currentUser), 40); return () => {}; }
function notify(auth) { for (const cb of listeners) cb(auth.currentUser); }
async function post(path, body, headers) {
  let res;
  try { res = await fetch(path, { method: "POST", headers: Object.assign({ "content-type": "application/json" }, headers || {}), body: JSON.stringify(body || {}) }); }
  catch (e) { throw fail("auth/network-request-failed"); }
  if (res.status === 503) throw fail("auth/network-request-failed");
  const out = await res.json();
  if (!res.ok) throw fail(out.code || "auth/internal-error");
  return out;
}
export async function signInWithEmailAndPassword(auth, email, password) {
  const body = await post("/__auth", { email, password });
  auth.currentUser = { uid: body.uid, email: body.email };
  save(auth.currentUser); notify(auth);
  return { user: auth.currentUser };
}
export async function createUserWithEmailAndPassword(auth, email, password) {
  const body = await post("/__signup", { email, password });
  auth.currentUser = { uid: body.uid, email: body.email };
  save(auth.currentUser); notify(auth);
  return { user: auth.currentUser };
}
export async function signOut(auth) { auth.currentUser = null; save(null); notify(auth); }
export async function sendPasswordResetEmail() { await new Promise(r => setTimeout(r, 30)); }
export const EmailAuthProvider = { credential: (email, password) => ({ email, password }) };
export async function reauthenticateWithCredential(user, cred) {
  const body = await post("/__auth", cred);
  if (body.uid !== user.uid) throw fail("auth/invalid-credential");
  return { user };
}
export async function deleteUser(user) {
  await post("/__deleteuser", {}, { "x-uid": user.uid });
  const auth = window.__fakeAuth;
  auth.currentUser = null; save(null); notify(auth);
}
