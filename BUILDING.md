# Building the Bravo Zulu Academy website

The site on `main` is built from this branch:

| Address | Built by |
| --- | --- |
| `/` home page, `/orca/`, `/tuatara/`, `/404.html` | `platform-src/build_platform.py` |
| `/kea/` Kea Flight School | `site-src/build_site.py`, from the claude.ai artifact |

Kea Flight School itself is written and edited as a claude.ai artifact. This branch holds the
tools that turn that page into the website, and the Bravo Zulu pages around it.

## Layout (work in one folder, e.g. `kea/`)

- `kea.html`: the artifact's page as published (export it from the artifact; not committed).
- `site-src/build_site.py`: builds the app into `site/` (or `site-test/` with `--fake`) from
  `kea.html`. It adds the family sign-in / sign-up screen, the privacy note, the grown-ups
  sign-out and delete, the one-time progress import link (`?import=`), the home-screen manifest
  and icons, and the offline helper (`sw.js`).
- `site-src/cloud/kea-cloud.js`: the cloud logbook. Gives the app the same `claude.use("db")`
  API it has on claude.ai, backed by Firebase Auth (email/password) and Cloud Firestore
  (`families/<uid>/pilots/<id>`). Bundled with esbuild into `cloud.js`. When the site moves to a
  new Firebase project, progress kept on each device carries across at the next sign-in.
  `?join` opens on the sign-up form.
- `site-src/firebase-config.json`: the Firebase web app config (not secret; written into
  `config.js`; not committed).
- `platform-src/`: the Bravo Zulu pages. `art.py` draws the school animals and the
  small Bravo Zulu flag logo, `build_platform.py` writes the pages and puts the app under `/kea/`, and
  `render_assets.py` draws the icons and the link-preview picture into `platform-src/assets/`.
- `test/`: Playwright tests against a stand-in Firebase (`test/fakefb/`): `platform.js` (the
  Bravo Zulu pages and the move of the app to `/kea/`), `site.js`, `signup.js`,
  `signup-import.js`, `migrate.js` (moving Firebase projects), and `real.js`, a smoke test of the
  real bundle. `shots-platform.js` takes design screenshots with the real typefaces.
  `test/angus.json` is a progress export used by the import tests (not committed).

## Steps

```sh
cd site-src/cloud && npm install && cd ../icons && node render.js ../../site/icons
cd .. && python3 build_site.py --fake && python3 build_site.py
mkdir -p ../fonts && (cd ../fonts && npm install @fontsource-variable/archivo @fontsource/atkinson-hyperlegible @fontsource/barlow-condensed)
cd ../platform-src && python3 render_assets.py        # only when the artwork changes
python3 build_platform.py --fake && python3 build_platform.py --domain app.bravozulu.co.nz
cd ../test && node platform.js && node site.js && node signup.js && node signup-import.js && node migrate.js && node real.js
# then replace the contents of the main branch with platform/ and push
```

When the site moves to `bravozulu.co.nz`, build with `--domain bravozulu.co.nz` (the default).
