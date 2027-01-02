/* 写真が読み込めないときの代わりの絵（2027-01-01 オーナー「スマホで見ると写真が見れない所があります」）。
   scripts/china_ready.py が写真を使うサイト（旅・TOMOBAKO）の全ページに <script src="…/photo-fallback.js" defer> を入れる。
   - 読めなかった写真（error、または読み終えたのに幅 0）を、サイトの色のやわらかいグラデーションと場所の名前の絵に置き換える。
     壊れた画像の「?」と、空の枠の上の代替テキストは出さない。img はそのまま（大きさ・切り抜きの CSS が効く）、src だけ差し替える。
   - 色はページの実際の背景・文字・アクセントの色から作る（ライト・ダーク・手動の切り替えのどれでも合う）。
   - 対象外：SVG・data: の画像、1px の印、data-nofb の付いた画像。外部の通信・フォントは使わない。 */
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
    var s = img.currentSrc || img.getAttribute("src") || "";
    return !s || /^data:/i.test(s) || /\.svg(\?|#|$)/i.test(s) || img.hasAttribute("data-nofb") ||
      (+img.getAttribute("width") > 0 && +img.getAttribute("width") <= 2);
  }
  function fail(img) {
    if (!img || img.tagName !== "IMG" || (done && done.has(img)) || img.classList.contains("pfb") || skip(img)) return;
    if (done) done.add(img);
    img.classList.add("pfb");
    img.removeAttribute("srcset");
    img.removeAttribute("sizes");
    if (img.parentNode && img.parentNode.tagName === "PICTURE") {
      Array.prototype.forEach.call(img.parentNode.querySelectorAll("source"), function (s) { s.remove(); });
    }
    img.src = art(img);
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
