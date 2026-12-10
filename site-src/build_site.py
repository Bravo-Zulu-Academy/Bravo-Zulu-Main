#!/usr/bin/env python3
"""Builds the Kea Flight School website (GitHub Pages + Firebase cloud logbook) from ../kea.html,
the app as published on claude.ai.

  python3 build_site.py [--fake]     writes ../site/  (the repo contents)

--fake bundles cloud.js against the stand-in Firebase in ../test/fakefb/ for local testing
(written to ../site-test/ instead). Firebase settings come from firebase-config.json here.
"""
import hashlib, json, pathlib, re, shutil, subprocess, sys

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent
FAKE = "--fake" in sys.argv
OUT = ROOT / ("site-test" if FAKE else "site")
src = (ROOT / "kea.html").read_text()


def rep(s, old, new):
    assert s.count(old) == 1, ("expected exactly one match", old[:120], s.count(old))
    return s.replace(old, new)


# ---------- Split the artifact build into its pieces ----------
skeleton, rest = src.split("<title>", 1)
base_css = re.search(r"<style>(.*?)</style>", skeleton, re.S).group(1)
head_and_body, tail = rest.split("\n<script>\n", 1)
app_js, _ = tail.rsplit("</script>", 1)
title_end = head_and_body.index("</title>")
head_bits = head_and_body[title_end + len("</title>"):]
style_start = head_bits.index("<style>")
link_tags = head_bits[:style_start]
style_end = head_bits.index("</style>", style_start)
app_css = head_bits[style_start + len("<style>"):style_end]
body_markup = head_bits[style_end + len("</style>"):].strip()

link_tags = rep(link_tags, '<meta name="claude:viewport-fit-sides" content="cover">\n', "")
desc = re.search(r'<meta name="description"[^>]*>', link_tags).group(0)
fonts = "\n".join(l for l in link_tags.splitlines() if "fonts.g" in l)

# ---------- App changes for the website ----------
js = app_js

# Where progress is saved, and which family login is signed in.
js = rep(js, '''function syncNote() {
  const db = State.mode === "db";
  return h("p", { class: "sync-note" }, svgNode(db ? ICON.cloudSync : ICON.device),
    db ? "Badges and the logbook are saved with this app, so they follow each pilot to other devices." : "Badges and the logbook are saved on this device.");
}''', '''function syncNote() {
  const db = State.mode === "db", cloud = window.keaCloud;
  return h("p", { class: "sync-note" }, svgNode(db ? ICON.cloudSync : ICON.device),
    h("span", {}, db ? "Badges and the logbook are saved in the cloud, so they follow each pilot to other devices." : "Badges and the logbook are kept on this device until the cloud logbook can be reached.",
      cloud && cloud.email ? h("small", { class: "sync-who", text: "Family login: " + cloud.email }) : null));
}''')

# Grown-ups: sign this device out, delete the family's logbook (password asked again), privacy note.
js = rep(js, '''    kids.push(reset);
    box.replaceChildren(...kids);''', '''    kids.push(reset);
    if (window.keaCloud) {
      const out = h("button", { class: "btn btn-line", type: "button" }, "Sign out of the family login");
      out.addEventListener("click", () => gate("This signs this device out. You'll need the family password to sign back in.", "Sign out", () => window.keaCloud.signOut()));
      const del = h("button", { class: "btn btn-line btn-danger-line", type: "button", onclick: () => deleteFamily() }, "Delete this family's logbook");
      kids.push(out, del, h("details", { class: "privacy", html: window.KEA_PRIVACY || "" }));
    }
    box.replaceChildren(...kids);''')
js = rep(js, '''  idle();
  return box;
}''', '''  /* Website: delete every pilot of this family and the family login. The password is asked again. */
  function deleteFamily() {
    const pass = h("input", { type: "password", id: "delPass", autocomplete: "current-password" });
    const msg = h("p", { class: "gate-msg", role: "alert" });
    const go = h("button", { class: "btn btn-danger", type: "submit" }, "Delete everything");
    const cancel = h("button", { class: "btn btn-quiet", type: "button", onclick: () => idle() }, "Cancel");
    const form = h("form", { class: "del-form" },
      h("p", { text: "This deletes every pilot, badge, star and logbook entry for " + window.keaCloud.email + ", and the family login itself. It can't be undone." }),
      h("label", { class: "field" }, h("span", { class: "label", text: "Family password" }), pass),
      msg, h("div", { class: "btn-row" }, go, cancel));
    form.addEventListener("submit", async ev => {
      ev.preventDefault();
      if (!pass.value) { msg.textContent = "Type the family password to confirm."; pass.focus(); return; }
      go.disabled = true; go.textContent = "Deleting…"; msg.textContent = "";
      try { await window.keaCloud.deleteFamily(pass.value); }
      catch (e) { go.disabled = false; go.textContent = "Delete everything"; msg.textContent = e.message; pass.select(); go.scrollIntoView({ block: "nearest" }); }
    });
    box.replaceChildren(form);
    setTimeout(() => { form.scrollIntoView({ block: "nearest" }); pass.focus({ preventScroll: true }); }, 30);
  }
  idle();
  return box;
}''')

