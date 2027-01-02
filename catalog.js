// scripts/antique_catalog.py が data/design/antique-catalog.js から写す（手で直さない）
/* TOMOBAKO「わが家の骨董の目録」（scripts/antique_catalog.py）。
   保存はこの端末の中：小さなデータは localStorage「tb_catalog_v1」、写真は IndexedDB「tb_catalog」（長い辺1200pxに縮めてから）。
   アカウントの保存（reed-sync.js）は設定で有効なときだけ。数えるのは signal.js の件数だけ（品の名前・メモ・写真・金額は送らない）。
   1品：{id, c:作った時刻, u:直した時刻, name, cat, band, maker, marks, h, w, d, cond, condn, period, prov, room, acqd, acqp,
         st: keep|consider|sold|gave|disposed, soldd, soldp, soldb:{lo,hi,d}（売ったときの目安）, heir, notes, ph:[{id,k}],
         カルテ（2027-01）：boxi（箱書き）, story（品の物語：親から聞いたこと）, storyby（だれから聞いたか）, res:[{t, u}]（調べた結果と出典）,
         unk:[項目名]（「分からない」の印）, ph の k は写真で見比べるの5か所（whole|mark|box|damage|size|other）。真贋の欄は作らない。
         決めたこと（2027-01）：dl:[{s: undecided|keep|give|sell|consult, ag: hold|agreed（保留・家族で合意）, r: 理由, d: 日付, by: 頭文字}]（足していくだけ。最後が今）。
         st は品のいまの状態（keep＝手元にある|sold|gave|disposed）。古い consider は dl の「売る・保留」へ（元の値は st0 に残す）。
         mv：形の版（古い目録は mig() が開いたときに直す。消す項目は無い）,
         aprp・aprby・aprd（査定の額・だれ・日。本人が入れる）, askp（売るときの希望の額）, pv: ""|show|hide（家族向けの印刷・リンクに目安と額を出すか。""＝目録の設定）}
   目録の設定 S.opt：{fp: 家族向けに目安と額を出す（既定 true）}。値段の合計・人ごとの小計・高い順・買った額との比べは出さない（2027-01-01 オーナー）。 */
