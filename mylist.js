// scripts/antique_tools.py が data/design/antique-mylist.js から写す（手で直さない）
const ML_ADD_T = {"ja": {"add": "持っている品の記録に追加", "again": "記録に入っています ✓ もう1点足す", "done": "記録しました ✓", "go": "一覧で部屋・メモを足す →", "full": "この端末の保存場所がいっぱいで、記録できませんでした。"}, "en": {"add": "Add to my items list", "again": "On your list ✓ Add another", "done": "Added ✓", "go": "Open the list to add room and notes →", "full": "This device's storage is full, so it could not be added."}, "zh-Hant": {"add": "加入我的收藏紀錄", "again": "已在紀錄中 ✓ 再加一件", "done": "已加入 ✓", "go": "到清單補上房間與備註 →", "full": "這台裝置的儲存空間已滿，無法加入。"}, "zh-Hans": {"add": "加入我的收藏记录", "again": "已在记录中 ✓ 再加一件", "done": "已加入 ✓", "go": "到清单补上房间与备注 →", "full": "这台设备的存储空间已满，无法加入。"}};
/* TOMOBAKO「持っている品の記録」（scripts/antique_tools.py）。保存はこの端末の localStorage だけ（どこにも送らない）。
   - 取り分けのページ（sort.html）の「家族に見せる一覧」と同じ保存場所 tb_family（一つの一覧を二つの画面で見る）。
     古い英語の一覧 tb_family_en は、最初に開いたとき tb_family に移す。
   - 1件：{t: 記録の番号（時刻）, id: 品目, mid: 作り手, n: 名前, mk: 作り手（分かれば・入力のまま）, r: 部屋, m: メモ, d: ""|keep|sell|give, th: 小さな写真（任意）, src: どこから}
   - [data-ml-add] の置き場所に「記録に追加」のボタンを作る（品目・作り手・写真で調べるのページ）。
   - 数えるのは件数だけ：item_added/<どこから>・list_printed/<言語>・list_export/<形式>（signal.js。名前やメモは送らない）。 */