# Cloud wording when a save doesn't go through.
js = rep(js, 'toast("Couldn\'t reach the logbook just now. Progress is saved on this device.");',
         'toast("Couldn\'t reach the cloud logbook just now. Progress is kept here until it can.");')
js = rep(js, '''      State.mode = "local"; State.db = null;
      toast("Progress is saved on this device.");''', '''      State.mode = "local"; State.db = null;
      toast("Couldn't save to the cloud logbook. Progress is kept on this device for now.");''')

# One-time progress transfer link (?import=...), applied when the cloud logbook first opens.
js = rep(js, '''      const merged = {};
      for (const id of Object.keys(remote)) merged[id] = mergePilot(remote[id], State.pilots[id]);''', '''      const carried = State.synced ? [] : Object.keys(State.pilots).filter(id => State.pilots[id]._pending);
      const merged = {};
      for (const id of Object.keys(remote)) merged[id] = mergePilot(remote[id], State.pilots[id]);''')
js = rep(js, '''      State.pilots = merged;
      State.synced = true;''', '''      State.pilots = merged;
      if (!State.synced) uploadCarried(carried, applyImport());
      State.synced = true;''')
js = rep(js, "async function initStore() {", '''/* One-time transfer of progress from another copy of Kea Flight School:
   ?import=<base64url of {"pilots": {"<id>": {...}}}>. It is read straight away (and kept for
   this tab until it's used), then merged in when the cloud logbook first opens, before anyone
   is asked to add a new pilot. */
const IMPORT_KEY = "kea-flight-school.import";
let IMPORT_RAW = null;
try {
  IMPORT_RAW = new URLSearchParams(location.search).get("import");
  if (IMPORT_RAW) {
    sessionStorage.setItem(IMPORT_KEY, IMPORT_RAW);
    history.replaceState(null, "", location.pathname + location.hash);
  } else IMPORT_RAW = sessionStorage.getItem(IMPORT_KEY);
} catch (e) { /* no import */ }
function totalStars(p) { return Object.keys(p.lessons).reduce((n, id) => n + (p.lessons[id].stars || 0), 0); }
function applyImport() {
  if (!IMPORT_RAW) return false;
  const raw = IMPORT_RAW;
  IMPORT_RAW = null;
  try { sessionStorage.removeItem(IMPORT_KEY); } catch (e) { /* ignore */ }
  let pilots = null;
  try {
    const bin = atob(raw.replace(/-/g, "+").replace(/_/g, "/"));
    const data = JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, c => c.charCodeAt(0))));
    pilots = data && data.pilots && typeof data.pilots === "object" ? data.pilots : null;
  } catch (e) { pilots = null; }
  if (!pilots || !Object.keys(pilots).length) { setTimeout(() => toast("That transfer link didn't work."), 700); return true; }
  const names = [];
  for (const key of Object.keys(pilots)) {
    const incoming = normPilot(pilots[key]);
    const id = slugify(key);
    const mine = State.pilots[id] ? normPilot(State.pilots[id]) : null;
    /* Same pilot record: combine. A different start (say, a new pilot made on this device): keep whichever has flown further. */
    const next = !mine ? incoming : mine.epoch === incoming.epoch ? mergePilot(mine, incoming) : totalStars(incoming) >= totalStars(mine) ? incoming : mine;
    State.pilots[id] = next;
    if (!State.current || !State.pilots[State.current]) State.current = id;
    names.push(next.name);
    if (State.db) State.db.collection("pilots").doc(id).set(normPilot(next)).catch(e => console.warn("Import:", e));
  }
  setTimeout(() => toast("Progress for " + names.join(" and ") + " is now in the cloud logbook."), 700);
  return true;
}
/* Pilots this device was holding that the cloud doesn't have yet (made before the first sync, or
   carried over when the logbook moved to a new Firebase project): send them up now. */
function uploadCarried(ids, quiet) {
  const names = [];
  for (const id of ids) {
    const p = State.pilots[id];
    if (!p || !State.db) continue;
    names.push(p.name);
    State.db.collection("pilots").doc(id).set(normPilot(p)).then(() => { if (State.pilots[id]) { delete State.pilots[id]._pending; saveLocal(); } }, e => console.warn("Carry over:", e));
  }
  if (names.length && !quiet) setTimeout(() => toast("Progress for " + names.join(" and ") + " is now in the cloud logbook."), 700);
}

async function initStore() {''')

