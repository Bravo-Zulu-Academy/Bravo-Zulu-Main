/* Bravo Zulu: Kea Flight School used to live at the site root, with an offline helper here.
   It now lives at /kea/ with its own. This takes the old helper's place, then removes itself;
   /kea/ clears out the old offline copy the next time it opens. */
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", event => event.waitUntil(self.registration.unregister()));
