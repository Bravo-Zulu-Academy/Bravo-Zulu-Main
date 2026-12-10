/* ============================================================
   KEA FLIGHT SCHOOL: CLOUD LOGBOOK (Google Firebase)
   The app asks for its database with window.claude.use("db"), the same
   small API it uses on claude.ai. On this website the answer is Cloud
   Firestore, behind a family login (Firebase Authentication, email and
   password) that any grown-up can create. Each family login keeps its pilots
   at families/<uid>/pilots/<pilotId>, and only that login can read, change
   or delete them (see firestore.rules).
   ============================================================ */
import { initializeApp } from "firebase/app";
import {
  initializeAuth, indexedDBLocalPersistence, browserLocalPersistence,
  onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut,
  sendPasswordResetEmail, EmailAuthProvider, reauthenticateWithCredential, deleteUser
} from "firebase/auth";
import {
  initializeFirestore, persistentLocalCache, persistentMultipleTabManager, memoryLocalCache,
  collection, doc, onSnapshot, setDoc, getDocs, deleteDoc, terminate, clearIndexedDbPersistence
} from "firebase/firestore";

const LS_KEY = "kea-flight-school.v1";
const UID_KEY = "kea-flight-school.uid";
const PROJECT_KEY = "kea-flight-school.project";
const NOTE_KEY = "kea-flight-school.note";
const MIN_PASSWORD = 8;
const boot = window.__keaBoot;
const $ = id => document.getElementById(id);

/* ---------- Sign-in screen: "signin", "signup" or "error" ---------- */
const TEXT = {
  signin: { title: "Grown-up sign-in", go: "Sign in", busy: "Signing in…", swap: "New here? Create a family login",
    intro: "Sign in once with your family login. After that, Kea Flight School opens straight to the flight plan, and every badge saves to the cloud." },
  signup: { title: "Create a family login", go: "Create login", busy: "Creating…", swap: "Already have a family login? Sign in",
    intro: "One login for the whole family. Add each child as a pilot inside it, and their badges save to the cloud so they follow them to any device." }
};
// A "Create a family login" link from the Bravo Zulu home page ends in ?join: open on the sign-up form.
const JOIN = (() => {
  const q = new URLSearchParams(location.search);
  if (!q.has("join")) return false;
  q.delete("join");
  const rest = q.toString();
  try { history.replaceState(history.state, "", location.pathname + (rest ? "?" + rest : "") + location.hash); } catch (e) {}
  return true;
})();
const gate = {
  el: $("gate"),
  mode: JOIN ? "signup" : "signin",
  show(mode, msg, good) {
    this.mode = mode;
    this.el.hidden = false;
    this.el.dataset.mode = mode;
    const form = mode === "signin" || mode === "signup", t = TEXT[mode];
    $("gateTitle").textContent = t ? t.title : "Can't open the logbook";
    $("gateIntro").hidden = !form;
    if (t) $("gateIntro").textContent = t.intro;
    $("gateForm").hidden = !form;
    $("gateLinks").hidden = !form;
    $("gatePrivacy").hidden = !form;
    $("gateForgot").hidden = mode !== "signin";
    $("gateConfirmRow").hidden = mode !== "signup";
    $("gateAdultRow").hidden = mode !== "signup";
    $("gatePass").autocomplete = mode === "signup" ? "new-password" : "current-password";
    if (t) { $("gateGo").textContent = t.go; $("gateSwap").textContent = t.swap; }
    $("gateRetry").hidden = mode !== "error";
    this.msg(msg || "", good);
    document.documentElement.classList.add("gate-open");
    if (form) setTimeout(() => { const e = $("gateEmail"); if (e && !e.value) e.focus(); }, 60);
  },
  hide() {
    this.el.hidden = true;
    document.documentElement.classList.remove("gate-open");
  },
  msg(text, good) {
    const m = $("gateMsg");
    m.textContent = text;
    m.classList.toggle("good", !!good);
  },
  busy(on) {
    const b = $("gateGo"), t = TEXT[this.mode] || TEXT.signin;
    b.disabled = on;
    b.textContent = on ? t.busy : t.go;
  }
};

