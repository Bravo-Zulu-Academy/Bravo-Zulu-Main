// The Bravo Zulu site around the app: home page, school pages, the 404 page, "Create a family login"
// links, old home-screen icons, and moving a signed-in device from the old layout (app at the
// site root) to the new one (app at /kea/) without losing the sign-in or the progress.
const { chromium } = require("playwright");
const { spawn } = require("child_process");
const fs = require("fs");
const useFonts = require("./fonts");
const PORT = 8771, HOST = `http://localhost:${PORT}/`;
const OLD = __dirname + "/../site-test", NEW = __dirname + "/../platform-test";
const ANGUS = JSON.parse(fs.readFileSync(__dirname + "/angus.json", "utf8"));
const b64 = s => Buffer.from(s, "utf8").toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const results = [];
const check = (name, ok, extra) => { results.push([name, ok]); console.log((ok ? "PASS " : "FAIL ") + name + (extra ? " | " + extra : "")); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
let server = null;
async function serve(root) {
  if (server) { await fetch(HOST + "__root?dir=" + encodeURIComponent(root)); return; }
  server = spawn("node", [__dirname + "/fakefb/server.js", root, String(PORT)], { stdio: "ignore" });
  await sleep(500);
}
async function open(browser, opts = {}) {
  const ctx = await browser.newContext(Object.assign({ viewport: { width: 1180, height: 820 } }, opts));
  await useFonts(ctx);
  const page = await ctx.newPage();
  page.errors = [];
  page.on("pageerror", e => page.errors.push(e.message));
  return { ctx, page };
}
const registrations = page => page.evaluate(async () =>
  (await navigator.serviceWorker.getRegistrations()).map(r => new URL(r.scope).pathname).sort().join(" "));

(async () => {
  const browser = await chromium.launch();
  try {
    await serve(NEW);
    // ---- Home page and school pages ----
    const { ctx, page } = await open(browser);
    const res = await page.goto(HOST);
    check("home page loads", res.status() === 200, await page.title());
    const links = await page.evaluate(() => [...document.querySelectorAll("a")].map(a => a.getAttribute("href")));
    for (const href of ["/kea/", "/orca/", "/tuatara/", "/kea/?join", "#schools"]) check("home links to " + href, links.includes(href));
    check("one main heading", await page.evaluate(() => document.querySelectorAll("h1").length === 1));
    check("no flags on the home page itself", await page.evaluate(() => document.querySelectorAll("main .flag").length === 0));
    for (const [w, h] of [[1366, 900], [820, 1180], [390, 844]]) {
      await page.setViewportSize({ width: w, height: h });
      const placed = await page.$$eval(".school", rows => rows.map(r => {
        const a = r.querySelector(".school-art svg").getBoundingClientRect(), t = r.querySelector("h3").getBoundingClientRect();
        return a.right <= t.left + 1 && a.top < t.bottom && a.bottom > t.top;
      }));
      check(`each school's animal sits to the left of its name at ${w}px`, placed.length === 3 && placed.every(Boolean), JSON.stringify(placed));
    }
    await page.setViewportSize({ width: 1180, height: 820 });
    for (const [path, title] of [["orca/", "Orca Sailing School"], ["tuatara/", "Tuatara Adventure School"]]) {
      const r = await page.goto(HOST + path);
      check(title + " page loads", r.status() === 200 && (await page.textContent("h1")).includes(title));
      check(title + " page lists nine planned lessons", (await page.$$eval(".plan li", l => l.length)) === 9);
      check(title + " picture is named for screen readers", await page.evaluate(() =>
        [...document.querySelectorAll("main svg[role=img]")].some(s => (s.getAttribute("aria-label") || "").length > 3)));
    }
    const nf = await page.goto(HOST + "404.html");
    check("404 page has a way back", nf.status() === 200 && (await page.$$eval("main a", a => a.map(x => x.getAttribute("href")))).includes("/"));
    for (const [w, h] of [[390, 844], [820, 1180], [1366, 900]]) {
      for (const path of ["", "orca/", "tuatara/", "404.html"]) {
        await page.setViewportSize({ width: w, height: h });
        await page.goto(HOST + path);
        const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
        if (over > 0) check(`no sideways scrolling at ${w}px on /${path}`, false, over + "px");
      }
    }
    check("no sideways scrolling on any page at phone, iPad or laptop width", !results.some(r => r[0].startsWith("no sideways") && !r[1]));
    check("no page errors on the Bravo Zulu pages", page.errors.length === 0, page.errors.join(" | "));
    await ctx.close();

    // ---- "Create a family login" opens the sign-up form ----
    const J = await open(browser);
    await J.page.goto(HOST + "kea/?join");
    await J.page.waitForSelector("#gate:not([hidden]) #gateForm:not([hidden])", { timeout: 8000 });
    check("?join opens on the sign-up form", (await J.page.textContent("#gateTitle")) === "Create a family login");
    check("?join is tidied out of the address bar", (await J.page.evaluate(() => location.href)) === HOST + "kea/");
    await J.page.goto(HOST + "kea/");
    await J.page.waitForSelector("#gate:not([hidden]) #gateForm:not([hidden])", { timeout: 8000 });
    check("a plain visit still opens on sign-in", (await J.page.textContent("#gateTitle")) === "Grown-up sign-in");
    await J.ctx.close();

    // ---- A home-screen icon saved from the old address opens the app, not the home page ----
    const S = await open(browser);
    await S.ctx.addInitScript(() => Object.defineProperty(Navigator.prototype, "standalone", { get: () => true }));
    await S.page.goto(HOST);
    await S.page.waitForURL(HOST + "kea/", { timeout: 5000 }).catch(() => {});
    check("old home-screen icon goes straight to Kea Flight School", S.page.url() === HOST + "kea/", S.page.url());
    await S.ctx.close();

    // ---- A device that used the old layout (app at the root), then the site moves ----
    await serve(OLD);
    const D = await open(browser);
    await D.page.goto(HOST + "?import=" + b64(JSON.stringify({ pilots: { angus: ANGUS } })));
    await D.page.waitForSelector("#gate:not([hidden]) #gateForm:not([hidden])", { timeout: 8000 });
    await D.page.fill("#gateEmail", "family@example.com");
    await D.page.fill("#gatePass", "flyhigh");
    await D.page.click("#gateGo");
    await D.page.waitForFunction(() => document.getElementById("gate").hidden, null, { timeout: 8000 });
    await D.page.waitForFunction(() => /Waypoints/.test((document.querySelector(".lic-stats") || {}).textContent || ""), null, { timeout: 8000 });
    const before = (await D.page.textContent(".lic-stats")).replace(/\s+/g, " ").trim();
    await D.page.evaluate(() => navigator.serviceWorker.ready);
    check("old layout: offline helper registered at the root", (await registrations(D.page)) === "/");

    await serve(NEW);
    await D.page.goto(HOST);
    check("after the move, the address shows the Bravo Zulu home page", (await D.page.textContent("h1")).includes("Adventure schools"));
    let regs = "";
    for (let i = 0; i < 30; i++) { regs = await registrations(D.page); if (!regs.split(" ").includes("/")) break; await sleep(200); }
    check("the old root offline helper removes itself", !regs.split(" ").includes("/"), regs || "(none)");
    await D.page.click(".hero .btn-primary");
    await D.page.waitForURL(HOST + "kea/");
    await D.page.waitForTimeout(800);
    check("still signed in at /kea/ (no sign-in screen)", await D.page.evaluate(() => document.getElementById("gate").hidden));
    if (process.env.DEBUG) {
      await D.page.screenshot({ path: "/tmp/move-kea.png" });
      console.log(await D.page.evaluate(() => JSON.stringify({ ls: Object.keys(localStorage), v1: (localStorage.getItem("kea-flight-school.v1") || "").slice(0, 300), text: document.body.innerText.slice(0, 400) })));
    }
    await D.page.waitForFunction(() => /Waypoints/.test((document.querySelector(".lic-stats") || {}).textContent || ""), null, { timeout: 8000 });
    const after = (await D.page.textContent(".lic-stats")).replace(/\s+/g, " ").trim();
    check("Angus's progress is all there at /kea/", after === before, after);
    await D.page.evaluate(() => navigator.serviceWorker.ready);
    regs = await registrations(D.page);
    check("Kea Flight School's own offline helper is at /kea/", regs === "/kea/", regs);
    const cacheNames = await D.page.evaluate(() => caches.keys());
    check("old offline copy cleared", cacheNames.filter(k => k.startsWith("kea-app-")).length === 1, cacheNames.join(", "));
    check("no page errors through the move", D.page.errors.length === 0, D.page.errors.join(" | "));
    await D.ctx.close();
  } finally {
    await browser.close();
    if (server) server.kill();
  }
  const failed = results.filter(r => !r[1]);
  console.log(failed.length ? `${failed.length} FAILED` : `all ${results.length} passed`);
  process.exit(failed.length ? 1 : 0);
})();
