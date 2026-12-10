/* Tuatara Adventure School: keeps the app itself on the device so it opens without the internet.
   The app's own files come from the network first, so updates arrive straight away,
   and from this cache when the device is offline. Fonts are kept too.
   Progress is not handled here: the cloud hut book (Firebase) syncs it by itself. */
const VERSION = "tuatara-app-1";
const FONTS = "tuatara-fonts";
const CORE = ["./", "index.html", "cloud.js", "config.js", "manifest.webmanifest",
  "icons/apple-touch-icon.png", "icons/icon-192.png", "icons/icon-512.png", "icons/favicon-48.png"];

self.addEventListener("install", event => {
  event.waitUntil(caches.open(VERSION).then(cache => cache.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", event => {
  event.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith("tuatara-app-") && k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

function timeout(promise, ms) {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error("timeout")), ms);
    promise.then(r => { clearTimeout(t); resolve(r); }, e => { clearTimeout(t); reject(e); });
  });
}

self.addEventListener("fetch", event => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  if (url.origin === self.location.origin) {
    /* Always ask the server whether a file has changed (GitHub Pages lets browsers keep files for
       10 minutes), so an update shows up on the next open. A page opened from a transfer link
       (?import=...) is not kept. */
    const fresh = req.mode === "navigate" ? fetch(req.url, { cache: "no-cache", credentials: "same-origin" }) : fetch(req, { cache: "no-cache" });
    const net = fresh.then(res => {
      if (res.ok && !(req.mode === "navigate" && url.search)) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); }
      return res;
    });
    net.catch(() => {});
    const fromCache = () => caches.match(req, { ignoreSearch: true })
      .then(hit => hit || (req.mode === "navigate" ? caches.match("./") : undefined))
      .then(hit => hit || Response.error());
    event.respondWith((req.mode === "navigate" ? timeout(net, 5000) : net).catch(fromCache));
    return;
  }

  if (url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com") {
    event.respondWith(caches.open(FONTS).then(cache => cache.match(req).then(hit => {
      const net = fetch(req).then(res => {
        if (res.ok || res.type === "opaque") cache.put(req, res.clone());
        return res;
      });
      if (hit) { net.catch(() => {}); return hit; }
      return net;
    })));
  }
});
