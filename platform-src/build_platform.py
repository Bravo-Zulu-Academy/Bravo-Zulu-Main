#!/usr/bin/env python3
"""Builds the whole Bravo Zulu site for GitHub Pages:

  /            Bravo Zulu Academy home page (the three schools)
  /kea/        Kea Flight School, the app (built by ../site-src/build_site.py into ../site or ../site-test)
  /orca/       Orca Sailing School, coming soon
  /tuatara/    Tuatara Adventure School, coming soon
  /404.html, /sw.js (retires the offline cache the app used when it lived at the root), CNAME, README

  python3 build_platform.py [--fake] [--domain bravozulu.co.nz]   writes ../platform (or ../platform-test)
"""
import json, pathlib, re, shutil, sys

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent
sys.path.insert(0, str(HERE))
import art  # noqa: E402

FAKE = "--fake" in sys.argv
DOMAIN = sys.argv[sys.argv.index("--domain") + 1] if "--domain" in sys.argv else "bravozulu.co.nz"
APP = ROOT / ("site-test" if FAKE else "site")
OUT = ROOT / ("platform-test" if FAKE else "platform")
SITE_URL = "https://" + DOMAIN

FONTS = ('<link rel="preconnect" href="https://fonts.googleapis.com">\n'
         '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n'
         '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,100..900&family=Atkinson+Hyperlegible:wght@400;700&display=swap">')

PRIVACY = (
    "<summary>What Bravo Zulu keeps</summary>"
    "<p><b>What:</b> the family login’s email address, and for each child their first name, lessons done, badges, stars and logbook entries (dates and scores).</p>"
    "<p><b>Why:</b> to save progress and let it follow each child to any device the family signs in on. There are no ads and no analytics, and nothing is shared or sold.</p>"
    "<p><b>Where:</b> Google Firebase, Google’s cloud database service. Only your family login can open your children’s progress in the schools. The people who run Bravo Zulu can see the database in Firebase in order to look after it.</p>"
    "<p><b>Deleting:</b> a grown-up can delete the family’s logbook and login at any time in Pilots and settings, under Grown-ups only.</p>"
)

