#!/usr/bin/env python3
"""Draws the site's icons and its link-preview picture into ./assets (needs Playwright and the local fonts)."""
import json, pathlib, subprocess, sys
from PIL import Image

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import art  # noqa: E402

FONTS = str(HERE.parent / "fonts" / "node_modules")
OUT = HERE / "assets"
OUT.mkdir(exist_ok=True)
TMP = pathlib.Path("/tmp/bz-assets")
TMP.mkdir(exist_ok=True)

FACES = f'''
@font-face {{ font-family: "Archivo"; font-weight: 100 900; font-stretch: 62% 125%; src: url(file://{FONTS}/@fontsource-variable/archivo/files/archivo-latin-standard-normal.woff2); }}
@font-face {{ font-family: "Atkinson Hyperlegible"; font-weight: 400; src: url(file://{FONTS}/@fontsource/atkinson-hyperlegible/files/atkinson-hyperlegible-latin-400-normal.woff2); }}
@font-face {{ font-family: "Atkinson Hyperlegible"; font-weight: 700; src: url(file://{FONTS}/@fontsource/atkinson-hyperlegible/files/atkinson-hyperlegible-latin-700-normal.woff2); }}'''

ZULU = ('<svg viewBox="0 0 60 60" style="display:block;width:100%;height:100%"><polygon points="0,0 60,0 30,30" fill="#FFC915"/>'
        '<polygon points="60,0 60,60 30,30" fill="#1D4FA0"/><polygon points="60,60 0,60 30,30" fill="#D7262E"/>'
        '<polygon points="0,60 0,0 30,30" fill="#000"/></svg>')

ICON = f'<!doctype html><html><body style="margin:0">{ZULU}</body></html>'

ROPE = "repeating-linear-gradient(-50deg,#B48F57 0 7px,#8A6B3C 7px 11px)"
OG = f'''<!doctype html><html><head><style>{FACES}
* {{ box-sizing: border-box; }}
body {{ margin: 0; width: 1200px; height: 630px; background: #F3F6F8; color: #10213A; font-family: "Atkinson Hyperlegible"; overflow: hidden; position: relative; }}
.brand {{ position: absolute; left: 80px; top: 64px; display: flex; align-items: center; gap: 16px; font: 800 34px/1 "Archivo"; font-stretch: 112%; }}
.brand svg {{ width: 30px; height: 46px; color: #10213A; }}
h1 {{ position: absolute; left: 80px; top: 176px; margin: 0; width: 820px; font: 850 76px/.98 "Archivo"; font-stretch: 118%; letter-spacing: -.015em; }}
.schools {{ position: absolute; left: 80px; bottom: 64px; display: flex; gap: 22px; align-items: center; }}
.schools svg {{ width: 84px; height: 84px; }}
.schools p {{ margin: 0 0 0 8px; font-size: 26px; color: #4A5A6F; }}
.rope {{ position: absolute; left: 912px; top: 0; height: 630px; width: 8px; background: {ROPE}; border-radius: 4px; }}
.flags {{ position: absolute; left: 920px; top: 70px; width: 216px; display: grid; gap: 28px; }}
.flags svg {{ width: 100%; height: auto; display: block; }}
</style></head><body>
<div class="brand">{art.bz_mark()}<span>Bravo Zulu Academy</span></div>
<h1>Adventure schools for young explorers</h1>
<div class="schools">{art.emblem_kea("")}{art.emblem_orca("")}{art.emblem_tuatara("")}<p>Flying, sailing and exploring Aotearoa</p></div>
<div class="rope"></div>
<div class="flags">{art.flag("B", False)}{art.flag("Z", False)}</div>
</body></html>'''

jobs = []
for name, html, w, h in (("bz-180.png", ICON, 180, 180), ("bz-32.png", ICON, 32, 32), ("og.png", OG, 1200, 630)):
    src = TMP / (name + ".html")
    src.write_text(html)
    jobs.append({"src": "file://" + str(src), "out": str(OUT / name), "w": w, "h": h})

subprocess.run(["node", "-e", '''
const { chromium } = require("playwright");
(async () => {
  const jobs = JSON.parse(process.argv[1]);
  const b = await chromium.launch();
  for (const j of jobs) {
    const p = await b.newPage({ viewport: { width: j.w, height: j.h } });
    await p.goto(j.src); await p.evaluate(() => document.fonts.ready);
    await p.screenshot({ path: j.out }); await p.close();
  }
  await b.close();
})();''', json.dumps(jobs)], check=True)

Image.open(OUT / "bz-180.png").convert("RGBA").save(OUT / "favicon.ico", sizes=[(16, 16), (32, 32), (48, 48)])
print("assets:", sorted(p.name for p in OUT.iterdir()))
