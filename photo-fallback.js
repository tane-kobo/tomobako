/* 写真が読み込めないとき（2027-01-01 オーナー「スマホで見ると写真が見れない所があります」「地名ではなくできる限り画像にしてください」）。
   scripts/china_ready.py が写真を使うサイト（旅・TOMOBAKO）の全ページに <script src="…/photo-fallback.js" defer> を入れる。
   読めなかった写真（error、または読み終えたのに幅 0）を、次の順で替える：
   1. サイトの中にある別の本物の写真：同じ地点（見どころ・エリアの写真）→ エリア → 都市 → 都道府県 → 地方（scripts/photo_alt.py が作る
      photo-alt.json と、<img data-pg="a:エリア">。一覧は写真が読めなかったときだけ読む）。同じページで同じ写真はなるべく重ねない。
      出した写真のクレジット（撮影者・使用条件・出典）を、その写真の「i」とページの下の「写真について」に書く。
      同じ地点でない写真は、写真の左上に「写真：姫路・兵庫県（参考）」の一言を重ね、代替テキストも実際の場所（「姫路・兵庫県の写真（参考）」）に
      替える（5言語。photo-alt.json の場所の名前。2027-01-01 独立レビュー）。景色の写真（富士山など）は、トップの大きな写真どうしでしか使わない。
   2. どれも無い・それも読めないときだけ、サイトの色のやわらかいグラデーションと場所の名前の絵（壊れた画像の「?」と代替テキストは出さない）。
   img はそのまま（大きさ・切り抜きの CSS が効く）、src だけ差し替える。色はページの実際の背景・文字・アクセントの色から作る。
   対象外：SVG・data: の画像、1px の印、data-nofb の付いた画像。外部の通信・フォントは使わない。 */