CSS = r"""
:root {
  --bg: #F3F6F8; --surface: #FFFFFF; --ink: #10213A; --ink-2: #4A5A6F; --line: #D2DCE3;
  --red: #D7262E; --yellow: #FFC915; --blue: #1D4FA0; --open: #1D4FA0; --on-open: #FFFFFF;
  --rope: #B48F57; --rope-2: #8A6B3C; --focus: #1D4FA0;
  --display: "Archivo", "Arial Black", "Helvetica Neue", Arial, sans-serif;
  --body: "Atkinson Hyperlegible", Verdana, "Segoe UI", system-ui, sans-serif;
  color-scheme: light;
}
@media (prefers-color-scheme: dark) {
  :root {
    --bg: #0B1A2E; --surface: #11243D; --ink: #E8EEF5; --ink-2: #A9B8CA; --line: #22395A;
    --open: #FFC915; --on-open: #10213A; --rope: #C7A46C; --rope-2: #9A7A47; --focus: #FFC915;
    color-scheme: dark;
  }
}
* { box-sizing: border-box; }
html { -webkit-text-size-adjust: 100%; }
body { margin: 0; background: var(--bg); color: var(--ink); font: 400 1.125rem/1.55 var(--body); -webkit-font-smoothing: antialiased; }
img, svg { display: block; max-width: 100%; }
a { color: inherit; }
:focus-visible { outline: 3px solid var(--focus); outline-offset: 3px; border-radius: 6px; }
h1, h2, h3 { font-family: var(--display); margin: 0; text-wrap: balance; }
p { margin: 0; }
.wrap { max-width: 1120px; margin: 0 auto; padding-left: max(24px, env(safe-area-inset-left)); padding-right: max(24px, env(safe-area-inset-right)); }
.skip { position: absolute; left: -999px; top: 8px; background: var(--surface); padding: 8px 14px; border-radius: 8px; z-index: 5; }
.skip:focus { left: 12px; }

/* Header */
.top { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding-top: 18px; padding-bottom: 18px; }
.brand { display: inline-flex; align-items: center; gap: 12px; text-decoration: none; font-family: var(--display); font-stretch: 112%; font-weight: 800; font-size: 1.3rem; letter-spacing: .005em; }
.bz-mark { width: 22px; height: 34px; color: var(--ink); flex: none; }
.top-link { text-decoration: none; font-weight: 700; padding: 8px 18px; border-radius: 999px; box-shadow: inset 0 0 0 2px var(--line); white-space: nowrap; }
.top-link:hover { box-shadow: inset 0 0 0 2px var(--ink); }

/* Buttons */
.actions { display: flex; flex-wrap: wrap; gap: 12px; }
.btn { display: inline-flex; align-items: center; justify-content: center; min-height: 52px; padding: 0 22px; border-radius: 12px; font-weight: 700; font-size: 1.0625rem; text-decoration: none; }
.btn-primary { background: var(--ink); color: var(--bg); }
.btn-primary:hover { background: color-mix(in srgb, var(--ink) 86%, var(--blue)); }
.btn-plain { box-shadow: inset 0 0 0 2px var(--line); }
.btn-plain:hover { box-shadow: inset 0 0 0 2px var(--ink); }

/* Rope */
.rope { background: repeating-linear-gradient(-50deg, var(--rope) 0 5px, var(--rope-2) 5px 8px); border-radius: 3px; }

/* Hero: the Bravo Zulu hoist */
.hero { display: grid; grid-template-columns: minmax(0, 1fr) clamp(170px, 21vw, 240px); gap: 56px; padding-top: 28px; padding-bottom: 72px; }
.hero h1 { font-stretch: 118%; font-weight: 850; font-size: clamp(2.75rem, 6.4vw, 5.1rem); line-height: .96; letter-spacing: -.015em; max-width: 11.5ch; margin-bottom: 24px; }
.lede { font-size: 1.25rem; color: var(--ink-2); max-width: 32em; margin-bottom: 32px; }
.hoist { position: relative; margin: 0; min-height: 330px; padding-top: 14px; }
.hoist .rope { position: absolute; left: 10px; top: -400px; bottom: 0; width: 5px; }
.hoist-window { position: absolute; left: 15px; right: 0; top: 14px; bottom: 0; overflow: hidden; }
.hoist-flags { display: grid; gap: 14px; }
.hoist-flags .flag { width: 100%; height: auto; }
.hoist figcaption { position: absolute; left: 30px; right: 0; bottom: 0; font-size: .95rem; color: var(--ink-2); line-height: 1.4; }
@media (prefers-reduced-motion: no-preference) {
  .hoist-flags { animation: hoist 1.5s cubic-bezier(.16, .84, .3, 1) .2s both; }
  @keyframes hoist { from { transform: translateY(620px); } to { transform: none; } }
  html { scroll-behavior: smooth; }
}

/* The schools, hanging from one halyard */
.schools { padding-top: 24px; padding-bottom: 80px; }
.schools > h2, .grownups h2 { font-stretch: 112%; font-weight: 800; font-size: clamp(2rem, 3.6vw, 2.75rem); line-height: 1.04; letter-spacing: -.01em; margin-bottom: 12px; }
.section-lede { color: var(--ink-2); max-width: 36em; margin-bottom: 44px; }
.halyard { list-style: none; margin: 0; padding: 0; position: relative; display: grid; gap: 40px; }
.halyard::before { content: ""; position: absolute; left: 30px; top: -26px; bottom: 32px; width: 5px; background: repeating-linear-gradient(-50deg, var(--rope) 0 5px, var(--rope-2) 5px 8px); border-radius: 3px; }
.school { position: relative; display: grid; grid-template-columns: 120px minmax(0, 1fr) clamp(150px, 19vw, 210px); gap: 32px; align-items: center; }
.school-flag { --fw: 80px; position: relative; padding-left: 35px; align-self: start; padding-top: 6px; }
.school-flag .flag { width: var(--fw); height: auto; }
.school-flag::before, .school-flag::after { content: ""; position: absolute; left: 27px; width: 12px; height: 7px; border-radius: 4px; background: var(--rope-2); }
.school-flag::before { top: 4px; }
.school-flag::after { top: calc(var(--fw) * 2 / 3); }
.school h3 { font-stretch: 108%; font-weight: 800; font-size: clamp(1.6rem, 2.6vw, 2rem); line-height: 1.05; }
.school-head { display: flex; flex-wrap: wrap; align-items: baseline; gap: 6px 14px; margin-bottom: 10px; }
.status { font-weight: 700; font-size: .9rem; padding: 3px 11px; border-radius: 999px; white-space: nowrap; }
.status-open { background: var(--open); color: var(--on-open); }
.status-soon { box-shadow: inset 0 0 0 1.5px var(--ink-2); color: var(--ink-2); }
.school p { max-width: 34em; margin-bottom: 18px; }
.school .emblem { width: 100%; height: auto; }
.school-kea .emblem { filter: drop-shadow(0 10px 18px rgba(16, 33, 58, .16)); }

/* For grown-ups */
.band { background: var(--surface); border-top: 1px solid var(--line); border-bottom: 1px solid var(--line); }
.grownups { display: grid; grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr); gap: 48px; padding-top: 64px; padding-bottom: 72px; }
.grownups p { color: var(--ink-2); max-width: 32em; margin-bottom: 28px; }
.facts { list-style: none; margin: 0; padding: 0; display: grid; gap: 18px; align-self: center; }
.facts li { font-weight: 700; padding-left: 18px; border-left: 4px solid var(--line); }
.facts li span { font-weight: 400; color: var(--ink-2); display: block; }

/* Footer */
.foot { display: grid; gap: 16px; padding-top: 32px; padding-bottom: 48px; color: var(--ink-2); font-size: .98rem; }
.foot-row { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 12px 24px; }
.foot a { font-weight: 700; color: var(--ink); }
.privacy { max-width: 46em; }
.privacy summary { cursor: pointer; font-weight: 700; color: var(--ink); }
.privacy p { margin-top: 8px; font-size: .95rem; }
.privacy b { color: var(--ink); }

/* A school's own page */
.school-hero { display: grid; grid-template-columns: minmax(0, 1fr) clamp(220px, 30vw, 340px); gap: 56px; align-items: start; padding-top: 28px; padding-bottom: 80px; }
.school-hero h1 { font-stretch: 116%; font-weight: 850; font-size: clamp(2.5rem, 5.6vw, 4.4rem); line-height: .98; letter-spacing: -.015em; margin: 14px 0 14px; }
.page-flag { position: relative; padding-left: 22px; width: 104px; }
.page-flag .rope { position: absolute; left: 0; top: -60px; bottom: -6px; width: 5px; }
.page-flag .flag { width: 82px; height: auto; }
.school-hero .lede { margin: 18px 0 28px; }
.plan-title { font-family: var(--display); font-stretch: 108%; font-weight: 800; font-size: 1.4rem; margin-bottom: 12px; }
.plan { margin: 0 0 32px; padding: 0; list-style: none; counter-reset: plan; columns: 2 16em; column-gap: 32px; }
.plan li { counter-increment: plan; break-inside: avoid; padding: 6px 0 6px 40px; position: relative; }
.plan li::before { content: counter(plan); position: absolute; left: 0; top: 6px; width: 28px; height: 28px; border-radius: 50%; display: grid; place-items: center; font-weight: 700; font-size: .9rem; box-shadow: inset 0 0 0 1.5px var(--line); color: var(--ink-2); }
.school-hero .emblem { width: 100%; height: auto; }

/* Narrow screens */
@media (max-width: 760px) {
  .hero { grid-template-columns: minmax(0, 1fr); gap: 44px; padding-top: 8px; padding-bottom: 56px; }
  .hoist { min-height: 0; padding-top: 0; }
  .hoist .rope { left: -24px; right: -24px; top: 0; bottom: auto; width: auto; height: 5px; }
  .hoist-window { position: static; overflow: visible; }
  .hoist-flags { display: flex; gap: 12px; padding: 3px 0 0 12px; animation: none; }
  .hoist-flags .flag { width: 96px; }
  .hoist figcaption { position: static; margin-top: 14px; max-width: 30em; }
  .school { grid-template-columns: 64px minmax(0, 1fr); gap: 12px 14px; }
  .school-flag { --fw: 48px; padding-left: 13px; }
  .school-flag::before, .school-flag::after { left: 5px; width: 11px; }
  .halyard::before { left: 8px; }
  .school h3 { font-size: 1.45rem; font-stretch: 100%; }
  .school-art { grid-column: 2; grid-row: 1; width: 104px; }
  .school-body { grid-column: 2; }
  .school-flag { grid-row: 1 / span 2; }
  .grownups { grid-template-columns: minmax(0, 1fr); gap: 28px; padding-top: 48px; padding-bottom: 56px; }
  .school-hero { grid-template-columns: minmax(0, 1fr); gap: 24px; padding-bottom: 56px; }
  .school-hero .art { order: -1; width: 128px; justify-self: end; margin-bottom: -76px; }
}
@media (max-width: 430px) {
  .brand { font-size: 1.08rem; font-stretch: 104%; gap: 10px; }
  .top-link { padding: 7px 14px; }
  .btn { padding: 0 18px; }
}
"""


