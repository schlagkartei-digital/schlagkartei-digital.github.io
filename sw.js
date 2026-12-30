/* Schlagkartei (eigenständig) – Offline-Start. */
const CACHE = "schlagkartei-v4";
const SHELL = ["./", "app.js", "app.css", "firebase-config.js", "manifest.webmanifest", "icon-192.png", "icon-512.png",
  "kartei.js", "kartei.css", "leaflet.js", "leaflet.css", "bvl/mittel.json", "bvl/details.json", "ocr/etikett.js",
  "hofbuch.js", "hofbuch.css", "hofbuch.json"];
const SDK = ["app", "auth", "firestore"].map(n => `https://www.gstatic.com/firebasejs/10.12.2/firebase-${n}-compat.js`);
self.addEventListener("install", e => e.waitUntil(caches.open(CACHE).then(c => Promise.allSettled([
  ...SHELL.map(u => c.add(u)), ...SDK.map(u => c.add(new Request(u, { mode: "no-cors" })))])).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(ks => Promise.all(
  ks.filter(k => k.startsWith("schlagkartei-") && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
const EXTERN = ["www.gstatic.com", "fonts.googleapis.com", "fonts.gstatic.com"];
self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET") return;
  const merken = res => { if (res.ok || res.type === "opaque") { const k = res.clone(); caches.open(CACHE).then(c => c.put(e.request, k)); } return res; };
  if (EXTERN.includes(url.hostname)) { e.respondWith(caches.match(e.request, { ignoreVary: true }).then(h => h || fetch(e.request).then(merken))); return; }
  if (url.origin !== location.origin) return;
  /* Erst Netz, damit Updates sofort ankommen; im Funkloch nach 3,5 s die gespeicherte Fassung */
  const nav = e.request.mode === "navigate";
  const cache = () => caches.open(CACHE).then(c => c.match(e.request, { ignoreSearch: nav }).then(r => r || (nav ? c.match("./") : undefined)));
  const netz = fetch(e.request, { cache: "no-cache" }).then(merken);
  e.respondWith(new Promise(ok => {
    let fertig = false; const gib = r => { if (r && !fertig) { fertig = true; clearTimeout(t); ok(r); } };
    const t = setTimeout(() => cache().then(gib), 3500);
    netz.then(gib).catch(() => cache().then(r => gib(r || Response.error())));
  }));
});
