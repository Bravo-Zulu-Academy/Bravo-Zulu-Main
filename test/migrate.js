// Moving the cloud logbook to a new Firebase project: progress each device was holding from the old
// project comes across into the new family login, merged with the transfer link; a different
// family on the same project still starts clean.
const { chromium } = require("playwright");
const { spawn } = require("child_process");
const fs = require("fs");
const useFonts = require("./fonts");
const PORT = 8769, HOST = `http://localhost:${PORT}/`, BASE = HOST + "kea/";
const ANGUS = JSON.parse(fs.readFileSync(__dirname + "/angus.json", "utf8"));
const b64 = s => Buffer.from(s, "utf8").toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const sleep = ms => new Promise(r => setTimeout(r, ms));
const results = [];
const check = (name, ok, extra) => { results.push(ok); console.log((ok ? "PASS " : "FAIL ") + name + (extra ? " | " + extra : "")); };
const dump = () => fetch(HOST + "__dump").then(r => r.json());
function withLesson(base, id, day, n) {
  const p = JSON.parse(JSON.stringify(base));
  p.lessons[id] = { best: 5, first: day, stars: 2 }; p.acts[id] = true;
  p.log.push({ d: day, id: "web" + n + id, l: id, n: 5, s: 4, t: 0.5, ts: 1796760000000 + n });
  p.updated = day + "T05:00:00.000Z";
  return p;
}
async function oldDevice(browser, pilots, extra) {
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 } });
  await useFonts(ctx);
  await ctx.addInitScript(([state, more]) => {
    if (sessionStorage.getItem("seeded")) return;
    localStorage.setItem("kea-flight-school.v1", JSON.stringify(state));
    for (const k of Object.keys(more)) localStorage.setItem(k, more[k]);
    sessionStorage.setItem("seeded", "1");
  }, [{ pilots, current: Object.keys(pilots)[0], prefs: { speak: true, sound: false } }, extra]);
  const page = await ctx.newPage();
  page.errors = []; page.on("pageerror", e => page.errors.push(e.message));
  return page;
}
async function signIn(page, email, pass, create) {
  await page.waitForSelector("#gateForm:not([hidden])", { timeout: 8000 });
  if (create) await page.click("#gateSwap");
  await page.fill("#gateEmail", email); await page.fill("#gatePass", pass);
  if (create) { await page.fill("#gateConfirm", pass); await page.click("#gateAdult"); }
  await page.click("#gateGo");
}
(async () => {
  const server = spawn("node", [__dirname + "/fakefb/server.js", __dirname + "/../platform-test", String(PORT)], { stdio: "ignore" });
  await sleep(500);
  const browser = await chromium.launch();
  try {
    // 1. Angus's laptop used the old site (played Turns there); open the new transfer link, create the new login.
    const laptop = await oldDevice(browser, { angus: withLesson(ANGUS, "turns", "2026-12-09", 1) }, { "kea-flight-school.uid": "uid-oldproject" });
    await laptop.goto(BASE + "?import=" + b64(JSON.stringify({ pilots: { angus: ANGUS } })));
    await signIn(laptop, "ben@example.com", "kea-pilot-2026", true);
    await laptop.waitForTimeout(3500);
    let doc = (await dump())["families/uid-benexamplecom/pilots/angus"];
    check("laptop: website progress + Claude progress in the new logbook", !!doc && !!doc.lessons.turns && Object.keys(doc.lessons).length === 12 && doc.log.length === 21,
      doc ? Object.keys(doc.lessons).length + " lessons, " + doc.log.length + " log" : "missing");
    const st = await laptop.evaluate(() => (document.querySelector(".lic-stats") || {}).textContent || "");
    check("laptop: Angus flying, 12 waypoints", /Waypoints\s*12/.test(st) && (await laptop.textContent("#pcName")) === "Angus", st.replace(/\s+/g, " "));
    check("laptop: told it's in the cloud", /Progress for Angus is now in the cloud logbook/.test(await laptop.textContent("#toast").catch(() => "")));

    // 2. The iPad also used the old site (played Panel there): just sign in.
    const ipad = await oldDevice(browser, { angus: withLesson(ANGUS, "panel", "2026-12-09", 2) }, { "kea-flight-school.uid": "uid-oldproject" });
    await ipad.goto(BASE);
    await signIn(ipad, "ben@example.com", "kea-pilot-2026", false);
    await ipad.waitForTimeout(3500);
    doc = (await dump())["families/uid-benexamplecom/pilots/angus"];
    check("iPad: its progress joins in too", !!doc.lessons.panel && !!doc.lessons.turns && Object.keys(doc.lessons).length === 13 && doc.log.length === 22,
      Object.keys(doc.lessons).length + " lessons, " + doc.log.length + " log");
    await laptop.waitForTimeout(1500);
    check("laptop sees the iPad's progress", /Waypoints\s*13/.test(await laptop.evaluate(() => document.querySelector(".lic-stats").textContent)));

    // 3. Same (new) project, a different family on a shared device: nothing carried.
    const shared = await oldDevice(browser, { mia: Object.assign(JSON.parse(JSON.stringify(ANGUS)), { name: "Mia" }) },
      { "kea-flight-school.uid": "uid-benexamplecom", "kea-flight-school.project": "fake" });
    await shared.goto(BASE);
    await signIn(shared, "other@example.com", "other", false);
    await shared.waitForTimeout(3000);
    const all = await dump();
    check("different family: nothing carried into their login", !Object.keys(all).some(k => k.startsWith("families/uid-other/")));
    check("different family: starts with the welcome screen", await shared.evaluate(() => !document.getElementById("sheet").hidden));

    for (const [n, pg] of [["laptop", laptop], ["iPad", ipad], ["shared", shared]]) check("no page errors: " + n, !pg.errors.length, pg.errors.slice(0, 2).join(" | "));
  } finally { await browser.close(); server.kill(); }
  console.log(results.every(Boolean) ? "all " + results.length + " passed" : results.filter(r => !r).length + " FAILED");
})();
