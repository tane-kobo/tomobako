const OUT_OWN = "jimotojapan.jp reed-field.com tane-kobo.github.io tomobako.jp";
// 外への案内の件数（4サイト共通。scripts/outbound.py が各サイトの out.js にして、全ページに <script src="…out.js" data-site data-ctx defer> を入れる。
// 手で直すのは data/design/outbound.js）。docs/DEVELOPMENT.md「外への案内の件数」
// 外のサイトへのリンクが押されたら、GoatCounter のイベント /<サイト>/out/<行き先>/<ページの種類> を1回だけ送る。
//   行き先：決めた名前（mercari・yahoo-auction・google-maps など）か、ドメインの登録単位（jma.go.jp など）だけ。URL・検索の言葉・? 以降は送らない
//   ページの種類：ページの種類（item・area・tickets など）＋ 段（-step2）か節（-stay）。個人の情報・入力した文字は送らない
// クッキーは増やさない。「追跡しないで」（Do Not Track・GPC）の設定の人は数えない。同じ行き先・同じ種類は1回の表示につき1回だけ。
// 古い形の印（data-goatcounter-click="/<サイト>/out/<名前>"）は細かい内訳としてそのまま残る（数え方の違いは DEVELOPMENT.md）。
(() => {
  const me = document.currentScript, SITE = me && me.dataset.site, CTX = (me && me.dataset.ctx) || "page";
  if (!SITE) return;
  const on = (h, d) => h === d || h.endsWith("." + d);
  const G = h => /(^|\.)google\.[a-z.]+$/.test(h);
  const NAMES = [   // [当てはまるか (ホスト名, パス), 行き先の名前]。上から順に当てる
    [h => on(h, "auctions.yahoo.co.jp"), "yahoo-auction"], [h => on(h, "paypayfleamarket.yahoo.co.jp"), "paypay-flea"],
    [h => on(h, "shopping.yahoo.co.jp"), "yahoo-shopping"], [h => on(h, "yahoo.co.jp"), "yahoo-japan"],
    [h => on(h, "mercari.com") || on(h, "mercari.jp"), "mercari"], [h => on(h, "fril.jp") || on(h, "rakuma.rakuten.co.jp"), "rakuma"],
    [h => /(^|\.)ebay\.[a-z.]+$/.test(h), "ebay"], [h => on(h, "travel.rakuten.co.jp"), "rakuten-travel"], [h => on(h, "rakuten.co.jp"), "rakuten"],
    [h => /(^|\.)amazon\.[a-z.]+$/.test(h), "amazon"], [h => on(h, "buyee.jp"), "buyee"], [h => on(h, "zenmarket.jp"), "zenmarket"],
    [h => on(h, "fromjapan.co.jp") || on(h, "fromjapan.freshdesk.com"), "fromjapan"], [h => on(h, "neokyo.com"), "neokyo"], [h => on(h, "remambo.jp"), "remambo"],
    [h => on(h, "etsy.com"), "etsy"], [h => on(h, "catawiki.com"), "catawiki"], [h => on(h, "liveauctioneers.com"), "liveauctioneers"], [h => on(h, "invaluable.com"), "invaluable"],
    [h => on(h, "goofish.com") || h === "2.taobao.com", "xianyu"], [h => on(h, "taobao.com") || on(h, "tmall.com"), "taobao"],
    [h => on(h, "aucfan.com"), "aucfan"], [h => on(h, "tabelog.com"), "tabelog"], [h => on(h, "tablecheck.com"), "tablecheck"],
    [h => on(h, "hotpepper.jp"), "hotpepper"], [h => on(h, "gnavi.co.jp"), "gurunavi"], [h => on(h, "retty.me"), "retty"],
    [h => on(h, "smart-ex.jp"), "smart-ex"], [h => on(h, "eki-net.com"), "eki-net"], [h => on(h, "e5489.jr-odekake.net"), "e5489"],
    [h => on(h, "jr-odekake.net") || on(h, "westjr.co.jp"), "jr-west"], [h => on(h, "jreast.co.jp"), "jreast"],
    [h => on(h, "jrkyushu.co.jp"), "jr-kyushu"], [h => on(h, "jr-central.co.jp") || on(h, "jr-central.jp"), "jr-central"],
    [h => on(h, "booking.com"), "booking"], [h => on(h, "agoda.com"), "agoda"], [h => on(h, "trip.com") || on(h, "ctrip.com"), "trip-com"],
    [h => on(h, "klook.com"), "klook"], [h => on(h, "kkday.com"), "kkday"], [h => on(h, "jalan.net"), "jalan"], [h => on(h, "veltra.com"), "veltra"],
    [h => on(h, "ecbo.io"), "ecbo-cloak"], [h => on(h, "bounce.com"), "bounce"],
    [h => on(h, "kuronekoyamato.co.jp") || on(h, "global-yamato.com"), "yamato"],
    [h => on(h, "map.naver.com") || on(h, "search.naver.com") || on(h, "m.search.naver.com") || on(h, "m.map.naver.com"), "naver"], [h => on(h, "papago.naver.com"), "papago"],
    [h => on(h, "map.kakao.com"), "kakaomap"], [h => on(h, "amap.com"), "amap"], [h => on(h, "map.baidu.com") || on(h, "api.map.baidu.com"), "baidu-map"],
    [h => h === "maps.apple.com" || h === "maps.apple", "apple-maps"], [h => on(h, "dianping.com"), "dianping"], [h => on(h, "xiaohongshu.com"), "xiaohongshu"],
    [h => on(h, "paypay.ne.jp"), "paypay"], [h => on(h, "tripadvisor.com") || /(^|\.)tripadvisor\./.test(h), "tripadvisor"],
    [h => on(h, "youtube.com") || h === "youtu.be", "youtube"], [h => on(h, "wikipedia.org"), "wikipedia"], [h => on(h, "wikimedia.org"), "wikimedia"],
    [(h, p) => h === "maps.app.goo.gl" || (h === "goo.gl" && p.startsWith("/maps")) || /^maps\.google\./.test(h) || (G(h) && p.startsWith("/maps")), "google-maps"],
    [(h, p) => h === "lens.google.com" || (G(h) && p.startsWith("/searchbyimage")), "lens"],
    [h => /^translate\.google\./.test(h), "google-translate"], [h => G(h), "google"],
  ];
  const SLD = /^(co|or|ne|go|ac|ad|ed|gr|lg|com|net|org|gov|edu)$/;
  const clean = (s, n) => String(s || "").toLowerCase().replace(/[^a-z0-9._-]/g, "").slice(0, n || 40);
  const dnt = () => navigator.doNotTrack === "1" || window.doNotTrack === "1" || navigator.msDoNotTrack === "1" || navigator.globalPrivacyControl === true;
  // 広告の中継のリンク（行き先が ?url= などに入っているもの）は、本当の行き先で数える
  const unwrap = u => { for (const k of ["url", "murl", "pc", "vc_url", "a8ejpredirect", "dest"]) { const v = u.searchParams.get(k);
    if (v && /^https?:\/\//i.test(v)) try { return new URL(v); } catch (_) { /* そのまま */ } } return u; };
  const dest = u0 => { const u = unwrap(u0), h = u.hostname.toLowerCase().replace(/^www\./, "");
    for (const [t, k] of NAMES) if (t(h, u.pathname)) return k;
    const L = h.split("."), n = h.endsWith(".lg.jp") ? 4 : L.length > 2 && SLD.test(L[L.length - 2]) ? 3 : 2;
    return clean(L.slice(-n).join("."), 60); };
  // 4サイトどうし（と GitHub Pages の写し）のリンクは外として数えない。OUT_OWN は out.js の頭で scripts/outbound.py が決める
  const own = h => (typeof OUT_OWN === "string" ? OUT_OWN : "").split(" ").some(d => d && on(h, d));
  const sent = new Set();
  const hit = e => {
    if (e.type === "auxclick" && e.button !== 1) return;
    const a = e.target && e.target.closest && e.target.closest("a[href]"); if (!a) return;
    let u; try { u = new URL(a.getAttribute("href"), location.href); } catch (_) { return; }
    const h = u.hostname.toLowerCase().replace(/^www\./, "");
    if (!/^https?:$/.test(u.protocol) || u.host === location.host || own(h)) return;
    if (dnt() || !(window.goatcounter && window.goatcounter.count)) return;
    const box = a.closest("[data-out-ctx]"), st = a.closest("[data-step]"), sec = a.closest("section[id]");
    const base = box ? box.dataset.outCtx : CTX;
    const ctx = clean(st ? base + "-step" + st.dataset.step : sec && !box ? base + "-" + sec.id : base) || "page";
    const path = `/${SITE}/out/${dest(u)}/${ctx}`;
    if (sent.has(path)) return;
    sent.add(path);
    window.goatcounter.count({ path, event: true });
  };
  document.addEventListener("click", hit, true);
  document.addEventListener("auxclick", hit, true);
})();