(() => {
  "use strict";
  const K = "tb_family", OLD = "tb_family_en";
  const $ = i => document.getElementById(i);
  const esc = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const sig = (k, v) => { if (typeof signal === "function") signal(k, v); };
  let seq = 0;
  const newT = () => Date.now() * 100 + (seq++ % 100);
  function load() {
    let xs;
    try { xs = JSON.parse(localStorage.getItem(K) || "[]"); } catch (e) { xs = []; }
    if (!Array.isArray(xs)) xs = [];
    let changed = false;
    try {
      const old = JSON.parse(localStorage.getItem(OLD) || "null");
      if (Array.isArray(old) && old.length) { xs = xs.concat(old); changed = true; }
      if (old !== null) localStorage.removeItem(OLD);
    } catch (e) { /* 読めない古い一覧は残す */ }
    xs = xs.filter(x => x && typeof x === "object" && x.n);
    xs.forEach(x => { if (!x.t) { x.t = newT(); changed = true; } });
    if (changed) save(xs);
    return xs;
  }
  function save(xs) {
    try { localStorage.setItem(K, JSON.stringify(xs)); return true; } catch (e) { return false; }
  }
  const hl = (document.documentElement.lang || "ja");
  const AL = /^zh-hans/i.test(hl) ? "zh-Hans" : /^zh/i.test(hl) ? "zh-Hant" : /^en/i.test(hl) ? "en" : "ja";

  // ---------- 「記録に追加」のボタン ----------
  function photoRecord() {
    // 写真で調べるのページ：選んだ品目・読めた字・大きさ・メモ（どれも画面の入力から。写真そのものは入れない）
    const nameEl = $("ph-itemname"), id = nameEl && nameEl.dataset.id || "";
    const v = i => ($(i) && $(i).value || "").trim();
    const bits = [];
    if (v("ph-h")) bits.push((AL === "ja" ? "高さ" : AL === "en" ? "H " : "高 ") + v("ph-h") + "cm");
    if (v("ph-w")) bits.push((AL === "ja" ? "幅" : AL === "en" ? "W " : "寬 ") + v("ph-w") + "cm");
    if (v("ph-chars")) bits.push((AL === "ja" ? "印の字：" : AL === "en" ? "Mark: " : "款：") + v("ph-chars"));
    if (v("ph-note")) bits.push(v("ph-note"));
    const n = id && nameEl ? nameEl.textContent.trim() : "";
    return { id, n, m: bits.join(AL === "ja" ? "・" : " · ") };
  }
  function initAdd(box) {
    const T = ML_ADD_T[AL];
    box.innerHTML = `<button type="button" class="btn ghost ml-addb"></button><span class="ml-addmsg" role="status"></span>`;
    const b = box.querySelector("button"), msg = box.querySelector(".ml-addmsg");
    const kind = box.dataset.mlAdd, key = kind === "maker" ? "mid" : "id";
    const has = () => box.dataset.id && load().some(x => x[key] === box.dataset.id);
    const label = () => { b.textContent = has() ? T.again : T.add; };
    label();
    b.addEventListener("click", () => {
      let rec = { id: "", mid: "", n: box.dataset.n || "", mk: box.dataset.mk || "", r: "", m: "", d: "", src: kind };
      if (kind === "item") rec.id = box.dataset.id || "";
      if (kind === "maker") { rec.mid = box.dataset.id || ""; rec.mk = rec.mk || rec.n; }
      if (kind === "photo") { const p = photoRecord(); rec.id = p.id; rec.n = p.n || box.dataset.unknown || "?"; rec.m = p.m; }
      rec.t = newT();
      const xs = load(); xs.push(rec);
      if (!save(xs)) { msg.textContent = T.full; return; }
      msg.innerHTML = `${esc(T.done)} <a href="${esc(box.dataset.href)}">${esc(T.go)}</a>`;
      label();
      sig("item_added", kind);
    });
  }
  document.querySelectorAll("[data-ml-add]").forEach(initAdd);

  // ---------- 一覧のページ ----------
  const D = $("ml-data");
  if (!D) return;
  const C = JSON.parse(D.textContent), T = C.t, L = C.lang;
  const RN = Object.fromEntries(C.rooms);
  const DEC = ["", "keep", "sell", "give"];
  const fill = (s, o) => String(s).replace(/\{(\w+)\}/g, (_, k) => o[k] != null ? o[k] : "");
  let fd = "*";   // 決めたことの絞り込み（* ＝すべて）
  const nameOf = x => (x.id && C.items[x.id]) || x.n;
  const linkOf = x => x.id && C.items[x.id] && L !== "zh-Hant" && L !== "zh-Hans" ? `item/${encodeURIComponent(x.id)}.html`
    : x.mid && (L === "ja" || L === "en") ? `maker/${encodeURIComponent(x.mid)}.html` : "";
  const roomOpts = sel => `<option value="">${esc(T.room_none)}</option>` + C.rooms.map(([k, n]) => `<option value="${esc(k)}"${k === sel ? " selected" : ""}>${esc(n)}</option>`).join("");
  function shown(xs) {
    const fr = $("ml-fr").value;
    return xs.filter(x => (fd === "*" || (x.d || "") === fd) && (fr === "*" || (x.r || "") === fr));
  }
  function msg(s) { $("ml-msg").textContent = s; }
  function drawFilter(xs) {
    const cnt = d => xs.filter(x => (x.d || "") === d).length;
    $("ml-fd").innerHTML = [["*", T.f_all, xs.length]].concat(DEC.map(d => [d, T.dec[d], cnt(d)]))
      .map(([d, n, c]) => `<button type="button" class="chip ml-f${fd === d ? " on" : ""}" data-d="${esc(d)}" aria-pressed="${fd === d}">${esc(n)} <small>${esc(fill(T.count, { n: c }))}</small></button>`).join("");
  }
  function item(x) {
    const k = x.t, n = nameOf(x), href = linkOf(x);
    return `<li class="ml-it" data-t="${k}">` +
      `<div class="ml-top">${x.th ? `<img class="ml-th" src="${esc(x.th)}" alt="" width="80" height="80">` : ""}<h3>${href ? `<a href="${href}">${esc(n)}</a>` : esc(n)}</h3>` +
      `<button type="button" class="ghost ml-del" data-t="${k}" aria-label="${esc(n)} ${esc(T.del)}">${esc(T.del)}</button></div>` +
      `<fieldset class="tags ml-dec"><legend>${esc(T.dec_l)}</legend>` +
      DEC.map(d => `<label class="tg"><input type="radio" name="d${k}" value="${d}" data-t="${k}" data-f="d"${(x.d || "") === d ? " checked" : ""}>${esc(T.dec[d])}</label>`).join("") + `</fieldset>` +
      `<div class="ml-fields"><label>${esc(T.room)}<select data-t="${k}" data-f="r">${roomOpts(x.r || "")}</select></label>` +
      `<label>${esc(T.mk)}<input data-t="${k}" data-f="mk" value="${esc(x.mk || "")}" placeholder="${esc(T.mk_ph)}" autocomplete="off"></label>` +
      `<label class="ml-memo">${esc(T.memo)}<input data-t="${k}" data-f="m" value="${esc(x.m || "")}" placeholder="${esc(T.memo_ph)}" autocomplete="off"></label></div>` +
      `<p class="ml-thb">` + (x.th ? `<button type="button" class="ghost ml-thdel" data-t="${k}">${esc(T.thumb_del)}</button>`
        : `<label class="btn ghost ml-thadd" for="th${k}">${esc(T.thumb_add)}</label><input type="file" accept="image/*" id="th${k}" class="vh ml-thf" data-t="${k}" tabindex="-1">`) + `</p></li>`;
  }
  function draw() {
    const xs = load();
    $("ml-empty").hidden = !!xs.length; $("ml-app").hidden = !xs.length;
    drawFilter(xs);
    const ys = shown(xs);
    $("ml-count").textContent = ys.length === xs.length ? fill(T.count, { n: xs.length }) : fill(T.shown, { n: ys.length, all: xs.length });
    $("ml-list").innerHTML = ys.slice().reverse().map(item).join("");
  }
  const find = (xs, t) => xs.find(x => String(x.t) === String(t));
  function update(t, f, v, redraw) {
    const xs = load(), x = find(xs, t); if (!x) return;
    x[f] = v;
    if (!save(xs)) msg(T.store_full);
    if (redraw) draw();
  }
  document.addEventListener("click", e => {
    const f = e.target.closest(".ml-f"); if (f) { fd = f.dataset.d; draw(); return; }
    const d = e.target.closest(".ml-del");
    if (d) { const xs = load(), x = find(xs, d.dataset.t); if (x && confirm(fill(T.del_q, { n: nameOf(x) }))) { save(xs.filter(y => y !== x)); draw(); } return; }
    const th = e.target.closest(".ml-thdel"); if (th) { update(th.dataset.t, "th", "", true); }
  });
  document.addEventListener("change", e => {
    const el = e.target;
    if (el.classList.contains("ml-thf")) { thumb(el); return; }
    if (!el.dataset || !el.dataset.f || !el.dataset.t) return;
    // 決めたこと・部屋は絞り込みと数が変わるので描き直す。文字は描き直さない（入力中の位置を保つ）
    update(el.dataset.t, el.dataset.f, el.value, el.dataset.f === "d" || el.dataset.f === "r");
  });
  document.addEventListener("input", e => { const el = e.target; if (el.dataset && el.dataset.t && (el.dataset.f === "m" || el.dataset.f === "mk")) update(el.dataset.t, el.dataset.f, el.value, false); });
  $("ml-fr").addEventListener("change", draw);
  $("ml-addf").addEventListener("submit", e => {
    e.preventDefault();
    const n = $("ml-n").value.trim(); if (!n) { $("ml-n").focus(); return; }
    const xs = load(); xs.push({ t: newT(), id: "", mid: "", n, mk: "", r: $("ml-r").value, m: "", d: "", src: "manual" });
    if (!save(xs)) { msg(T.store_full); return; }
    $("ml-n").value = ""; draw(); sig("item_added", "manual");
  });

  // 小さな写真（任意）：長い辺160px の JPEG に縮めて保存。枚数の上限つき
  function thumb(input) {
    const file = input.files && input.files[0], t = input.dataset.t; input.value = "";
    if (!file) return;
    const xs = load();
    if (xs.filter(x => x.th).length >= C.thumbMax) { msg(fill(T.thumb_full, { max: C.thumbMax })); return; }
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => {
      const k = 160 / Math.max(img.naturalWidth, img.naturalHeight, 1), w = Math.max(1, Math.round(img.naturalWidth * Math.min(1, k))), h = Math.max(1, Math.round(img.naturalHeight * Math.min(1, k)));
      const cv = document.createElement("canvas"); cv.width = w; cv.height = h;
      cv.getContext("2d").drawImage(img, 0, 0, w, h);
      URL.revokeObjectURL(url);
      let d = cv.toDataURL("image/jpeg", 0.6);
      if (d.length > 24000) d = cv.toDataURL("image/jpeg", 0.4);
      if (d.length > 36000) { msg(T.thumb_bad); return; }
      update(t, "th", d, true);
      msg("");
    };
    img.onerror = () => { URL.revokeObjectURL(url); msg(T.thumb_bad); };
    img.src = url;
  }

  // 印刷（家族に見せる一覧）：いま絞り込んでいる品だけ
  $("ml-print").addEventListener("click", () => {
    const ys = shown(load());
    $("ml-pdate").textContent = T.p_date + new Date().toLocaleDateString(L === "en" ? "en-GB" : L);
    $("ml-pbody").innerHTML = ys.map(x => `<tr><td>${x.th ? `<img src="${esc(x.th)}" alt="" width="48" height="48"> ` : ""}${esc(nameOf(x))}</td><td>${esc(x.mk || "")}</td><td>${esc(RN[x.r] || "")}</td>` +
      `<td>${esc(x.m || "")}</td><td>${esc(T.dec[x.d || ""])}</td><td class="box"></td></tr>`).join("");
    sig("list_printed", L);
    window.print();
  });

  // 書き出す
  function download(name, text, type) {
    const a = document.createElement("a"), blob = new Blob([text], { type });
    a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
  const stamp = () => new Date().toISOString().slice(0, 10);
  const csvCell = v => { const s = String(v == null ? "" : v); return /[",\n\r]/.test(s) || /^[=+\-@]/.test(s) ? `"${(/^[=+\-@]/.test(s) ? "'" : "") + s.replace(/"/g, '""')}"` : s; };
  $("ml-csv").addEventListener("click", () => {
    const xs = load();
    const rows = [T.csv_cols].concat(xs.map(x => [nameOf(x), x.mk || "", RN[x.r] || "", T.dec[x.d || ""], x.m || "", x.id || "", x.mid || "", new Date(Math.floor(x.t / 100) || Date.now()).toISOString().slice(0, 10)]));
    download(`tomobako-items-${stamp()}.csv`, "\ufeff" + rows.map(r => r.map(csvCell).join(",")).join("\r\n") + "\r\n", "text/csv;charset=utf-8");
    sig("list_export", "csv");
  });
  $("ml-json").addEventListener("click", () => {
    download(`tomobako-items-${stamp()}.json`, JSON.stringify({ app: "tomobako-mylist", v: 1, exported: new Date().toISOString(), items: load() }, null, 1), "application/json");
    sig("list_export", "json");
  });

  // 読み込む（このページの JSON・CSV。同じ記録は飛ばす）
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
  const ROOM_BY_NAME = Object.fromEntries(C.rooms.map(([k, n]) => [n, k]));
  const DEC_BY_NAME = Object.fromEntries(DEC.map(d => [T.dec[d], d]));
  function fromCSV(text) {
    const rows = parseCSV(text.replace(/^\ufeff/, ""));
    if (rows.length < 2 || rows[0].length < 5) return null;
    return rows.slice(1).map(r => ({ n: (r[0] || "").replace(/^'/, ""), mk: (r[1] || "").replace(/^'/, ""), r: ROOM_BY_NAME[r[2]] || (r[2] ? "other" : ""), d: DEC_BY_NAME[r[3]] || "",
      m: (r[4] || "").replace(/^'/, ""), id: C.items[r[5]] ? r[5] : "", mid: /^[a-z0-9-]+$/.test(r[6] || "") ? r[6] : "", src: "import" })).filter(x => x.n);
  }
  function clean(x) {
    const s = v => String(v == null ? "" : v).slice(0, 500);
    const o = { t: Number(x.t) || 0, id: C.items[x.id] ? x.id : "", mid: /^[a-z0-9-]+$/.test(x.mid || "") ? x.mid : "", n: s(x.n).slice(0, 200), mk: s(x.mk), r: RN[x.r] ? x.r : "", m: s(x.m), d: DEC.includes(x.d) ? x.d : "", src: s(x.src).slice(0, 20) };
    if (typeof x.th === "string" && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(x.th) && x.th.length < 40000) o.th = x.th;
    return o;
  }
  $("ml-imp").addEventListener("change", e => {
    const f = e.target.files && e.target.files[0]; e.target.value = "";
    if (!f) return;
    // 表計算ソフト（日本語の Excel など）で保存し直した CSV は Shift_JIS のことがあるため、UTF-8 で読めなければ Shift_JIS で読む（2027-01-01 QA）
    f.arrayBuffer().then(buf => { try { return new TextDecoder("utf-8", { fatal: true }).decode(buf); } catch (err) { try { return new TextDecoder("shift_jis").decode(buf); } catch (e2) { return ""; } } }).then(text => {
      let got = null;
      try { const j = JSON.parse(text); got = Array.isArray(j) ? j : Array.isArray(j.items) ? j.items : null; } catch (err) { got = fromCSV(text); }
      if (!got || !got.length) { msg(T.imp_bad); return; }
      const xs = load(), have = new Set(xs.map(x => String(x.t))), key = x => [x.n, x.mk, x.r, x.m, x.id, x.mid].join("\u0001"), haveK = new Set(xs.map(key));
      let n = 0, dup = 0, ths = xs.filter(x => x.th).length;
      got.filter(x => x && typeof x === "object").map(clean).filter(x => x.n).forEach(x => {   // 中身の壊れた控え（null・数字だけ）で止まらない
        if ((x.t && have.has(String(x.t))) || haveK.has(key(x))) { dup++; return; }
        if (!x.t) x.t = newT();
        if (x.th) { if (ths >= C.thumbMax) delete x.th; else ths++; }
        xs.push(x); have.add(String(x.t)); haveK.add(key(x)); n++;
      });
      if (!n && !dup) { msg(T.imp_bad); return; }
      if (!save(xs)) { msg(T.store_full); return; }
      draw(); msg(fill(T.imp_ok, { n }) + (dup ? fill(T.imp_dup, { d: dup }) : ""));
    }, () => msg(T.imp_bad));
  });
  $("ml-clear").addEventListener("click", () => { if (confirm(T.clear_q)) { save([]); fd = "*"; draw(); msg(""); } });
  window.addEventListener("storage", e => { if (e.key === K) draw(); });
  draw();
})();