# A home-screen icon saved when Kea Flight School lived at the root opens this page as an app:
# send it straight on to Kea Flight School.
STANDALONE = ('<script>if (matchMedia("(display-mode: standalone)").matches || navigator.standalone) '
              'location.replace("/kea/");</script>\n')


def header(here_home):
    sign_in = '<a class="top-link" href="/kea/">Sign in</a>'
    return (f'<header class="wrap top"><a class="brand" href="/" aria-label="Bravo Zulu Academy home">{art.bz_mark()}'
            f'<span>Bravo Zulu Academy</span></a>{sign_in}</header>')


def footer():
    return (f'<footer class="band"><div class="wrap foot"><div class="foot-row"><p>Bravo Zulu Academy. Made in Aotearoa New Zealand.</p>'
            f'<p><a href="/kea/">Kea Flight School</a></p></div>'
            f'<details class="privacy">{PRIVACY}</details></div></footer>')


def page(title, description, body, path="/"):
    og = f"{SITE_URL}/assets/og.png"
    return f'''<!doctype html>
<html lang="en-NZ">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>{title}</title>
<meta name="description" content="{description}">
<meta name="theme-color" content="#F3F6F8" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#0B1A2E" media="(prefers-color-scheme: dark)">
<meta property="og:type" content="website">
<meta property="og:title" content="{title}">
<meta property="og:description" content="{description}">
<meta property="og:url" content="{SITE_URL}{path}">
<meta property="og:image" content="{og}">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/assets/bz-icon.svg" type="image/svg+xml">
<link rel="icon" href="/assets/bz-32.png" sizes="32x32" type="image/png">
<link rel="apple-touch-icon" href="/assets/bz-180.png">
{FONTS}
<style>{CSS}</style>
{STANDALONE if path == '/' else ''}</head>
<body>
<a class="skip" href="#main">Skip to content</a>
{header(path == "/")}
<main id="main">
{body}
</main>
{footer()}
</body>
</html>
'''


