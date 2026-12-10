// Open sign-up tests against the stand-in cloud: creating a family login (with its checks),
// a new family's first pilot, the privacy note, and a grown-up deleting the family's logbook.
const { chromium } = require("playwright");
const { spawn } = require("child_process");
const fs = require("fs");
const useFonts = require("./fonts");
const PORT = 8767, HOST = `http://localhost:${PORT}/`, BASE = HOST + "kea/";
const SHOTS = __dirname + "/../shots-site";
fs.mkdirSync(SHOTS, { recursive: true });
const ANGUS = JSON.parse(fs.readFileSync(__dirname + "/angus.json", "utf8"));
const b64 = s => Buffer.from(s, "utf8").toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const results = [];
const check = (name, ok, extra) => { results.push([name, ok]); console.log((ok ? "PASS " : "FAIL ") + name + (extra ? " | " + extra : "")); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const api = path => fetch(HOST + path).then(r => r.json());
const msg = page => page.textContent("#gateMsg");

async function device(browser, w, h) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h } });
  await useFonts(ctx);
  const page = await ctx.newPage();
  page.errors = [];
  page.on("pageerror", e => page.errors.push(e.message));
  return { ctx, page };
}
async function submit(page, email, pass, confirm, adult) {
  await page.fill("#gateEmail", email);
  await page.fill("#gatePass", pass);
  await page.fill("#gateConfirm", confirm);
  if ((await page.isChecked("#gateAdult")) !== adult) await page.click("#gateAdult");
  await page.click("#gateGo");
  await page.waitForTimeout(250);
  return msg(page);
}