# ---------- Website-only pieces ----------
PRIVACY = (
    "<summary>What Kea Flight School keeps</summary>"
    "<p><b>What:</b> the family login’s email address, and for each pilot their first name, lessons flown, badges, stars and logbook entries (dates and scores).</p>"
    "<p><b>Why:</b> to save progress and let it follow each pilot to any device the family signs in on. There are no ads and no analytics, and nothing is shared or sold.</p>"
    "<p><b>Where:</b> Google Firebase, Google’s cloud database service. Only your family login can open your pilots in the app. The person who runs this app can see the database in Firebase in order to look after it.</p>"
    "<p><b>Deleting:</b> a grown-up can delete the family’s logbook and login at any time in Pilots and settings, under Grown-ups only.</p>"
)

kea_mark = re.search(r"function keaSVG\(cls\) \{\n  return `(<svg.*?</svg>)`;", app_js, re.S).group(1).replace('${cls || ""}', "")

gate_css = '''
/* ---------- Family sign-in (website) ---------- */
.gate {
  position: fixed; inset: 0; z-index: 80; display: flex; overflow: auto; overscroll-behavior: contain;
  padding: max(20px, env(safe-area-inset-top, 0px)) max(16px, env(safe-area-inset-right, 0px)) max(20px, env(safe-area-inset-bottom, 0px)) max(16px, env(safe-area-inset-left, 0px));
  background-color: var(--paper);
  background-image: linear-gradient(var(--grid) 1px, transparent 1px), linear-gradient(90deg, var(--grid) 1px, transparent 1px);
  background-size: 44px 44px;
}
html.gate-open, html.gate-open body { overflow: hidden; }
html.gate-open body > :not(#gate) { visibility: hidden; }
.gate-card {
  margin: auto; width: min(460px, 100%); background: var(--card); color: var(--ink); border: 1px solid var(--line);
  border-radius: 20px; box-shadow: var(--shadow); padding: 24px 22px 22px; display: grid; gap: 14px;
}
.gate-brand { display: flex; align-items: center; gap: 12px; }
.gate-brand svg { width: 56px; height: 56px; flex: none; }
.gate-brand b { display: block; font-family: var(--font-display); font-weight: 800; font-size: 25px; line-height: 1; letter-spacing: .05em; text-transform: uppercase; }
.gate-brand small { display: block; margin-top: 5px; font-family: var(--font-mono); font-size: 11px; letter-spacing: .16em; color: var(--ink-2); }
.gate h1 { font-family: var(--font-display); font-weight: 800; font-size: 32px; line-height: 1; text-transform: uppercase; letter-spacing: .02em; }
.gate-intro { color: var(--ink-2); font-size: 17px; }
.gate form { display: grid; gap: 12px; }
.gate label { display: grid; gap: 6px; font-weight: 700; font-size: 15px; }
.gate input {
  width: 100%; font: inherit; font-size: 20px; padding: 12px 14px; border-radius: 12px;
  border: 2px solid var(--line); background: var(--paper); color: var(--ink);
}
.gate input:focus { border-color: var(--route); outline: none; }
.gate-msg { color: var(--bad); font-weight: 700; font-size: 16px; }
.gate-msg.good { color: var(--good); }
.gate-msg:empty { display: none; }
.gate .link-btn { justify-self: center; font-size: 15px; }
.gate label.gate-check { grid-template-columns: 26px minmax(0, 1fr); gap: 10px; align-items: start; font-weight: 400; color: var(--ink-2); }
.gate .gate-check input { width: 22px; height: 22px; margin: 2px 0 0; padding: 0; accent-color: var(--route); }
.gate-links { display: flex; flex-wrap: wrap; justify-content: center; gap: 2px 20px; }
.privacy { border-top: 1px solid var(--line); padding-top: 8px; color: var(--ink-2); }
.privacy summary { cursor: pointer; font-weight: 700; color: var(--ink); font-size: 15px; padding: 6px 0; }
.privacy p { margin-top: 8px; font-size: 14px; line-height: 1.45; color: var(--ink-2); }
.privacy b { color: var(--ink); }
.btn-danger { background: var(--bad); color: #fff; box-shadow: 0 3px 0 rgba(0, 0, 0, .25); }
.btn-danger-line { color: var(--bad); box-shadow: inset 0 0 0 2px var(--bad); }
.del-form { display: grid; gap: 10px; }
.grownups .del-form > p:first-child { color: var(--ink); font-size: 16px; }
.del-form input { width: 100%; font: inherit; font-size: 20px; padding: 12px 14px; border-radius: 12px; border: 2px solid var(--line); background: var(--paper); color: var(--ink); }
.del-form input:focus { border-color: var(--bad); outline: none; }
.sync-note span { display: grid; gap: 2px; }
.sync-who { font-size: 13px; color: var(--ink-2); overflow-wrap: anywhere; }
'''