HOME = f'''<section class="wrap hero" aria-labelledby="hero-title">
  <div class="hero-copy">
    <h1 id="hero-title">Adventure schools for young explorers</h1>
    <p class="lede">Short lessons, hands-on activities and check rides that teach kids the real skills behind flying, sailing and exploring Aotearoa. Every lesson they pass earns a badge and a line in their logbook.</p>
    <div class="actions">
      <a class="btn btn-primary" href="/kea/">Start Kea Flight School</a>
      <a class="btn btn-plain" href="#schools">See the schools</a>
    </div>
  </div>
  <figure class="hoist">
    <div class="rope" aria-hidden="true"></div>
    <div class="hoist-window"><div class="hoist-flags">{art.flag("B")}{art.flag("Z")}</div></div>
    <figcaption>Bravo Zulu is the flag signal sailors and pilots fly to say “well done”.</figcaption>
  </figure>
</section>

<section class="wrap schools" id="schools" aria-labelledby="schools-title">
  <h2 id="schools-title">Three schools, one family login</h2>
  <p class="section-lede">Each school flies the signal flag of its first letter. Kea Flight School is open now; Orca and Tuatara are being built.</p>
  <ul class="halyard">
    <li class="school school-kea">
      <div class="school-flag">{art.flag("K")}</div>
      <div class="school-body">
        <div class="school-head"><h3>Kea Flight School</h3><span class="status status-open">Open now</span></div>
        <p>Ground school for young pilots. Three flight plans of nine lessons take them from the parts of a plane to reading weather reports, planning a cross-country flight and talking to the tower. Every lesson has a briefing, a hands-on hangar activity and a check ride.</p>
        <a class="btn btn-primary" href="/kea/">Open Kea Flight School</a>
      </div>
      <div class="school-art">{art.emblem_kea()}</div>
    </li>
    <li class="school school-orca">
      <div class="school-flag">{art.flag("O")}</div>
      <div class="school-body">
        <div class="school-head"><h3>Orca Sailing School</h3><span class="status status-soon">Coming soon</span></div>
        <p>Boats, knots, wind and tides. Young sailors learn how a boat works, how to read the water and how to stay safe on it.</p>
        <a class="btn btn-plain" href="/orca/">See what’s planned</a>
      </div>
      <div class="school-art">{art.emblem_orca()}</div>
    </li>
    <li class="school school-tuatara">
      <div class="school-flag">{art.flag("T")}</div>
      <div class="school-body">
        <div class="school-head"><h3>Tuatara Adventure School</h3><span class="status status-soon">Coming soon</span></div>
        <p>Maps, compass and bush skills. Young explorers learn to plan a trip, read the land and the weather, and look after themselves in the outdoors.</p>
        <a class="btn btn-plain" href="/tuatara/">See what’s planned</a>
      </div>
      <div class="school-art">{art.emblem_tuatara()}</div>
    </li>
  </ul>
</section>

<section class="band" aria-labelledby="grownups-title">
  <div class="wrap grownups">
    <div>
      <h2 id="grownups-title">For grown-ups</h2>
      <p>Create one family login, then add each child as a pilot inside it. Their progress saves to the cloud, so they can pick up where they left off on an iPad at home or a laptop at school.</p>
      <a class="btn btn-primary" href="/kea/?join">Create a family login</a>
    </div>
    <ul class="facts">
      <li>One login for the whole family<span>Brothers and sisters each get their own badges and logbook.</span></li>
      <li>Works on iPad and laptop<span>Add it to the home screen. Lessons keep going when the Wi-Fi drops, and progress saves once it’s back.</span></li>
      <li>No ads, nothing sold<span>You can delete your family’s logbook at any time.</span></li>
    </ul>
  </div>
</section>'''