(async () => {
  const server = spawn("node", [__dirname + "/fakefb/server.js", __dirname + "/../platform-test", String(PORT)], { stdio: "ignore" });
  await sleep(500);
  const browser = await chromium.launch();
  try {
    // Angus's family exists already.
    const A = await device(browser, 1180, 820);
    await A.page.goto(BASE + "?import=" + b64(JSON.stringify({ pilots: { angus: ANGUS } })));
    await A.page.waitForSelector("#gateForm:not([hidden])");
    await A.page.fill("#gateEmail", "family@example.com"); await A.page.fill("#gatePass", "flyhigh"); await A.page.click("#gateGo");
    await A.page.waitForFunction(() => document.getElementById("gate").hidden);
    await A.page.waitForTimeout(1200);
    check("Angus's family set up", !!(await api("__dump"))["families/uid-family/pilots/angus"]);

    // ---- A new family creates a login ----
    const M = await device(browser, 1180, 820);
    await M.page.goto(BASE);
    await M.page.waitForSelector("#gateForm:not([hidden])");
    check("sign-in screen offers sign-up", (await M.page.textContent("#gateSwap")).includes("Create a family login"));
    await M.page.click("#gateSwap");
    const mode = await M.page.evaluate(() => ({ title: gateTitle.textContent, confirm: !gateConfirmRow.hidden, adult: !gateAdultRow.hidden, forgot: !gateForgot.hidden, go: gateGo.textContent, ac: gatePass.autocomplete }));
    check("sign-up mode", mode.title === "Create a family login" && mode.confirm && mode.adult && !mode.forgot && mode.go === "Create login" && mode.ac === "new-password", JSON.stringify(mode));
    await M.page.click("#gatePrivacy summary");
    await M.page.screenshot({ path: SHOTS + "/signup-1180.png" });
    check("privacy note opens", /What:.*Why:.*Where:.*Deleting:/s.test(await M.page.textContent("#gatePrivacy")));

    await M.page.click("#gateGo"); await M.page.waitForTimeout(150);
    check("needs an email and password", /Type an email/.test(await msg(M.page)), await msg(M.page));
    check("checks the email", /doesn't look like an email/.test(await submit(M.page, "mum@", "kea-pilot-2026", "kea-pilot-2026", true)));
    check("password at least 8", /at least 8/.test(await submit(M.page, "mum@example.com", "abc12", "abc12", true)));
    check("passwords must match", /don't match/.test(await submit(M.page, "mum@example.com", "kea-pilot-2026", "kea-pilot-2027", true)));
    check("must be a grown-up", /grown-up/.test(await submit(M.page, "mum@example.com", "kea-pilot-2026", "kea-pilot-2026", false)));
    await submit(M.page, "family@example.com", "kea-pilot-2026", "kea-pilot-2026", true);
    await M.page.waitForTimeout(400);
    check("email already used", /already a family login/.test(await msg(M.page)), await msg(M.page));
    await submit(M.page, "mum@example.com", "kea-pilot-2026", "kea-pilot-2026", true);
    await M.page.waitForFunction(() => document.getElementById("gate").hidden, null, { timeout: 8000 });
    await M.page.waitForTimeout(1200);
    check("new family: welcome screen asks for a pilot", await M.page.isVisible("#welcomeName"));
    await M.page.fill("#welcomeName", "Mia");
    await M.page.press("#welcomeName", "Enter");
    await M.page.waitForTimeout(1500);
    const mia = (await api("__dump"))["families/uid-mumexamplecom/pilots/mia"];
    check("Mia saved in her family's cloud logbook", !!mia && mia.name === "Mia");
    check("new family can't see Angus", !(await M.page.textContent("body")).includes("Angus"));

    // ---- Grown-ups: privacy note and deleting the family ----
    await M.page.click("#footSettings");
    await M.page.waitForSelector(".grownups .btn-danger-line");
    check("grown-ups has privacy note", await M.page.isVisible(".grownups details.privacy"));
    await M.page.click(".grownups .btn-danger-line");
    await M.page.fill("#delPass", "wrong-password");
    await M.page.click(".del-form .btn-danger");
    await M.page.waitForTimeout(500);
    check("delete: wrong password refused", /isn't right/.test(await M.page.textContent(".del-form .gate-msg")), await M.page.textContent(".del-form .gate-msg"));
    const btnInView = await M.page.evaluate(() => { const b = document.querySelector(".del-form .btn-danger").getBoundingClientRect(), c = document.querySelector(".sheet-card").getBoundingClientRect(); return b.top >= c.top && b.bottom <= c.bottom; });
    check("delete: buttons fully on screen", btnInView);
    check("delete: nothing deleted yet", !!(await api("__dump"))["families/uid-mumexamplecom/pilots/mia"]);
    await M.page.screenshot({ path: SHOTS + "/delete-form-1180.png" });
    await M.page.fill("#delPass", "kea-pilot-2026");
    await M.page.click(".del-form .btn-danger");
    await M.page.waitForTimeout(2000);
    check("deleted: back to the sign-in screen with a note", !(await M.page.evaluate(() => document.getElementById("gate").hidden)) && /have been deleted/.test(await msg(M.page)), await msg(M.page));
    const dump = await api("__dump"), users = await api("__users");
    check("deleted: Mia's logbook gone from the cloud", !Object.keys(dump).some(k => k.startsWith("families/uid-mumexamplecom/")));
    check("deleted: the login is gone", !users.includes("mum@example.com"), users.join(", "));
    check("deleted: Angus untouched", !!dump["families/uid-family/pilots/angus"]);
    check("deleted: nothing left on this device", !/Mia/.test(await M.page.evaluate(() => localStorage.getItem("kea-flight-school.v1") || "")));
    await M.page.screenshot({ path: SHOTS + "/deleted-1180.png" });
    await M.page.fill("#gateEmail", "mum@example.com"); await M.page.fill("#gatePass", "kea-pilot-2026"); await M.page.click("#gateGo");
    await M.page.waitForTimeout(500);
    check("deleted login can't sign in", /isn't right/.test(await msg(M.page)));

    // ---- Phone-size sign-up screen ----
    const P = await device(browser, 390, 780);
    await P.page.goto(BASE);
    await P.page.waitForSelector("#gateForm:not([hidden])");
    await P.page.click("#gateSwap");
    await P.page.screenshot({ path: SHOTS + "/signup-390.png" });
    await P.page.evaluate(() => { const g = document.getElementById("gate"); g.scrollTop = g.scrollHeight; });
    await P.page.waitForTimeout(150);
    const privOk = await P.page.evaluate(() => { const r = document.querySelector("#gatePrivacy summary").getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; });
    check("phone: sign-up screen scrolls to the privacy note", privOk);
    await P.page.click("#gateSwap");
    check("swap back to sign-in", (await P.page.textContent("#gateTitle")) === "Grown-up sign-in" && await P.page.isHidden("#gateConfirmRow"));

    for (const [n, d] of [["iPad 1", A], ["new family", M], ["phone", P]]) check("no page errors: " + n, !d.page.errors.length, d.page.errors.slice(0, 2).join(" || "));
  } finally {
    await browser.close();
    server.kill();
  }
  const bad = results.filter(r => !r[1]);
  console.log(bad.length ? bad.length + " FAILED" : "all " + results.length + " passed");
})();
