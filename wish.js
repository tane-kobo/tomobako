// scripts/antique_catalog.py が data/design/antique-wish.js から写す（手で直さない）
/* TOMOBAKO 形見分けの希望のリンク（scripts/antique_catalog.py が <言語>/wish.html を作る）。
   Jimoto の候補リスト（cand.html）と同じ方式：中身はリンクの # の後ろだけ（サーバーに送らない）。
   形：wish.html#w1.<base64url(JSON)>　JSON = {i: [[鍵, 名前, 目安の文字（持ち主が出すと決めた品だけ）]], w: {頭文字: {鍵: 3|2|1}}, a?: {鍵: [◎,○,△の数]}（頭文字を見せない設定のとき）,
     c?: {頭文字: {鍵: ひとこと（30字まで。例「娘に渡したい」。印を付けた品だけ）}}（2027-01-01。頭文字を見せない設定のリンクには入れない）}
   家族は頭文字（1〜2字）を入れて ◎○△ を付け、返事のリンクを作って送り返す。持ち主の端末で開くと、目録（tb_catalog_v1）にまとめられる。
   数えるのは匿名の件数だけ：wish_open（ok/bad）・wish_send（family）・wish_merge（page）。 */
(() => {
  "use strict";
  const $ = i => document.getElementById(i);
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const fill = (s, o) => String(s).replace(/\{(\w+)\}/g, (_, k) => o[k] != null ? o[k] : "");
  const sig = (k, v) => { try { if (typeof signal === "function") signal(k, v); } catch (e) { /* 数えられなくても動く */ } };
  const MK = { 3: "◎", 2: "○", 1: "△" };
  const W = window.TBWish = window.TBWish || {};
  // 文字 ⇄ リンク（UTF-8 → base64url）。catalog.js も同じ関数を使う
  W.enc = o => { const b = new TextEncoder().encode(JSON.stringify(o)); let s = ""; b.forEach(c => { s += String.fromCharCode(c); }); return "w1." + btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); };
  W.NOTE_MAX = 30;
  W.note = t => Array.from(String(t == null ? "" : t).replace(/[\u0000-\u001f\u007f\u2028\u2029]/g, " ").replace(/\s+/g, " ").trim()).slice(0, W.NOTE_MAX).join("");
  W.dec = h => {
    const m = /(?:^|[#&])(w1\.[A-Za-z0-9_-]+)/.exec(h || ""); if (!m) return null;
    try {
      const s = atob(m[1].slice(3).replace(/-/g, "+").replace(/_/g, "/")), u = new Uint8Array(s.length);
      for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
      const o = JSON.parse(new TextDecoder().decode(u));
      if (!o || !Array.isArray(o.i)) return null;
      o.i = o.i.filter(r => Array.isArray(r) && typeof r[0] === "string" && r[0]).map(r => [r[0].slice(0, 40), String(r[1] || "").slice(0, 200), String(r[2] || "").slice(0, 120)]).slice(0, 500);
      const w = {};
      Object.entries(o.w && typeof o.w === "object" ? o.w : {}).slice(0, 30).forEach(([k, v]) => {
        const who = String(k).slice(0, 3).trim(); if (!who || !v || typeof v !== "object") return;
        w[who] = {}; Object.entries(v).forEach(([kk, n]) => { n = +n; if (n >= 1 && n <= 3) w[who][String(kk).slice(0, 40)] = n; });
      });
      o.w = w;
      o.a = o.a && typeof o.a === "object" ? o.a : null;
      // ひとこと：c が無い古いリンクは null（まとめるときに、持ち主の手元のひとことを消さない）
      if (o.c && typeof o.c === "object") {
        const c = {};
        Object.entries(o.c).slice(0, 30).forEach(([k, v]) => {
          const who = String(k).slice(0, 3).trim(); if (!who || !v || typeof v !== "object") return;
          Object.entries(v).forEach(([kk, t]) => { t = W.note(t); if (t && w[who] && w[who][String(kk).slice(0, 40)]) (c[who] = c[who] || {})[String(kk).slice(0, 40)] = t; });
        });
        o.c = c;
      } else o.c = null;
      return o;
    } catch (e) { return null; }
  };
  const D = document.getElementById("wish-data");
  if (!D || !$("wp-app")) return;   // catalog.html から読むとき（関数だけ）
  const C = JSON.parse(D.textContent), T = C.t;

  const LS = "tb_wish_me";
  const data = W.dec(location.hash);
  if (!data) { $("wp-empty").hidden = false; $("wp-app").hidden = true; sig("wish_open", location.hash ? "bad" : "none"); if (location.hash) $("wp-empty").textContent = T.wp_bad; return; }
  sig("wish_open", "ok");
  let me = ""; try { me = localStorage.getItem(LS) || ""; } catch (e) { me = ""; }
  $("wp-me").value = me; $("wp-mebox").hidden = !me;
  // 自分の印（mine）は、頭文字より先に付けられる（先に名前を聞いて止めない）。送るときに頭文字の下に入れる。
  // 途中の印は、この一覧ごとに端末へ控える（LINE と行き来して読み込み直しても消えない）
  const DK = "tb_wish_draft:" + data.i.map(r => r[0]).join(",").slice(0, 300);
  let mine = {};
  try { const d = JSON.parse(localStorage.getItem(DK) || "null"); if (d && typeof d === "object") Object.entries(d).forEach(([k, v]) => { v = +v; if (v >= 1 && v <= 3 && data.i.some(r => r[0] === k)) mine[k] = v; }); } catch (e) { mine = {}; }
  if (!Object.keys(mine).length && me && data.w[me]) mine = Object.assign({}, data.w[me]);
  // ひとこと（任意・30字まで）。印を付けた品にだけ欄が出る。途中の文も一覧ごとに控える
  let note = {};
  try { const d = JSON.parse(localStorage.getItem(DK + ":c") || "null"); if (d && typeof d === "object") Object.entries(d).forEach(([k, v]) => { v = W.note(v); if (v && mine[k]) note[k] = v; }); } catch (e) { note = {}; }
  if (!Object.keys(note).length && me && data.c && data.c[me]) note = Object.assign({}, data.c[me]);
  const keepDraft = () => { try { localStorage.setItem(DK, JSON.stringify(mine)); localStorage.setItem(DK + ":c", JSON.stringify(note)); } catch (e) { /* 控えられなくても動く */ } };
  function draw() {
    const who = $("wp-me").value.trim(), my = mine;
    $("wp-list").innerHTML = data.i.map(([k, n, p], i) => {
      const others = Object.entries(data.w).filter(([w]) => w !== who).map(([w, v]) => v[k] ? `${esc(w)}${MK[v[k]]}${data.c && data.c[w] && data.c[w][k] ? `「${esc(data.c[w][k])}」` : ""}` : "").filter(Boolean);
      const an = data.a && data.a[k] ? fill(T.w_n, { a: data.a[k][0] || 0, b: data.a[k][1] || 0, c: data.a[k][2] || 0 }) : "";
      return `<li class="wp-it"><div class="wp-n"><span class="wp-no">${i + 1}</span><b>${esc(n)}</b>${p ? `<small>${esc(p)}</small>` : ""}</div>` +
        `<div class="wp-b" role="group" aria-label="${esc(n)}：${esc(T.wp_q)}">` + [3, 2, 1].map(v => `<button type="button" class="wp-m" data-k="${esc(k)}" data-v="${v}" aria-pressed="${my[k] === v}">${esc(T.w_marks[v])}</button>`).join("") +
        (my[k] ? `<button type="button" class="ghost wp-x" data-k="${esc(k)}">${esc(T.wp_clear)}</button>` : "") + `</div>` +
        (my[k] ? `<label class="wp-c"><span>${esc(T.wp_note)}</span><input type="text" class="wp-ci" data-k="${esc(k)}" maxlength="${W.NOTE_MAX}" value="${esc(note[k] || "")}" placeholder="${esc(T.wp_note_ph)}" enterkeyhint="done"></label>` : "") +
        (others.length || an ? `<p class="wp-o">${esc(T.wp_others)}：${others.join("　") || ""}${an ? " " + esc(an) : ""}</p>` : "") + `</li>`;
    }).join("");
    $("wp-count").textContent = fill(T.wp_count, { n: data.i.length, m: Object.keys(mine).length });
    // 印が1つも無いうちは、一覧の終わりの小さな送るボタン（空の返事を誘わない）。印を付けたら画面の下に固定して「2点に印・返事を送る」
    const m = Object.keys(mine).length, f = $("wp-foot"), b = $("wp-send");
    f.classList.toggle("cat-sticky", m > 0); b.classList.toggle("cat-big", m > 0); b.classList.toggle("ghost", !m);
    b.textContent = m ? fill(T.wp_send_n, { m }) : T.wp_send;
  }
  $("wp-list").addEventListener("click", e => {
    const b = e.target.closest(".wp-m, .wp-x"); if (!b) return;
    if (b.classList.contains("wp-x") || mine[b.dataset.k] === +b.dataset.v) { delete mine[b.dataset.k]; delete note[b.dataset.k]; } else mine[b.dataset.k] = +b.dataset.v;   // 同じ印をもう一度押すと外れる
    $("wp-msg").textContent = "";
    keepDraft(); draw();
    const f = document.querySelector(`.wp-m[data-k="${CSS.escape(b.dataset.k)}"][data-v="${b.dataset.v}"]`) || document.querySelector(`.wp-m[data-k="${CSS.escape(b.dataset.k)}"]`);
    if (f) f.focus({ preventScroll: true });   // 描き直しても、押した所から動かない
  });
  // ひとことは描き直さずに控える（打っている途中で欄が消えない）
  $("wp-list").addEventListener("input", e => { const i = e.target.closest(".wp-ci"); if (!i) return; const v = W.note(i.value); if (v) note[i.dataset.k] = v; else delete note[i.dataset.k]; keepDraft(); });
  $("wp-list").addEventListener("keydown", e => { if (e.key === "Enter" && e.target.closest(".wp-ci")) { e.preventDefault(); e.target.blur(); } });
  const setMe = v => { try { localStorage.setItem(LS, v); } catch (e) { /* 覚えられなくても動く */ } };
  $("wp-me").addEventListener("input", () => { setMe($("wp-me").value.trim()); draw(); });
  $("wp-me").addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); $("wp-send").click(); } });
  $("wp-send").addEventListener("click", async () => {
    const who = $("wp-me").value.trim();
    // 頭文字が無いときは、送るボタンのすぐ上に欄を出す（上まで戻らせない）
    if (!who) { $("wp-mebox").hidden = false; $("wp-msg").textContent = T.wp_me_need; $("wp-mebox").scrollIntoView({ block: "center" }); $("wp-me").focus({ preventScroll: true }); return; }
    Object.keys(data.w).forEach(k => { if (k === who) delete data.w[k]; });
    if (Object.keys(mine).length) data.w[who] = Object.assign({}, mine);
    const out = { i: data.i, w: {} };
    Object.entries(data.w).forEach(([k, v]) => { if (Object.keys(v).length) out.w[k] = v; });
    if (data.a) out.a = data.a;
    // ひとこと：ほかの人のもの（届いたまま）と自分のもの。印のある品だけ
    if (data.c) Object.keys(data.c).forEach(k => { if (k === who) delete data.c[k]; });
    const c = Object.assign({}, data.c || {});
    const myc = {}; Object.entries(note).forEach(([k, v]) => { if (mine[k] && W.note(v)) myc[k] = W.note(v); });
    if (Object.keys(myc).length) c[who] = myc;
    out.c = {}; Object.entries(c).forEach(([k, v]) => { if (out.w[k]) { const vv = {}; Object.entries(v).forEach(([kk, t]) => { if (out.w[k][kk]) vv[kk] = t; }); if (Object.keys(vv).length) out.c[k] = vv; } });
    const url = location.href.split("#")[0] + "#" + W.enc(out);
    $("wp-out").value = url; $("wp-outbox").hidden = false;
    sig("wish_send", "family");
    const text = fill(T.wp_text, { who });
    if (navigator.share) { try { await navigator.share({ text, url }); $("wp-msg").textContent = T.wp_sent; return; } catch (e) { if (e && e.name === "AbortError") return; } }
    $("wp-msg").textContent = T.wp_sent;
    $("wp-out").select();
  });
  $("wp-copy").addEventListener("click", async () => { try { await navigator.clipboard.writeText($("wp-out").value); } catch (e) { $("wp-out").select(); document.execCommand && document.execCommand("copy"); } $("wp-msg").textContent = T.w_copied; });
  // 持ち主の端末：同じ品のある目録があれば、まとめる
  let cat = null; try { cat = JSON.parse(localStorage.getItem("tb_catalog_v1") || "null"); } catch (e) { cat = null; }
  const keyOf = x => x.wk || String(x.id).slice(-6);
  if (cat && Array.isArray(cat.items) && cat.items.some(x => x && data.i.some(r => r[0] === keyOf(x)))) {
    $("wp-mine").hidden = false;
    $("wp-mineb").addEventListener("click", () => {
      let c2; try { c2 = JSON.parse(localStorage.getItem("tb_catalog_v1") || "null"); } catch (e) { c2 = null; }
      if (!c2 || !Array.isArray(c2.items)) return;
      const n = W.mergeInto(c2, data);
      try { localStorage.setItem("tb_catalog_v1", JSON.stringify(c2)); } catch (e) { return; }
      sig("wish_merge", "page");
      $("wp-minemsg").textContent = T.wp_mine_done + " " + fill(T.w_merged, n);
    });
  }
  draw();
})();
(() => {
  "use strict";
  // 目録に希望をまとめる（wish.html と catalog.js の両方が使う）。人ごと・品ごとに届いた印で置き換える。{n: 人数, k: 品の数}
  const W = window.TBWish = window.TBWish || {};
  W.mergeInto = (S, data) => {
    const keyOf = x => x.wk || String(x.id).slice(-6);
    const by = new Map(S.items.filter(x => x && x.id).map(x => [keyOf(x), x]));
    const people = new Set(), items = new Set(), now = Date.now();
    Object.entries(data.w || {}).forEach(([who, v]) => {
      Object.keys(data.i.reduce((o, r) => (o[r[0]] = 1, o), {})).forEach(k => {
        const x = by.get(k); if (!x) return;
        const cur = (x.wish && x.wish[who]) || 0, nv = v[k] || 0;
        // ひとこと（c のあるリンクだけ。古いリンクでは手元のひとことを消さない）
        if (data.c) {
          const ct = (x.wishc && x.wishc[who]) || "", nt = (nv && data.c[who] && data.c[who][k]) || "";
          if (ct !== nt) { x.wishc = Object.assign({}, x.wishc || {}); if (nt) x.wishc[who] = nt; else delete x.wishc[who]; x.u = now; people.add(who); items.add(k); }
        }
        if (cur === nv) { if (nv) { people.add(who); items.add(k); } return; }
        x.wish = Object.assign({}, x.wish || {});
        if (nv) x.wish[who] = nv; else { delete x.wish[who]; if (x.wishc) delete x.wishc[who]; }
        x.u = now; people.add(who); items.add(k);
      });
    });
    if (S.bk) S.bk.dirty = true;
    return { n: people.size, k: items.size };
  };
})();
