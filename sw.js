// Offline-Betrieb. Bei jeder Änderung an der App VERSION hochzählen, sonst merken die Handys nichts davon.
const VERSION = 'einkaufsliste-23';
const FIREBASE = 'einkaufsliste-firebase';
const DATEIEN = [
  './', 'index.html', 'manifest.json', 'css/style.css', 'icons/icon-180.png', 'icons/icon-512.png',
  'js/app.js', 'js/bild.js', 'js/config.js', 'js/logik.js', 'js/vorrat.js', 'js/wischen.js', 'js/ziehen.js',
  'js/ansichten/coupon.js', 'js/ansichten/einkauf.js', 'js/ansichten/einstellungen.js', 'js/ansichten/formular.js', 'js/ansichten/inventur.js', 'js/ansichten/liste.js', 'js/ansichten/login.js', 'js/ansichten/teile.js', 'js/ansichten/tresor.js', 'js/ansichten/verlauf.js',
  'js/daten/bilder-lokal.js', 'js/daten/firebase.js', 'js/daten/krypto.js', 'js/daten/speicher.js',
  'js/sprachen/de.js', 'js/sprachen/index.js', 'js/sprachen/sq.js', 'js/sprachen/uebersetzer.js', 'js/sprachen/woerter.js'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(DATEIEN.map(d => new Request(d, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
// Nur eigene alte Stände löschen: Andere Apps unter derselben Adresse teilen sich diesen Speicher.
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(n => Promise.all(n.filter(k => k.startsWith('einkaufsliste-') && k !== VERSION && k !== FIREBASE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const { request: r } = e;
  if (r.method !== 'GET') return;
  if (r.url.startsWith(self.registration.scope)) {
    e.respondWith(caches.open(VERSION).then(c => c.match(r, { ignoreSearch: true })).then(da => da || fetch(r)));
  } else if (r.url.startsWith('https://www.gstatic.com/firebasejs/')) {
    e.respondWith(caches.open(FIREBASE).then(async c => {
      const da = await c.match(r);
      if (da) return da;
      const neu = await fetch(r);
      if (neu.ok) c.put(r, neu.clone());
      return neu;
    }));
  }
});