(function () {
  "use strict";
  var done = typeof WeakSet === "function" ? new WeakSet() : null;

  function rgb(s) {
    var m = /rgba?\(\s*([\d.]+)[ ,]+([\d.]+)[ ,]+([\d.]+)/.exec(s || "");
    if (m) return [+m[1], +m[2], +m[3]];
    m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec((s || "").trim());
    if (!m) return null;
    var h = m[1].length === 3 ? m[1].replace(/./g, "$&$&") : m[1];
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  }
  function mix(a, b, t) {
    return "rgb(" + [0, 1, 2].map(function (i) { return Math.round(a[i] * (1 - t) + b[i] * t); }).join(",") + ")";
  }
  function lum(c) { return (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]) / 255; }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; });
  }
  function palette() {
    var root = getComputedStyle(document.documentElement);
    var body = document.body ? getComputedStyle(document.body) : root;
    var bg = rgb(body.backgroundColor);
    if (!bg || /rgba\([^)]*,\s*0\)/.test(body.backgroundColor)) bg = rgb(root.backgroundColor) || [245, 246, 248];
    var dark = lum(bg) < 0.45;
    if (/rgba\([^)]*,\s*0\)/.test(body.backgroundColor) && window.matchMedia) dark = matchMedia("(prefers-color-scheme: dark)").matches;
    var ac = rgb(root.getPropertyValue("--ac")) || [14, 124, 134];
    var base = dark ? [26, 29, 33] : [250, 251, 252];
    return {
      a: mix(base, ac, dark ? 0.30 : 0.16),
      b: mix(base, ac, dark ? 0.55 : 0.34),
      ink: dark ? "rgb(236,238,241)" : mix([22, 24, 28], ac, 0.35),
      line: dark ? "rgba(236,238,241,.38)" : mix([255, 255, 255], ac, 0.55)
    };
  }
  function nameOf(img) {
    var n = (img.getAttribute("data-place") || img.getAttribute("alt") || "").trim();
    if (!n || n.length > 22) {
      var card = img.closest && img.closest("a,article,li,figure,section");
      var h = card && card.querySelector("h1,h2,h3,h4,strong,figcaption,.name,.t");
      var t = h && (h.textContent || "").trim();
      if (t && (!n || t.length < n.length)) n = t;
    }
    n = n.replace(/\s+/g, " ");
    return n.length > 26 ? n.slice(0, 25) + "…" : n;
  }
  function art(img) {
    var r = img.getBoundingClientRect();
    var w = Math.round(r.width) || +img.getAttribute("width") || 800;
    var h = Math.round(r.height) || +img.getAttribute("height") || Math.round(w * 9 / 16);
    if (w < 8 || h < 8) { w = 800; h = 450; }
    var k = 800 / w; w = 800; h = Math.max(120, Math.round(h * k));   // 表示の縦横の比のまま、幅 800 の絵にする（cover でも字が切れない）
    var p = palette(), name = esc(nameOf(img));
    var fs = Math.max(34, Math.min(76, Math.round(Math.min(h * 0.2, 1400 / Math.max(4, name.length)))));
    var cy = Math.round(h / 2 + (name ? fs * 0.55 : 0));
    var ic = Math.round(Math.min(64, h * 0.16)), iy = Math.round(h / 2 - (name ? fs * 0.6 : 0) - ic);
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + " " + h + '">' +
      '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + p.a + '"/><stop offset="1" stop-color="' + p.b + '"/></linearGradient></defs>' +
      '<rect width="100%" height="100%" fill="url(#g)"/>' +
      '<circle cx="' + Math.round(w * 0.86) + '" cy="' + Math.round(h * 0.18) + '" r="' + Math.round(h * 0.5) + '" fill="' + p.line + '" opacity=".18"/>' +
      '<circle cx="' + Math.round(w * 0.08) + '" cy="' + Math.round(h * 0.95) + '" r="' + Math.round(h * 0.4) + '" fill="' + p.line + '" opacity=".14"/>' +
      '<g transform="translate(' + Math.round(w / 2 - ic * 0.75) + "," + iy + ") scale(" + (ic / 48).toFixed(3) + ')" fill="none" stroke="' + p.ink + '" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" opacity=".55">' +
      '<path d="M4 44 L26 18 L40 32 L50 22 L68 44"/><circle cx="56" cy="10" r="6"/></g>' +
      (name ? '<text x="50%" y="' + cy + '" text-anchor="middle" font-family="-apple-system,BlinkMacSystemFont,Hiragino Sans,Noto Sans JP,Noto Sans CJK JP,Segoe UI,sans-serif" font-size="' + fs + '" font-weight="700" fill="' + p.ink + '">' + name + "</text>" : "") +
      "</svg>";
    return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  }
  function skip(img) {
    if (img.classList.contains("pfb-alt")) return false;
    var s = img.currentSrc || img.getAttribute("src") || "";
    return !s || /^data:/i.test(s) || /\.svg(\?|#|$)/i.test(s) || img.hasAttribute("data-nofb") ||
      (+img.getAttribute("width") > 0 && +img.getAttribute("width") <= 2);
  }
  // ---------- 代わりの本物の写真（photo-alt.json） ----------
  var here = (document.currentScript && document.currentScript.src) || "";
  var root = here ? here.replace(/[^\/]*$/, "") : "";
  var alt = null, altWait = null, used = {}, bad = {}, far = {};
  function loadAlt() {
    if (alt || altWait) return altWait || Promise.resolve(alt);
    if (!root || !window.fetch) return Promise.resolve(null);
    altWait = fetch(root + "photo-alt.json").then(function (r) { return r.ok ? r.json() : null; })
      .catch(function () { return null; }).then(function (j) { alt = j || { ph: [], g: {}, up: {} }; return alt; });
    return altWait;
  }
  // 候補の順：その写真と同じグループ（同じ地点）→ エリア → 都市 → 都道府県 → 地方（景色 d はトップの大きな写真どうしだけ）。
  // まだ出していない写真を先にするのは、同じ段の中だけ（地理の順は崩さない）。同じグループ以外は「参考」と明示する（far）
  function candidates(img) {
    var g = img.getAttribute("data-pg"), out = [], seen = {};
    far = {};
    if (!g || !alt) return out;
    var chain = [g].concat(alt.up[g] || []);
    var tried = img._pfbTried || {};
    chain.forEach(function (k, lvl) {
      var lv = [];
      (alt.g[k] || []).forEach(function (i) {
        if (seen[i]) return;
        seen[i] = 1;
        if (tried[i] || bad[i]) return;
        lv.push(i);
        if (lvl > 0 || (alt.own && alt.own[i] && alt.own[i] !== g)) far[i] = 1;
      });
      out = out.concat(lv.filter(function (i) { return !used[i]; }), lv.filter(function (i) { return used[i]; }));
    });
    return out;
  }
  function esc2(s) { return esc(s == null ? "" : s); }
  function creditHTML(r) {
    var lang = (document.documentElement.lang || "ja");
    var lab = alt.lab || {}, k = /^zh/i.test(lang) ? (/hant|tw|hk/i.test(lang) ? "zh-Hant" : "zh-Hans") : (lab[lang] ? lang : (/^ja/.test(lang) ? "ja" : "en"));
    var parts = [];
    if (r.a) parts.push(esc2(r.a));
    if (r.l) parts.push(r.lu ? '<a href="' + esc2(r.lu) + '" target="_blank" rel="noopener license">' + esc2(r.l) + "</a>" : esc2(r.l));
    if (r.s) parts.push('<a href="' + esc2(r.s) + '" target="_blank" rel="noopener">' + esc2(lab[k] || "Source") + "</a>");
    return parts.join(" · ");
  }
  function credit(img, r) {
    var h = creditHTML(r);
    var box = img.closest && img.closest("figure,article,li,a,.hero");
    var w = box && box.querySelector(".ph-cr-w,.ph-cr-x");
    if (!w && img.parentElement) w = img.parentElement.querySelector(".ph-cr-w,.ph-cr-x");
    if (w) {
      try { w.setAttribute("data-cr", JSON.stringify(r)); } catch (e) { /* なにもしない */ }
      var tx = w.querySelector(".ph-cr-t");
      if (tx) tx.innerHTML = h;
    }
    var ol = document.querySelector(".ph-credits ol");
    if (ol && ol.innerHTML.indexOf(h) < 0) { var li = document.createElement("li"); li.innerHTML = h; ol.appendChild(li); }
  }
  function tryAlt(img) {
    var c = candidates(img);
    if (!c.length) return false;
    var i = c[0], p = alt.ph[i];
    img._pfbTried = img._pfbTried || {};
    img._pfbTried[i] = 1;
    used[i] = (used[i] || 0) + 1;
    img._pfbAlt = i;
    var wide = (img.getBoundingClientRect().width || 0) * (window.devicePixelRatio || 1) > 560;
    img.classList.add("pfb-alt");
    img.src = root + (wide && p[1] ? p[1] : p[0]);
    credit(img, p[2] || {});
    if (img._pfbAlt0 == null) img._pfbAlt0 = img.getAttribute("alt") || "";
    if (far[i]) {   // 別の地点の写真：実際の場所を「参考」として一言と代替テキストに
      var k = langKey(), pl = (p[3] || {})[k] || (p[3] || {}).en || "";
      caption(img, pl ? (alt.cap || {})[k].replace("{p}", pl) : "");
      if (pl) img.setAttribute("alt", (alt.alt || {})[k].replace("{p}", pl));
    } else {
      caption(img, "");
      img.setAttribute("alt", img._pfbAlt0);
    }
    return true;
  }
  function langKey() {
    var lang = document.documentElement.lang || "ja";
    return /^zh/i.test(lang) ? (/hant|tw|hk/i.test(lang) ? "zh-Hant" : "zh-Hans") : (/^ja/i.test(lang) ? "ja" : /^ko/i.test(lang) ? "ko" : "en");
  }
  // 別の場所の写真だと分かるように、写真の左上に小さく「写真：姫路（兵庫県）」（暗い下地。押せない・カードの文字にかからない）
  function caption(img, text) {
    var par = img.parentElement;
    if (!par) return;
    var cap = img._pfbCap;
    if (!text) { if (cap) { cap.remove(); img._pfbCap = null; } return; }
    if (getComputedStyle(par).position === "static") par.style.position = "relative";
    if (!cap) { cap = document.createElement("span"); cap.className = "pfb-cap"; par.appendChild(cap); img._pfbCap = cap; }
    cap.textContent = text;
    cap.style.left = (img.offsetLeft + 6) + "px";
    cap.style.top = (img.offsetTop + 6) + "px";
    cap.style.maxWidth = Math.max(60, img.offsetWidth - 12) + "px";
  }
  function placeholder(img) {
    caption(img, "");
    if (img._pfbAlt0 != null) img.setAttribute("alt", img._pfbAlt0);   // 名前の絵は元の場所の名前で
    img.classList.remove("pfb-alt");
    img.classList.add("pfb");
    img.src = art(img);
  }
  function fail(img) {
    if (!img || img.tagName !== "IMG" || img.classList.contains("pfb") || skip(img)) return;
    if (img._pfbAlt != null) { bad[img._pfbAlt] = 1; img._pfbAlt = null; }   // 代わりの写真も読めなかった
    else if (done && done.has(img)) return;
    if (done) done.add(img);
    img.removeAttribute("srcset");
    img.removeAttribute("sizes");
    if (img.parentNode && img.parentNode.tagName === "PICTURE") {
      Array.prototype.forEach.call(img.parentNode.querySelectorAll("source"), function (s) { s.remove(); });
    }
    if (!img.getAttribute("data-pg")) { placeholder(img); return; }
    img.style.visibility = "hidden";   // 一覧を読むあいだ、壊れた画像を見せない（ふつうは一瞬）
    loadAlt().then(function () {
      img.style.visibility = "";
      if (!tryAlt(img)) placeholder(img);
    });
  }
  function check(img) {
    if (img.complete && img.naturalWidth === 0 && (img.currentSrc || img.getAttribute("src"))) fail(img);
  }
  document.addEventListener("error", function (e) { if (e.target && e.target.tagName === "IMG") fail(e.target); }, true);
  document.addEventListener("load", function (e) { if (e.target && e.target.tagName === "IMG" && e.target.naturalWidth === 0) fail(e.target); }, true);
  function scan() { Array.prototype.forEach.call(document.images, check); }
  scan();
  if (document.readyState !== "complete") addEventListener("load", scan);
  window.JJ_photoFallback = fail;   // 後から作る画面（写真の拡大など）から呼べるように
})();
