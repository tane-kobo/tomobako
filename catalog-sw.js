/* TOMOBAKO の目録の service worker（scripts/antique_catalog.py が作る。手で直さない）。
   範囲は各言語の catalog の画面だけ。同じサイトの GET だけを扱い、外のホストには触れない。
   画面は「通信を先に、だめなら控え」、CSS・JS・書体・アイコンは「控えを先に」（版が変われば控えを入れ替える）。 */
const V = "tbc-2b1ec34314";
const PRE = ["./ja/catalog.html", "./en/catalog.html", "./zh-hant/catalog.html", "./zh-hans/catalog.html", "./catalog.js", "./reed-sync.js", "./wish.js", "./style.css", "./signal.js", "./fonts/fonts.css", "./catalog-icon-192.png"];
self.addEventListener("install", e => { e.waitUntil(caches.open(V).then(c => Promise.all(PRE.map(u => c.add(new URL(u, self.location).href).catch(() => null)))).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("tbc-") && k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== "GET" || u.origin !== self.location.origin) return;
  const keep = res => { if (res && res.ok) { const cp = res.clone(); caches.open(V).then(c => c.put(r, cp)); } return res; };
  if (r.mode === "navigate") {
    e.respondWith(fetch(r).then(keep).catch(() => caches.match(r, { ignoreSearch: true })));
    return;
  }
  if (/\.(css|js|woff2|png|webmanifest)$/.test(u.pathname)) {
    e.respondWith(caches.match(r, { ignoreSearch: true }).then(m => m || fetch(r).then(keep)));
  }
});
