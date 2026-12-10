// Smoke test of the real Firebase bundle (site/): starts cleanly, shows sign-in, and reports a
// failed sign-in sensibly. (This workspace can't reach Google's servers, so sign-in itself can't succeed here.)
const { chromium } = require("playwright");
const { spawn } = require("child_process");
const useFonts = require("./fonts");
const PORT = 8766, HOST = `http://localhost:${PORT}/`, BASE = HOST + "kea/";
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const server = spawn("node", [__dirname + "/fakefb/server.js", __dirname + "/../platform", String(PORT)], { stdio: "ignore" });
  await sleep(400);
  const browser = await chromium.launch();
  for (const mode of ["placeholder", "configured"]) {
    const ctx = await browser.newContext({ viewport: { width: 1180, height: 820 }, serviceWorkers: "block" });
    await useFonts(ctx);
    if (mode === "configured") await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript",
      body: 'window.KEA_FIREBASE = {"apiKey":"AIzaSyDUMMY-KEY-FOR-TESTING-0000000000","authDomain":"kea-test.firebaseapp.com","projectId":"kea-test","storageBucket":"kea-test.firebasestorage.app","messagingSenderId":"123456789012","appId":"1:123456789012:web:abcdef0123456789"};' }));
    const page = await ctx.newPage();
    const errors = [], requests = [];
    page.on("pageerror", e => errors.push(e.message));
    page.on("request", r => { if (/googleapis|firebase/.test(r.url()) && !/fonts/.test(r.url())) requests.push(new URL(r.url()).host); });
    await page.goto(BASE);
    await page.waitForTimeout(2500);
    const g = await page.evaluate(() => ({ shown: !document.getElementById("gate").hidden, title: document.getElementById("gateTitle").textContent,
      form: !document.getElementById("gateForm").hidden, msg: document.getElementById("gateMsg").textContent }));
    console.log(mode, "| gate:", JSON.stringify(g));
    if (mode === "configured") {
      await page.fill("#gateEmail", "family@example.com"); await page.fill("#gatePass", "secret123");
      await page.click("#gateGo");
      await page.waitForFunction(() => document.getElementById("gateMsg").textContent, null, { timeout: 30000 }).catch(() => {});
      console.log("  sign-in attempt ->", await page.textContent("#gateMsg"), "| button:", await page.textContent("#gateGo"));
      await page.click("#gateSwap");
      await page.fill("#gateEmail", "new@example.com"); await page.fill("#gatePass", "secret1234"); await page.fill("#gateConfirm", "secret1234"); await page.click("#gateAdult");
      await page.click("#gateGo");
      await page.waitForFunction(() => /internet|wrong/.test(document.getElementById("gateMsg").textContent), null, { timeout: 30000 }).catch(() => {});
      console.log("  sign-up attempt ->", await page.textContent("#gateMsg"));
      console.log("  tried to reach:", [...new Set(requests)].join(", ") || "nothing");
    }
    console.log("  page errors:", errors.length ? errors.slice(0, 3) : "none");
    await ctx.close();
  }
  await browser.close(); server.kill();
})();
