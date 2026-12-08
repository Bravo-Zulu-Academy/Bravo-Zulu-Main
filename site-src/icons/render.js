// Renders the home-screen icons to PNG with the pre-installed Chromium.
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
const { iconSVG } = require("./kea-art");
const out = process.argv[2];
fs.mkdirSync(out, { recursive: true });
const jobs = [
  ["apple-touch-icon.png", 180, 0.9], ["icon-192.png", 192, 0.9], ["icon-512.png", 512, 0.9],
  ["icon-maskable-512.png", 512, 0.72], ["favicon-48.png", 48, 0.95]
];
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ deviceScaleFactor: 1 });
  for (const [name, size, scale] of jobs) {
    await page.setViewportSize({ width: size, height: size });
    await page.setContent(`<html><body style="margin:0">${iconSVG(scale).replace("<svg ", `<svg width="${size}" height="${size}" `)}</body></html>`);
    await page.screenshot({ path: path.join(out, name), clip: { x: 0, y: 0, width: size, height: size } });
  }
  fs.writeFileSync(path.join(out, "icon.svg"), iconSVG(0.9) + "\n");
  await browser.close();
  console.log("icons:", fs.readdirSync(out).join(", "));
})();
