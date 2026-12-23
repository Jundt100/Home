// Service Worker der Home-App: macht die App installierbar und offline startbar.
// Bei jeder Änderung an index.html o. Ä. VERSION erhöhen, damit Geräte die neue Fassung laden.
const VERSION = "home-v4";
// Firebase-Bibliotheken: eigener Cache ohne VERSION, damit ein Update der App sie nicht löscht.
// Der Name darf nicht mit "home-" beginnen (siehe activate).
const FBCACHE = "homefb-10.14.1";
const SHELL = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./icon-192.png",
  "./icon-512.png",
  "./icon-maskable-512.png",
  "./apple-touch-icon.png"
];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith("home-") && k !== VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  // Firebase-Bibliotheken (feste Versionsnummer in der URL): einmal laden, dann aus dem Cache
  if (url.hostname === "www.gstatic.com" && url.pathname.startsWith("/firebasejs/")) {
    e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(FBCACHE).then(c => c.put(req, copy)); }
      return res;
    })));
    return;
  }
  // Alles andere fremde (Firestore, Anmeldung) geht direkt ans Netz
  if (url.origin !== self.location.origin) return;

  // Seite selbst: zuerst Netz (immer aktuell), offline aus dem Cache
  if (req.mode === "navigate") {
    e.respondWith(
      fetch(req)
        .then(res => { if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put("./index.html", copy)); } return res; })
        .catch(() => caches.match("./index.html"))
    );
    return;
  }

  // Eigene Dateien: Cache, im Hintergrund aktualisieren
  e.respondWith(
    caches.match(req).then(hit => {
      const net = fetch(req).then(res => {
        if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); }
        return res;
      }).catch(() => hit);
      return hit || net;
    })
  );
});