function authMessage(e, when) {
  const code = (e && e.code) || "";
  if (/email-already-in-use/.test(code)) return "There's already a family login with that email. Sign in instead, or use “Forgot the password?”.";
  if (/weak-password|password-does-not-meet-requirements/.test(code)) return "Choose a stronger password: at least " + MIN_PASSWORD + " characters.";
  if (/invalid-email/.test(code)) return "That doesn't look like an email address.";
  if (/admin-restricted-operation/.test(code)) return when === "signup" ? "New family logins aren't open right now." : "That isn't allowed for this family login.";
  if (/invalid-credential|wrong-password|user-not-found|invalid-login-credentials|missing-password/.test(code))
    return when === "confirm" ? "That password isn't right." : "That email or password isn't right. Try again.";
  if (/too-many-requests/.test(code)) return "Too many tries. Wait a few minutes, then try again.";
  if (/network-request-failed|internal-error|unavailable/.test(code)) return "Can't reach the internet. Check the Wi-Fi, then try again.";
  if (/user-disabled/.test(code)) return "This family login has been switched off.";
  if (/unauthorized-domain|operation-not-allowed|api-key|invalid-api-key|app-not-authorized/.test(code)) return "Firebase isn't set up for this website yet (" + code.replace("auth/", "") + ").";
  return "Something went wrong" + (code ? " (" + code.replace(/^(auth|firestore)\//, "") + ")" : "") + ". Try again.";
}

/* ---------- The database the app sees ---------- */
function errCode(e) {
  return String((e && e.code) || "unknown").replace(/^firestore\//, "").replace(/-/g, "_");
}
function wrapError(e) {
  const err = new Error((e && e.message) || "Cloud logbook error");
  err.code = errCode(e);
  return err;
}
function wrapSnapshot(qs) {
  return {
    empty: qs.empty,
    metadata: { fromCache: qs.metadata.fromCache, hasPendingWrites: qs.metadata.hasPendingWrites },
    docs: qs.docs.map(d => ({ id: d.id, exists: true, data: () => d.data() }))
  };
}
function makeDb(fs, uid) {
  return {
    collection(name) {
      const ref = collection(fs, "families", uid, name);
      return {
        onSnapshot(next, error) {
          return onSnapshot(ref, qs => next(wrapSnapshot(qs)), e => { console.warn("Cloud logbook:", e); if (error) error(wrapError(e)); });
        },
        doc(id) {
          const dref = doc(ref, id);
          return {
            /* Firestore keeps the write on this device and sends it when it can.
               Wait a moment for the cloud to confirm, so real errors reach the app,
               but don't hold the app up when the device is offline. */
            set(data) {
              return new Promise((resolve, reject) => {
                let waiting = true;
                setDoc(dref, data).then(() => { if (waiting) { waiting = false; resolve(); } }, e => {
                  if (waiting) { waiting = false; reject(wrapError(e)); } else console.warn("Cloud logbook (queued write):", e);
                });
                setTimeout(() => { if (waiting) { waiting = false; resolve(); } }, 2500);
              });
            }
          };
        }
      };
    }
  };
}

/* ---------- Start up ---------- */
function start() {
  const cfg = window.KEA_FIREBASE;
  if (!cfg || !cfg.apiKey || /PASTE/i.test(cfg.apiKey)) {
    gate.show("error", "This copy of Kea Flight School isn't connected to its cloud logbook yet.");
    $("gateRetry").hidden = true;
    return;
  }
  let app, auth, fs;
  try {
    app = initializeApp(cfg);
    auth = initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence] });
    try {
      fs = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });
    } catch (e) {
      fs = initializeFirestore(app, { localCache: memoryLocalCache() });
    }
  } catch (e) {
    console.error(e);
    gate.show("error", "Kea Flight School couldn't start its cloud logbook. Check the internet, then try again.");
    return;
  }

  let current = null, leaving = false;

  async function leave(note) {
    forgetLocal();
    if (note) { try { sessionStorage.setItem(NOTE_KEY, note); } catch (e) { /* ignore */ } }
    try { await terminate(fs); await clearIndexedDbPersistence(fs); } catch (e) { /* cache clears on next load */ }
    location.replace(location.pathname);
  }
  async function familySignOut() {
    leaving = true;
    try { await signOut(auth); } catch (e) { /* signed out anyway below */ }
    await leave("");
  }
  /* Delete every pilot of this family, then the family login itself. The password is asked
     again first, so a child can't do it by accident (and Firebase wants a fresh sign-in). */
  async function deleteFamily(password) {
    const user = auth.currentUser;
    if (!user) throw new Error("Not signed in.");
    try {
      await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, password));
      const snap = await getDocs(collection(fs, "families", user.uid, "pilots"));
      for (const d of snap.docs) await deleteDoc(d.ref);
      leaving = true;
      await deleteUser(user);
    } catch (e) {
      leaving = false;
      console.warn("Delete family:", e);
      throw new Error(authMessage(e, "confirm"));
    }
    await leave("deleted");
  }

  onAuthStateChanged(auth, user => {
    if (leaving) return;
    if (current && (!user || user.uid !== current)) { location.reload(); return; }
    if (!user) {
      let note = null;
      try { note = sessionStorage.getItem(NOTE_KEY); sessionStorage.removeItem(NOTE_KEY); } catch (e) { note = null; }
      gate.busy(false);
      gate.show(gate.mode === "signup" ? "signup" : "signin", note === "deleted" ? "Your family's logbook and login have been deleted." : "", true);
      return;
    }
    let lastUid = null, lastProject = null;
    try { lastUid = localStorage.getItem(UID_KEY); lastProject = localStorage.getItem(PROJECT_KEY); } catch (e) { lastUid = null; }
    const project = String(cfg.projectId || "");
    if (lastUid && lastUid !== user.uid) {
      /* The logbook moved to a new Firebase project: this device's pilots came from the old one,
         so bring them into this login. Same project, different login: another family, so drop
         the other family's copy first. */
      if (lastProject !== project) carryLocal(); else forgetLocal();
      remember(user.uid, project);
      location.reload();
      return;
    }
    remember(user.uid, project);
    current = user.uid;
    window.keaCloud = { email: user.email || "", signOut: familySignOut, deleteFamily };
    gate.hide();
    boot.slot("user").resolve({ can: async () => true, email: user.email || "" });
    boot.slot("db").resolve(makeDb(fs, user.uid));
  });

  $("gateSwap").addEventListener("click", () => gate.show(gate.mode === "signup" ? "signin" : "signup"));
  $("gateForm").addEventListener("submit", async ev => {
    ev.preventDefault();
    const signup = gate.mode === "signup";
    const email = $("gateEmail").value.trim(), pass = $("gatePass").value;
    if (!email || !pass) { gate.msg(signup ? "Type an email and choose a password." : "Type the family email and password."); return; }
    if (signup) {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { gate.msg("That doesn't look like an email address."); return; }
      if (pass.length < MIN_PASSWORD) { gate.msg("Choose a password with at least " + MIN_PASSWORD + " characters."); return; }
      if (pass !== $("gateConfirm").value) { gate.msg("The two passwords don't match."); return; }
      if (!$("gateAdult").checked) { gate.msg("Tick the box to say you're a grown-up."); return; }
    }
    gate.busy(true);
    gate.msg("");
    try {
      if (signup) await createUserWithEmailAndPassword(auth, email, pass);
      else await signInWithEmailAndPassword(auth, email, pass);
      $("gatePass").value = "";
      $("gateConfirm").value = "";
    } catch (e) {
      gate.busy(false);
      gate.msg(authMessage(e, signup ? "signup" : "signin"));
    }
  });
  $("gateForgot").addEventListener("click", async () => {
    const email = $("gateEmail").value.trim();
    if (!email) { gate.msg("Type the family email first, then tap this again."); $("gateEmail").focus(); return; }
    try {
      await sendPasswordResetEmail(auth, email);
      gate.msg("If that email has a family login, a link to choose a new password is on its way.", true);
    } catch (e) {
      gate.msg(authMessage(e));
    }
  });
}