def school_page(letter, name, emblem, lede, plan):
    items = "".join(f"<li>{x}</li>" for x in plan)
    return f'''<section class="wrap school-hero" aria-labelledby="school-title">
  <div>
    <div class="page-flag"><div class="rope" aria-hidden="true"></div>{art.flag(letter)}</div>
    <h1 id="school-title">{name}</h1>
    <span class="status status-soon">Coming soon</span>
    <p class="lede">{lede}</p>
    <h2 class="plan-title">What’s planned</h2>
    <ol class="plan">{items}</ol>
    <div class="actions">
      <a class="btn btn-primary" href="/kea/">Try Kea Flight School</a>
      <a class="btn btn-plain" href="/#schools">All schools</a>
    </div>
  </div>
  <div class="art">{emblem}</div>
</section>'''


ORCA = school_page("O", "Orca Sailing School", art.emblem_orca(),
    "Orca is Bravo Zulu’s school for young sailors, and it’s being built now. It will work just like Kea Flight School: short lessons, hands-on activities and check rides, with badges and a logbook.",
    ["Parts of a boat", "How a sail uses the wind", "Points of sail", "Knots sailors use", "Buoys and channel markers",
     "Rules of the water", "Tides and currents", "Weather on the water", "Lifejackets and staying safe"])

TUATARA = school_page("T", "Tuatara Adventure School", art.emblem_tuatara(),
    "Tuatara is Bravo Zulu’s school for young explorers, and it’s being built now. It will work just like Kea Flight School: short lessons, hands-on activities and check rides, with badges and a logbook.",
    ["Reading a topo map", "Using a compass", "Weather in the hills", "Packing for a day walk", "Making a trip plan",
     "Tracks, huts and signs", "Rivers and staying safe", "Native bush and birds", "What to do if you get lost"])

