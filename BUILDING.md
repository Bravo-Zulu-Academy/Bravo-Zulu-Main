# Building the Kea Flight School website

The app itself is written and edited as a claude.ai artifact (Kea Flight School). This branch
holds the tools that turn that page into the website on `main`, served by GitHub Pages.

## Layout (work in one folder, e.g. `kea/`)

- `kea.html` — the artifact's page as published (export it from the artifact; not committed).
- `site-src/build_site.py` — builds `site/` (or `site-test/` with `--fake`) from `kea.html`:
  adds the family sign-in / sign-up screen, the privacy note, the grown-ups sign-out and delete,
  the one-time progress import link (`?import=`), the home-screen manifest and icons, and the
  offline cache (`sw.js`).
- `site-src/cloud/kea-cloud.js` — the cloud logbook: gives the app the same `claude.use("db")`
  API it has on claude.ai, backed by Firebase Auth (email/password) and Cloud Firestore
  (`families/<uid>/pilots/<id>`). Bundled with esbuild into `cloud.js`.
- `site-src/firebase-config.json` — the Firebase web app config (not secret; written into `config.js`).
- `test/` — Playwright tests against a stand-in Firebase (`test/fakefb/`), plus `real.js`, a smoke
  test of the real bundle. `test/angus.json` is a progress export used by the import tests (not committed).

## Steps

```sh
cd site-src/cloud && npm install && cd ../icons && node render.js ../../site/icons
cd .. && python3 build_site.py --fake && python3 build_site.py
cd ../test && node site.js && node signup.js && node real.js
# then copy site/* to the main branch and push
```