gate_html = f'''<div class="gate" id="gate" hidden>
  <div class="gate-card" role="dialog" aria-modal="true" aria-labelledby="gateTitle">
    <div class="gate-brand">{kea_mark}<span><b>Kea Flight School</b><small>GROUND SCHOOL · NZ</small></span></div>
    <h1 id="gateTitle">Grown-up sign-in</h1>
    <p class="gate-intro" id="gateIntro">Sign in once with your family login. After that, Kea Flight School opens straight to the flight plan, and every badge saves to the cloud.</p>
    <form id="gateForm" novalidate>
      <label>Family email <input type="email" id="gateEmail" autocomplete="username" autocapitalize="off" autocorrect="off" spellcheck="false" inputmode="email"></label>
      <label>Password <input type="password" id="gatePass" autocomplete="current-password"></label>
      <label id="gateConfirmRow" hidden>Password again <input type="password" id="gateConfirm" autocomplete="new-password"></label>
      <label class="gate-check" id="gateAdultRow" hidden><input type="checkbox" id="gateAdult"><span>I’m a parent, guardian or teacher, and I’ve read what Kea Flight School keeps (below).</span></label>
      <button class="btn btn-go btn-wide" id="gateGo" type="submit">Sign in</button>
    </form>
    <p class="gate-msg" id="gateMsg" role="alert"></p>
    <div class="gate-links" id="gateLinks">
      <button class="link-btn" id="gateForgot" type="button">Forgot the password?</button>
      <button class="link-btn" id="gateSwap" type="button">New here? Create a family login</button>
    </div>
    <details class="privacy" id="gatePrivacy">{PRIVACY}</details>
    <button class="btn btn-line btn-wide" id="gateRetry" type="button" onclick="location.reload()" hidden>Try again</button>
  </div>
</div>'''

boot_js = '''<script>
/* The app asks for its logbook with window.claude.use("db"), as it does on claude.ai.
   On this website cloud.js answers, once a grown-up has signed in to a family login. */
(function () {
  var slots = {};
  function slot(name) {
    if (!slots[name]) {
      var s = {};
      s.promise = new Promise(function (resolve, reject) { s.resolve = resolve; s.reject = reject; });
      slots[name] = s;
    }
    return slots[name];
  }
  window.claude = { use: function (name) { return slot(name).promise; } };
  window.__keaBoot = { slot: slot };
  window.KEA_PRIVACY = __PRIVACY__;
  window.keaCloudFailed = function () {
    var $ = function (id) { return document.getElementById(id); };
    if (!$("gate")) return;
    $("gate").hidden = false;
    document.documentElement.classList.add("gate-open");
    $("gateTitle").textContent = "Can't open the logbook";
    $("gateIntro").hidden = true; $("gateForm").hidden = true; $("gateLinks").hidden = true; $("gatePrivacy").hidden = true; $("gateRetry").hidden = false;
    $("gateMsg").textContent = "Kea Flight School couldn't load. Check the internet, then try again.";
  };
})();
</script>'''
boot_js = boot_js.replace("__PRIVACY__", json.dumps(PRIVACY))

sw_js = '''<script>
if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1")) {
  window.addEventListener("load", function () { navigator.serviceWorker.register("sw.js").catch(function () {}); });
}
</script>'''

