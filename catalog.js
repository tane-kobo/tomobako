// scripts/antique_catalog.py が data/design/antique-catalog.js から写す（手で直さない）
/* TOMOBAKO「わが家の骨董の目録」（scripts/antique_catalog.py）。
   保存はこの端末の中：小さなデータは localStorage「tb_catalog_v1」、写真は IndexedDB「tb_catalog」（長い辺1200pxに縮めてから）。
   アカウントの保存（reed-sync.js）は設定で有効なときだけ。数えるのは signal.js の件数だけ（品の名前・メモ・写真・金額は送らない）。
   1品：{id, c:作った時刻, u:直した時刻, name, cat, band, maker, marks, h, w, d, cond, condn, period, prov, room, acqd, acqp,
         st: keep|consider|sold|gave|disposed, soldd, soldp, soldb:{lo,hi,d}（売ったときの目安）, heir, notes, ph:[{id,k}]} */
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
  const ST = ["keep", "consider", "sold", "gave", "disposed"];
  const DAY = 864e5;
  const rid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const today = () => new Date().toISOString().slice(0, 10);
  const loc = L === "en" ? "en-GB" : L;
  const nItems = n => L === "en" && n === 1 ? "1 piece" : fill(T.items_n, { n });
  const dstr = ts => ts ? new Date(ts).toLocaleDateString(loc, { year: "numeric", month: "short", day: "numeric" }) : "";

  // ---------- 保存（端末の中） ----------
  let S = load();
  let RS = null;   // アカウントの保存（下で設定）
  function load() {
    let s;
    try { s = JSON.parse(localStorage.getItem(K) || "null"); } catch (e) { s = null; }
    if (!s || typeof s !== "object" || !Array.isArray(s.items)) s = { v: 1, items: [], watch: [], bk: { at: 0, adds: 0, dirty: false }, migrated: [], seen: false };
    s.watch = Array.isArray(s.watch) ? s.watch : [];
    s.bk = s.bk && typeof s.bk === "object" ? s.bk : { at: 0, adds: 0, dirty: false };
    s.migrated = Array.isArray(s.migrated) ? s.migrated : [];
    s.items = s.items.filter(x => x && typeof x === "object" && x.id);
    return s;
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
  function bandOf(x, catId, bandId) {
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
  function sum(xs) {
    let lo = 0, hi = 0, n = 0, nob = 0;
    xs.forEach(x => { const b = bandOf(x); n++; if (b) { lo += b.lo; hi += b.hi; } else nob++; });
    return { lo, hi, n, nob };
  }
  const active = () => S.items.filter(x => !GONE.has(x.st || "keep"));
  const nameOf = x => x.name || (CAT[x.cat] && CAT[x.cat].n) || T.f_cat_unk;
  const catName = id => (CAT[id] && CAT[id].n) || T.f_cat_unk;
  const makerName = x => x.maker || "";

  // ---------- 画面の部品 ----------
  // 知らせ：利用者が何かをした直後だけ、何が起きたかを出し、5秒で薄れて消える（aria-live の role=status はそのまま）
  const msgT = {};
  function msg(s, where) {
    const id = where || "cat-msg", el = $(id); if (!el) return;
    clearTimeout(msgT[id]); el.classList.remove("fade");
    el.textContent = s || "";
    if (s) msgT[id] = setTimeout(() => { el.classList.add("fade"); msgT[id] = setTimeout(() => { if (el.textContent === s) el.textContent = ""; el.classList.remove("fade"); }, 600); }, 5000);
  }
  function drawSum() {
    const xs = active(), s = sum(xs);
    $("cat-total").textContent = s.n - s.nob > 0 ? rng(s.lo, s.hi) : T.sum_none;
    $("cat-n").textContent = nItems(s.n);
    $("cat-nob").textContent = s.nob ? fill(T.noband_n, { n: s.nob }) : "";
    $("cat-chk").textContent = C.checked ? fill(T.checked, { d: C.checked }) : "";
    $("cat-lbk").textContent = S.bk.at ? fill(T.lastbk, { d: dstr(S.bk.at) }) : (S.items.length ? T.lastbk_never : "");
    $("cat-excl").hidden = xs.length === S.items.length;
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

  // タブ
  const TABS = ["list", "mix", "hist", "sell", "bk"];
  let cur = "list";
  function show(k, focus) {
    cur = k;
    TABS.forEach(t => {
      const b = $("tab-" + t), p = $("pane-" + t);
      b.setAttribute("aria-selected", t === k ? "true" : "false"); b.tabIndex = t === k ? 0 : -1; p.hidden = t !== k;
    });
    $("cat-ed").hidden = true;
    if (focus) $("tab-" + k).focus();
    draw();
    if (k === "bk" && RS && RS.panelShown) RS.panelShown();   // 共有している家族の人数などを新しくする
  }
  document.querySelector(".cat-tabs").addEventListener("click", e => { const b = e.target.closest("[role=tab]"); if (b) show(b.id.slice(4)); });
  document.querySelector(".cat-tabs").addEventListener("keydown", e => {
    const i = TABS.indexOf(cur);
    if (e.key === "ArrowRight") { e.preventDefault(); show(TABS[(i + 1) % TABS.length], true); }
    if (e.key === "ArrowLeft") { e.preventDefault(); show(TABS[(i + TABS.length - 1) % TABS.length], true); }
  });

  // ---------- 一覧 ----------
  let fst = "*";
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
  function drawList() {
    const has = S.items.length > 0;
    $("cat-empty").hidden = has; $("cat-app").hidden = !has;
    if (!has) return;
    const cnt = k => S.items.filter(x => (x.st || "keep") === k).length;
    $("cat-st").innerHTML = [["*", T.f_all, S.items.length]].concat(ST.map(k => [k, T.st[k], cnt(k)]))
      .map(([k, n, c]) => `<button type="button" class="chip cat-stb${fst === k ? " on" : ""}" data-st="${k}" aria-pressed="${fst === k}">${esc(n)} <small>${c}</small></button>`).join("");
    const fc = $("cat-fcat"), fcv = fc.value || "*";
    fc.innerHTML = catOptions(fcv, true);
    if (![...fc.options].some(o => o.value === fcv)) fc.value = "*";
    const q = $("cat-q").value.trim().toLowerCase(), sort = $("cat-sort").value;
    let ys = S.items.filter(x => (fst === "*" || (x.st || "keep") === fst) && (fc.value === "*" || (x.cat || "") === fc.value)
      && (!q || [x.name, x.maker, x.notes, x.marks, x.room, catName(x.cat)].join(" ").toLowerCase().includes(q)));
    const hiOf = x => { const b = bandOf(x); return b ? b.hi * 1e6 + b.lo : -1; };
    ys.sort(sort === "hi" ? (a, b) => hiOf(b) - hiOf(a) : sort === "name" ? (a, b) => nameOf(a).localeCompare(nameOf(b), L) : sort === "room" ? (a, b) => (a.room || "￿").localeCompare(b.room || "￿", L) : (a, b) => (b.c || 0) - (a.c || 0));
    $("cat-count").textContent = fill(T.shown, { n: ys.length, all: S.items.length });
    $("cat-list").innerHTML = ys.map(x => {
      const p = (x.ph || [])[0];
      return `<li class="cat-it st-${esc(x.st || "keep")}"><button type="button" class="cat-open" data-id="${esc(x.id)}">` +
        `<span class="cat-th">${p ? `<img data-ph="${esc(p.id)}" alt="" width="72" height="72">` : `<span class="cat-noph" aria-hidden="true"></span>`}</span>` +
        `<span class="cat-tx"><b>${esc(nameOf(x))}</b><span class="cat-sub">${esc([catName(x.cat), makerName(x), x.room].filter(Boolean).join(" · "))}</span>` +
        `<span class="cat-band">${esc(bandText(x))}</span></span><span class="cat-stl">${esc(T.st[x.st || "keep"])}</span></button></li>`;
    }).join("");
    fillThumbs($("cat-list"));
  }
  function fillThumbs(root) {
    root.querySelectorAll("img[data-ph]").forEach(async im => { const u = await thumbURL(im.dataset.ph); if (u) im.src = u; else im.remove(); });
  }
  $("cat-st").addEventListener("click", e => { const b = e.target.closest(".cat-stb"); if (b) { fst = b.dataset.st; drawList(); } });
  ["cat-sort", "cat-fcat"].forEach(i => $(i).addEventListener("change", drawList));
  $("cat-q").addEventListener("input", drawList);
  $("cat-list").addEventListener("click", e => { const b = e.target.closest(".cat-open"); if (b) edit(b.dataset.id); });

  // ---------- 品の記録（入力） ----------
  let E = null;   // 編集中：{x: 下書き, isNew, added: [写真のid], removed: [写真のid]}
  const F = ["name", "cat", "band", "st", "maker", "marks", "h", "w", "d", "cond", "condn", "period", "prov", "room", "heir", "notes"];
  const FID = { "sold-d": "soldd", "sold-p": "soldp", "acq-d": "acqd", "acq-p": "acqp" };
  function edit(id, preset) {
    const x0 = id && S.items.find(y => y.id === id);
    const x = x0 ? JSON.parse(JSON.stringify(x0)) : Object.assign({ id: rid(), st: "keep", ph: [] }, preset || {});
    E = { x, isNew: !x0, added: [], removed: [] };
    $("cat-ed-h").textContent = x0 ? T.edit_h : T.new_h;
    $("f-cat").innerHTML = catOptions(x.cat || "", false);
    $("f-makers").innerHTML = C.makers.map(m => `<option value="${esc(m.n)}">`).join("");
    const uniq = k => [...new Set(S.items.map(y => y[k]).filter(Boolean))];
    $("f-rooms").innerHTML = uniq("room").map(v => `<option value="${esc(v)}">`).join("");
    $("f-heirs").innerHTML = uniq("heir").map(v => `<option value="${esc(v)}">`).join("");
    F.forEach(k => { const el = $("f-" + k); if (el && k !== "band") el.value = x[k] != null ? x[k] : ""; });
    Object.entries(FID).forEach(([f, k]) => { $("f-" + f).value = x[k] != null ? x[k] : ""; });
    bandSel(x.band || "");
    $("f-del").hidden = !x0; $("f-print").hidden = !x0;
    drawPhotos();
    soldBox();
    TABS.forEach(t => { $("pane-" + t).hidden = true; });
    $("cat-ed").hidden = false;
    if (RS && RS.editorOpened) RS.editorOpened(x.id, !x0);
    $("cat-ed-h").focus();
    $("cat-ed").scrollIntoView({ block: "start" });
  }
  function bandSel(v) {
    const c = CAT[$("f-cat").value];
    const box = $("f-bandbox");
    if (!c || !c.b.length) { box.hidden = true; $("f-band").innerHTML = ""; drawValue(); return; }
    box.hidden = false;
    $("f-band").innerHTML = `<option value="">${esc(T.f_band_unk)}</option>` + c.b.map(b => `<option value="${esc(b.id)}"${b.id === v ? " selected" : ""}>${esc(b.g)}</option>`).join("");
    drawValue();
  }
  function soldBox() { $("f-soldbox").hidden = $("f-st").value !== "sold"; }
  function drawValue() {
    const cid = $("f-cat").value, c = CAT[cid], bid = $("f-band").value;
    const b = c ? bandOf({}, cid, bid) : null;
    let h = "";
    if (b) {
      h = `<b>${esc(rng(b.lo, b.hi))}</b> <span>${esc(fill(T.band_of, { cat: c.n, d: b.d }))}</span>`;
      if (b.whole) h += `<br><small>${esc(T.band_unknown_g)}</small>`;
      if (b.b && b.b.k !== "typical" && T.band_k[b.b.k]) h += `<br><small>${esc(T.band_k[b.b.k])}</small>`;
      if (b.b && b.b.tail) h += `<br><small>${esc(T.band_tail)}</small>`;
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
    $("f-links").innerHTML = links.join(" · ");
  }
  $("f-cat").addEventListener("change", () => bandSel(""));
  $("f-band").addEventListener("change", drawValue);
  $("f-st").addEventListener("change", soldBox);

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
    drawPhotos();
    askPersist();
  }));
  $("cat-f").addEventListener("click", e => {
    const b = e.target.closest(".cat-phdel"); if (!b || !E) return;
    E.x.ph = E.x.ph.filter(p => p.id !== b.dataset.id); E.removed.push(b.dataset.id); drawPhotos();
  });
  function readForm() {
    const x = E.x;
    F.forEach(k => { const el = $("f-" + k); if (el) x[k] = el.value.trim(); });
    Object.entries(FID).forEach(([f, k]) => { x[k] = $("f-" + f).value.trim(); });
    ["h", "w", "d", "acqp", "soldp"].forEach(k => { x[k] = x[k] === "" ? "" : Math.max(0, Number(x[k]) || 0); });
    return x;
  }
  $("cat-f").addEventListener("submit", async e => {
    e.preventDefault();
    if (!E) return;
    const x = readForm();
    if (!x.name && !x.cat && !x.ph.length) { msg(T.need_one, "cat-phmsg"); $("f-name").focus(); return; }
    const old = S.items.find(y => y.id === x.id);
    if (x.st === "sold" && (!old || old.st !== "sold" || !x.soldb)) { const b = bandOf(x); x.soldb = b ? { lo: b.lo, hi: b.hi, d: b.d } : null; if (!x.soldd) x.soldd = today(); }
    if (x.st !== "sold") { x.soldb = null; }
    x.u = Date.now(); if (!x.c) x.c = x.u;
    const idx = S.items.findIndex(y => y.id === x.id);
    if (idx >= 0) S.items[idx] = x; else S.items.push(x);
    if (!changed(E.isNew ? 1 : 0)) { if (idx < 0) S.items.pop(); return; }
    for (const id of E.removed) { await phDel(id).catch(() => {}); forget(id); if (RS) RS.photoGone(id); }
    if (RS && RS.editorClosed) RS.editorClosed();
    if (E.isNew) sig("catalog_add", x.cat || "unknown");
    const was = E.isNew;
    E = null;
    msg(fill(was ? T.saved_add : T.saved_edit, { n: nameOf(x) }));
    askPersist();
    show("list");
    $("cat-sum-h").scrollIntoView({ block: "start" });
  });
  async function cancelEdit() {
    if (E) for (const id of E.added) { await phDel(id).catch(() => {}); forget(id); }
    E = null; show(cur);
  }
  $("f-cancel").addEventListener("click", cancelEdit);
  $("f-del").addEventListener("click", async () => {
    if (!E) return;
    const x = S.items.find(y => y.id === E.x.id); if (!x) return;
    if (!confirm(fill(T.del_q, { n: nameOf(x) }))) return;
    S.items = S.items.filter(y => y !== x);
    changed(0);
    for (const p of (x.ph || []).concat(E.added.map(id => ({ id })))) { await phDel(p.id).catch(() => {}); forget(p.id); if (RS) RS.photoGone(p.id); }
    if (RS) RS.itemGone(x.id);
    E = null; show("list");
    msg(fill(T.removed, { n: nameOf(x) }));
  });
  $("cat-addb").addEventListener("click", () => edit(null));

  // ---------- 棒の図（内訳）：目安の幅の浮いた棒。1系列なので凡例なし。ポインター・キーで値、表でも同じ値 ----------
  const tip = document.createElement("div"); tip.className = "cat-tip"; tip.hidden = true; tip.setAttribute("role", "status"); document.body.appendChild(tip);
  function nice(v) { if (v <= 0) return 1; const p = Math.pow(10, Math.floor(Math.log10(v))), f = v / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p; }
  // 内訳の棒：HTML の横棒（名前と値は文字で上に。スマホでも 13px 以上）。左の端が下の合計、右の端が上の合計
  function rangeChart(rows, label) {
    const ranged = rows.filter(r => r.hi > 0);
    if (!ranged.length) return `<p class="hint">${esc(T.mix_none)}</p>`;
    const max = nice(Math.max(...ranged.map(r => r.hi)));
    const pc = v => (100 * v / max).toFixed(2);
    return `<figure class="cat-chart" role="group" aria-label="${esc(label)}"><ul class="cat-bars">` + ranged.map(r => {
      const t = `${r.name}: ${rng(r.lo, r.hi)}（${nItems(r.n)}）`;
      return `<li><div class="cat-bl"><span class="cat-bn">${esc(r.name)}</span><span class="cat-bv">${esc(rng(r.lo, r.hi))}${L === "ja" ? "・" : " · "}${esc(nItems(r.n))}</span></div>` +
        `<div class="cat-bt cbar" tabindex="0" role="img" aria-label="${esc(t)}" data-tip="${esc(t)}"><span class="cb" style="left:${pc(r.lo)}%;width:max(6px,${(pc(r.hi) - pc(r.lo)).toFixed(2)}%)"></span></div></li>`;
    }).join("") + `</ul><p class="cat-bax" aria-hidden="true"><span>${esc(yen(0))}</span><span>${esc(yen(max / 2))}</span><span>${esc(yen(max))}</span></p></figure>`;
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
    xs.forEach(x => { const k = key(x); if (!m.has(k)) m.set(k, []); m.get(k).push(x); });
    return [...m.entries()].map(([k, ys]) => Object.assign({ name: lab(k) }, sum(ys))).sort((a, b) => b.hi - a.hi || b.n - a.n);
  }
  let mixBy = "cat";
  function drawMix() {
    const xs = active(), gs = groups(mixBy, xs);
    const lab = (T.mix.find(m => m[0] === mixBy) || [])[1];
    const unset = gs.find(g => g.name === T.unset);
    const note = unset ? `<p class="hint cat-unset">${esc(fill(T.mix_unset, { k: lab, n: unset.n }))}</p>` : "";
    $("cat-mix").innerHTML = rangeChart(gs.filter(g => g !== unset), `${T.mix_h}: ${lab}`) + note +
      `<details class="cat-tdet"><summary>${esc(T.mix_table)}</summary>` + table([lab].concat(T.mix_cols.slice(1)), gs.map(g => [esc(g.name), g.n, g.hi ? esc(rng(g.lo, g.hi)) : "—", g.nob])) + `</details>`;
    const top = xs.map(x => ({ x, b: bandOf(x) })).filter(o => o.b).sort((a, b) => b.b.hi - a.b.hi || b.b.lo - a.b.lo).slice(0, 10);
    // 目安の高い10点：名前は横いっぱい、品目・幅・状態はその下の1行
    $("cat-top").innerHTML = top.length ? `<ol class="cat-top10">` + top.map(o => `<li><button type="button" class="linkb cat-open" data-id="${esc(o.x.id)}">${esc(nameOf(o.x))}</button>` +
      `<span class="cat-t10m">${esc(catName(o.x.cat))} · <b>${esc(rng(o.b.lo, o.b.hi))}</b> · ${esc(T.st[o.x.st || "keep"])}</span></li>`).join("") + `</ol>` : `<p class="hint">${esc(T.mix_none)}</p>`;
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

  // ---------- 売る・相続 ----------
  const cmpTxt = (v, b) => !b ? T.cmp_nob : v < b.lo ? T.cmp_below : v > b.hi ? T.cmp_above : T.cmp_in;
  const openB = x => `<button type="button" class="linkb cat-open" data-id="${esc(x.id)}">${esc(nameOf(x))}</button>`;
  function drawSell() {
    const cand = S.items.filter(x => x.st === "consider");
    $("cat-cand").innerHTML = cand.length ? table(T.top_cols, cand.map(x => [openB(x), esc(catName(x.cat)), esc(bandText(x)), esc(T.st.consider)])) : `<p class="hint">${esc(T.sell_none)}</p>`;
    const sold = S.items.filter(x => x.st === "sold");
    $("cat-real").innerHTML = sold.length ? table(T.real_cols, sold.map(x => {
      const b = x.soldb || bandOf(x), v = Number(x.soldp);
      return [openB(x), esc(x.soldd || ""), x.soldp !== "" && x.soldp != null ? esc(yen(v)) : "—", b ? esc(rng(b.lo, b.hi)) + (b.d ? ` <small>${esc(b.d)}</small>` : "") : "—", x.soldp !== "" && x.soldp != null ? esc(cmpTxt(v, b)) : "—"];
    })) : `<p class="hint">${esc(T.real_none)}</p>`;
    const acq = S.items.filter(x => x.acqp !== "" && x.acqp != null && Number(x.acqp) > 0);
    $("cat-acq").innerHTML = acq.length ? table(T.acq_cols, acq.map(x => {
      const b = bandOf(x), v = Number(x.acqp);
      return [openB(x), esc(yen(v)), b ? esc(rng(b.lo, b.hi)) : "—", esc(!b ? T.cmp_nob : b.lo > v ? T.acq_hi : b.hi < v ? T.acq_lo : T.acq_in)];
    })) : `<p class="hint">${esc(T.acq_none)}</p>`;
    const hs = new Map();
    active().forEach(x => { const k = x.heir || ""; if (!hs.has(k)) hs.set(k, []); hs.get(k).push(x); });
    const rows = [...hs.entries()].map(([k, ys]) => { const s = sum(ys); return [esc(k || T.heir_unset), s.n, s.hi ? esc(rng(s.lo, s.hi)) : "—", s.nob]; });
    $("cat-heir").innerHTML = rows.length ? table(T.heir_cols, rows) : "";
  }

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
    const data = { format: "tomobako-mokuroku", v: 1, site: "antique", at: new Date().toISOString(), items: S.items, watch: S.watch, ph };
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
  $("cat-bkb").addEventListener("click", () => { show("bk"); doShare().catch(() => msg(T.store_full, "cat-bkmsg")); });
  $("cat-dl").addEventListener("click", async () => { try { download(await exportFile()); } catch (e) { msg(T.store_full, "cat-bkmsg"); } });
  async function merge(data) {
    if (!data || data.format !== "tomobako-mokuroku" || !Array.isArray(data.items)) throw new Error("format");
    let a = 0, u = 0, s = 0;
    const ph = data.ph || {};
    for (const inc of data.items) {
      if (!inc || !inc.id) continue;
      inc.ph = Array.isArray(inc.ph) ? inc.ph.filter(p => p && p.id) : [];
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
  function printMode(cls) {
    document.body.classList.add(cls);
    const off = () => { document.body.classList.remove(cls); window.removeEventListener("afterprint", off); };
    window.addEventListener("afterprint", off);
    setTimeout(() => window.print(), 300);
  }
  $("cat-printall").addEventListener("click", async () => {
    const s = sum(active());
    $("cat-pdate").textContent = fill(T.p_date, { d: dstr(Date.now()) });
    $("cat-psum").textContent = `${T.sum_h}：${s.n - s.nob > 0 ? rng(s.lo, s.hi) : T.sum_none} · ${nItems(s.n)}${s.nob ? " · " + fill(T.noband_n, { n: s.nob }) : ""}`;
    const rows = [];
    for (const x of S.items) {
      const p = (x.ph || [])[0], u = p ? await thumbURL(p.id) : "";
      rows.push(`<tr><td>${u ? `<img src="${u}" alt="" width="56" height="56">` : ""}</td><td>${esc(nameOf(x))}</td><td>${esc([catName(x.cat), x.maker].filter(Boolean).join(" / "))}</td>` +
        `<td>${esc([sizeTxt(x), COND[x.cond || ""] && x.cond ? COND[x.cond] : ""].filter(Boolean).join(" / "))}</td><td>${esc(x.room || "")}</td><td>${esc(bandText(x))}</td><td>${esc(T.st[x.st || "keep"])}</td></tr>`);
    }
    $("cat-pbody").innerHTML = rows.join("");
    sig("catalog_print", "all");
    printMode("p-all");
  });
  $("f-print").addEventListener("click", async () => {
    if (!E) return;
    const x = readForm(), b = bandOf(x), R = T.m_rows;
    const rows = [["cat", catName(x.cat)], ["band", x.band && CAT[x.cat] ? (CAT[x.cat].b.find(y => y.id === x.band) || {}).g : ""], ["maker", x.maker], ["marks", x.marks], ["size", sizeTxt(x)],
      ["cond", [x.cond ? COND[x.cond] : "", x.condn].filter(Boolean).join(" / ")], ["period", x.period ? PER[x.period] : ""], ["prov", x.prov], ["room", x.room],
      ["acq", [x.acqd, x.acqp ? yen(Number(x.acqp)) : ""].filter(Boolean).join(" / ")], ["notes", x.notes],
      ["value", b ? `${rng(b.lo, b.hi)}（${fill(T.band_of, { cat: catName(x.cat), d: b.d })}）` : T.noband]].filter(r => r[1]);
    const imgs = [];
    for (const p of x.ph) { const u = await fullURL(p.id); if (u) imgs.push(`<figure><img src="${u}" alt=""><figcaption>${esc((T.ph_kinds.find(k => k[0] === p.k) || [, ""])[1])}</figcaption></figure>`); }
    $("cat-pm").innerHTML = `<h3>${esc(nameOf(x))}</h3><div class="cat-pmimgs">${imgs.join("")}</div>` +
      `<table class="cat-ptab">${rows.map(r => `<tr><th>${esc(R[r[0]])}</th><td>${esc(r[1])}</td></tr>`).join("")}</table><p>${esc(T.disc)}</p>`;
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
  if (!S.seen) {
    $("cat-first").hidden = false;
    if (ios && !standalone) $("cat-first").insertAdjacentHTML("beforeend", `<p>${esc(T.ios)}</p>`);
  }
  $("cat-first-ok").addEventListener("click", () => { S.seen = true; persistLS(); $("cat-first").hidden = true; if (wantAcct) toAcct(); });
  let wantAcct = false;
  const toAcct = () => { const b = document.querySelector("#cat-syncui [data-rs=create]") || $("cat-acct"); if (b) b.scrollIntoView({ block: "center" }); };

  // ---------- 前の「持っている品の記録」（tb_family）から取り込む（まだの品だけ。元の一覧は消さない） ----------
  // 古い「持っている品の記録」（tb_family・その控えの JSON／CSV）を目録の形にする。同じ記録は一度だけ（S.migrated の印）
  const DEC_NAMES = { "残す": "keep", "売る": "sell", "譲る": "give", "Keep": "keep", "Sell": "sell", "Give": "give", "保留": "keep", "出售": "sell", "轉讓": "give", "转让": "give" };
  async function fromOld(list) {
    const done = new Set(S.migrated.map(String));
    const map = { keep: "keep", sell: "consider", give: "keep" };
    let n = 0, dup = 0;
    for (const o of list) {
      if (!o || typeof o !== "object" || !o.n) continue;
      const key = o.t ? String(o.t) : "imp|" + [o.n, o.id, o.mk, o.m].join("|");
      if (done.has(key)) { dup++; continue; }
      const room = String(o.r || ""), dec = DEC_NAMES[o.d] || o.d;
      const x = { id: "m" + rid(), c: Date.now(), u: Date.now(), name: String(o.n).slice(0, 200), cat: CAT[o.id] ? o.id : "", maker: String(o.mk || (o.mid && MK[o.mid] ? MK[o.mid].n : "")).slice(0, 200),
        room: room ? ((C.rooms && C.rooms[room]) || room).slice(0, 60) : "", notes: [String(o.m || "").slice(0, 500), dec === "give" ? T.st.gave + "?" : ""].filter(Boolean).join(" / "), st: map[dec] || "keep", ph: [] };
      if (typeof o.th === "string") { const bl = unb64(o.th); if (bl) { const id = "p" + rid(); try { await phPut({ id, full: bl, thumb: bl }); x.ph.push({ id, k: "front" }); } catch (e) { /* 写真なしで取り込む */ } } }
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
  function fromHash() {
    const h = location.hash.slice(1);
    if (!/^add/.test(h)) return;
    const p = new URLSearchParams(h);
    const preset = { cat: CAT[p.get("add")] ? p.get("add") : "", maker: p.get("maker") || "", name: p.get("name") || "", marks: p.get("marks") || "", h: p.get("h") || "", w: p.get("w") || "", notes: p.get("notes") || "" };
    if (p.get("mid") && MK[p.get("mid")]) preset.maker = MK[p.get("mid")].n;
    history.replaceState(null, "", location.pathname + location.search);
    edit(null, preset);
  }

  // ---------- まとめて描く ----------
  function draw() {
    drawSum();
    if (cur === "list") drawList();
    if (cur === "mix") drawMix();
    if (cur === "hist") drawHist();
    if (cur === "sell") drawSell();
  }

  // ---------- アカウントの保存（reed-sync.js。設定で有効なときだけ） ----------
  RS = window.ReedSync && C.sync && C.sync.on ? window.ReedSync.attach({
    site: C.sync.site, api: C.sync.api, rp: C.sync.rp, t: T, el: $("cat-syncui"), status: $("cat-sync"), badge: $("cat-sst"),
    getState: () => S, setState: s => { S = s; persistLS(); draw(); },
    photoGet: id => phGet(id), photoPut: rec => phPut(rec).then(() => forget(rec.id)), photoIds: () => S.items.flatMap(x => (x.ph || []).map(p => p.id)),
    makeThumb: async bl => { const im = await decode(bl); const t = await shrink(im, 320, 0.72); if (im.close) im.close(); return t; },
    reveal: () => { wantAcct = true; show("bk"); setTimeout(toAcct, 400); },   // 家族のリンクを開いたがアカウントが無い：作る・開くのボタンを見せる
    contrib: !!C.sync.contrib, contribEl: $("f-contrib"), current: () => E ? Object.assign({}, readForm()) : null,
    catName: id => catName(id), bandName: (cat, b) => { const c = CAT[cat]; const x = c && (c.b || []).find(y => y.id === b); return x ? x.g : ""; }
  }) : null;
  if (RS) $("cat-sst").addEventListener("click", () => { show("bk"); const a = $("cat-acct"); if (a) a.scrollIntoView({ block: "start" }); });
  window.TBCatalog = { state: () => S, merge, exportFile, bandOf, sum: () => sum(active()), reload: () => { S = load(); draw(); } };   // 試験（tools/qa_scenarios.js）と同期の層が使う

  if ("serviceWorker" in navigator && location.protocol !== "file:") {
    navigator.serviceWorker.register(C.sw, { scope: "./catalog" }).catch(() => { /* 使えなくても目録は動く */ });
  }
  migrate().then(() => { draw(); fromHash(); persistState(); });
  sig("catalog_open", L);
})();