(() => {
  "use strict";
  const D = document.getElementById("cat-data");
  if (!D) return;
  const C = JSON.parse(D.textContent), T = C.t, L = C.lang;
  const K = "tb_catalog_v1", OLD = "tb_family", DB = "tb_catalog";
  const $ = i => document.getElementById(i);
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const fill = (s, o) => String(s).replace(/\{(\w+)\}/g, (_, k) => o[k] != null ? o[k] : "");
  const sig = (k, v) => { try { if (typeof signal === "function") signal(k, v); } catch (e) { /* 数えられなくても動く */ } };
  const CAT = Object.fromEntries(C.cats.map(c => [c.id, c]));
  const MK = Object.fromEntries(C.makers.map(m => [m.id, m]));
  const GONE = new Set(["sold", "gave", "disposed"]);
  const DK = ["undecided", "keep", "give", "sell", "consult", "gone"];
  const DAY = 864e5;
  const rid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };   // この端末の日付
  const loc = L === "en" ? "en-GB" : L;
  const nItems = n => L === "en" && n === 1 ? "1 piece" : fill(T.items_n, { n });
  const dstr = ts => ts ? new Date(ts).toLocaleDateString(loc, { year: "numeric", month: "short", day: "numeric" }) : "";

  // ---------- 保存（端末の中） ----------
  const MV = 3, PHK = { front: "whole", base: "mark" };
  let S = load();
  let RS = null;   // アカウントの保存（下で設定）
  function load() {
    let s;
    try { s = JSON.parse(localStorage.getItem(K) || "null"); } catch (e) { s = null; }
    if (!s || typeof s !== "object" || !Array.isArray(s.items)) s = { v: 1, items: [], watch: [], bk: { at: 0, adds: 0, dirty: false }, migrated: [], seen: false };
    s.watch = Array.isArray(s.watch) ? s.watch : [];
    s.bk = s.bk && typeof s.bk === "object" ? s.bk : { at: 0, adds: 0, dirty: false };
    s.migrated = Array.isArray(s.migrated) ? s.migrated : [];
    s.opt = Object.assign({ fp: true, wn: true }, s.opt && typeof s.opt === "object" ? s.opt : {});
    s.items = s.items.filter(x => x && typeof x === "object" && x.id);
    s.items.forEach(mig);
    return s;
  }
  // 古い形の品を今の形に（何度よんでも同じ。u は変えない＝同期で古い方が勝たないように。元の値は消さない）
  function mig(x) {
    if (!x || typeof x !== "object" || (x.mv || 1) >= MV) return x;
    if ((x.mv || 1) < 2 && Array.isArray(x.ph)) x.ph.forEach(p => { if (p && PHK[p.k]) p.k = PHK[p.k]; });
    if (x.st === "consider") {
      x.st0 = "consider"; x.st = "keep";
      if (!Array.isArray(x.dl) || !x.dl.length) x.dl = [{ s: "sell", ag: "hold", r: T.migr_dec, d: x.u ? new Date(x.u).toISOString().slice(0, 10) : "", by: "" }];
    }
    x.mv = MV;
    return x;
  }
  function persistLS() {
    try { localStorage.setItem(K, JSON.stringify(S)); return true; } catch (e) { msg(T.store_full); return false; }
  }
  function changed(added) {
    S.bk.dirty = true;
    if (added) S.bk.adds = (S.bk.adds || 0) + added;
    const ok = persistLS();
    if (RS) RS.changed();
    return ok;
  }

  // 写真：IndexedDB（{id, full: Blob, thumb: Blob}）
  let dbp = null;
  function db() {
    if (!dbp) dbp = new Promise((res, rej) => {
      if (!("indexedDB" in window)) { rej(new Error("no idb")); return; }
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => { r.result.createObjectStore("ph", { keyPath: "id" }); };
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    return dbp;
  }
  function tx(mode, fn) {
    return db().then(d => new Promise((res, rej) => {
      const t = d.transaction("ph", mode), st = t.objectStore("ph");
      let out;
      const r = fn(st);
      if (r) r.onsuccess = () => { out = r.result; };
      t.oncomplete = () => res(out);
      t.onerror = () => rej(t.error);
      t.onabort = () => rej(t.error || new Error("abort"));
    }));
  }
  const phPut = rec => tx("readwrite", st => st.put(rec));
  const phGet = id => tx("readonly", st => st.get(id));
  const phDel = id => tx("readwrite", st => st.delete(id));
  const phClear = () => tx("readwrite", st => st.clear());
  const URLS = new Map();
  async function thumbURL(id) {
    if (URLS.has(id)) return URLS.get(id);
    const r = await phGet(id).catch(() => null);
    const u = r && (r.thumb || r.full) ? URL.createObjectURL(r.thumb || r.full) : "";
    URLS.set(id, u);
    return u;
  }
  async function fullURL(id) {
    const r = await phGet(id).catch(() => null);
    return r && r.full ? URL.createObjectURL(r.full) : "";
  }
  function forget(id) { const u = URLS.get(id); if (u) URL.revokeObjectURL(u); URLS.delete(id); }

  // 写真を縮める（長い辺1200px・WebP（使えなければ JPEG）。小さな一覧用は320px）。EXIF（位置など）は描き直しで落ちる
  function decode(file) {
    if (window.createImageBitmap) return createImageBitmap(file, { imageOrientation: "from-image" }).catch(() => createImageBitmap(file)).catch(() => viaImg(file));
    return viaImg(file);
  }
  function viaImg(file) {
    return new Promise((res, rej) => { const u = URL.createObjectURL(file), im = new Image(); im.onload = () => { res(im); setTimeout(() => URL.revokeObjectURL(u), 1000); }; im.onerror = () => { URL.revokeObjectURL(u); rej(new Error("decode")); }; im.src = u; });
  }
  function toBlob(cv, q) {
    return new Promise(res => cv.toBlob(b => {
      if (b && b.type === "image/webp") { res(b); return; }
      cv.toBlob(j => res(j), "image/jpeg", q);
    }, "image/webp", q));
  }
  async function shrink(src, max, q) {
    const w0 = src.width || src.naturalWidth, h0 = src.height || src.naturalHeight;
    if (!w0 || !h0) throw new Error("size");
    const k = Math.min(1, max / Math.max(w0, h0)), w = Math.max(1, Math.round(w0 * k)), h = Math.max(1, Math.round(h0 * k));
    const cv = document.createElement("canvas"); cv.width = w; cv.height = h;
    cv.getContext("2d").drawImage(src, 0, 0, w, h);
    const b = await toBlob(cv, q);
    if (!b) throw new Error("encode");
    return b;
  }
  async function makePhoto(file) {
    const im = await decode(file);
    const full = await shrink(im, 1200, 0.82), thumb = await shrink(im, 320, 0.72);
    if (im.close) im.close();
    return { full, thumb };
  }

  // ---------- 値段の目安 ----------
  // 象牙の品（名前・メモなどに「象牙」「ivory」）には、どの画面・印刷・リンクでも目安を出さない（決まりがあり、海外へ出せないため）
  const IVORY = /象牙|ivory/i;
  const isIvory = x => !!x && IVORY.test([x.name, x.notes, x.marks, x.boxi, x.story, x.prov, x.condn, x.maker].join(" "));
  function bandOf(x, catId, bandId) {
    if (isIvory(x)) return null;
    const c = CAT[catId != null ? catId : x.cat];
    if (!c || !c.b.length) return null;
    const bid = bandId != null ? bandId : x.band;
    if (bid) {
      const b = c.b.find(y => y.id === bid);
      if (b) return b.lo != null ? { lo: b.lo, hi: b.hi, d: c.asof, b, whole: false } : null;
    }
    let bs = c.b.filter(y => y.k === "typical" && y.lo != null);
    if (!bs.length) bs = c.b.filter(y => y.lo != null);
    if (!bs.length) return null;
    return { lo: Math.min(...bs.map(y => y.lo)), hi: Math.max(...bs.map(y => y.hi)), d: c.asof, b: null, whole: true };
  }
  function yen(v) {
    if (L === "en") return fill(T.yen, { v: Math.round(v).toLocaleString("en") });
    if (v >= 10000) {
      const m = v / 10000, s = m >= 100 ? Math.round(m).toLocaleString("ja") : String(Math.round(m * 10) / 10);
      return fill(T.man, { v: s });
    }
    return fill(T.yen, { v: Math.round(v).toLocaleString("ja") });
  }
  const rng = (lo, hi) => fill(T.approx, { a: yen(lo), b: yen(hi) });
  // 家族向けの印刷・希望のリンクに目安と額を出すか（持ち主の画面にはいつも出す）
  const famPrice = x => x.pv === "show" || (x.pv !== "hide" && S.opt.fp !== false);
  // 写し・複製の帯（品目の中で「写し・複製だけ」の帯。本物の場合の目安の横に添える）
  function copyBand(catId) { const c = CAT[catId]; const b = c && c.b.find(y => y.cp === 2 && y.lo != null); return b ? rng(b.lo, b.hi) : ""; }
  const num = v => v !== "" && v != null && Number(v) > 0;
  // 本人が入れた額（査定・希望）の1行
  function ownPrices(x) {
    const o = [];
    if (num(x.aprp)) o.push(fill(T.apr_of, { p: yen(Number(x.aprp)), by: x.aprby || "—", d: x.aprd || "—" }));
    if (num(x.askp) && decOf(x).s === "sell") o.push(fill(T.ask_of, { p: yen(Number(x.askp)) }));
    return o.join(L === "ja" ? "・" : " · ");
  }
  const active = () => S.items.filter(x => !GONE.has(x.st || "keep"));
  // 決めたこと：最後の記録が今。記録が無ければ「まだ決めていない・保留」
  const decOf = x => { const a = Array.isArray(x.dl) ? x.dl : []; return a.length ? a[a.length - 1] : { s: "undecided", ag: "hold", r: "", d: "", by: "" }; };
  const isDecided = x => GONE.has(x.st || "keep") || decOf(x).s !== "undecided";
  const fkey = x => GONE.has(x.st || "keep") ? "gone" : decOf(x).s;
  const decLabel = x => GONE.has(x.st || "keep") ? fill(T.dec_gone, { s: T.st[x.st] }) : T.dec[decOf(x).s] + (decOf(x).s !== "undecided" && decOf(x).ag === "agreed" ? (L === "ja" ? "・" : " · ") + T.ag.agreed : "");
  const nameOf = x => x.name || (CAT[x.cat] && CAT[x.cat].n) || T.f_cat_unk;
  const catName = id => (CAT[id] && CAT[id].n) || T.f_cat_unk;
  const makerName = x => x.maker || "";

  // ---------- 画面の部品 ----------
  // 知らせ：利用者が何かをした直後だけ、何が起きたかを出し、5秒で薄れて消える（aria-live の role=status はそのまま）
  const msgT = {};
  // 下に数秒出る知らせ（取り消せる操作は「取り消す」つき）。確かめの窓は出さない（UX_PRINCIPLES 5-1）
  let toastT = 0, undoFn = null;
  function toast(s, undo, quiet) {   // quiet：読み上げは #cat-msg（見えない知らせの欄）がするので、こちらは読み上げない（2回読まない）
    const el = $("cat-toast"); if (!el) return;
    if (quiet) el.setAttribute("aria-hidden", "true"); else el.removeAttribute("aria-hidden");
    clearTimeout(toastT); undoFn = undo || null;
    el.querySelector("span").textContent = s; $("cat-undo").hidden = !undo; el.hidden = !s;
    if (s) toastT = setTimeout(toastOff, undo ? 7000 : 3000);
  }
  // 消す：時間が来た・押した・タブを変えた（2027-01-01：家族のタブに移っても残って文を隠していた）
  function toastOff() { const el = $("cat-toast"); if (!el || el.hidden) return; clearTimeout(toastT); el.hidden = true; const f = undoFn; undoFn = null; if (f && f.expire) f.expire(); }
  if ($("cat-toast")) $("cat-toast").addEventListener("click", e => { if (!e.target.closest("#cat-undo")) toastOff(); });
  function msg(s, where) {
    const id = where || "cat-msg", el = $(id); if (!el) return;
    if (id === "cat-msg" && s) toast(s, null, true);
    clearTimeout(msgT[id]); el.classList.remove("fade");
    el.textContent = s || "";
    if (s) msgT[id] = setTimeout(() => { el.classList.add("fade"); msgT[id] = setTimeout(() => { if (el.textContent === s) el.textContent = ""; el.classList.remove("fade"); }, 600); }, 5000);
  }
  // コレクション帳の小さな集計（目録のようすの「くわしく」の中）：作家ごと・種類ごとの数と、買った値段の合計（持ち主の画面だけ。家族の画面には出さない）
  function drawColl() {
    const live = S.items.filter(x => !GONE.has(x.st || "keep")), top = (f) => { const m = new Map(); live.forEach(x => { const k = f(x); if (k) m.set(k, (m.get(k) || 0) + 1); });
      return [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], L)).slice(0, 4).map(([k, n]) => `${k} ${n}`).join(L === "en" ? ", " : "・"); };
    const mk = top(x => x.maker), ct = top(x => x.cat ? catName(x.cat) : ""), paid = live.filter(x => Number(x.acqp) > 0), sum = paid.reduce((a, x) => a + Number(x.acqp), 0);
    const owner = !(RS && RS.member && RS.member());
    const lines = [mk ? T.sum_mk + T.colon + mk : "", ct ? T.sum_cat + T.colon + ct : "", owner && sum ? fill(T.sum_paid, { v: fill(T.yen, { v: new Intl.NumberFormat(L).format(sum) }), n: paid.length }) : ""].filter(Boolean);
    $("cat-coll").innerHTML = lines.map(esc).join("<br>"); $("cat-sg-coll").hidden = !lines.length;
  }
  // 作家の名前が、TOMOBAKO の作家のページの作家と同じなら、そのページへのリンクを出す（日本語・英語の名前のどちらでも）
  const mkOf = v => { const k = (v || "").replace(/\s+/g, "").toLowerCase(); return k ? C.makers.find(m => [m.n, m.a].some(n => n && n.replace(/\s+/g, "").toLowerCase() === k)) : null; };
  function mlink() {
    const m = mkOf($("f-maker").value), el = $("f-mlink"); el.hidden = !m;
    const on = m && intHas("m:" + m.id);
    el.innerHTML = m ? `${esc(T.ml + T.colon)}<a href="${esc(C.mdir + m.id + ".html")}">${esc(m.n)}</a> <button type="button" class="linkb cat-star" aria-pressed="${on}" data-int="m:${esc(m.id)}">${esc(on ? T.int_starred : T.int_star)}</button>` : "";
  }
  $("f-mlink").addEventListener("click", e => { const b = e.target.closest("[data-int]"); if (!b) return; const id = b.dataset.int; intSet(id, !intHas(id)); mlink(); msg(fill(intHas(id) ? T.int_added : T.int_removed, { n: intName(id) })); });
  function drawSum() {
    const m = S.items.length, n = S.items.filter(isDecided).length, a = S.items.filter(x => !GONE.has(x.st || "keep") && decOf(x).s !== "undecided" && decOf(x).ag === "agreed").length;
    $("cat-total").textContent = m ? fill(T.prog, { m, n }) : T.prog_none;   // 「あと○点」はくわしくの中（同じ数を2回言わない）
    document.body.classList.toggle("cat-has", m > 0);   // 品があるときは上を詰める（パンくず・サイト内検索をスマホでは隠す）
    if (m) $("cat-first").hidden = true;
    const k = S.items.filter(x => fkey(x) === "undecided").length;
    $("cat-n").textContent = m ? `${k ? fill(T.left, { k }) : T.left0} · ${fill(T.prog_ag, { a })}` : "";
    drawColl();
    $("cat-lbk").textContent = S.bk.at ? fill(T.lastbk, { d: dstr(S.bk.at) }) : (S.items.length ? T.lastbk_never : "");
    $("cat-fp").checked = S.opt.fp !== false; $("cat-wn").checked = S.opt.wn !== false;
    drawMoshi();
    // 控えの催促：前の控えから変わった所があり、7日を過ぎたか、5点より多く増えたとき
    const ban = $("cat-bkban");
    const ref = S.bk.at || Math.min(...S.items.map(x => x.c || Date.now()), Date.now());
    const days = Math.floor((Date.now() - ref) / DAY), adds = S.bk.at ? (S.bk.adds || 0) : S.items.length;
    const why = [];
    if (S.bk.dirty && S.items.length) {
      if (days > 7) why.push(fill(T.bk_why_days, { n: days }));
      if (adds > 5) why.push(fill(T.bk_why_adds, { n: adds }));
    }
    ban.hidden = !why.length;
    ban.textContent = why.length ? fill(T.bk_banner, { why: why.join(L === "ja" ? "・" : ", ") }) : "";
  }

  // タブ（2027-01-01 オーナー「直感的に」：品・家族・売る・控え・印刷の4つ。内訳は控えの中、移り変わりとウォッチは売るの中）
  const TABS = ["list", "int", "fam", "sell", "bk"];
  let cur = "list"; document.body.classList.add("cat-onlist");
  function show(k, focus) {
    if (k !== cur) toastOff();
    cur = k; document.body.classList.toggle("cat-onlist", k === "list");   // 品が無く「品」を見ているときは、目録のようすを隠す（CSS）
    TABS.forEach(t => {
      const b = $("tab-" + t), p = $("pane-" + t);
      b.setAttribute("aria-selected", t === k ? "true" : "false"); b.tabIndex = t === k ? 0 : -1; p.hidden = t !== k;
    });
    $("cat-ed").hidden = true; $("cat-qa").hidden = true; fab();
    if (focus) $("tab-" + k).focus();
    draw();
    if (k === "int") drawInt();
    if (k === "bk" && RS && RS.panelShown) RS.panelShown();   // 共有している家族の人数などを新しくする
  }
  // 「＋ 写真から加える」の浮いたボタン：品の画面・写真から加える画面を開いている間は隠す
  // 買った値段：数字のキーボード、3けたごとにコンマ（38,000）。上下の矢印は出さない
  const digits = v => String(v == null ? "" : v).replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xFEE0)).replace(/[^\d]/g, "").replace(/^0+(?=\d)/, "");
  const yen3 = v => { const d = digits(v); return d ? Number(d).toLocaleString("en-US") : ""; };
  $("f-acq-p").addEventListener("input", e => { const el = e.target, fromEnd = el.value.length - (el.selectionEnd || 0), v = yen3(el.value);
    if (v !== el.value) { el.value = v; const p = Math.max(0, v.length - fromEnd); try { el.setSelectionRange(p, p); } catch (_) { } } });
  // 浮いたボタンは、タブ・目録のようす・小さなリンク・並べ方のボタンの上に重ねない（2027-01-01：「売る」「控え・印刷」のタブを隠していた）
  const FABQ = ".cat-tabs [role=tab], .cat-sum button, .cat-acts button, .cat-qv button, #cat-fltd > summary, .cat-bkban, footer a";
  let fabT = 0;
  function fabOver() {
    fabT = 0; const f = $("cat-fab"); if (f.hidden) return;
    const r = f.getBoundingClientRect(), pad = 8; let hit = false;
    for (const el of document.querySelectorAll(FABQ)) { const q = el.getBoundingClientRect(); if (!q.width) continue;
      if (q.left < r.right + pad && q.right > r.left - pad && q.top < r.bottom + pad && q.bottom > r.top - pad) { hit = true; break; } }
    document.body.classList.toggle("cat-fabaway", hit);
  }
  const fabLater = () => { if (!fabT) fabT = requestAnimationFrame(fabOver); };
  addEventListener("scroll", fabLater, { passive: true }); addEventListener("resize", fabLater);
  if (window.ResizeObserver) new ResizeObserver(fabLater).observe(document.body);   // 「くわしく」を開いたときなど、下が伸び縮みしたとき
  function fab() { $("cat-fab").hidden = cur !== "list" || !$("cat-ed").hidden || !$("cat-qa").hidden || !S.items.length;   // 品が無いときは、空の画面の大きなボタンが同じ役（2つ重ねない）
    document.body.classList.toggle("cat-editing", !$("cat-ed").hidden); fabLater(); }
  document.querySelector(".cat-tabs").addEventListener("click", e => { const b = e.target.closest("[role=tab]"); if (b) show(b.id.slice(4)); });
  document.querySelector(".cat-tabs").addEventListener("keydown", e => {
    const i = TABS.indexOf(cur);
    if (e.key === "ArrowRight") { e.preventDefault(); show(TABS[(i + 1) % TABS.length], true); }
    if (e.key === "ArrowLeft") { e.preventDefault(); show(TABS[(i + TABS.length - 1) % TABS.length], true); }
  });

  // ---------- 一覧：写真の格子（既定）と文字の一覧。置き場所・箱でまとめられる ----------
  let fst = "*", ORDER = [];
  function catOptions(sel, withAll) {
    const used = new Set(S.items.map(x => x.cat || ""));
    let h = withAll ? `<option value="*">${esc(T.f_cat_all)}</option>` : "";
    if (!withAll) h += `<option value="">${esc(T.f_cat_unk)}</option>`;
    const cs = withAll ? C.cats.filter(c => used.has(c.id)) : C.cats;
    h += cs.map(c => `<option value="${esc(c.id)}"${c.id === sel ? " selected" : ""}>${esc(c.n)}</option>`).join("");
    if (withAll && used.has("")) h += `<option value=""${sel === "" ? " selected" : ""}>${esc(T.f_cat_unk)}</option>`;
    return h;
  }
  function bandText(x) {
    const b = bandOf(x);
    return b ? rng(b.lo, b.hi) : T.noband;
  }
  // 一覧の1行：本物の場合の目安（持ち主の画面）
  const bandLine = x => { const b = bandOf(x); return b ? `${T.band_s}${L === "en" ? ": " : "："}${rng(b.lo, b.hi)}` : ""; };
  const CAM = '<svg class="cat-cam" viewBox="0 0 24 24" width="30" height="30" aria-hidden="true" focusable="false"><path fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" d="M4 8h3l1.6-2.2h6.8L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.2" r="3.6" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>';
  // 1つの品のタイル：写真（無ければ「写真を撮る」）・短い名前・決めたことの札
  function tile(x) {
    const p = (x.ph || [])[0];
    const ph = p ? `<span class="cat-th"><img data-ph="${esc(p.id)}" alt="" width="160" height="160"></span>` : "";
    const noph = p ? "" : `<button type="button" class="cat-tnoph" data-id="${esc(x.id)}">${CAM}<span>${esc(T.noph)}</span><span class="vh"> ${esc(nameOf(x))}</span></button>`;
    return `<li class="cat-it st-${esc(x.st || "keep")} dec-${esc(fkey(x))}${p ? "" : " noph"}">${noph}<button type="button" class="cat-open" data-id="${esc(x.id)}">${ph}` +
      `<span class="cat-tx"><b>${esc(nameOf(x))}</b><span class="cat-sub">${esc([x.cat ? catName(x.cat) : "", makerName(x), x.room, x.bx].filter(Boolean).join(" · "))}</span>` +
      `<span class="cat-band">${esc(bandLine(x))}</span></span><span class="cat-stl">${esc(decLabel(x))}</span>${x.acq ? `<span class="cat-acqm">${esc(T.acq_mark)}</span>` : ""}</button></li>`;
  }
  function drawList() {
    const has = S.items.length > 0;
    $("cat-empty").hidden = has; $("cat-app").hidden = !has; fab();
    if (!has) { ORDER = []; return; }
    const cnt = k => S.items.filter(x => fkey(x) === k).length;
    $("cat-st").innerHTML = [["*", T.f_all, S.items.length]].concat(DK.map(k => [k, k === "gone" ? T.f_gone : k === "undecided" ? T.f_undec : T.dec[k], cnt(k)]).filter(r => r[2] || r[0] === "undecided"))
      .map(([k, n, c]) => `<button type="button" class="chip cat-stb${fst === k ? " on" : ""}" data-st="${k}" aria-pressed="${fst === k}">${esc(n)} <small>${c}</small></button>`).join("");
    const fc = $("cat-fcat"), fcv = fc.value || "*";
    fc.innerHTML = catOptions(fcv, true);
    if (![...fc.options].some(o => o.value === fcv)) fc.value = "*";
    // 並べ方の3つのボタン（UX_PRINCIPLES 5-2）：最近加えた順（既定）・部屋・箱ごと・まだ決めていない品を上に
    const qv = S.qv == null ? "recent" : ["recent", "place", "undec"].includes(S.qv) ? S.qv : "";
    $("cat-qv").querySelectorAll("[data-qv]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.qv === qv)));
    const q = $("cat-q").value.trim().toLowerCase(), sort = qv === "recent" ? "new" : $("cat-sort").value, grp = qv === "place" ? "place" : qv === "undec" ? "dec" : qv === "recent" ? "" : $("cat-group").value, view = S.view === "list" ? "list" : "grid";
    $("cat-view").querySelectorAll("[data-v]").forEach(b => b.setAttribute("aria-pressed", b.dataset.v === view ? "true" : "false"));
    if (fst !== "*" && !S.items.some(x => fkey(x) === fst)) fst = "*";
    let ys = S.items.filter(x => (fst === "*" || fkey(x) === fst) && (fc.value === "*" || (x.cat || "") === fc.value)
      && (!q || [x.name, x.maker, x.notes, x.marks, x.boxi, x.story, x.prov, x.room, x.bx, x.acqs, x.acqm, x.kiln, x.acqw, x.repair, catName(x.cat)].join(" ").toLowerCase().includes(q)));
    const last = v => v || "\uffff";   // 空は後ろ
    ys.sort(sort === "name" ? (a, b) => nameOf(a).localeCompare(nameOf(b), L) : sort === "maker" ? (a, b) => last(a.maker).localeCompare(last(b.maker), L) || nameOf(a).localeCompare(nameOf(b), L)
      : sort === "acq" ? (a, b) => (b.acqd || "").localeCompare(a.acqd || "") : sort === "room" ? (a, b) => (a.room || "￿").localeCompare(b.room || "￿", L) : (a, b) => (b.c || 0) - (a.c || 0));
    $("cat-count").textContent = fill(T.shown, { n: ys.length, all: S.items.length });
    $("cat-count").hidden = ys.length === S.items.length;   // 絞ったときだけ
    let groups = [["", ys]];
    if (grp) {
      const m = new Map();
      const gk = x => grp === "place" ? [x.room, x.bx].filter(Boolean).join(" / ") : grp === "dec" ? (fkey(x) === "undecided" ? T.g_undec : T.g_dec) : grp === "cat" ? (x.cat ? catName(x.cat) : "") : x[grp] || "";
      ys.forEach(x => { const k = gk(x); if (!m.has(k)) m.set(k, []); m.get(k).push(x); });
      groups = grp === "dec" ? [T.g_undec, T.g_dec].filter(k => m.has(k)).map(k => [k, m.get(k)]) : [...m.entries()].sort((a, b) => (a[0] || "￿").localeCompare(b[0] || "￿", L, { numeric: true }));
    }
    ORDER = groups.flatMap(g => g[1].map(x => x.id));
    const cls = `cat-list ${view === "list" ? "mode-list" : "mode-grid"}`;
    $("cat-list").innerHTML = groups.map(([k, xs]) => (grp ? `<h3 class="cat-gh">${esc(k || (grp === "place" ? T.grp_noplace : T.grp_unset))} <small>${esc(nItems(xs.length))}</small></h3>` + (grp === "place" && !k ? `<p class="cat-ghint">${esc(T.grp_noplace_hint)}</p>` : "") : "") +
      `<ul class="${cls}">${xs.map(tile).join("")}</ul>`).join("");
    fillThumbs($("cat-list"));
    $("cat-hint1").hidden = !!S.hint1;   // 最初の1回だけの一言
  }
  $("cat-qv").addEventListener("click", e => { const b = e.target.closest("[data-qv]"); if (!b) return; S.qv = b.dataset.qv; persistLS(); drawList(); });
  $("cat-hint1-ok").addEventListener("click", () => { S.hint1 = 1; persistLS(); $("cat-hint1").hidden = true; });
  // 小さな写真（320px。加えたときに端末で作って IndexedDB に置いたもの）は、画面に近づいたときだけ読む（100点を超えても軽く）
  const IO = "IntersectionObserver" in window ? new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { IO.unobserve(e.target); loadThumb(e.target); } }), { rootMargin: "600px 0px" }) : null;
  async function loadThumb(im) { const u = await thumbURL(im.dataset.ph); if (u) im.src = u; else im.remove(); }
  function fillThumbs(root) {
    root.querySelectorAll("img[data-ph]").forEach(im => { if (IO && root.id === "cat-list") IO.observe(im); else loadThumb(im); });
  }
  $("cat-st").addEventListener("click", e => { const b = e.target.closest(".cat-stb"); if (b) { fst = b.dataset.st; drawList(); } });
  ["cat-sort", "cat-group"].forEach(i => $(i).addEventListener("change", () => { S.qv = ""; persistLS(); drawList(); }));
  $("cat-fcat").addEventListener("change", drawList);
  $("cat-q").addEventListener("input", drawList);
  $("cat-view").addEventListener("click", e => { const b = e.target.closest("[data-v]"); if (!b) return; S.view = b.dataset.v; persistLS(); drawList(); });
  $("cat-list").addEventListener("click", e => {
    const n = e.target.closest(".cat-tnoph"); if (n) { phTarget = n.dataset.id; $("cat-phq").click(); return; }
    const b = e.target.closest(".cat-open"); if (b) edit(b.dataset.id);
  });

  // ---------- 写真から加える：カメラ・写真を先に。名前は無くてもよい（「品 12」） ----------
  let QA = null, phTarget = null;   // QA：{ids: [写真のid]}
  async function takePhotos(files, where) {
    const ids = [];
    msg(T.ph_busy, where);
    for (const f of files) {
      let ph;
      try { ph = await makePhoto(f); } catch (e) { msg(T.ph_bad, where); continue; }
      const id = "p" + rid();
      try { await phPut({ id, full: ph.full, thumb: ph.thumb }); } catch (e) { msg(T.store_full, where); break; }
      ids.push(id);
    }
    if (ids.length) msg("", where);
    return ids;
  }
  const autoName = () => { S.seq = Math.max(S.seq || 0, S.items.length) + 1; return fill(T.auto_name, { n: S.seq }); };
  $("cat-addph-f").addEventListener("change", async e => {
    const files = [...(e.target.files || [])]; e.target.value = "";
    if (!files.length) return;
    if (QA) await dropQA();
    const ids = await takePhotos(files, "cat-msg");
    if (!ids.length) return;
    QA = { ids };
    TABS.forEach(t => { $("pane-" + t).hidden = true; }); $("cat-ed").hidden = true;
    $("cat-qa").hidden = false; fab();
    $("cat-qa-h").textContent = fill(T.qa_h, { n: ids.length });
    $("cat-qaph").innerHTML = ids.map(id => `<img data-ph="${esc(id)}" alt="" width="160" height="160">`).join("");
    fillThumbs($("cat-qaph"));
    $("cat-qaname").value = ""; $("cat-qaname").placeholder = fill(T.auto_name, { n: Math.max(S.seq || 0, S.items.length) + 1 });
    $("cat-qaeach").hidden = ids.length < 2; $("cat-qaeach").textContent = fill(T.qa_each, { n: ids.length });
    qaRooms();
    $("cat-qa").scrollIntoView({ block: "start" });
    $("cat-qaname").focus({ preventScroll: true });
  });
  // 撮るときの置き場所（部屋・箱）：片付けは部屋ごとに回るので、前に入れた場所を次の品にも残す（UX_PRINCIPLES 5-2「場所ごと」）
  function qaRooms() {
    const seen = new Map();
    S.items.slice().sort((a, b) => (b.c || 0) - (a.c || 0)).forEach(y => { if (y.room && !seen.has(y.room)) seen.set(y.room, 1); });
    const rs = [...seen.keys()];
    $("cat-qaroom").value = S.qroom && rs.concat([S.qroom]).includes(S.qroom) ? S.qroom : "";
    $("cat-qarooms").innerHTML = rs.slice(0, 6).map(r => `<button type="button" class="chip" data-room="${esc(r)}" aria-pressed="${r === $("cat-qaroom").value}">${esc(r)}</button>`).join("");
    $("cat-qarooms").hidden = !rs.length;
    $("f-rooms").innerHTML = rs.map(v => `<option value="${esc(v)}">`).join("");
  }
  $("cat-qarooms").addEventListener("click", e => { const b = e.target.closest("[data-room]"); if (!b) return; const on = $("cat-qaroom").value !== b.dataset.room; $("cat-qaroom").value = on ? b.dataset.room : ""; $("cat-qarooms").querySelectorAll("[data-room]").forEach(y => y.setAttribute("aria-pressed", String(on && y === b))); });
  $("cat-qaroom").addEventListener("input", () => { const v = $("cat-qaroom").value.trim(); $("cat-qarooms").querySelectorAll("[data-room]").forEach(y => y.setAttribute("aria-pressed", String(y.dataset.room === v))); });
  function newItem(name, ph, room) {
    const now = Date.now();
    const x = { id: rid(), mv: MV, c: now, u: now, name: name || autoName(), st: "keep", ph };
    if (room) x.room = room;
    S.items.push(x);
    if (!changed(1)) { S.items.pop(); return null; }
    sig("catalog_add", "unknown"); sig("catalog_quick", ph.length ? "photo" : "none");
    return x;
  }
  async function dropQA() { if (QA) for (const id of QA.ids) { await phDel(id).catch(() => {}); forget(id); } QA = null; }
  function qaAdd(each, more) {
    if (!QA) return;
    const name = $("cat-qaname").value.trim().slice(0, 200), room = $("cat-qaroom").value.trim().slice(0, 100), ids = QA.ids;
    QA = null;
    S.qroom = room;
    let xs = [];
    if (each) xs = ids.map((id, i) => newItem(i === 0 ? name : "", [{ id, k: "whole" }], room));
    else xs = [newItem(name, ids.map((id, i) => ({ id, k: i === 0 ? "whole" : "other" })), room)];
    xs = xs.filter(Boolean);
    $("cat-qa").hidden = true;
    askPersist();
    if (more && xs[0]) { edit(xs[0].id); return; }
    show("list");
    msg((xs.length > 1 ? fill(T.qa_added_n, { n: xs.length }) : xs[0] ? fill(T.qa_added, { n: nameOf(xs[0]) }) : T.store_full) + (xs[0] && room ? " " + fill(T.qa_room_set, { r: room }) : ""));
  }
  $("cat-qaadd").addEventListener("click", () => qaAdd(false, false));
  $("cat-qaeach").addEventListener("click", () => qaAdd(true, false));
  $("cat-qamore").addEventListener("click", () => qaAdd(false, true));
  $("cat-qacancel").addEventListener("click", async () => { await dropQA(); show("list"); });
  $("cat-qaname").addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); qaAdd(false, false); } });
  // 写真の無いタイルの「写真を撮る」：その品に写真を入れる（全体の写真として）
  $("cat-phq").addEventListener("change", async e => {
    const files = [...(e.target.files || [])]; e.target.value = "";
    const x = S.items.find(y => y.id === phTarget); phTarget = null;
    if (!files.length || !x) return;
    const ids = await takePhotos(files, "cat-msg");
    if (!ids.length) return;
    x.ph = (x.ph || []).concat(ids.map((id, i) => ({ id, k: !x.ph.length && i === 0 ? "whole" : "other" }))); x.u = Date.now();
    changed(0); drawList(); msg(fill(T.ph_added, { n: nameOf(x) })); askPersist();
  });

  // ---------- 品の記録（入力） ----------
  let E = null;   // 編集中：{x: 下書き, isNew, added: [写真のid], removed: [写真のid]}
  const F = ["name", "cat", "band", "st", "maker", "marks", "boxi", "story", "storyby", "h", "w", "d", "cond", "condn", "period", "prov", "room", "bx", "heir", "notes", "aprp", "aprby", "aprd", "askp", "pv", "acqv", "acqs", "acqm", "acqc", "acqdoc", "kiln", "repair", "acqw", "sellto"];   // sellto：売るときの相談先（もしものための一覧。2027-01-01）   // kiln・repair・acqw：コレクター向け（窯・産地、直し、買った所）
  const FID = { "sold-d": "soldd", "sold-p": "soldp", "acq-d": "acqd", "acq-p": "acqp" };
  function edit(id, preset) {
    const x0 = id && S.items.find(y => y.id === id);
    const x = x0 ? JSON.parse(JSON.stringify(x0)) : Object.assign({ id: rid(), st: "keep", ph: [], mv: MV }, preset || {});
    E = { x, isNew: !x0, added: [], removed: [] };
    if (x0) { S.last = x0.id; S.hint1 = 1; persistLS(); } $("cat-resume").hidden = true;
    if (!undoFn) { clearTimeout(toastT); $("cat-toast").hidden = true; }
    $("f-cat").innerHTML = catOptions(x.cat || "", false);
    $("f-makers").innerHTML = C.makers.map(m => `<option value="${esc(m.n)}">`).join("");
    const uniq = k => [...new Set(S.items.map(y => y[k]).filter(Boolean))];
    $("f-rooms").innerHTML = uniq("room").map(v => `<option value="${esc(v)}">`).join("");
    $("f-heirs").innerHTML = uniq("heir").map(v => `<option value="${esc(v)}">`).join("");
    $("f-bxs").innerHTML = uniq("bx").map(v => `<option value="${esc(v)}">`).join("");
    $("f-acqws").innerHTML = uniq("acqw").map(v => `<option value="${esc(v)}">`).join("");
    $("f-selltos").innerHTML = uniq("sellto").map(v => `<option value="${esc(v)}">`).join("");
    setTimeout(mlink, 0);
    F.forEach(k => { const el = $("f-" + k); if (el && k !== "band") el.value = x[k] != null ? x[k] : ""; });
    Object.entries(FID).forEach(([f, k]) => { $("f-" + f).value = x[k] != null ? x[k] : ""; });
    $("f-acq-p").value = yen3($("f-acq-p").value);
    bandSel(x.band || "");
    const uk = new Set(x.unk || []);
    document.querySelectorAll(".cat-unkc").forEach(c => { c.checked = uk.has(c.dataset.f); });
    drawRes(x.res || []);
    const dc = decOf(x);
    $("f-dec").value = dc.s; $("f-ag").value = dc.ag || "hold"; $("f-decr").value = dc.r || ""; $("f-decd").value = dc.d || today(); $("f-decby").value = dc.by || S.me || "";
    drawDl(x); decChips();
    $("sec-acq").open = !!(x.acq || x.acqs || x.acqv || x.acqw || x.acqd || x.acqp);
    $("sec-dec").open = !!x0;
    // 新しく書く品は名前が先：決めたことは場所の節の前へ（たたんで）。開いた品は名前の前（写真のすぐ下）に戻す
    if (x0) document.querySelector(".cat-namel").before($("sec-dec")); else $("sec-place").before($("sec-dec"));   // 新しく書く品は名前から。開いた品は決めたことのボタンが写真のすぐ下   // 買った品：記録の節を開いておく
    $("f-wish").hidden = !wishOf(x).length; $("f-wish").textContent = wishOf(x).length ? `${T.w_all_h}：${wishTxt(x, true)}` + (needTalk(x) ? `（${T.w_talk_h}）` : "") : "";
    $("f-del").hidden = !x0; $("f-print").hidden = !x0;
    // 保存の形は1つ：すでにある品は書いたそばから自動で保存し、下のボタンは「閉じる」だけ。新しく書く品は「記録する／やめる」
    $("f-submit").textContent = x0 ? T.closeb : T.save; $("f-cancel").hidden = !!x0; $("f-saved").textContent = x0 ? T.autosave_note : "";
    drawPhotos();
    soldBox();
    TABS.forEach(t => { $("pane-" + t).hidden = true; });
    $("cat-qa").hidden = true;
    $("cat-ed").hidden = false; fab();
    $("cat-ed-h").textContent = x0 ? nameOf(x) : T.new_h;
    const i = ORDER.indexOf(x.id);
    $("cat-prev").disabled = !x0 || i <= 0; $("cat-next").disabled = !x0 || i < 0 || i >= ORDER.length - 1;
    $("cat-prev").hidden = $("cat-next").hidden = !x0;   // 新しく書くときは前後の品を出さない
    $("f-next").hidden = $("cat-next").disabled;   // 親指の届く下の帯にも「次の品」（決めたことを続けて付けるとき）
    drawViewer();
    if (RS && RS.editorOpened) RS.editorOpened(x.id, !x0);
    $("cat-ed").scrollIntoView({ block: "start" });
    $("cat-ed-h").focus({ preventScroll: true });
  }
  // 大きな写真：横にすべらせて写真を替える。端の写真からさらにすべらせると前・次の品へ
  async function drawViewer() {
    const ps = E ? E.x.ph : [];
    const vs = $("cat-vs");
    vs.innerHTML = ps.length ? ps.map(p => `<figure class="cat-vf"><img data-full="${esc(p.id)}" alt="" width="800" height="800"><figcaption>${esc((T.ph_kinds.find(k => k[0] === p.k) || [, ""])[1])}</figcaption></figure>`).join("")
      : `<label class="cat-vnone" for="phf-whole">${CAM}<span>${esc(T.vw_none)}</span></label>`;
    vs.scrollLeft = 0; vpos();
    const id0 = E && E.x.id;
    for (const im of vs.querySelectorAll("img[data-full]")) {
      const t = await thumbURL(im.dataset.full); if (t && !im.src) im.src = t;   // 先に小さな写真、あとで大きな写真
      const u = await fullURL(im.dataset.full); if (!E || E.x.id !== id0) { if (u) URL.revokeObjectURL(u); return; }
      if (u) { im.src = u; im.dataset.big = u; }
    }
  }
  function vpos() {
    const vs = $("cat-vs"), n = vs.querySelectorAll(".cat-vf").length;
    const i = n ? Math.min(n, Math.round(vs.scrollLeft / Math.max(1, vs.clientWidth)) + 1) : 0;
    $("cat-vpos").textContent = n ? fill(T.vw_pos, { i, n }) : "";
  }
  $("cat-vs").addEventListener("scroll", () => requestAnimationFrame(vpos), { passive: true });
  let tx0 = null;
  $("cat-vs").addEventListener("touchstart", e => { tx0 = e.touches.length === 1 ? [e.touches[0].clientX, e.touches[0].clientY, $("cat-vs").scrollLeft] : null; }, { passive: true });
  $("cat-vs").addEventListener("touchend", e => {
    if (!tx0) return;
    const vs = $("cat-vs"), dx = e.changedTouches[0].clientX - tx0[0], dy = e.changedTouches[0].clientY - tx0[1];
    const atEnd = tx0[2] + vs.clientWidth >= vs.scrollWidth - 4, atStart = tx0[2] <= 4;
    tx0 = null;
    if (Math.abs(dx) < 60 || Math.abs(dy) > Math.abs(dx)) return;
    if (dx < 0 && atEnd) step(1); else if (dx > 0 && atStart) step(-1);
  }, { passive: true });
  $("cat-vs").addEventListener("keydown", e => {
    const vs = $("cat-vs");
    if (e.key === "ArrowRight") { e.preventDefault(); if (vs.scrollLeft + vs.clientWidth >= vs.scrollWidth - 4) step(1); else vs.scrollBy({ left: vs.clientWidth }); }
    if (e.key === "ArrowLeft") { e.preventDefault(); if (vs.scrollLeft <= 4) step(-1); else vs.scrollBy({ left: -vs.clientWidth }); }
  });
  // 前・次の品：いまの品を記録してから開く
  async function step(d) {
    if (!E || E.isNew) return;
    const i = ORDER.indexOf(E.x.id), j = i + d;
    if (i < 0 || j < 0 || j >= ORDER.length) return;
    if (await saveEdit(true)) edit(ORDER[j]);
  }
  $("cat-prev").addEventListener("click", () => step(-1));
  $("cat-next").addEventListener("click", () => step(1));
  $("f-next").addEventListener("click", () => step(1));
  function bandSel(v) {
    const c = CAT[$("f-cat").value];
    const box = $("f-bandbox");
    if (!c || !c.b.length) { box.hidden = true; $("f-band").innerHTML = ""; drawValue(); return; }
    box.hidden = false;
    $("f-band").innerHTML = `<option value="">${esc(T.f_band_unk)}</option>` + c.b.map(b => `<option value="${esc(b.id)}"${b.id === v ? " selected" : ""}>${esc(b.g)}</option>`).join("");
    drawValue();
  }
  function soldBox() { $("f-soldbox").hidden = $("f-st").value !== "sold"; $("f-askbox").hidden = $("f-dec").value !== "sell"; }
  function drawDl(x) {
    const a = Array.isArray(x.dl) ? x.dl : [];
    $("f-dlbox").hidden = !a.length;
    $("f-dl").innerHTML = a.slice().reverse().map(e => `<li><b>${esc(T.dec[e.s] || e.s)}</b>（${esc((T.ag[e.ag] || "").replace(/（.*$|\s*\(.*$/, ""))}）${e.d ? " " + esc(e.d) : ""}${e.by ? " · " + esc(e.by) : ""}${e.r ? `<br><small>${esc(e.r)}</small>` : ""}</li>`).join("");
  }
  function drawValue() {
    const cid = $("f-cat").value, c = CAT[cid], bid = $("f-band").value;
    const ivory = isIvory(Object.fromEntries(["name", "notes", "marks", "boxi", "story", "prov", "condn", "maker"].map(k => [k, ($("f-" + k) || {}).value || ""])));
    const b = c && !ivory ? bandOf({}, cid, bid) : null;
    let h = "";
    if (ivory) {
      h = `${esc(T.ivory_band)} <a href="${esc(T.ivory_href)}">${esc(T.ivory_a)}</a>`;
    } else if (b) {
      h = `<span class="cat-fvh">${esc(T.band_h)}</span><br><b>${esc(rng(b.lo, b.hi))}</b> <span>${esc(fill(T.band_of, { cat: c.n, d: b.d }))}</span>`;
      if (b.whole) h += `<br><small>${esc(T.band_unknown_g)}</small>`;
      if (b.b && b.b.k !== "typical" && T.band_k[b.b.k]) h += `<br><small>${esc(T.band_k[b.b.k])}</small>`;
      if (b.b && b.b.tail) h += `<br><small>${esc(T.band_tail)}</small>`;
      if (b.b && b.b.cp) h += `<br><small>${esc(T.band_cp1)}</small>`;
      const cb = copyBand(cid);
      if (cb && !(b.b && b.b.cp === 2)) h += `<br><small>${esc(fill(T.band_cp2, { r: cb }))}</small>`;
      h += `<br><small>${esc(T.disc)}</small>`;
    } else if (c) {
      const ex = bid && c.b.find(y => y.id === bid);
      h = esc(T.noband) + (ex && ex.r ? ` <small>（${esc(ex.r)}）</small>` : "");
    }
    $("f-value").innerHTML = h;
    $("f-bandnote").textContent = "";
    const links = [];
    if (c) links.push(`<a href="${esc(c.href)}">${esc(T.item_link)}</a>`);
    links.push(`<a href="${esc(C.idh)}">${esc(T.id_link)}</a>`);
    if (c && c.sp) links.push(spLink(E.x.id, cid));
    $("f-links").innerHTML = links.join(" · ");
  }
  $("f-cat").addEventListener("change", () => bandSel(""));
  $("f-band").addEventListener("change", drawValue);
  ["name", "notes", "marks", "boxi", "story", "prov", "condn", "maker"].forEach(k => { const el = $("f-" + k); if (el) el.addEventListener("input", () => { if (IVORY.test(el.value) || $("f-value").querySelector("a[href$='restricted.html']")) drawValue(); }); });
  $("f-st").addEventListener("change", soldBox);
  function decChips() { document.querySelectorAll(".cat-decb [data-dec]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.dec === $("f-dec").value))); }
  $("f-dec").addEventListener("change", () => { soldBox(); $("f-decd").value = today(); decChips(); });
  // 決めたことのボタンは押すとすぐ保存（押す回数を減らす。画面は開いたまま。変えるのもボタン1つ）
  document.querySelector(".cat-decb").addEventListener("click", async e => {
    const b = e.target.closest("[data-dec]"); if (!b || !E || $("f-dec").value === b.dataset.dec) return;
    const prevV = $("f-dec").value, prevDl = JSON.parse(JSON.stringify(E.x.dl || [])), prevOwn = E.dlOwn, id = E.x.id;
    $("f-dec").value = b.dataset.dec; $("f-dec").dispatchEvent(new Event("change"));
    if (E.isNew) return;   // 新しく書く品は「記録する」で
    // 押し間違えても「取り消す」で前の決めたことと記録に戻せる（UX_PRINCIPLES 5-1。記録に押し間違いの行を残さない）
    if (await autosave()) {
      drawDl(E.x);
      toast(fill(T.dec_saved, { d: T.dec[b.dataset.dec] }), async () => {
        if (!E || E.x.id !== id) return;
        $("f-dec").value = prevV; $("f-dec").dispatchEvent(new Event("change"));
        E.x.dl = prevDl; E.dlOwn = prevOwn;
        if (await autosave()) { drawDl(E.x); toast(T.undone); }
      });
    }
  });

  function drawPhotos() {
    document.querySelectorAll(".cat-ph").forEach(box => {
      const k = box.dataset.kind, ps = E.x.ph.filter(p => p.k === k);
      box.querySelector(".cat-phs").innerHTML = ps.map(p => `<span class="cat-phi"><img data-ph="${esc(p.id)}" alt="" width="96" height="96">` +
        `<button type="button" class="ghost cat-phdel" data-id="${esc(p.id)}">${esc(T.ph_del)}</button></span>`).join("");
      fillThumbs(box);
    });
  }
  document.querySelectorAll(".cat-phf").forEach(inp => inp.addEventListener("change", async () => {
    const files = [...(inp.files || [])]; inp.value = "";
    if (!files.length || !E) return;
    msg(T.ph_busy, "cat-phmsg");
    for (const f of files) {
      let ph;
      try { ph = await makePhoto(f); } catch (e) { msg(T.ph_bad, "cat-phmsg"); continue; }
      const id = "p" + rid();
      try { await phPut({ id, full: ph.full, thumb: ph.thumb }); } catch (e) { msg(T.store_full, "cat-phmsg"); return; }
      E.x.ph.push({ id, k: inp.dataset.kind }); E.added.push(id);
      msg("", "cat-phmsg");
    }
    drawPhotos(); drawViewer();
    askPersist(); autosaveSoon();
  }));
  $("cat-f").addEventListener("click", e => {
    const b = e.target.closest(".cat-phdel"); if (!b || !E) return;
    E.x.ph = E.x.ph.filter(p => p.id !== b.dataset.id); E.removed.push(b.dataset.id); drawPhotos(); drawViewer(); autosaveSoon();
  });
  // 調べた結果と出典：行ごとに「分かったこと」と「出典のアドレス」
  function drawRes(rs) {
    $("f-res").innerHTML = rs.map((r, i) => `<li class="cat-resi"><label>${esc(T.res_t)}<textarea class="res-t" rows="2">${esc(r.t || "")}</textarea></label>` +
      `<label>${esc(T.res_u)}<input class="res-u" type="url" inputmode="url" autocomplete="off" value="${esc(r.u || "")}"></label>` +
      `<button type="button" class="ghost res-del" data-i="${i}">${esc(T.res_del)}</button></li>`).join("");
  }
  function readRes() {
    let bad = false;
    const rs = [...document.querySelectorAll("#f-res .cat-resi")].map(li => {
      const t = li.querySelector(".res-t").value.trim().slice(0, 2000); let u = li.querySelector(".res-u").value.trim().slice(0, 600);
      if (u && !/^https?:\/\/[^\s]+$/i.test(u)) { bad = true; u = ""; }
      return { t, u };
    }).filter(r => r.t || r.u);
    return { rs, bad };
  }
  $("f-resadd").addEventListener("click", () => { const r = readRes().rs; r.push({ t: "", u: "" }); drawRes(r); const ts = document.querySelectorAll("#f-res .res-t"); ts[ts.length - 1].focus(); });
  $("f-res").addEventListener("click", e => { const b = e.target.closest(".res-del"); if (!b) return; const lis = [...document.querySelectorAll("#f-res .cat-resi")]; lis[+b.dataset.i].remove(); drawRes(readRes().rs); });
  function readForm() {
    const x = E.x;
    F.forEach(k => { const el = $("f-" + k); if (el) x[k] = el.value.trim(); });
    Object.entries(FID).forEach(([f, k]) => { x[k] = $("f-" + f).value.trim(); });
    x.acqp = digits(x.acqp);   // 「38,000」「３８０００」も数に
    ["h", "w", "d", "acqp", "soldp", "aprp", "askp"].forEach(k => { x[k] = x[k] === "" ? "" : Math.max(0, Number(x[k]) || 0); });
    x.unk = [...document.querySelectorAll(".cat-unkc:checked")].map(c => c.dataset.f);
    const r = readRes(); x.res = r.rs; E.resBad = r.bad;
    // 決めたこと：前の記録と違えば、日付と頭文字つきで1行足す
    const ne = { s: $("f-dec").value, ag: $("f-ag").value, r: $("f-decr").value.trim().slice(0, 500), d: $("f-decd").value || today(), by: $("f-decby").value.trim().slice(0, 3) };
    const pe = decOf(x), dl = Array.isArray(x.dl) ? x.dl.slice() : [];
    if (ne.s !== pe.s || ne.ag !== (pe.ag || "hold") || ne.r !== (pe.r || "") || (dl.length && ne.by !== (pe.by || ""))) { if (dl.length || ne.s !== "undecided" || ne.r) { if (E.dlOwn && dl.length) dl[dl.length - 1] = ne; else dl.push(ne); E.dlOwn = true; E.decNew = ne.s; } }
    x.dl = dl;
    return x;
  }
  // 記録する（stay：前・次の品へ移るときは一覧に戻らない）。記録できたら true
  // 自動の保存（すでにある品だけ。書くのをやめて0.7秒後。決めたことのボタンはすぐ）
  let asT = 0;
  function autosaveSoon() { if (!E || E.isNew) return; clearTimeout(asT); asT = setTimeout(autosave, 700); }
  async function autosave() {
    clearTimeout(asT);
    if (!E || E.isNew) return false;
    const x = readForm();
    if (!x.name) return false;
    if (x.st === "sold") { const old = S.items.find(y => y.id === x.id); if (!old || old.st !== "sold" || !x.soldb) { const b = bandOf(x); x.soldb = b ? { lo: b.lo, hi: b.hi, d: b.d } : null; if (!x.soldd) x.soldd = today(); } } else x.soldb = null;
    x.u = Date.now();
    const idx = S.items.findIndex(y => y.id === x.id); if (idx < 0) return false;
    const prev = S.items[idx];
    S.items[idx] = JSON.parse(JSON.stringify(x));
    if (!changed(0)) { S.items[idx] = prev; return false; }
    for (const id of E.removed) { await phDel(id).catch(() => {}); forget(id); if (RS) RS.photoGone(id); }
    E.removed = []; E.added = [];
    if (E.decNew) { sig("catalog_decide", E.decNew); const by = decOf(x).by; if (by && by !== S.me) { S.me = by; persistLS(); } E.decNew = null; }
    $("f-saved").textContent = "✓ " + T.saved_auto;
    drawSum();
    return true;
  }
  $("cat-f").addEventListener("input", autosaveSoon);
  $("cat-f").addEventListener("change", autosaveSoon);
  async function saveEdit(stay) {
    if (!E) return false;
    const x = readForm();
    if (!x.name && !x.cat && !x.ph.length) { msg(T.need_one, "cat-phmsg"); $("f-name").focus(); return false; }
    if (!x.name) x.name = autoName();
    const old = S.items.find(y => y.id === x.id);
    if (x.st === "sold" && (!old || old.st !== "sold" || !x.soldb)) { const b = bandOf(x); x.soldb = b ? { lo: b.lo, hi: b.hi, d: b.d } : null; if (!x.soldd) x.soldd = today(); }
    if (x.st !== "sold") { x.soldb = null; }
    x.u = Date.now(); if (!x.c) x.c = x.u;
    const idx = S.items.findIndex(y => y.id === x.id);
    if (idx >= 0) S.items[idx] = x; else S.items.push(x);
    if (!changed(E.isNew ? 1 : 0)) { if (idx < 0) S.items.pop(); return false; }
    for (const id of E.removed) { await phDel(id).catch(() => {}); forget(id); if (RS) RS.photoGone(id); }
    if (RS && RS.editorClosed) RS.editorClosed();
    if (E.isNew) sig("catalog_add", x.cat || "unknown");
    if (E.decNew) { sig("catalog_decide", E.decNew); const by = decOf(x).by; if (by && by !== S.me) { S.me = by; persistLS(); } }
    const was = E.isNew, E0bad = E.resBad;
    E = null;
    msg(fill(was ? T.saved_add : T.saved_edit, { n: nameOf(x) }) + (E0bad ? " " + T.res_bad : ""));
    askPersist();
    if (stay) return true;
    show("list");
    $("cat-sum-h").scrollIntoView({ block: "start" });
    return true;
  }
  $("cat-f").addEventListener("submit", e => { e.preventDefault(); saveEdit(false); });
  $("cat-undo").addEventListener("click", () => { const f = undoFn; undoFn = null; clearTimeout(toastT); $("cat-toast").hidden = true; if (f) f(); });
  async function cancelEdit() {
    if (E) for (const id of E.added) { await phDel(id).catch(() => {}); forget(id); }
    E = null; show(cur);
  }
  $("f-cancel").addEventListener("click", cancelEdit);
  $("f-del").addEventListener("click", async () => {
    if (!E) return;
    const x = S.items.find(y => y.id === E.x.id); if (!x) return;
    const pos = S.items.indexOf(x), added = E.added.slice();
    S.items = S.items.filter(y => y !== x);
    changed(0);
    E = null; show("list");
    // 7秒のあいだは「取り消す」で戻せる。写真とアカウントの側は、そのあとで消す
    let done = false;
    const gone = async () => { if (done) return; done = true; for (const p of (x.ph || []).concat(added.map(id => ({ id })))) { await phDel(p.id).catch(() => {}); forget(p.id); if (RS) RS.photoGone(p.id); } if (RS) RS.itemGone(x.id); };
    const undo = () => { if (done) return; done = true; S.items.splice(Math.min(pos, S.items.length), 0, x); changed(0); draw(); toast(T.undone); };
    undo.expire = gone;
    $("cat-msg").textContent = fill(T.removed, { n: nameOf(x) });
    toast(fill(T.removed, { n: nameOf(x) }), undo);
    addEventListener("pagehide", gone, { once: true });
  });
  $("cat-addtxt").addEventListener("click", () => edit(null));
  $("cat-emtxt").addEventListener("click", () => edit(null));
  $("f-maker").addEventListener("input", mlink);
  $("cat-emimp").addEventListener("click", () => $("cat-imp").click());   // 控えのファイル（もしものときの戻し方の3つ目）

  // ---------- 棒の図（内訳）：点数の横棒（値段の合計は出さない）。1系列なので凡例なし。ポインター・キーで値、表でも同じ値 ----------
  const tip = document.createElement("div"); tip.className = "cat-tip"; tip.hidden = true; tip.setAttribute("role", "status"); document.body.appendChild(tip);
  function nice(v) { if (v <= 0) return 1; const p = Math.pow(10, Math.floor(Math.log10(v))), f = v / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p; }
  function countChart(rows, label) {
    if (!rows.length) return `<p class="hint">${esc(T.mix_none)}</p>`;
    const max = Math.max(...rows.map(r => r.n));
    return `<figure class="cat-chart" role="group" aria-label="${esc(label)}"><ul class="cat-bars">` + rows.map(r => {
      const t = `${r.name}: ${nItems(r.n)}`;
      return `<li><div class="cat-bl"><span class="cat-bn">${esc(r.name)}</span><span class="cat-bv">${esc(nItems(r.n))}</span></div>` +
        `<div class="cat-bt cbar" tabindex="0" role="img" aria-label="${esc(t)}" data-tip="${esc(t)}"><span class="cb" style="left:0;width:max(6px,${(100 * r.n / max).toFixed(2)}%)"></span></div></li>`;
    }).join("") + `</ul></figure>`;
  }
  function showTip(el, ev) {
    tip.textContent = el.dataset.tip; tip.hidden = false;
    const r = el.getBoundingClientRect(), px = ev && ev.clientX != null ? ev.clientX : r.left + r.width / 2;
    tip.style.left = Math.max(8, Math.min(window.innerWidth - tip.offsetWidth - 8, px - tip.offsetWidth / 2)) + window.scrollX + "px";
    tip.style.top = (r.top + window.scrollY - tip.offsetHeight - 6) + "px";
  }
  document.addEventListener("pointerover", e => { const b = e.target.closest && e.target.closest("[data-tip]"); if (b) showTip(b, e); });
  document.addEventListener("pointerout", e => { if (e.target.closest && e.target.closest("[data-tip]")) tip.hidden = true; });
  document.addEventListener("focusin", e => { const b = e.target.closest && e.target.closest("[data-tip]"); if (b) showTip(b); else tip.hidden = true; });
  function table(cols, rows, cap) {
    return `<div class="tw"><table class="vt cat-tab">${cap ? `<caption class="vh">${esc(cap)}</caption>` : ""}<thead><tr>${cols.map(c => `<th scope="col">${esc(c)}</th>`).join("")}</tr></thead><tbody>` +
      rows.map(r => `<tr>${r.map((v, i) => i === 0 ? `<th scope="row">${v}</th>` : `<td>${v}</td>`).join("")}</tr>`).join("") + `</tbody></table></div>`;
  }
  const PER = Object.fromEntries(T.periods);
  function groups(by, xs) {
    const key = x => by === "cat" ? (x.cat || "") : by === "maker" ? (x.maker || "") : by === "period" ? (x.period || "") : (x.room || "");
    const lab = k => k === "" ? T.unset : by === "cat" ? catName(k) : by === "period" ? (PER[k] || k) : k;
    const m = new Map();
    xs.forEach(x => { const k = key(x); m.set(k, (m.get(k) || 0) + 1); });
    return [...m.entries()].map(([k, n]) => ({ name: lab(k), n })).sort((a, b) => b.n - a.n || a.name.localeCompare(b.name, L));
  }
  let mixBy = "cat";
  function drawMix() {
    const xs = active(), gs = groups(mixBy, xs);
    const lab = (T.mix.find(m => m[0] === mixBy) || [])[1];
    const unset = gs.find(g => g.name === T.unset);
    const note = unset ? `<p class="hint cat-unset">${esc(fill(T.mix_unset, { k: lab, n: unset.n }))}</p>` : "";
    $("cat-mix").innerHTML = countChart(gs.filter(g => g !== unset), `${T.mix_h}: ${lab}`) + note +
      `<details class="cat-tdet"><summary>${esc(T.mix_table)}</summary>` + table([lab].concat(T.mix_cols.slice(1)), gs.map(g => [esc(g.name), g.n])) + `</details>`;
  }
  $("cat-mixby").addEventListener("click", e => {
    const b = e.target.closest("[data-by]"); if (!b) return;
    mixBy = b.dataset.by;
    $("cat-mixby").querySelectorAll("[data-by]").forEach(y => y.setAttribute("aria-pressed", y === b ? "true" : "false"));
    drawMix();
  });
  document.addEventListener("click", e => { const b = e.target.closest(".linkb.cat-open"); if (b) edit(b.dataset.id); });

  // ---------- 目安の移り変わり（実際に見直した日付の点だけ） ----------
  function histChart(c, b, pts) {
    const W = 320, H = 150, pl = 8, pr = 8, pt = 10, pb = 26;
    const max = nice(Math.max(...pts.map(p => p[2])) * 1.05);
    const ds = pts.map(p => Date.parse(p[0]));
    const d0 = Math.min(...ds), d1 = Math.max(...ds);
    const X = d => pts.length < 2 ? W / 2 : pl + 24 + (W - pl - pr - 48) * (d - d0) / Math.max(1, d1 - d0);
    const Y = v => pt + (H - pt - pb) * (1 - v / max);
    let g = `<line x1="${pl}" x2="${W - pr}" y1="${Y(0)}" y2="${Y(0)}" class="cg"/><text x="${pl}" y="${Y(max) + 10}" class="ct">${esc(yen(max))}</text>`;
    if (pts.length > 1) {
      const area = pts.map((p, i) => `${X(ds[i]).toFixed(1)},${Y(p[2]).toFixed(1)}`).join(" ") + " " + pts.slice().reverse().map((p, i) => `${X(ds[pts.length - 1 - i]).toFixed(1)},${Y(p[1]).toFixed(1)}`).join(" ");
      g += `<polygon points="${area}" class="ca"/>`;
      g += `<polyline points="${pts.map((p, i) => `${X(ds[i]).toFixed(1)},${Y(p[2]).toFixed(1)}`).join(" ")}" class="cline"/>`;
      g += `<polyline points="${pts.map((p, i) => `${X(ds[i]).toFixed(1)},${Y(p[1]).toFixed(1)}`).join(" ")}" class="cline"/>`;
    }
    pts.forEach((p, i) => {
      const xx = X(ds[i]).toFixed(1), t = `${p[0]}: ${rng(p[1], p[2])}`;
      g += `<g tabindex="0" role="img" aria-label="${esc(t)}" data-tip="${esc(t)}"><line x1="${xx}" x2="${xx}" y1="${Y(p[2])}" y2="${Y(p[1])}" class="cline"/>` +
        `<circle cx="${xx}" cy="${Y(p[2])}" r="4.5" class="cdot"/><circle cx="${xx}" cy="${Y(p[1])}" r="4.5" class="cdot"/><circle cx="${xx}" cy="${(Y(p[1]) + Y(p[2])) / 2}" r="14" fill="transparent"/></g>`;
      if (i === 0 || i === pts.length - 1) g += `<text x="${xx}" y="${H - 8}" text-anchor="middle" class="ct">${esc(p[0])}</text>`;
    });
    const title = `${c.n}：${b.g}`;
    return `<figure class="cat-hc"><figcaption>${esc(title)}</figcaption><svg viewBox="0 0 ${W} ${H}" width="100%" role="group" aria-label="${esc(title)}">${g}</svg>` +
      (pts.length < 2 ? `<p class="hint">${esc(fill(T.hist_one, { d: pts[0][0] }))}</p>` : "") +
      `<details class="cat-tdet"><summary>${esc(T.mix_table)}</summary>${table(T.hist_cols, pts.map(p => [esc(p[0]), esc(yen(p[1])), esc(yen(p[2]))]))}</details></figure>`;
  }
  function drawHist() {
    const used = [...new Set(S.items.map(x => x.cat).filter(c => c && CAT[c] && CAT[c].b.length))];
    let h = "";
    used.forEach(cid => {
      const c = CAT[cid];
      const mine = new Set(S.items.filter(x => x.cat === cid).map(x => x.band).filter(Boolean));
      c.b.filter(b => b.lo != null && (!mine.size || mine.has(b.id))).forEach(b => { const pts = C.hist[`${cid}/${b.id}`]; if (pts && pts.length) h += histChart(c, b, pts); });
    });
    $("cat-hist").innerHTML = h ? `<div class="cat-hgrid">${h}</div>` : `<p class="hint">${esc(T.hist_none)}</p>`;
    drawWatch();
  }
  // ウォッチ：品目は目安の数字と確認日、作り手は案内の確認日を「前に見たとき」と比べる（この端末の中だけ）
  const wsig = k => { const [t, id] = k.split(":"); if (t === "cat") { const c = CAT[id]; return c ? c.asof + "|" + c.b.map(b => `${b.id}:${b.lo}-${b.hi}`).join(",") : ""; } const m = MK[id]; return m ? m.chk || "" : ""; };
  const wname = k => { const [t, id] = k.split(":"); return t === "cat" ? catName(id) : (MK[id] ? MK[id].n : id); };
  function drawWatch() {
    $("cat-wcat").innerHTML = `<option value="">${esc(T.watch_pick)}</option>` + C.cats.map(c => `<option value="${esc(c.id)}">${esc(c.n)}</option>`).join("");
    $("cat-wmk").innerHTML = `<option value="">${esc(T.watch_pick)}</option>` + C.makers.map(m => `<option value="${esc(m.id)}">${esc(m.n)}</option>`).join("");
    $("cat-watch").innerHTML = S.watch.length ? S.watch.map(w => {
      const ch = wsig(w.k) !== w.sig, b = w.k.startsWith("cat:") ? bandOf({}, w.k.slice(4), "") : null;
      return `<li class="${ch ? "ch" : ""}"><b>${esc(wname(w.k))}</b> ${b ? `<span>${esc(rng(b.lo, b.hi))}（${esc(b.d)}）</span>` : ""}` +
        `<span class="cat-wst">${esc(ch ? T.watch_changed : T.watch_same)}</span>` +
        (ch ? ` <button type="button" class="ghost cat-wseen" data-k="${esc(w.k)}">${esc(T.watch_seen)}</button>` : "") +
        ` <button type="button" class="ghost cat-wdel" data-k="${esc(w.k)}">${esc(T.watch_del)}</button></li>`;
    }).join("") : `<li class="hint">${esc(T.watch_none)}</li>`;
  }
  $("cat-wf").addEventListener("submit", e => {
    e.preventDefault();
    [["cat", $("cat-wcat").value], ["maker", $("cat-wmk").value]].forEach(([t, v]) => {
      if (!v) return;
      const k = `${t}:${v}`;
      if (!S.watch.some(w => w.k === k)) S.watch.push({ k, sig: wsig(k) });
    });
    changed(0); drawWatch();
  });
  $("cat-watch").addEventListener("click", e => {
    const s = e.target.closest(".cat-wseen"), d = e.target.closest(".cat-wdel");
    if (s) { const w = S.watch.find(y => y.k === s.dataset.k); if (w) w.sig = wsig(w.k); }
    if (d) S.watch = S.watch.filter(y => y.k !== d.dataset.k);
    if (s || d) { changed(0); drawWatch(); }
  });

  // ---------- 売るときの写真（scripts/antique_sellphoto.py。撮れた印は sellphoto.html が localStorage「tb_sellphoto」に品ごとに置く。送らない） ----------
  function spDone(id) { try { const o = JSON.parse(localStorage.getItem("tb_sellphoto") || "{}"); return Object.keys(((o || {})["c:" + id] || {}).s || {}).length; } catch (e) { return 0; } }
  function spLink(id, cid) {
    const c = CAT[cid]; if (!c || !c.sp) return "";
    return `<a class="cat-sp" href="${esc(c.sp)}&amp;c=${encodeURIComponent(id)}">${esc(fill(T.sp_link, { n: Math.min(spDone(id), c.spn), t: c.spn }))}</a>`;
  }

  // ---------- 売る・相続 ----------
  const cmpTxt = (v, b) => !b ? T.cmp_nob : v < b.lo ? T.cmp_below : v > b.hi ? T.cmp_above : T.cmp_in;
  const openB = x => `<button type="button" class="linkb cat-open" data-id="${esc(x.id)}">${esc(nameOf(x))}</button>`;
  function drawSell() {
    const cand = S.items.filter(x => !GONE.has(x.st || "keep") && decOf(x).s === "sell");
    $("cat-selll").hidden = !cand.length;
    document.querySelector(".cat-sellg").classList.toggle("cat-sellg0", !cand.length);
    $("cat-cand").innerHTML = cand.length ? table(T.cand_cols, cand.map(x => [openB(x) + (spLink(x.id, x.cat) ? "<br><small>" + spLink(x.id, x.cat) + "</small>" : "") + (LSTOK ? `<br><button type="button" class="btn ghost cat-lstb" data-lst="${esc(x.id)}">${esc(T.ls_b)}</button>` : ""), esc(catName(x.cat)), esc(bandText(x)) + (ownPrices(x) ? `<br><small>${esc(ownPrices(x))}</small>` : ""), esc(decLabel(x))])) : `<p class="hint">${esc(T.sell_none)}</p>`;
    const sold = S.items.filter(x => x.st === "sold");
    $("cat-real").innerHTML = sold.length ? table(T.real_cols, sold.map(x => {
      const b = x.soldb || bandOf(x), v = Number(x.soldp);
      return [openB(x), esc(x.soldd || ""), x.soldp !== "" && x.soldp != null ? esc(yen(v)) : "—", b ? esc(rng(b.lo, b.hi)) + (b.d ? ` <small>${esc(b.d)}</small>` : "") : "—", x.soldp !== "" && x.soldp != null ? esc(cmpTxt(v, b)) : "—"];
    })) : `<p class="hint">${esc(T.real_none)}</p>`;
  }

  // ---------- 手放すとき：品の記録から、出品前の確かめと出品文の下書き（2027-01-01） ----------
  // 下書きは日本のフリマ・オークション向けに日本語で作る。本物・鑑定・値段の言葉は入れない。由来・物語・買った値段・置き場所は入れない（家族の記録のまま）
  const LSTOK = L === "ja" || L === "en";
  const CJ = { good: "目立った傷や汚れはありません", minor: "小さな傷・汚れがあります", damage: "割れ・欠け・直しがあります" };
  function lstDraft(x) {
    const c = CAT[x.cat], cj = c ? (c.j || "").split("（")[0] : "", mk = (x.maker || "").trim(), nm = (x.name || "").trim();
    const title = [mk, cj && !nm.includes(cj.split("・")[0]) ? cj : "", nm].filter(Boolean).join(" ").slice(0, 40);
    const sz = [x.h && `高さ${x.h}cm`, x.w && `幅${x.w}cm`, x.d && `奥行${x.d}cm`].filter(Boolean).join(" × ");
    const box = x.boxi ? `${x.boxi}` : (x.bx ? "箱あり" : "");
    const L2 = [`${nm || cj || "品"}です。`, "",
      mk || x.kiln ? `■作者・窯：${[mk, x.kiln].filter(Boolean).join(" ／ ")}` : null, cj ? `■種類：${cj}` : null, x.period ? `■時代：${x.period}（分かる範囲で）` : null,
      `■大きさ：${sz || "【測って入れてください】"}`,
      `■状態：${x.cond && CJ[x.cond] ? CJ[x.cond] : "【状態を入れてください】"}${x.condn ? "。" + x.condn : ""}`,
      x.repair ? `■直し：${x.repair}` : null, x.marks ? `■印・銘：${x.marks}` : null, `■箱・付属品：${box || "【箱の有無を入れてください】"}`, "",
      "作者・時代は、分かる範囲で書いています。古い品のため、写真をよくご覧のうえご検討ください。"];
    return { title, body: L2.filter(s => s !== null).join("\n").trim() };
  }
  function lstChecks(x) {
    const c = CAT[x.cat], n = c && c.sp ? Math.min(spDone(x.id), c.spn) : 0, dmg = x.cond === "minor" || x.cond === "damage";
    return [
      c && c.sp ? { ok: n >= c.spn, t: fill(T.sp_link, { n, t: c.spn }), a: `<a class="cat-sp" href="${esc(c.sp)}&amp;c=${encodeURIComponent(x.id)}">${esc(n ? T.ls_more : T.ls_shoot)}</a>` } : { ok: (x.ph || []).length >= 3, t: fill(T.ls_ph, { n: (x.ph || []).length }) },
      { ok: !!(x.h || x.w || x.d), t: T.ls_sz }, { ok: !!x.cond && x.cond !== "unk", t: T.ls_cond },
      ...(dmg ? [{ ok: !!(x.condn || x.repair), t: T.ls_dmg }] : []),
      { ok: !!x.marks || (x.unk || []).includes("marks"), t: T.ls_marks }, { ok: !!(x.boxi || x.bx), t: T.ls_box }];
  }
  function drawLst(id) {
    const x = S.items.find(y => y.id === id), box = $("cat-lst"); if (!x || !box) { if (box) box.hidden = true; return; }
    const d = lstDraft(x), cs = lstChecks(x), left = cs.filter(c => !c.ok).length, mkId = (mkOf(x.maker) || {}).id || "";
    const lu = `${C.lst || "../ja/listing.html"}?item=${encodeURIComponent(x.cat || "")}${mkId ? "&maker=" + encodeURIComponent(mkId) : ""}`;
    box.innerHTML = `<h3 id="cat-lsth">${esc(fill(T.ls_h, { n: nameOf(x) }))}</h3>`
      + `<p class="cat-lsst">${esc(left ? fill(T.ls_left, { n: left }) : T.ls_all)}</p>`
      + `<ol class="cat-lsc">${cs.map(c => `<li class="${c.ok ? "ok" : "no"}"><span class="cat-lsm" aria-hidden="true">${c.ok ? "✓" : ""}</span><span>${esc(c.t)}<span class="vh">${esc(c.ok ? T.ls_okv : T.ls_nov)}</span></span>${c.a || (c.ok ? "" : `<button type="button" class="linkb cat-open" data-id="${esc(x.id)}">${esc(T.ls_fill)}</button>`)}</li>`).join("")}</ol>`
      + `<h4>${esc(T.ls_dh)}</h4><p class="hint">${esc(T.ls_dnote)}</p>`
      + `<label for="cat-lstt">${esc(T.ls_t)}</label><input id="cat-lstt" lang="ja" value="${esc(d.title)}" maxlength="40">`
      + `<label for="cat-lstd">${esc(T.ls_d)}</label><textarea id="cat-lstd" lang="ja" rows="12">${esc(d.body)}</textarea>`
      + `<p class="cat-lsa"><button type="button" class="btn" id="cat-lstcp">${esc(T.ls_copy)}</button> <a href="${esc(lu)}">${esc(T.ls_more_tool)}</a></p><p class="cat-msg" id="cat-lstm" role="status"></p>`;
    box.hidden = false;
  }
  document.addEventListener("click", async e => {
    const b = e.target.closest("[data-lst]");
    if (b) { drawLst(b.dataset.lst); sig("catalog_listing", "open"); const box = $("cat-lst"); box.scrollIntoView({ behavior: "smooth", block: "start" }); box.focus({ preventScroll: true }); return; }
    if (e.target.id === "cat-lstcp") {
      const txt = `${$("cat-lstt").value}\n\n${$("cat-lstd").value}`;
      try { await navigator.clipboard.writeText(txt); } catch (err) { $("cat-lstd").select(); try { document.execCommand("copy"); } catch (e2) { /* 選んだまま */ } }
      msg(T.ls_copied, "cat-lstm"); sig("catalog_listing", "copy");
    }
  });

  // ---------- 控え（書き出し・共有・読み込み＝足し合わせ） ----------
  function b64(blob) { return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error); r.readAsDataURL(blob); }); }
  function unb64(d) {
    const m = /^data:([^;,]+);base64,(.*)$/.exec(d || ""); if (!m) return null;
    const bin = atob(m[2]), u = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    return new Blob([u], { type: m[1] });
  }
  async function exportFile() {
    const ph = {};
    for (const x of S.items) for (const p of (x.ph || [])) {
      const r = await phGet(p.id).catch(() => null);
      if (r && r.full) ph[p.id] = await b64(r.full);
    }
    const data = { format: "tomobako-mokuroku", v: 1, site: "antique", at: new Date().toISOString(), items: S.items, watch: S.watch, opt: S.opt, ph };
    const text = JSON.stringify(data);
    const name = `tomobako-mokuroku-${today().replace(/-/g, "")}.json`;
    return { file: new File([text], name, { type: "application/json" }), n: S.items.length, mb: (text.length / 1048576).toFixed(1) };
  }
  function markBackup() { S.bk = { at: Date.now(), adds: 0, dirty: false }; persistLS(); drawSum(); }
  async function doShare() {
    const f = await exportFile();
    if (navigator.canShare && navigator.share && navigator.canShare({ files: [f.file] })) {
      try {
        await navigator.share({ files: [f.file], title: f.file.name });
        markBackup(); msg(T.bk_shared, "cat-bkmsg"); sig("catalog_export", "share"); return;
      } catch (e) { if (e && e.name === "AbortError") return; }
    }
    download(f);
  }
  function download(f) {
    const a = document.createElement("a"), u = URL.createObjectURL(f.file);
    a.href = u; a.download = f.file.name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(u), 4000);
    markBackup(); msg(fill(T.bk_done, { n: f.n, mb: f.mb }), "cat-bkmsg"); sig("catalog_export", "download");
  }
  $("cat-share").addEventListener("click", () => doShare().catch(() => msg(T.store_full, "cat-bkmsg")));
  $("cat-dl").addEventListener("click", async () => { try { download(await exportFile()); } catch (e) { msg(T.store_full, "cat-bkmsg"); } });
  async function merge(data) {
    if (!data || data.format !== "tomobako-mokuroku" || !Array.isArray(data.items)) throw new Error("format");
    let a = 0, u = 0, s = 0;
    const ph = data.ph || {};
    for (const inc of data.items) {
      if (!inc || !inc.id) continue;
      inc.ph = Array.isArray(inc.ph) ? inc.ph.filter(p => p && p.id) : [];
      mig(inc);
      const i = S.items.findIndex(y => y.id === inc.id), cur0 = i >= 0 ? S.items[i] : null;
      if (cur0 && (inc.u || 0) <= (cur0.u || 0)) { s++; continue; }
      for (const p of inc.ph) {
        const bl = unb64(ph[p.id]); if (!bl) continue;
        let th = null;
        try { const im = await decode(bl); th = await shrink(im, 320, 0.72); if (im.close) im.close(); } catch (e) { th = null; }
        await phPut({ id: p.id, full: bl, thumb: th || bl });
        forget(p.id);
      }
      if (cur0) {
        const keep = new Set(inc.ph.map(p => p.id));
        for (const p of (cur0.ph || [])) if (!keep.has(p.id)) { await phDel(p.id).catch(() => {}); forget(p.id); }
        S.items[i] = inc; u++;
      } else { S.items.push(inc); a++; }
    }
    (data.watch || []).forEach(w => { if (w && w.k && !S.watch.some(y => y.k === w.k)) S.watch.push(w); });
    changed(a);
    return { a, u, s };
  }
  $("cat-imp").addEventListener("change", async e => {
    const f = e.target.files && e.target.files[0]; e.target.value = "";
    if (!f) return;
    msg(T.imp_busy, "cat-bkmsg");
    try {
      // 表計算ソフトで保存し直した古い CSV は Shift_JIS のことがある：UTF-8 で読めなければ Shift_JIS で読む
      const buf = await f.arrayBuffer();
      let text;
      try { text = new TextDecoder("utf-8", { fatal: true }).decode(buf); } catch (err) { text = new TextDecoder("shift_jis").decode(buf); }
      let j = null;
      try { j = JSON.parse(text); } catch (err) { j = null; }
      let r;
      if (j && j.format === "tomobako-mokuroku") r = await merge(j);
      else {
        const list = j ? (Array.isArray(j) ? j : j.app === "tomobako-mylist" && Array.isArray(j.items) ? j.items : null) : fromCSV(text);
        if (!list) throw new Error("format");
        const o = await fromOld(list);
        if (!o.n && !o.dup) throw new Error("format");
        r = { a: o.n, u: 0, s: o.dup };
      }
      msg(fill(T.imp_done, r), "cat-bkmsg"); sig("catalog_import", "ok"); draw();
    } catch (err) { msg(err && err.name === "QuotaExceededError" ? T.store_full : T.imp_bad, "cat-bkmsg"); }
  });
  $("cat-clear").addEventListener("click", async () => {
    if (!confirm(T.clear_q)) return;
    S.items.forEach(x => (x.ph || []).forEach(p => forget(p.id)));
    S.items = []; S.watch = []; S.bk = { at: 0, adds: 0, dirty: false };
    persistLS();
    await phClear().catch(() => {});
    if (RS) await RS.deviceCleared();   // アカウントには残す：この端末だけログアウトする（しないと次の同期で戻ってくる）
    msg(T.cleared, "cat-bkmsg"); draw();
  });

  // ---------- 印刷 ----------
  const sizeTxt = x => [x.h && `${T.f_h} ${x.h}`, x.w && `${T.f_w} ${x.w}`, x.d && `${T.f_d} ${x.d}`].filter(Boolean).join(" × ") + (x.h || x.w || x.d ? " cm" : "");
  const COND = Object.fromEntries(T.cond);
  // カルテの値：空で「分からない」に印があれば「分からない」
  const kv = (x, k) => x[k] || ((x.unk || []).includes(k) ? T.unk : "");
  const resTxt = x => (x.res || []).map(r => [r.t, r.u].filter(Boolean).join(" — ")).join("\n");
  function printMode(cls) {
    document.body.classList.add(cls);
    const off = () => { document.body.classList.remove(cls); window.removeEventListener("afterprint", off); };
    window.addEventListener("afterprint", off);
    setTimeout(() => window.print(), 300);
  }
  // 家族向けの紙の目安の欄：設定で出さない品は「—」。出す品は本物の場合の目安と、本人が入れた額
  const famBand = x => famPrice(x) ? [bandOf(x) ? bandText(x) : "", ownPrices(x)].filter(Boolean).join(" / ") || T.noband : "—";
  // 目的ごとの紙（どれも合計は出さない）：家族の話し合い用・相談・鑑定の資料用（値段なし）・引っ越し・保険用
  const cell = v => `<td class="cat-pre">${esc(v || "")}</td>`;
  // もしものための一覧（2027-01-01）：品・いわれ・買った値段（持ち主の画面で、載せる設定のときだけ。合計は出さない）・譲りたい人・売るときの相談先・決めたこと。
  // 家族の共有の目録にあるので、家族の端末からも同じ一覧を印刷できる。いちばん上に「家族へのひとこと」（S.opt.mn）
  const isOwner = () => !(RS && RS.member && RS.member());
  const shortS = (s, n) => s && s.length > n ? s.slice(0, n) + "…" : (s || "");
  function drawMoshi() {
    const mn = $("cat-mn"); if (!mn) return;
    if (document.activeElement !== mn) mn.value = S.opt.mn || "";
    const live = S.items.filter(x => fkey(x) !== "gone");
    $("cat-mp").checked = S.opt.mp !== false; $("cat-mpw").hidden = !isOwner();
    const n = k => live.filter(x => (x[k] || "").trim()).length;
    $("cat-mst").textContent = live.length ? fill(T.mo_st, { n: live.length, s: n("story"), h: n("heir"), c: n("sellto") }) : T.mo_empty;
    $("cat-mgo").disabled = !live.length;
  }
  if ($("cat-mn")) {
    let mt = null;
    $("cat-mn").addEventListener("input", e => { clearTimeout(mt); mt = setTimeout(() => { S.opt.mn = e.target.value.slice(0, 600); S.optU = Date.now(); changed(0); msg(T.fam_saved, "cat-mmsg"); }, 600); });
    $("cat-mp").addEventListener("change", e => { S.opt.mp = !!e.target.checked; S.optU = Date.now(); changed(0); msg(T.fam_saved, "cat-mmsg"); });
    $("cat-mgo").addEventListener("click", () => printPurpose("moshi"));
  }
  async function printPurpose(k) {
    $("cat-ph2").textContent = k === "moshi" ? T.mo_h : `${T.p_h}（${T.px[k]}）`;
    $("cat-pdate").textContent = fill(T.p_date, { d: dstr(Date.now()) });
    const live = k === "move" || k === "moshi" ? S.items.filter(x => fkey(x) !== "gone") : S.items;
    const paid = k === "moshi" && isOwner() && S.opt.mp !== false;
    $("cat-psum").innerHTML = k === "moshi" ? esc(`${nItems(live.length)} · ${T.mo_pnote}`) + (S.opt.mn ? `<span class="cat-pmn"><b>${esc(T.mo_mn_p)}</b><br>${esc(S.opt.mn)}</span>` : "")
      : esc(`${nItems(live.length)}` + (k === "consult" ? ` · ${T.px_consult_note}` : ` · ${T.disc}`));
    $("cat-phead").innerHTML = (k === "moshi" ? T.mo_cols.filter((c, i) => paid || i !== 3) : T.px_cols[k]).map(c => `<th>${esc(c)}</th>`).join("");
    const rows = [];
    for (const x of live) {
      const phs = (x.ph || []).slice(0, k === "consult" ? 3 : 1), us = [];
      for (const p of phs) { const u = await thumbURL(p.id); if (u) us.push(u); }
      const im = `<td>${us.map(u => `<img src="${u}" alt="" width="56" height="56">`).join("")}</td>`;
      const dc = decOf(x), sz = sizeTxt(x), cd = x.cond && COND[x.cond] ? COND[x.cond] : "";
      const r = k === "talk" ? [decLabel(x), dc.s === "undecided" ? "" : (T.ag[dc.ag || "hold"] || ""), wishOf(x).length ? wishTxt(x, S.opt.wn !== false) : "", famBand(x), x.story ? (x.story.length > 140 ? x.story.slice(0, 140) + "…" : x.story) : ""]
        : k === "consult" ? [[catName(x.cat), makerName(x)].filter(Boolean).join(" / "), [x.marks, x.boxi].filter(Boolean).join(" / "), [x.prov, x.acqs ? `${T.f_acqs}：${x.acqs}` : "", x.acqm ? `${T.f_acqm}：${x.acqm}` : ""].filter(Boolean).join("\n"), [sz, cd, x.condn].filter(Boolean).join(" / ")]
        : k === "moshi" ? [shortS([x.story, x.prov].filter(Boolean).join("\n"), 220), ...(paid ? [Number(x.acqp) > 0 ? fill(T.yen, { v: yen3(x.acqp) }) + (x.acqd ? `\n${x.acqd}` : "") : ""] : []), x.heir, x.sellto, [decLabel(x), x.room ? `${T.mo_room}${T.colon}${x.room}` : ""].filter(Boolean).join("\n")]
        : [x.room, x.bx, sz, [cd, x.condn].filter(Boolean).join(" / "), famBand(x)];
      rows.push(`<tr>${im}${cell(nameOf(x))}${r.map(cell).join("")}</tr>`);
    }
    $("cat-pbody").innerHTML = rows.join("");
    $("cat-pfoot").innerHTML = k === "moshi" ? `<p>${esc(T.mo_foot)}</p>` : k === "talk" ? `<h3>${esc(T.px_links_h)}</h3><p>${esc(T.px_links_note)}</p><ul>${T.px_links.map(([n, u]) => `<li>${esc(n)}<br><small>${esc(u)}</small></li>`).join("")}</ul><p>${esc(T.w_note)}</p>` : "";
    sig("catalog_print", k);
    printMode("p-all");
  }
  document.querySelectorAll(".cat-px").forEach(u => u.addEventListener("click", e => { const b = e.target.closest("[data-px]"); if (b) printPurpose(b.dataset.px); }));   // 家族の画面と「控え・印刷」の画面の両方
  $("f-print").addEventListener("click", async () => {
    if (!E) return;
    const x = readForm(), R = T.m_rows;
    const rows = [["cat", catName(x.cat)], ["band", x.band && CAT[x.cat] ? (CAT[x.cat].b.find(y => y.id === x.band) || {}).g : ""], ["maker", kv(x, "maker")], ["marks", kv(x, "marks")], ["boxi", kv(x, "boxi")], ["size", sizeTxt(x)],
      ["cond", [x.cond ? COND[x.cond] : "", x.condn].filter(Boolean).join(" / ")], ["period", x.period ? PER[x.period] : ""], ["prov", kv(x, "prov")], ["story", kv(x, "story")], ["res", resTxt(x)], ["room", x.room],
      ["notes", x.notes]].filter(r => r[1]);
    const imgs = [];
    for (const p of x.ph) { const u = await fullURL(p.id); if (u) imgs.push(`<figure><img src="${u}" alt=""><figcaption>${esc((T.ph_kinds.find(k => k[0] === p.k) || [, ""])[1])}</figcaption></figure>`); }
    $("cat-pm").innerHTML = `<h3>${esc(nameOf(x))}</h3><div class="cat-pmimgs">${imgs.join("")}</div>` +
      `<table class="cat-ptab">${rows.map(r => `<tr><th>${esc(R[r[0]])}</th><td class="cat-pre">${esc(r[1])}</td></tr>`).join("")}</table><p>${esc(T.m_noprice)}</p>`;
    sig("catalog_print", "item");
    printMode("p-memo");
  });

  // ---------- 保存の状態・iPhone の案内・はじめての説明 ----------
  async function askPersist() {
    const el = $("cat-persist");
    if (!(navigator.storage && navigator.storage.persist)) { el.textContent = T.persist_na; return; }
    try {
      const ok = (await navigator.storage.persisted()) || (await navigator.storage.persist());
      el.textContent = ok ? T.persist_ok : T.persist_no;
    } catch (e) { el.textContent = T.persist_na; }
    usage();
  }
  async function usage() {
    if (!(navigator.storage && navigator.storage.estimate)) return;
    try {
      const e = await navigator.storage.estimate(), mb = v => v >= 1073741824 ? (v / 1073741824).toFixed(1) + " GB" : (v / 1048576).toFixed(1) + " MB";
      $("cat-usage").textContent = fill(T.usage, { u: mb(e.usage || 0), q: mb(e.quota || 0) });
    } catch (e) { /* 出せないときは何も出さない */ }
  }
  async function persistState() {
    const el = $("cat-persist");
    if (!(navigator.storage && navigator.storage.persisted)) { el.textContent = T.persist_na; return; }
    try { if (await navigator.storage.persisted()) el.textContent = T.persist_ok; else if (S.items.length) await askPersist(); } catch (e) { el.textContent = T.persist_na; }
    usage();
  }
  const ios = /iP(?:hone|od|ad)/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const standalone = navigator.standalone === true || (window.matchMedia && matchMedia("(display-mode: standalone)").matches);
  $("cat-ios").hidden = !(ios && !standalone);
  if (C.sync && C.sync.on && T.first_sync) { const fp = $("cat-first").querySelector("p"), tn = fp && fp.firstChild; if (tn && tn.nodeType === 3) tn.textContent = T.first_sync + " "; }   // アカウントに保存できるときは「端末の中だけ」と言い切らない
  if (!S.seen) {
    $("cat-first").hidden = false;
    if (ios && !standalone) $("cat-first").insertAdjacentHTML("beforeend", `<p>${esc(T.ios)}</p>`);
  }
  // 続きから：前に開いた品へ1回で戻る（開き直したときだけ）
  { const lx = S.last && S.items.find(x => x.id === S.last);
    if (lx && S.items.length > 1) { $("cat-resumeb").textContent = fill(T.resume, { n: nameOf(lx) }); $("cat-resume").hidden = false; }
    $("cat-resumeb").addEventListener("click", () => { $("cat-resume").hidden = true; if (S.items.some(x => x.id === S.last)) edit(S.last); }); }
  $("cat-sumb").addEventListener("click", () => { const o = $("cat-sumd").hidden; $("cat-sumd").hidden = !o; $("cat-sumb").setAttribute("aria-expanded", String(o)); });
  $("cat-first-ok").addEventListener("click", () => { S.seen = true; persistLS(); $("cat-first").hidden = true; if (wantAcct) toAcct(); });
  let wantAcct = false;
  const toAcct = () => { const b = document.querySelector("#cat-syncui [data-rs=create]") || $("cat-acct"); if (b) b.scrollIntoView({ block: "center" }); };

  // ---------- 前の「持っている品の記録」（tb_family）から取り込む（まだの品だけ。元の一覧は消さない） ----------
  // 古い「持っている品の記録」（tb_family・その控えの JSON／CSV）を目録の形にする。同じ記録は一度だけ（S.migrated の印）
  const DEC_NAMES = { "残す": "keep", "売る": "sell", "譲る": "give", "Keep": "keep", "Sell": "sell", "Give": "give", "保留": "keep", "出售": "sell", "轉讓": "give", "转让": "give" };
  async function fromOld(list) {
    const done = new Set(S.migrated.map(String));
    const map = { keep: "keep", sell: "keep", give: "keep" };
    let n = 0, dup = 0;
    for (const o of list) {
      if (!o || typeof o !== "object" || !o.n) continue;
      const key = o.t ? String(o.t) : "imp|" + [o.n, o.id, o.mk, o.m].join("|");
      if (done.has(key)) { dup++; continue; }
      const room = String(o.r || ""), dec = DEC_NAMES[o.d] || o.d;
      const x = { id: "m" + rid(), mv: MV, c: Date.now(), u: Date.now(), name: String(o.n).slice(0, 200), cat: CAT[o.id] ? o.id : "", maker: String(o.mk || (o.mid && MK[o.mid] ? MK[o.mid].n : "")).slice(0, 200),
        room: room ? ((C.rooms && C.rooms[room]) || room).slice(0, 60) : "", notes: [String(o.m || "").slice(0, 500), dec === "give" ? T.st.gave + "?" : ""].filter(Boolean).join(" / "), st: map[dec] || "keep", ph: [] };
      if (dec === "sell" || dec === "give") x.dl = [{ s: dec, ag: "hold", r: "", d: today(), by: "" }];
      if (typeof o.th === "string") { const bl = unb64(o.th); if (bl) { const id = "p" + rid(); try { await phPut({ id, full: bl, thumb: bl }); x.ph.push({ id, k: "whole" }); } catch (e) { /* 写真なしで取り込む */ } } }
      S.items.push(x); S.migrated.push(key); done.add(key); n++;
    }
    if (n) changed(n);
    return { n, dup };
  }
  async function migrate() {
    let old;
    try { old = JSON.parse(localStorage.getItem(OLD) || "[]"); } catch (e) { old = []; }
    if (!Array.isArray(old)) return;
    const r = await fromOld(old);
    if (r.n) msg(fill(T.migr, { n: r.n }));
  }
  function parseCSV(text) {
    const rows = []; let row = [], cell = "", q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
      else if (c === '"') q = true;
      else if (c === ",") { row.push(cell); cell = ""; }
      else if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i++; row.push(cell); rows.push(row); row = []; cell = ""; }
      else cell += c;
    }
    if (cell || row.length) { row.push(cell); rows.push(row); }
    return rows.filter(r => r.some(c => c.trim()));
  }
  function fromCSV(text) {   // 古い記録の CSV：品物・作り手・部屋・決めたこと・メモ・品目・作り手のページ・記録した日
    const rows = parseCSV(text.replace(/^\ufeff/, ""));
    if (rows.length < 2 || rows[0].length < 5) return null;
    const un = v => String(v || "").replace(/^'/, "");
    return rows.slice(1).map(r => ({ n: un(r[0]), mk: un(r[1]), r: un(r[2]), d: r[3] || "", m: un(r[4]), id: r[5] || "", mid: /^[a-z0-9-]+$/.test(r[6] || "") ? r[6] : "" })).filter(x => x.n);
  }


  // ---------- 来た文脈を引き継ぐ（#add=<品目>&maker=…&name=…&marks=…&h=…&w=…&notes=…） ----------
  // 買った品として加える（en/check.html・ja/first.html から：catalog.html?add=acquired&type=kutani&price=4500&words=…&venue=flea&checks=…。# の後ろでも可）
  function fromHash() {
    const qs = new URLSearchParams(location.search);
    const h = qs.get("add") === "acquired" ? location.search.slice(1) : location.hash.slice(1);
    if (!/(^|&)add=/.test(h)) return;
    const p = new URLSearchParams(h);
    if (p.get("add") === "acquired") {
      const ty = p.get("type") || "", pr = Number(p.get("price")), vs = new Set(T.acqv.map(v => v[0]).filter(Boolean));
      const preset = { acq: 1, cat: CAT[ty] ? ty : "", name: (p.get("name") || (CAT[ty] ? CAT[ty].n : "")).slice(0, 120), acqd: today(), acqp: pr > 0 && pr < 1e9 ? Math.round(pr) : "",
        acqs: (p.get("words") || "").slice(0, 2000), acqv: vs.has(p.get("venue")) ? p.get("venue") : "", acqc: (p.get("checks") || "").slice(0, 1000) };
      history.replaceState(null, "", location.pathname);
      sig("catalog_from", "acquired");
      edit(null, preset);
      msg(T.acq_added, "cat-phmsg");
      return;
    }
    const preset = { cat: CAT[p.get("add")] ? p.get("add") : "", maker: p.get("maker") || "", name: p.get("name") || "", marks: p.get("marks") || "", h: p.get("h") || "", w: p.get("w") || "", notes: p.get("notes") || "" };
    if (p.get("mid") && MK[p.get("mid")]) preset.maker = MK[p.get("mid")].n;
    history.replaceState(null, "", location.pathname + location.search);
    edit(null, preset);
  }

  // ---------- まとめて描く ----------
  function draw() {
    drawSum();
    if (cur === "list") drawList();
    if (cur === "bk") drawMix();
    if (cur === "sell") { drawSell(); drawHist(); }
    if (cur === "fam") drawWish();
  }

  // ---------- 形見分けの希望（wish.js と同じ形のリンク。品の名前だけ・写真なし） ----------
  const WK = x => x.wk || String(x.id).slice(-6);
  const MKS = { 3: "◎", 2: "○", 1: "△" };
  const wishOf = x => Object.entries(x.wish || {}).filter(([, v]) => v >= 1 && v <= 3);
  const wishCnt = x => [3, 2, 1].map(v => wishOf(x).filter(w => w[1] === v).length);
  // 話し合いが必要な品：2人以上が ◎ か ○
  // 話し合いが要る品：2人以上が ◎○、または「売る」と決めた品に ◎○ が届いた（売る前に気づけるように）
  const needTalk = x => { const n = wishOf(x).filter(w => w[1] >= 2).length; return n >= 2 || (n >= 1 && fkey(x) === "sell"); };
  // 頭文字を見せるときは、家族のひとこと（wish.js の c。例「娘に渡したい」）も添える
  const noteOf = (x, w) => (x.wishc && typeof x.wishc[w] === "string" ? x.wishc[w] : "");
  const wishTxt = (x, names) => names ? wishOf(x).sort((a, b) => b[1] - a[1]).map(([w, v]) => `${w}${MKS[v]}${noteOf(x, w) ? `「${noteOf(x, w)}」` : ""}`).join("　") : fill(T.w_n, (c => ({ a: c[0], b: c[1], c: c[2] }))(wishCnt(x)));
  function wishLink() {
    const live = S.items.filter(x => fkey(x) !== "gone");
    // 短い番号が重なる品は、長い番号（品の id）に切りかえて残す（返事が別の品に付かないように）
    const seen = new Map(); let fixed = false;
    S.items.forEach(x => { const k = WK(x); if (seen.has(k)) { x.wk = x.id; fixed = true; } else seen.set(k, x); });
    if (fixed) changed(0);
    const o = { i: live.map(x => [WK(x), nameOf(x), famPrice(x) && bandOf(x) ? `${T.band_s}${L === "en" ? ": " : "："}${bandText(x)}` : ""]), w: {} };
    if (S.opt.wn !== false) {
      live.forEach(x => wishOf(x).forEach(([w, v]) => { (o.w[w] = o.w[w] || {})[WK(x)] = v; if (noteOf(x, w)) { o.c = o.c || {}; (o.c[w] = o.c[w] || {})[WK(x)] = noteOf(x, w); } }));
    } else {
      o.a = {}; live.forEach(x => { if (wishOf(x).length) o.a[WK(x)] = wishCnt(x); });
    }
    return new URL("wish.html", location.href).href.split("#")[0] + "#" + window.TBWish.enc(o);
  }
  const AUTO = new RegExp("^" + String(T.auto_name).replace(/[.*+?^$()|[\]\\]/g, "\\$&").replace("\\{n\\}", "\\d+").replace("{n}", "\\d+") + "$");
  const unnamed = () => S.items.filter(x => fkey(x) !== "gone" && (x.name ? AUTO.test(x.name.trim()) : !CAT[x.cat]));
  $("cat-wnamego").addEventListener("click", () => {
    const x = unnamed()[0]; if (!x) return;
    show("list"); edit(x.id);
    setTimeout(() => { const f = $("f-name"); if (f) { f.scrollIntoView({ block: "center" }); f.focus(); f.select(); } }, 60);
  });
  function wishTile(x) {
    const p = (x.ph || [])[0];
    return `<li class="cat-it"><button type="button" class="cat-open" data-id="${esc(x.id)}">${p ? `<span class="cat-th"><img data-ph="${esc(p.id)}" alt="" width="160" height="160"></span>` : `<span class="cat-th cat-thn">${CAM}</span>`}` +
      `<span class="cat-tx"><b>${esc(nameOf(x))}</b><span class="cat-wm">${esc(wishTxt(x, true))}</span></span><span class="cat-stl">${esc(decLabel(x))}</span></button></li>`;
  }
  function drawWish() {
    const talk = S.items.filter(x => fkey(x) !== "gone" && needTalk(x)), any = S.items.filter(x => wishOf(x).length);
    $("cat-wtalk").innerHTML = talk.length ? `<ul class="cat-list mode-grid">${talk.map(wishTile).join("")}</ul>` : `<p class="cat-none">${esc(T.w_talk_none)}</p>`;
    $("cat-wall").innerHTML = any.length ? `<ul class="cat-wl">${any.map(x => `<li><button type="button" class="linkb cat-open" data-id="${esc(x.id)}">${esc(nameOf(x))}</button> <span>${esc(wishTxt(x, true))}</span></li>`).join("")}</ul>` : `<p class="cat-none">${esc(T.w_all_none)}</p>`;
    fillThumbs($("cat-wtalk"));
    // 送る前に：名前が「品 3」のままの品があれば、家族に伝わるよう名前を付けるよう勧める（写真はリンクに入らないため。写真はアカウントの保存で見る）
    const un = unnamed();
    $("cat-wname").hidden = !un.length; $("cat-wnamet").textContent = un.length ? fill(T.w_name_n, { n: un.length }) : "";
    $("cat-wsend").disabled = !S.items.length;
    if (!S.items.length) $("cat-wmsg").textContent = T.w_none;
  }
  ["cat-wtalk", "cat-wall"].forEach(i => $(i).addEventListener("click", e => { const b = e.target.closest(".cat-open"); if (b) { show("list"); edit(b.dataset.id); } }));
  $("cat-wsend").addEventListener("click", async () => {
    if (!S.items.length) { msg(T.w_none, "cat-wmsg"); return; }
    const url = wishLink(), text = fill(T.w_text, { n: S.items.filter(x => fkey(x) !== "gone").length });
    $("cat-wurl").value = url; $("cat-wout").hidden = false;
    sig("wish_send", "owner");
    if (navigator.share) { try { await navigator.share({ text, url }); msg(T.w_shared, "cat-wmsg"); return; } catch (e) { if (e && e.name === "AbortError") return; } }
    try { await navigator.clipboard.writeText(url); msg(T.w_copied, "cat-wmsg"); } catch (e) { $("cat-wurl").select(); msg(T.w_copied, "cat-wmsg"); }
  });
  $("cat-wcopy").addEventListener("click", async () => { try { await navigator.clipboard.writeText($("cat-wurl").value); } catch (e) { $("cat-wurl").select(); } msg(T.w_copied, "cat-wmsg"); });
  $("cat-wmerge").addEventListener("click", () => {
    const d = window.TBWish.dec($("cat-wpaste").value.trim());
    if (!d) { msg(T.w_bad, "cat-wmsg"); return; }
    const r = window.TBWish.mergeInto(S, d);
    if (!r.k) { msg(T.w_nomatch, "cat-wmsg"); return; }
    sig("wish_merge", "catalog");
    $("cat-wpaste").value = "";
    changed(0); draw(); msg(fill(T.w_merged, r), "cat-wmsg");
  });
  $("cat-wn").addEventListener("change", e => { S.opt.wn = !!e.target.checked; S.optU = Date.now(); changed(0); msg(T.fam_saved, "cat-wmsg"); });

  // ---------- アカウントの保存（reed-sync.js。設定で有効なときだけ） ----------
  // 同期が on のとき：はじめの画面（アカウントが先。品が1つも無く、アカウントなしを選んでいないとき。中身は reed-sync）と、
  // アカウントを作る前の注意（cat-sst）の下の「顔認証・指紋でアカウントを作る」（押すと「控え」のアカウントの欄の作るボタンへ）。off の公開のページには何も足さない

  // ---------- 気になる（作家・産地）と、近くの骨董市・展覧会（2027-01-01 コレクター向け） ----------
  // ご自分だけの一覧：アカウントでは「自分だけの箱」（private・持ち主の鍵で暗号）に入れる。家族の目録には入れない。
  // 形：{items: {id: {id, u, v}}}（id は m:作家 / r:産地。u は変えた時刻。外したら v: null を残す＝他の端末でも外れる）。mir：この端末で sitekit の ☆ に写した id
  const IK = "tb_int_v1", SKK = window.SK_C && SK_C.site ? "sk_saved_v1_" + SK_C.site : "";
  const MKI = {}; C.makers.forEach(m => { MKI[m.id] = m; });
  const RGI = {}; (C.regions || []).forEach(r => { RGI[r.id] = r; });
  const RDIR = (C.mdir || "maker/").replace(/maker\/$/, "region/");
  let INT = (() => { try { const v = JSON.parse(localStorage.getItem(IK)); if (v && v.items) return Object.assign({ sk: 0, mir: {} }, v); } catch (e) { /* 壊れていれば空から */ } return { items: {}, sk: 0, mir: {} }; })();
  const intSave = () => { try { localStorage.setItem(IK, JSON.stringify(INT)); } catch (e) { /* いっぱい */ } };
  const intHas = id => !!(INT.items[id] && INT.items[id].v);
  const intName = id => { const x = id[0] === "m" ? MKI[id.slice(2)] : RGI[id.slice(2)]; return x ? x.n : id.slice(2); };
  const intHref = id => (id[0] === "m" ? C.mdir : RDIR) + id.slice(2) + ".html";
  const skId = k => { const m = /^p:[a-z-]+?-(maker|region)-([a-z0-9-]+)$/.exec(k || ""); return m ? (m[1] === "maker" ? "m:" : "r:") + m[2] : ""; };
  const skRead = () => { if (!SKK) return {}; try { return (JSON.parse(localStorage.getItem(SKK)) || {}).items || {}; } catch (e) { return {}; } };
  const skWrite = items => { if (!SKK) return; try { localStorage.setItem(SKK, JSON.stringify({ v: 1, items })); } catch (e) { /* いっぱい */ } };
  function skMirror(id, on, sk) {   // 作家・産地のページの ☆ と同じにする（同じサイトの中だけ）
    if (!SKK) return;
    const kind = id[0] === "m" ? "maker" : "region", lg = L === "ja" ? "ja" : "en", key = `p:${lg}-${kind}-${id.slice(2)}`;
    if (on) { if (!Object.keys(sk).some(k => skId(k) === id)) sk[key] = { k: key, n: intName(id), u: `${lg}/${kind}/${id.slice(2)}.html`, t: "page", r: "", m: "", at: Date.now() }; INT.mir[id] = 1; }
    else { Object.keys(sk).forEach(k => { if (skId(k) === id) delete sk[k]; }); delete INT.mir[id]; }
  }
  // 作家・産地のページで ☆ を押した・外した（前に見たときより後の分だけ）
  function intFromSk() {
    if (!SKK) return false;
    const sk = skRead(), now = Date.now(); let ch = false, top = INT.sk || 0;
    const have = new Set(Object.keys(sk).map(skId).filter(Boolean));
    Object.entries(sk).forEach(([k, x]) => { const id = skId(k); if (!id || !(MKI[id.slice(2)] || RGI[id.slice(2)])) return; top = Math.max(top, x.at || 0);
      if ((x.at || 0) <= (INT.sk || 0) || intHas(id)) { INT.mir[id] = 1; return; }
      const c = INT.items[id]; if (c && (c.u || 0) >= (x.at || 0)) return;
      INT.items[id] = { id, u: now, v: { at: x.at || now } }; INT.mir[id] = 1; ch = true; });
    Object.keys(INT.mir).forEach(id => { if (!have.has(id) && intHas(id)) { INT.items[id] = { id, u: now, v: null }; delete INT.mir[id]; ch = true; } });
    INT.sk = top; intSave(); return ch;
  }
  function intSet(id, on) {
    const sk = skRead(), now = Date.now();
    INT.items[id] = on ? { id, u: now, v: { at: now } } : { id, u: now, v: null };
    skMirror(id, on, sk); skWrite(sk); INT.sk = Math.max(INT.sk || 0, now); intSave();
    if (RS && RS.privateChanged) RS.privateChanged();
    if (cur === "int") drawInt();
  }
  const intGet = () => { if (intFromSk() && cur === "int") drawInt(); return { items: Object.values(INT.items).map(x => ({ id: x.id, u: x.u, v: x.v })) }; };
  function intPut(out) {
    const sk = skRead();
    INT.items = {}; (out.items || []).forEach(x => { if (!x || !x.id) return; const c = /^c:[a-z0-9]+$/.test(x.id);   // c:…＝出品の確かめ（check.html で保存）
      if (c || /^[mr]:[a-z0-9-]+$/.test(x.id)) { INT.items[x.id] = { id: x.id, u: x.u || 0, v: x.v || null }; if (!c) skMirror(x.id, !!x.v, sk); } });
    skWrite(sk); intSave(); if (cur === "int") drawInt();
  }
  // 持っている品のうち、その作家（または産地の名前が窯・産地の欄にある）の点数
  const intOwn = id => S.items.filter(x => !GONE.has(x.st || "keep") && (id[0] === "m" ? (mkOf(x.maker) || {}).id === id.slice(2) : !!x.kiln && intName(id).split(/[（(・]/)[0] && x.kiln.includes(intName(id).split(/[（(・]/)[0]))).length;
  function drawInt() {
    const all = Object.values(INT.items).filter(x => x.v).sort((a, b) => (b.v.at || 0) - (a.v.at || 0));
    const xs = all.filter(x => x.id[1] === ":" && x.id[0] !== "c"), cs = all.filter(x => x.id[0] === "c");
    drawChk(cs);
    $("cat-intd").innerHTML = C.makers.map(m => `<option value="${esc(m.n)}">${esc(T.int_mk)}</option>`).join("") + (C.regions || []).map(r => `<option value="${esc(r.n)}">${esc(T.int_rg)}</option>`).join("");
    // 作家・産地ごとの記録：見た・欲しい（押して切り替え）と、持っている（目録から数える）
    const chip = (x, k, lab) => `<button type="button" class="cat-mk" data-intmk="${k}" data-id="${esc(x.id)}" aria-pressed="${x.v[k] ? "true" : "false"}">${x.v[k] ? "✓ " : ""}${esc(lab)}</button>`;
    $("cat-intl").innerHTML = xs.map(x => { const n = intOwn(x.id);
      return `<li><a href="${esc(intHref(x.id))}">${esc(intName(x.id))}</a><span class="cat-intk">${esc(x.id[0] === "m" ? T.int_mk : T.int_rg)}${n ? " · " + esc(fill(T.int_own, { n })) : ""}</span>`
        + `<span class="cat-mks">${chip(x, "seen", T.int_seen)}${chip(x, "want", T.int_want)}<button type="button" class="linkb cat-intrm" data-intrm="${esc(x.id)}">${esc(T.int_rm)}</button></span></li>`; }).join("");
    $("cat-int0").hidden = xs.length > 0;
    const nOwn = xs.filter(x => intOwn(x.id) > 0).length;
    $("cat-intn").textContent = xs.length ? fill(T.int_count, { n: xs.length, s: xs.filter(x => x.v.seen).length, w: xs.filter(x => x.v.want).length, o: nOwn }) : "";
    drawEv(xs.map(x => x.id));
  }
  // 保存した出品の確かめ（ja/en check.html の「この確かめを保存する」。品の種類・先に確かめる3点・出品の文のはじめ）
  function drawChk(cs) {
    const ul = $("cat-intc"); if (!ul) return;
    const dt = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
    ul.innerHTML = cs.map(x => { const v = x.v, own = v.type ? S.items.filter(y => y.cat === v.type && !GONE.has(y.st || "keep")).length : 0;
      return `<li><p class="cat-ch-h"><b>${esc(v.tn || T.int_c_unk)}</b> <small>${esc(dt(v.at || x.u))}${v.price ? " · ¥" + esc(yen3(v.price)) : ""}</small></p>`
        + (v.text ? `<p class="cat-ch-t" lang="ja">${esc(v.text.slice(0, 120))}${v.text.length > 120 ? "…" : ""}</p>` : "")
        + (v.first && v.first.length ? `<ol class="cat-ch-f">${v.first.slice(0, 3).map(s => `<li>${esc(s)}</li>`).join("")}</ol>` : "")
        + `<p class="cat-ch-a">${own ? `<span class="cat-intk">${esc(fill(T.int_c_own, { n: own }))}</span>` : ""}<button type="button" class="linkb" data-intcrm="${esc(x.id)}">${esc(T.int_rm)}</button></p></li>`; }).join("");
    $("cat-intch").hidden = ul.hidden = !cs.length;
  }
  if ($("cat-intc")) $("cat-intc").addEventListener("click", e => { const b = e.target.closest("[data-intcrm]"); if (!b) return;
    INT.items[b.dataset.intcrm] = { id: b.dataset.intcrm, u: Date.now(), v: null }; intSave(); if (RS && RS.privateChanged) RS.privateChanged(); drawInt(); msg(T.int_c_rm, "cat-intm"); });
  $("cat-intf").addEventListener("submit", e => {
    e.preventDefault();
    const v = $("cat-inti").value.trim(), k = v.replace(/\s+/g, "").toLowerCase(); if (!v) return;
    const m = mkOf(v), r = (C.regions || []).find(x => [x.n, x.n.split(/[（(]/)[0], x.id].some(n => n.replace(/\s+/g, "").toLowerCase() === k));
    const id = m ? "m:" + m.id : r ? "r:" + r.id : "";
    if (!id) { msg(T.int_unknown, "cat-intm"); return; }
    if (intHas(id)) { msg(fill(T.int_dup, { n: intName(id) }), "cat-intm"); return; }
    intSet(id, true); $("cat-inti").value = ""; msg(fill(T.int_added, { n: intName(id) }), "cat-intm");
  });
  $("cat-intl").addEventListener("click", e => { const m = e.target.closest("[data-intmk]"); if (!m) return;
    const id = m.dataset.id, k = m.dataset.intmk, c = INT.items[id]; if (!c || !c.v) return;
    INT.items[id] = { id, u: Date.now(), v: Object.assign({}, c.v, { [k]: c.v[k] ? 0 : 1 }) }; intSave();
    if (RS && RS.privateChanged) RS.privateChanged(); drawInt(); const nb = document.querySelector(`[data-intmk="${k}"][data-id="${CSS.escape(id)}"]`); if (nb) nb.focus(); });
  $("cat-intl").addEventListener("click", e => { const b = e.target.closest("[data-intrm]"); if (!b) return; const id = b.dataset.intrm; intSet(id, false); msg(fill(T.int_removed, { n: intName(id) }), "cat-intm"); });
  // 近くの骨董市・展覧会：地域はこの端末だけに覚える。持っている品・気になる作家・産地に関係のある催しに「関係：…」
  const EVP = "tb_evpref";
  const evDay = s => new Date(s + "T00:00:00");
  const evFmt = new Intl.DateTimeFormat(L, { month: "short", day: "numeric", weekday: "short" });
  const evSpan = (a, b) => a < today() ? fill(T.ev_now, { d: evFmt.format(evDay(b)) }) : a === b ? evFmt.format(evDay(a)) : `${evFmt.format(evDay(a))}〜${evFmt.format(evDay(b))}`;
  let evAll = false;
  function drawEv(ids) {
    const sel = $("cat-evpref"), evs = (C.ev || []).filter(o => o.e >= today());
    if (!sel.options.length) {
      const ps = [...new Map(evs.filter(o => o.p).map(o => [o.p, o.pl])).entries()].sort((a, b) => a[0].localeCompare(b[0], "ja"));
      sel.innerHTML = `<option value="">${esc(T.ev_all)}</option>` + ps.map(([p, pl]) => `<option value="${esc(p)}">${esc(pl)}</option>`).join("");
      let v = ""; try { v = localStorage.getItem(EVP) || ""; } catch (e) { /* なし */ } if (ps.some(x => x[0] === v)) sel.value = v;
    }
    const rel = new Set(S.items.filter(x => !GONE.has(x.st || "keep")).map(x => x.cat).filter(Boolean));
    ids.forEach(id => { const reg = id[0] === "m" ? (MKI[id.slice(2)] || {}).r : id.slice(2); ((C.ireg || {})[reg] || []).forEach(i => rel.add(i)); });
    // 関係のある催しを先に（その中は日付の順）。ほかはその後に日付の順
    const isRel = o => (o.g || []).some(t => rel.has(t));
    const list = evs.filter(o => !sel.value || o.p === sel.value).map((o, i) => [o, i]).sort((a, b) => (isRel(b[0]) - isRel(a[0])) || a[1] - b[1]).map(x => x[0]);
    const shown = evAll ? list : list.slice(0, 8);
    $("cat-evl").innerHTML = shown.map((o, i) => { const g = (o.g || []).filter(t => rel.has(t)).slice(0, 2).map(catName);
      return `<li class="cat-ev${g.length ? " rel" : ""}"><p class="cat-evd"><time datetime="${esc(o.s)}">${esc(evSpan(o.s, o.e))}</time>${o.x ? ` <span class="cat-evx">${esc(T.ev_yearly)}</span>` : ""}</p>`
        + `<p class="cat-evt">${esc(o.t)}</p><p class="cat-evv">${esc([o.v, o.pl].filter(Boolean).join(" · "))}</p>${g.length ? `<p class="cat-evr">${esc(fill(T.ev_rel, { x: g.join(L === "en" ? ", " : "・") }))}</p>` : ""}`
        + `<p class="cat-evb"><button type="button" class="btn ghost" data-ics="${i}">${esc(T.ev_ics)}</button>${o.u ? `<a class="btn ghost" href="${esc(o.u)}" target="_blank" rel="noopener nofollow">${esc(T.ev_off)}</a>` : ""}</p></li>`; }).join("")
      + (!evAll && list.length > shown.length ? `<li class="cat-evm"><button type="button" class="linkb" id="cat-evmore">${esc(fill(T.ev_more_n, { n: list.length - shown.length }))}</button></li>` : "");
    $("cat-ev0").hidden = list.length > 0;
    $("cat-evl").dataset.n = shown.length; drawEv.shown = shown;
  }
  $("cat-evpref").addEventListener("change", e => { try { localStorage.setItem(EVP, e.target.value); } catch (x) { /* なし */ } evAll = false; drawInt(); });
  $("cat-evl").addEventListener("click", e => {
    if (e.target.id === "cat-evmore") { evAll = true; drawInt(); return; }
    const b = e.target.closest("[data-ics]"); if (!b) return;
    const o = (drawEv.shown || [])[+b.dataset.ics]; if (o) icsSave(o);
  });
  // カレンダーのファイル（.ics）：終日の予定。中止・変更は公式のページで、と添える
  function icsSave(o) {
    const d8 = s => s.replace(/-/g, ""), x = s => String(s || "").replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
    const end = evDay(o.e); end.setDate(end.getDate() + 1);
    const e8 = `${end.getFullYear()}${String(end.getMonth() + 1).padStart(2, "0")}${String(end.getDate()).padStart(2, "0")}`;
    const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//TOMOBAKO//catalog//JA", "CALSCALE:GREGORIAN", "BEGIN:VEVENT", `UID:${x(o.k)}@tomobako.jp`,
      `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, "").slice(0, 15)}Z`, `DTSTART;VALUE=DATE:${d8(o.s)}`, `DTEND;VALUE=DATE:${e8}`,
      `SUMMARY:${x(o.t)}`, `LOCATION:${x([o.v, o.pl].filter(Boolean).join(" "))}`, ...(o.u ? [`URL:${o.u}`] : []), `DESCRIPTION:${x(T.ev_icsnote + (o.u ? " " + o.u : ""))}`, "END:VEVENT", "END:VCALENDAR"];
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([lines.join("\r\n") + "\r\n"], { type: "text/calendar" }));
    a.download = `${o.i}-${o.s}.ics`; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }
  intFromSk();
  const SYNC = !!(window.ReedSync && C.sync && C.sync.on);
  const GATE = SYNC ? document.createElement("section") : null, CTA = SYNC ? document.createElement("p") : null;
  if (SYNC) {
    GATE.className = "rs-gate cat-gate noprint"; GATE.id = "cat-gate"; GATE.hidden = true;
    document.querySelector(".cat-hero").after(GATE);
    // 「この端末だけに保存中（履歴を消すと消えます）」の灰色の1行の後ろに、小さな「アカウントを作る」（押すと新規登録の画面。reed-sync）
    CTA.className = "cat-scap noprint"; CTA.id = "cat-sca"; CTA.hidden = true; CTA.innerHTML = '<button type="button" class="linkb"></button>';
    $("cat-sst").after(CTA); document.body.classList.add("cat-sync");
  }
  RS = SYNC ? window.ReedSync.attach({
    gate: GATE, isEmpty: () => !S.items.length, itemCount: () => S.items.length,
    onGate: on => { if (!on && RS && RS.account() && !S.seen) { S.seen = true; persistLS(); $("cat-first").hidden = true; } },   // はじめの画面から作った人には「端末の中」の説明は要らない
    onSkip: () => { if (!E) show("list"); window.scrollTo(0, 0); },   // 品を加える途中（#add= から来た）なら、その続きへ
    site: C.sync.site, api: C.sync.api, rp: C.sync.rp, t: T, el: $("cat-syncui"), status: $("cat-sync"), badge: $("cat-sst"), cta: CTA,
    // 右上の「ログイン」：「English」と並べる（同期が on のときだけ。off の公開のページの見出しは変えない）
    headerAt: () => { const lg = document.querySelector(".tb-head .lang"); if (!lg) return null; const w = document.createElement("div"); w.className = "cat-hdr"; lg.before(w); w.appendChild(lg); document.body.classList.add("cat-hdr-on"); return lg; },
    panel: k => { show("bk"); setTimeout(() => { const a = k === "fam" ? document.querySelector("#cat-syncui h4") || $("cat-acct") : $("cat-acct"); if (a) a.scrollIntoView({ block: "start" }); }, 60); },
    getState: () => S, setState: s => { S = s; (S.items || []).forEach(mig); S.opt = Object.assign({ fp: true, wn: true, mp: true }, S.opt || {}); persistLS(); draw(); },
    photoGet: id => phGet(id), photoPut: rec => phPut(rec).then(() => forget(rec.id)), photoIds: () => S.items.flatMap(x => (x.ph || []).map(p => p.id)),
    makeThumb: async bl => { const im = await decode(bl); const t = await shrink(im, 320, 0.72); if (im.close) im.close(); return t; },
    reveal: () => { wantAcct = true; show("bk"); setTimeout(toAcct, 400); },   // 家族のリンクを開いたがアカウントが無い：作る・開くのボタンを見せる
    getPrivate: intGet, setPrivate: intPut,   // 気になる（ご自分だけの箱）
    contrib: !!C.sync.contrib, contribEl: $("f-contrib"), current: () => E ? Object.assign({}, readForm()) : null,
    catName: id => catName(id), bandName: (cat, b) => { const c = CAT[cat]; const x = c && (c.b || []).find(y => y.id === b); return x ? x.g : ""; }
  }) : null;
  if (RS) $("cat-sst").addEventListener("click", () => { if ($("cat-sst").dataset.state === "local") return; show("bk"); const a = $("cat-acct"); if (a) a.scrollIntoView({ block: "start" }); });   // 「この端末だけに保存中」はただの説明（押せるのは「アカウントを作る」）
  // 品が無いときの箱の、いちばん下の灰色の1行（アカウントを作る前だけ）：一覧の上の同期の表示と同じ文
  function emNote() {
    const b = $("cat-sst"), cb = CTA && CTA.querySelector("button"), on = !!(RS && b && !b.hidden && b.dataset.state === "local" && cb);
    $("cat-emnote").hidden = !on;
    if (on) { $("cat-emnt").textContent = b.textContent; $("cat-emacct").textContent = cb.textContent; }
  }
  if (RS) { new MutationObserver(emNote).observe($("cat-sst"), { attributes: true, childList: true, characterData: true, subtree: true }); emNote(); }
  $("cat-emacct").addEventListener("click", () => { const cb = CTA && CTA.querySelector("button"); if (cb) cb.click(); });
  $("cat-fp").addEventListener("change", e => { S.opt.fp = !!e.target.checked; S.optU = Date.now(); changed(0); msg(T.fam_saved, "cat-bkmsg"); });
  window.TBCatalog = { state: () => S, save: () => { changed(0); draw(); }, merge, exportFile, bandOf, reload: () => { S = load(); draw(); } };   // 試験（tools/qa_scenarios.js）と同期の層が使う

  if ("serviceWorker" in navigator && location.protocol !== "file:") {
    navigator.serviceWorker.register(C.sw, { scope: "./catalog" }).catch(() => { /* 使えなくても目録は動く */ });
  }
  migrate().then(() => { draw(); if (RS) RS.gate(); fromHash(); persistState(); });
  sig("catalog_open", L);
})();