index = f'''<!doctype html>
<html lang="en-NZ">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>Kea Flight School</title>
{desc}
<link rel="manifest" href="manifest.webmanifest">
<meta name="theme-color" content="#EDF2F3" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#0C1320" media="(prefers-color-scheme: dark)">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="default">
<meta name="apple-mobile-web-app-title" content="Kea Flight">
<link rel="apple-touch-icon" href="icons/apple-touch-icon.png">
<link rel="icon" href="icons/icon.svg" type="image/svg+xml">
<link rel="icon" href="icons/favicon-48.png" sizes="48x48" type="image/png">
{fonts}
<style>{base_css}</style>
<style>{app_css}{gate_css}</style>
{boot_js}
</head>
<body>
{body_markup}
{gate_html}
<script src="config.js?v=__CFGV__"></script>
<script src="cloud.js?v=__CLOUDV__" defer onerror="keaCloudFailed()"></script>
<script>
{js}</script>
{sw_js}
</body>
</html>
'''

# ---------- Write the site ----------
OUT.mkdir(exist_ok=True)
for p in OUT.iterdir():
    if p.name in (".git", "icons"):
        continue
    shutil.rmtree(p) if p.is_dir() else p.unlink()
if not (OUT / "icons").exists():
    shutil.copytree(ROOT / "site" / "icons", OUT / "icons")
cfg_file = HERE / "firebase-config.json"
cfg = json.loads(cfg_file.read_text()) if cfg_file.exists() else {"apiKey": "PASTE-FROM-FIREBASE"}
if FAKE:
    cfg = {"apiKey": "fake-key", "authDomain": "fake.firebaseapp.com", "projectId": "fake", "appId": "1:1:web:fake"}
(OUT / "config.js").write_text(
    "/* Kea Flight School: which Firebase project holds the cloud logbook.\n"
    "   These values identify the project; they are not secret. Access is controlled by the\n"
    "   family logins and the Firestore rules (see firestore.rules). */\n"
    "window.KEA_FIREBASE = " + json.dumps(cfg, indent=2) + ";\n")

bundle = [str(HERE / "cloud" / "node_modules" / ".bin" / "esbuild"), str(HERE / "cloud" / "kea-cloud.js"), "--bundle",
          "--format=iife", "--minify", "--target=es2020,safari15", "--legal-comments=none",
          "--outfile=" + str(OUT / "cloud.js")]
if FAKE:
    fake = ROOT / "test" / "fakefb"
    bundle += ["--alias:firebase/app=" + str(fake / "app.js"), "--alias:firebase/auth=" + str(fake / "auth.js"),
               "--alias:firebase/firestore=" + str(fake / "firestore.js")]
subprocess.run(bundle, check=True, cwd=HERE / "cloud")
short = lambda name: hashlib.sha256((OUT / name).read_bytes()).hexdigest()[:10]
(OUT / "index.html").write_text(index.replace("__CFGV__", short("config.js")).replace("__CLOUDV__", short("cloud.js")))

manifest = {
    "name": "Kea Flight School",
    "short_name": "Kea Flight",
    "description": "A ground school for young pilots: three flight plans of nine lessons, hands-on activities, check rides, badges and a logbook.",
    "lang": "en-NZ",
    "start_url": "./",
    "scope": "./",
    "display": "standalone",
    "orientation": "any",
    "background_color": "#EDF2F3",
    "theme_color": "#EDF2F3",
    "icons": [
        {"src": "icons/icon-192.png", "sizes": "192x192", "type": "image/png"},
        {"src": "icons/icon-512.png", "sizes": "512x512", "type": "image/png"},
        {"src": "icons/icon-maskable-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable"},
    ],
}
(OUT / "manifest.webmanifest").write_text(json.dumps(manifest, indent=2) + "\n")

digest = hashlib.sha256()
for name in ("index.html", "cloud.js", "config.js", "manifest.webmanifest"):
    digest.update((OUT / name).read_bytes())
(OUT / "sw.js").write_text((HERE / "sw.js").read_text().replace("__VERSION__", digest.hexdigest()[:12]))

for name in ("firestore.rules", "README.md"):
    if (HERE / name).exists():
        shutil.copy(HERE / name, OUT / name)
(OUT / ".nojekyll").write_text("")
# The site's own address (GitHub Pages reads it from this file when publishing from a branch).
DOMAIN = "app.bravozulu.co.nz"
if not FAKE:
    (OUT / "CNAME").write_text(DOMAIN + "\n")

sizes = {p.name: p.stat().st_size for p in OUT.iterdir() if p.is_file()}
print("built", OUT, sizes)
