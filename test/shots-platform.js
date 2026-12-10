// Design screenshots of the Bravo Zulu pages with the real typefaces: node shots-platform.js [page ...]
const { chromium } = require("playwright");
const { spawn } = require("child_process");
const realFonts = require("./fonts-real");
const PORT = 8770, HOST = `http://localhost:${PORT}`;
const OUT = __dirname + "/../shots-bz";
require("fs").mkdirSync(OUT, { recursive: true });
const PAGES = { home: "/", orca: "/orca/", tuatara: "/tuatara/", missing: "/404.html" };
const SIZES = [["desk", 1366, 900], ["ipad", 820, 1180], ["phone", 390, 844]];
(async () => {
  const only = process.argv.slice(2);
  const server = spawn("node", [__dirname + "/fakefb/server.js", __dirname + "/../platform-test", String(PORT)], { stdio: "ignore" });
  await new Promise(r => setTimeout(r, 600));
  const b = await chromium.launch();
  try {
    for (const [name, path] of Object.entries(PAGES)) {
      if (only.length && !only.includes(name)) continue;
      for (const [size, w, h] of SIZES) for (const scheme of ["light", "dark"]) {
        if (scheme === "dark" && size === "ipad") continue;
        const ctx = await b.newContext({ viewport: { width: w, height: h }, colorScheme: scheme, reducedMotion: "reduce", deviceScaleFactor: 1 });
        await realFonts(ctx);
        const p = await ctx.newPage();
        const errors = [];
        p.on("pageerror", e => errors.push(e.message));
        const res = await p.goto(HOST + path);
        await p.evaluate(() => document.fonts.ready);
        const over = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
        await p.screenshot({ path: `${OUT}/${name}-${size}-${scheme}.png`, fullPage: true });
        console.log(name, size, scheme, "status", res.status(), over > 0 ? "OVERFLOW " + over : "", errors.join(" | "));
        await ctx.close();
      }
    }
  } finally { await b.close(); server.kill(); }
})();
