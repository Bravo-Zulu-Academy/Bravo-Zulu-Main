// Website tests against the stand-in cloud (fakefb/server.js): sign-in, import link, saving,
// a second device, offline, sign out, another family, and the home-screen bits.
const { chromium } = require("playwright");
const { spawn } = require("child_process");
const fs = require("fs");
const useFonts = require("./fonts");
const checkRide = require("./ride");
const PORT = 8765, HOST = `http://localhost:${PORT}/`, BASE = HOST + "kea/";
const ROOT = __dirname + "/../platform-test";
const SHOTS = __dirname + "/../shots-site";
fs.mkdirSync(SHOTS, { recursive: true });
const ANGUS = JSON.parse(fs.readFileSync(__dirname + "/angus.json", "utf8"));
const b64 = s => Buffer.from(s, "utf8").toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const IMPORT = b64(JSON.stringify({ pilots: { angus: ANGUS } }));
const results = [];
const check = (name, ok, extra) => { results.push([name, ok]); console.log((ok ? "PASS " : "FAIL ") + name + (extra ? " | " + extra : "")); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const api = path => fetch(HOST + path).then(r => r.json());

async function device(browser, name, w = 1180, h = 820) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h } });
  await useFonts(ctx);
  const page = await ctx.newPage();
  page.errors = [];
  page.on("pageerror", e => page.errors.push(e.message));
  page.devName = name;
  return { ctx, page };
}
async function signIn(page, email, pass) {
  await page.waitForSelector("#gate:not([hidden]) #gateForm:not([hidden])", { timeout: 8000 });
  await page.fill("#gateEmail", email);
  await page.fill("#gatePass", pass);
  await page.click("#gateGo");
}
const gateShown = page => page.evaluate(() => !document.getElementById("gate").hidden);
const stats = page => page.evaluate(() => { const s = document.querySelector(".lic-stats"); return s ? s.textContent.replace(/\s+/g, " ").trim() : ""; });
const pilotName = page => page.evaluate(() => document.getElementById("pcName").textContent);
async function cloudDoc() { const d = await api("__dump"); return d["families/uid-family/pilots/angus"] || null; }
async function grownUpSignOut(page) {
  await page.click("#footSettings");
  await page.waitForSelector(".grownups");
  await page.click(".grownups button:has-text('Sign out of the family login')");
  const q = await page.textContent(".grownups p");
  const [, a, b] = q.match(/(\d+) × (\d+)/);
  await page.fill("#gateAnswer", String(a * b));
  await page.click(".grownups .btn-go");
}