function remember(uid, project) {
  try { localStorage.setItem(UID_KEY, uid); localStorage.setItem(PROJECT_KEY, project); } catch (e) { /* ignore */ }
}
/* Mark this device's pilots to be sent to the cloud logbook as soon as it opens. */
function carryLocal() {
  try {
    const saved = JSON.parse(localStorage.getItem(LS_KEY) || "{}") || {};
    const pilots = saved.pilots && typeof saved.pilots === "object" ? saved.pilots : {};
    for (const id of Object.keys(pilots)) if (pilots[id] && typeof pilots[id] === "object") pilots[id]._pending = true;
    localStorage.setItem(LS_KEY, JSON.stringify(saved));
  } catch (e) { /* storage blocked */ }
}
/* Forget this device's copy of the pilots (sign-out, deletion or a different family). Keep sound and voice settings. */
function forgetLocal() {
  try {
    const saved = JSON.parse(localStorage.getItem(LS_KEY) || "{}") || {};
    const prefs = Object.assign({}, saved.prefs || {});
    delete prefs.seen2;   /* which "Flight Plan unlocked" banners each pilot has seen */
    localStorage.setItem(LS_KEY, JSON.stringify({ prefs }));
    localStorage.removeItem(UID_KEY);
  } catch (e) { /* storage blocked */ }
}

start();
