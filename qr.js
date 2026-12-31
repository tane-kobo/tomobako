/* QR コードを端末の中だけで作る（外へ送らない）。共有の「QR コード」ボタンが押されたときだけ読み込む（share.js）。
   バイトモード（UTF-8）・誤り訂正 M・型番 1〜10（URL は 213 バイトまで）。scripts/presence.py が各サイトへ写す。
   使い方：QR.svg("https://...") → SVG の文字列 */
(function () {
  "use strict";
  // 型番ごと（誤り訂正 M）：[1ブロックの誤り訂正の数, [ブロック数, データの数], ...]
  var BLOCKS = [null, [10, [1, 16]], [16, [1, 28]], [26, [1, 44]], [18, [2, 32]], [24, [2, 43]], [16, [4, 27]], [18, [4, 31]],
    [22, [2, 38], [2, 39]], [22, [3, 36], [2, 37]], [26, [4, 43], [1, 44]]];
  var ALIGN = [null, [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];
  // GF(256) の表
  var EXP = new Array(512), LOG = new Array(256), i, x = 1;
  for (i = 0; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x & 256) x ^= 0x11d; }
  for (i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
  function mul(a, b) { return a && b ? EXP[LOG[a] + LOG[b]] : 0; }
  function genPoly(n) {
    var g = [1], j, k;
    for (j = 0; j < n; j++) {
      var ng = new Array(g.length + 1).fill(0);
      for (k = 0; k < g.length; k++) { ng[k] ^= g[k]; ng[k + 1] ^= mul(g[k], EXP[j]); }
      g = ng;
    }
    return g;
  }
  function ecc(data, n) {
    var g = genPoly(n), r = data.concat(new Array(n).fill(0)), j, k;
    for (j = 0; j < data.length; j++) {
      var c = r[j];
      if (c) for (k = 0; k < g.length; k++) r[j + k] ^= mul(g[k], c);
    }
    return r.slice(data.length);
  }
  function utf8(s) {
    var out = [], j, c;
    s = unescape(encodeURIComponent(s));
    for (j = 0; j < s.length; j++) { c = s.charCodeAt(j); out.push(c & 255); }
    return out;
  }
  function capacity(v) { var b = BLOCKS[v], n = 0, j; for (j = 1; j < b.length; j++) n += b[j][0] * b[j][1]; return n; }
  function codewords(bytes, v) {
    var bits = [], j, k, cap = capacity(v) * 8;
    function put(val, len) { for (k = len - 1; k >= 0; k--) bits.push((val >>> k) & 1); }
    put(4, 4); put(bytes.length, v < 10 ? 8 : 16);
    for (j = 0; j < bytes.length; j++) put(bytes[j], 8);
    put(0, Math.min(4, cap - bits.length));
    while (bits.length % 8) bits.push(0);
    var data = [];
    for (j = 0; j < bits.length; j += 8) { var b = 0; for (k = 0; k < 8; k++) b = (b << 1) | bits[j + k]; data.push(b); }
    for (j = 0; data.length < cap / 8; j++) data.push(j % 2 ? 0x11 : 0xec);
    // ブロックに分けて誤り訂正を付け、交互に並べる
    var spec = BLOCKS[v], blocks = [], eccs = [], pos = 0;
    for (j = 1; j < spec.length; j++) for (k = 0; k < spec[j][0]; k++) {
      var blk = data.slice(pos, pos + spec[j][1]); pos += spec[j][1];
      blocks.push(blk); eccs.push(ecc(blk, spec[0]));
    }
    var out = [], maxd = 0;
    blocks.forEach(function (b) { maxd = Math.max(maxd, b.length); });
    for (j = 0; j < maxd; j++) blocks.forEach(function (b) { if (j < b.length) out.push(b[j]); });
    for (j = 0; j < spec[0]; j++) eccs.forEach(function (e) { out.push(e[j]); });
    return out;
  }
  function bch(val, poly, bitsLen) {
    var d = val << bitsLen, plen = poly.toString(2).length;
    while (d.toString(2).length >= plen) d ^= poly << (d.toString(2).length - plen);
    return (val << bitsLen) | d;
  }
  function make(text, forceMask) {
    var bytes = utf8(text), v;
    for (v = 1; v <= 10; v++) if (capacity(v) - (v < 10 ? 2 : 3) >= bytes.length) break;
    if (v > 10) return null;
    var n = 17 + 4 * v, m = [], fn = [], r, c, j;
    for (r = 0; r < n; r++) { m.push(new Array(n).fill(0)); fn.push(new Array(n).fill(false)); }
    function set(r0, c0, val) { if (r0 >= 0 && r0 < n && c0 >= 0 && c0 < n) { m[r0][c0] = val ? 1 : 0; fn[r0][c0] = true; } }
    function finder(r0, c0) {
      for (var dr = -1; dr <= 7; dr++) for (var dc = -1; dc <= 7; dc++) {
        var on = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6 && (dr === 0 || dr === 6 || dc === 0 || dc === 6 || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4));
        set(r0 + dr, c0 + dc, on);
      }
    }
    finder(0, 0); finder(0, n - 7); finder(n - 7, 0);
    for (j = 8; j < n - 8; j++) { set(6, j, j % 2 === 0); set(j, 6, j % 2 === 0); }
    var al = ALIGN[v];
    al.forEach(function (ar) { al.forEach(function (ac) {
      if ((ar < 9 && ac < 9) || (ar < 9 && ac > n - 10) || (ar > n - 10 && ac < 9)) return;   // 位置の印と重なる3か所だけ置かない
      for (var dr = -2; dr <= 2; dr++) for (var dc = -2; dc <= 2; dc++) set(ar + dr, ac + dc, Math.max(Math.abs(dr), Math.abs(dc)) !== 1);
    }); });
    // 形式と型番の情報の場所を先に取っておく
    for (j = 0; j < 9; j++) if (j !== 6) { set(8, j, 0); set(j, 8, 0); }
    for (j = 0; j < 8; j++) { set(8, n - 1 - j, 0); set(n - 1 - j, 8, 0); }
    set(n - 8, 8, 1);   // いつも黒の点
    if (v >= 7) for (j = 0; j < 18; j++) { set(Math.floor(j / 3), n - 11 + j % 3, 0); set(n - 11 + j % 3, Math.floor(j / 3), 0); }
    // データを置く
    var cw = codewords(bytes, v), bitIdx = 0, total = cw.length * 8, up = true;
    for (c = n - 1; c > 0; c -= 2) {
      if (c === 6) c--;
      for (var t = 0; t < n; t++) {
        r = up ? n - 1 - t : t;
        for (var k = 0; k < 2; k++) {
          var cc = c - k;
          if (fn[r][cc]) continue;
          var bit = bitIdx < total ? (cw[bitIdx >> 3] >> (7 - (bitIdx & 7))) & 1 : 0;
          m[r][cc] = bit; bitIdx++;
        }
      }
      up = !up;
    }
    var MASKS = [function (a, b) { return (a + b) % 2 === 0; }, function (a) { return a % 2 === 0; }, function (a, b) { return b % 3 === 0; },
      function (a, b) { return (a + b) % 3 === 0; }, function (a, b) { return (Math.floor(a / 2) + Math.floor(b / 3)) % 2 === 0; },
      function (a, b) { return (a * b) % 2 + (a * b) % 3 === 0; }, function (a, b) { return ((a * b) % 2 + (a * b) % 3) % 2 === 0; },
      function (a, b) { return ((a + b) % 2 + (a * b) % 3) % 2 === 0; }];
    function withMask(mi) {
      var q = m.map(function (row) { return row.slice(); }), a, b;
      for (a = 0; a < n; a++) for (b = 0; b < n; b++) if (!fn[a][b] && MASKS[mi](a, b)) q[a][b] ^= 1;
      var f = bch((0 << 3) | mi, 0x537, 10) ^ 0x5412;   // 誤り訂正 M = 00。f の j 番目のビット（下から）を2か所に置く
      for (j = 0; j < 15; j++) {
        var bit = (f >> j) & 1;
        if (j < 6) q[j][8] = bit; else if (j === 6) q[7][8] = bit; else if (j === 7) q[8][8] = bit; else if (j === 8) q[8][7] = bit; else q[8][14 - j] = bit;
        if (j < 8) q[8][n - 1 - j] = bit; else q[n - 15 + j][8] = bit;
      }
      q[n - 8][8] = 1;
      if (v >= 7) {
        var vi = bch(v, 0x1f25, 12);
        for (j = 0; j < 18; j++) {
          var bv = (vi >> j) & 1, rr = Math.floor(j / 3), c2 = n - 11 + j % 3;
          q[rr][c2] = bv; q[c2][rr] = bv;
        }
      }
      return q;
    }
    function penalty(q) {
      var p = 0, a, b, run, dark = 0;
      for (a = 0; a < n; a++) {
        run = 1;
        for (b = 1; b < n; b++) { if (q[a][b] === q[a][b - 1]) { run++; if (b === n - 1 && run >= 5) p += run - 2; } else { if (run >= 5) p += run - 2; run = 1; } }
        run = 1;
        for (b = 1; b < n; b++) { if (q[b][a] === q[b - 1][a]) { run++; if (b === n - 1 && run >= 5) p += run - 2; } else { if (run >= 5) p += run - 2; run = 1; } }
      }
      for (a = 0; a < n - 1; a++) for (b = 0; b < n - 1; b++) { var s = q[a][b] + q[a + 1][b] + q[a][b + 1] + q[a + 1][b + 1]; if (s === 0 || s === 4) p += 3; }
      var pat1 = [1, 0, 1, 1, 1, 0, 1, 0, 0, 0, 0], pat2 = [0, 0, 0, 0, 1, 0, 1, 1, 1, 0, 1];
      function hit(get) { for (var z = 0; z < 11; z++) if (get(z) !== pat1[z]) break; if (z === 11) return 1; for (z = 0; z < 11; z++) if (get(z) !== pat2[z]) break; return z === 11 ? 1 : 0; }
      for (a = 0; a < n; a++) for (b = 0; b <= n - 11; b++) {
        p += 40 * hit(function (z) { return q[a][b + z]; });
        p += 40 * hit(function (z) { return q[b + z][a]; });
      }
      for (a = 0; a < n; a++) for (b = 0; b < n; b++) dark += q[a][b];
      p += Math.floor(Math.abs(dark * 20 - n * n * 10) / (n * n)) * 10;
      return p;
    }
    var best = null, bestP = Infinity;
    if (forceMask !== undefined) return withMask(forceMask);
    for (var mi = 0; mi < 8; mi++) { var q = withMask(mi), pp = penalty(q); if (pp < bestP) { bestP = pp; best = q; } }
    return best;
  }
  function svg(text, px) {
    var q = make(text);
    if (!q) return "";
    var n = q.length, b = 4, size = n + b * 2, d = "", r, c;
    for (r = 0; r < n; r++) for (c = 0; c < n; c++) if (q[r][c]) d += "M" + (c + b) + " " + (r + b) + "h1v1h-1z";
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + size + " " + size + '" width="' + (px || 220) + '" height="' + (px || 220) +
      '" shape-rendering="crispEdges" role="img"><rect width="100%" height="100%" fill="#fff"/><path d="' + d + '" fill="#000"/></svg>';
  }
  var api = { svg: svg, matrix: make };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else window.QR = api;
})();