(async () => {
  const server = spawn("node", [__dirname + "/fakefb/server.js", ROOT, String(PORT)], { stdio: "inherit" });
  await sleep(500);
  const browser = await chromium.launch();
  try {
    // ---- Device 1: the transfer link, then sign in ----
    const A = await device(browser, "laptop", 1366, 768);
    await A.page.goto(BASE + "?import=" + IMPORT);
    await A.page.waitForTimeout(600);
    check("sign-in screen shows on a new device", await gateShown(A.page));
    check("import kept out of the address bar", !(await A.page.evaluate(() => location.search)), await A.page.evaluate(() => location.href));
    await A.page.screenshot({ path: SHOTS + "/gate-1366.png" });
    await signIn(A.page, "family@example.com", "wrong");
    await A.page.waitForSelector("#gateMsg:not(:empty)");
    check("wrong password message", /isn't right/.test(await A.page.textContent("#gateMsg")), await A.page.textContent("#gateMsg"));
    await A.page.fill("#gatePass", "flyhigh");
    await A.page.click("#gateGo");
    await A.page.waitForFunction(() => document.getElementById("gate").hidden, null, { timeout: 8000 });
    await A.page.waitForTimeout(1500);
    const toastA = await A.page.textContent("#toast").catch(() => "");
    check("import toast", /Progress for Angus is now in the cloud logbook/.test(toastA), toastA);
    const docA = await cloudDoc();
    check("Angus's record is in the cloud", !!docA && Object.keys(docA.lessons).length === Object.keys(ANGUS.lessons).length && docA.log.length === ANGUS.log.length,
      docA ? Object.keys(docA.lessons).length + " lessons, " + docA.log.length + " log" : "missing");
    check("Angus is flying on device 1", (await pilotName(A.page)) === "Angus", await pilotName(A.page));
    const stA = await stats(A.page);
    check("licence shows his progress", /Waypoints\s*11/i.test(stA), stA);
    await A.page.screenshot({ path: SHOTS + "/home-after-import-1366.png" });
    check("no welcome sheet over the import", await A.page.evaluate(() => document.getElementById("sheet").hidden));

    // ---- Fly a check ride: progress goes to the cloud ----
    const before = (await cloudDoc()).log.length;
    const ride = await checkRide(A.page, BASE, "turns");
    await A.page.waitForTimeout(1200);
    const docB = await cloudDoc();
    check("check ride saved to the cloud", docB.log.length > before && docB.lessons.turns && docB.lessons.turns.stars > 0, ride + " | log " + before + " -> " + docB.log.length);

    // ---- Device 2 (iPad): a fresh device signs in and sees the same progress ----
    const B = await device(browser, "ipad", 820, 1180);
    await B.page.goto(BASE);
    await signIn(B.page, "family@example.com", "flyhigh");
    await B.page.waitForFunction(() => document.getElementById("gate").hidden, null, { timeout: 8000 });
    await B.page.waitForTimeout(1500);
    const stB = await stats(B.page);
    check("second device picks up the cloud progress", /Waypoints\s*12/i.test(stB) && (await pilotName(B.page)) === "Angus", stB);
    check("second device did not re-import", (await B.page.textContent("#toast").catch(() => "")).indexOf("Progress for") < 0);

    // ---- Settings show the family login ----
    await B.page.click("#footSettings");
    await B.page.waitForSelector(".sync-who");
    check("settings show cloud saving + family login", /saved in the cloud/.test(await B.page.textContent(".sync-note")) && /family@example.com/.test(await B.page.textContent(".sync-who")));
    await B.page.screenshot({ path: SHOTS + "/settings-820.png" });
    await B.page.click(".sheet-close");

    // ---- Offline on device 1: progress waits on the device, then reaches the cloud ----
    await api("__offline?on=1");
    const ride2 = await checkRide(A.page, BASE, "panel");
    await A.page.waitForTimeout(3500);
    const offToast = await A.page.textContent("#toast").catch(() => "");
    const docOff = await cloudDoc();
    check("offline: nothing reached the cloud yet", !docOff.lessons.panel, ride2);
    check("offline: no scary message", !/Couldn't save/.test(offToast), offToast);
    await api("__offline?on=0");
    await A.page.waitForTimeout(2500);
    const docOn = await cloudDoc();
    check("back online: the offline check ride synced", !!docOn.lessons.panel && docOn.lessons.panel.stars > 0);
    await B.page.waitForTimeout(1500);
    check("device 2 sees it live", /Waypoints\s*13/i.test(await stats(B.page)), await stats(B.page));

    // ---- Reload device 1: no sign-in needed ----
    await A.page.reload();
    await A.page.waitForTimeout(1500);
    check("stays signed in after reopening", !(await gateShown(A.page)) && (await pilotName(A.page)) === "Angus");

    // ---- Grown-up signs device 2 out ----
    await grownUpSignOut(B.page);
    await B.page.waitForTimeout(1500);
    check("signed out: back to the sign-in screen", await gateShown(B.page));
    const lsB = await B.page.evaluate(() => localStorage.getItem("kea-flight-school.v1"));
    const keptB = JSON.parse(lsB || "{}");
    check("signed out: this device's copy of the pilots is gone", !keptB.pilots && !keptB.current && !/angus/i.test(lsB || ""), (lsB || "").slice(0, 120));

    // ---- Another family login can't see Angus ----
    await signIn(B.page, "other@example.com", "other");
    await B.page.waitForFunction(() => document.getElementById("gate").hidden, null, { timeout: 8000 });
    await B.page.waitForTimeout(1500);
    const sheetOpen = await B.page.evaluate(() => !document.getElementById("sheet").hidden && /Welcome aboard/i.test(document.getElementById("sheetCard").textContent));
    check("another family starts empty (welcome screen)", sheetOpen && !/Angus/.test(await B.page.textContent("body")));

    // ---- Home-screen and install bits ----
    const man = await A.page.evaluate(async () => (await fetch("manifest.webmanifest")).json());
    check("manifest: standalone with icons", man.display === "standalone" && man.icons.length === 3 && man.start_url === "./");
    const sw = await A.page.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); return !!(r && (r.active || r.waiting || r.installing)); });
    check("offline cache (service worker) installed", sw);
    const appleIcon = await A.page.evaluate(async () => (await fetch(document.querySelector('link[rel="apple-touch-icon"]').href)).ok);
    check("home-screen icon reachable", appleIcon);

    // ---- Device 1 with no internet at all: the app still opens from the cache ----
    await A.ctx.setOffline(true);
    await A.page.reload().catch(() => {});
    await A.page.waitForTimeout(1500);
    check("opens with no internet", (await pilotName(A.page).catch(() => "")) === "Angus", await pilotName(A.page).catch(e => e.message));
    await A.ctx.setOffline(false);

    for (const d of [A, B]) check("no page errors on " + d.page.devName, !d.page.errors.length, d.page.errors.slice(0, 3).join(" || "));
  } finally {
    await browser.close();
    server.kill();
  }
  const bad = results.filter(r => !r[1]);
  console.log(bad.length ? bad.length + " FAILED" : "all " + results.length + " passed");
})();
