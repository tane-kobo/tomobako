/* TOMOBAKO の目録の service worker（scripts/antique_catalog.py が作る。手で直さない）。
   範囲は各言語の catalog の画面だけ。同じサイトの GET だけを扱い、外のホストには触れない。
   画面も CSS・JS・書体・アイコンも「通信を先に（毎回 新しいか確かめる）、つながらないときだけ控え」。
   2027-01-01 実機：「控えを先に」だと、新しい版を置いた直後に 新しい画面＋古い CSS・JS の組み合わせになり、ボタンが効かなくなった。 */
const V = "tbc-2065601699";
const PRE = ["./ja/catalog.html", "./en/catalog.html", "./zh-hant/catalog.html", "./zh-hans/catalog.html", "./catalog.js", "./reed-sync.js", "./wish.js", "./style.css", "./signal.js", "./fonts/fonts.css", "./catalog-icon-192.png"];
self.addEventListener("install", e => { e.waitUntil(caches.open(V).then(c => Promise.all(PRE.map(u => c.add(new Request(new URL(u, self.location).href, { cache: "reload" })).catch(() => null)))).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("tbc-") && k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== "GET" || u.origin !== self.location.origin) return;
  if (r.mode !== "navigate" && !/\.(css|js|woff2|png|webmanifest)$/.test(u.pathname)) return;
  const keep = res => { if (res && res.ok) { const cp = res.clone(); caches.open(V).then(c => c.put(r, cp)); } return res; };
  e.respondWith(fetch(r, r.mode === "navigate" ? undefined : { cache: "no-cache" }).then(keep).catch(() => caches.match(r, { ignoreSearch: true }).then(m => m || Response.error())));
});