NOT_FOUND = '''<section class="wrap school-hero" aria-labelledby="nf-title">
  <div>
    <h1 id="nf-title">There’s nothing at this address</h1>
    <p class="lede">The page may have moved. Head back to the schools, or carry on with Kea Flight School.</p>
    <div class="actions"><a class="btn btn-primary" href="/kea/">Open Kea Flight School</a><a class="btn btn-plain" href="/">Bravo Zulu home</a></div>
  </div>
</section>'''

RETIRE_SW = '''/* Bravo Zulu: Kea Flight School used to live at the site root, with an offline helper here.
   It now lives at /kea/ with its own. This takes the old helper's place, then removes itself;
   /kea/ clears out the old offline copy the next time it opens. */
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", event => event.waitUntil(self.registration.unregister()));
'''

README = f'''# Bravo Zulu Academy

Adventure schools for young explorers, at **{SITE_URL}/**:

| Address | What it is |
| --- | --- |
| `/` | The Bravo Zulu home page |
| `/kea/` | **Kea Flight School**, the app (open now) |
| `/orca/` | Orca Sailing School (coming soon) |
| `/tuatara/` | Tuatara Adventure School (coming soon) |

Served by GitHub Pages from this branch. Progress is saved to Google Firebase (Cloud Firestore)
behind family logins that any grown-up can create; each login can only read, change or delete its
own children's records (`firestore.rules`). One sign-in covers every school, because they all live
on this one address.

The app's own notes are in `kea/README.md`. The build tools are on the `build-tools` branch.
'''


def build():
    if not APP.exists():
        raise SystemExit("build the app first: python3 ../site-src/build_site.py" + (" --fake" if FAKE else ""))
    if OUT.exists():
        for p in OUT.iterdir():
            if p.name != ".git":
                shutil.rmtree(p) if p.is_dir() else p.unlink()
    OUT.mkdir(exist_ok=True)
    # The app, under /kea/
    shutil.copytree(APP, OUT / "kea", ignore=shutil.ignore_patterns("CNAME", ".nojekyll", "firestore.rules"))
    # Pages
    (OUT / "index.html").write_text(page("Bravo Zulu Academy: adventure schools for young explorers",
        "Kea Flight School, Orca Sailing School and Tuatara Adventure School: short lessons, hands-on activities and check rides for kids in Aotearoa New Zealand.", HOME, "/"))
    for slug, name, body, desc in (
        ("orca", "Orca Sailing School", ORCA, "Bravo Zulu's school for young sailors: boats, knots, wind and tides. Coming soon."),
        ("tuatara", "Tuatara Adventure School", TUATARA, "Bravo Zulu's school for young explorers: maps, compass and bush skills. Coming soon."),
    ):
        (OUT / slug).mkdir()
        (OUT / slug / "index.html").write_text(page(f"{name}: coming soon to Bravo Zulu Academy", desc, body, f"/{slug}/"))
    (OUT / "404.html").write_text(page("Page not found: Bravo Zulu Academy", "This page isn't here.", NOT_FOUND, "/404.html"))
    # Assets
    (OUT / "assets").mkdir()
    (OUT / "assets" / "bz-icon.svg").write_text(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><polygon points="0,0 64,0 32,32" fill="#FFC915"/>'
        '<polygon points="64,0 64,64 32,32" fill="#1D4FA0"/><polygon points="64,64 0,64 32,32" fill="#D7262E"/>'
        '<polygon points="0,64 0,0 32,32" fill="#000000"/></svg>\n')
    for name in ("bz-180.png", "bz-32.png", "og.png", "favicon.ico"):
        src = HERE / "assets" / name
        if src.exists():
            shutil.copy(src, OUT / ("favicon.ico" if name == "favicon.ico" else "assets/" + name))
    # Site-wide files
    (OUT / "sw.js").write_text(RETIRE_SW)
    shutil.copy(ROOT / "site-src" / "firestore.rules", OUT / "firestore.rules")
    (OUT / "README.md").write_text(README)
    (OUT / ".nojekyll").write_text("")
    if not FAKE:
        (OUT / "CNAME").write_text(DOMAIN + "\n")
    print("built", OUT, "for", DOMAIN, sorted(p.name for p in OUT.iterdir()))


if __name__ == "__main__":
    build()
