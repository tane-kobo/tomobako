// scripts/antique_value.py が data/design/antique-value.js から写す（手で直さない）
/* TOMOBAKO「値段と売り方を自分で調べる」（scripts/antique_value.py が ja/value/<品目>.html・en/value/<品目>.html に使う）。
   入れたことはこの端末の中で使うだけで、送らない・保存しない。鑑定はしない（答えから目安の3段を出し、理由を並べるだけ）。
   数えるのは件数だけ：value_check_done/<low|mid|high>・price_helper_used/<言語>・sell_flow_step/<段>・listing_text_made/<品目>（signal.js）。 */
(() => {
  "use strict";
  const $ = i => document.getElementById(i);
  const C = JSON.parse($("vl-data").textContent), T = C.t, L = C.lang;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const sig = (k, n) => { if (typeof signal === "function") signal(k, n); };
  const TO = L === "ja" ? " 〜 " : " – ", CO = L === "ja" ? "：" : ": ";
  const yen = n => L === "ja" ? Math.round(n).toLocaleString("ja-JP") + "円" : "¥" + Math.round(n).toLocaleString("en-US");
  const val = name => (document.querySelector(`input[name="${name}"]:checked`) || {}).value || "";
  const STEP_NAMES = ["", "check", "price", "sell", "listing"];

  // ---------- 手順の切り替え（1画面1つのこと）。JS が無いときは全部見える ----------
  const steps = [...document.querySelectorAll(".vl-step")];
  const navs = [...document.querySelectorAll(".vl-nav a")];
  let cur = 0;
  function show(n, scroll) {
    n = Math.min(4, Math.max(1, n | 0));
    steps.forEach(s => { s.hidden = +s.dataset.step !== n; });
    navs.forEach(a => { if (+a.dataset.step === n) a.setAttribute("aria-current", "step"); else a.removeAttribute("aria-current"); });
    if (n !== cur) { if (cur) sig("sell_flow_step", STEP_NAMES[n]); cur = n; }   // 開いたときの最初の段は数えない（閲覧の数と同じになるため）
    if (n === 3) recommend();
    if (n === 4) listing();
    // 最初の表示では URL を変えない（読み込みの途中で # を付けると、読み込み後にその場所へ飛んでしまう）
    if (scroll && history.replaceState) history.replaceState(null, "", "#vl-s" + n);
    if (scroll) { const nav = document.querySelector(".vl-nav"); const hd = document.querySelector(".tb-head"); window.scrollTo({ top: nav.getBoundingClientRect().top + scrollY - (hd ? hd.offsetHeight : 0) - 8 }); }
  }
  navs.forEach(a => a.addEventListener("click", e => { e.preventDefault(); show(+a.dataset.step, true); }));
  document.querySelectorAll(".vl-go").forEach(b => b.addEventListener("click", () => show(+b.dataset.go, true)));
  document.body.classList.add("vl-js");

  // ---------- 1. 自分で見る ----------
  let tier = "";
  function answers() { const o = {}; C.checks.forEach(c => { o[c.id] = val("vc-" + c.id); }); return o; }
  function judge() {
    const a = answers(), why = [], unk = [];
    let print = 0, flat = 0, plus = 0, key = 0, missing = [];
    C.checks.forEach(c => {
      const v = a[c.id];
      if (!c.affects) return;
      if (!v) { missing.push(c.id); return; }
      const s = c.opts[v].sig;
      if (s === "unk") unk.push(c.q);
      if (s === "print") print++; else if (s === "flat") flat++; else if (s === "plus") plus++; else if (s === "key") { key++; plus++; }
      if (s && s !== "unk") why.push([s, c.q, c.opts[v].t]);
    });
    if (missing.length) return { missing };
    // 目安の決め方（ページの「理由」に、どの答えから出したかを並べる）
    // 印刷のしるしが1つでも → 値が付きにくい。平らに見えて手描きの特徴が無い → 同じ。
    // 大きな手がかり（共箱・識箱・辞典に出る作家）があり、手描きの特徴と合わせて2つ以上 → 専門家に見てもらう価値が高い。ほかは調べる価値あり
    let t = "mid";
    if (print || (flat && !plus)) t = "low";
    else if (key && plus >= 2) t = "high";
    return { tier: t, why, unk, a };
  }
  function showResult() {
    const r = judge(), box = $("vl-res");
    box.hidden = false;
    if (r.missing) {
      box.innerHTML = `<p class="vl-need">${esc(T.need.replace("{n}", r.missing.length))}</p>`;
      const f = $("vq-" + r.missing[0]); if (f) { f.classList.add("vl-miss"); f.scrollIntoView({ block: "center" }); }
      return;
    }
    tier = r.tier;
    const cond = r.a.cond && T.cond_note[r.a.cond] ? `<p>${esc(T.cond_note[r.a.cond])}</p>` : "";
    const ivory = r.a.jiku === "ivory" ? `<p class="vl-warn">${esc(document.getElementById("vl-ivory").textContent)}</p>` : "";
    box.className = "vl-res vl-" + tier;
    box.innerHTML = `<p class="eyebrow">${esc(T.res_h)}</p><h3>${esc(T.tier[tier])}</h3>` +
      (r.why.length ? `<h4>${esc(T.why_h)}</h4><ul class="facts">${r.why.map(([s, q, a]) => `<li><b>${esc(T.sig[s])}</b>${CO}${esc(q)} → ${esc(a)}</li>`).join("")}</ul>` : "") +
      (r.unk.length ? `<h4>${esc(T.unk_h)}</h4><ul class="facts">${r.unk.map(q => `<li>${esc(q)}</li>`).join("")}</ul>` : "") +
      cond + ivory +
      `<h4>${esc(T.next_h)}</h4><ol>${T.next[tier].map(x => `<li>${esc(x)}</li>`).join("")}</ol>` +
      (tier === "low" ? `<p><a href="${esc(C.unsold)}">${esc(T.unsold)}</a></p>` : "") +
      `<p class="hint">${esc(T.not_judge)}</p>`;
    $("vl-tier").value = tier;
    // 2・4 に引き継ぐ
    if (tier === "low") setChip("印刷", true), setChip("肉筆", false);
    else if (r.a.dots === "no") setChip("肉筆", true), setChip("印刷", false);
    if (r.a.box === "tomo") setChip("共箱", true);
    prefillListing(r.a);
    { const hd = document.querySelector(".tb-head"); window.scrollTo({ top: box.getBoundingClientRect().top + scrollY - (hd ? hd.offsetHeight : 0) - 8 }); }
    sig("value_check_done", tier);
  }
  $("vl-see").addEventListener("click", showResult);
  document.querySelectorAll(".vl-checks input").forEach(i => i.addEventListener("change", () => { const f = i.closest(".vl-q"); if (f) f.classList.remove("vl-miss"); }));

  // 名前 → 辞典のリンクと検索の言葉
  const nameIn = $("vl-name");
  function syncName() {
    const n = (nameIn ? nameIn.value : "").trim();
    if ($("vl-dict")) { $("vl-dict").hidden = !n; $("vl-dicta").href = "https://kotobank.jp/search?q=" + encodeURIComponent(n); }
    buildKw();
  }
  if (nameIn) nameIn.addEventListener("input", syncName);

  // ---------- 2. 売れた値段 ----------
  const kwIn = $("vl-kw"), chips = [...document.querySelectorAll("[data-kw]")];
  let userEdited = false;
  function setChip(w, on) { const b = chips.find(c => c.dataset.kw === w); if (b) b.setAttribute("aria-pressed", on ? "true" : "false"); buildKw(); }
  function buildKw() {
    if (userEdited) return links();
    const n = (nameIn ? nameIn.value : "").trim();
    kwIn.value = [n, C.q, ...chips.filter(c => c.getAttribute("aria-pressed") === "true").map(c => c.dataset.kw)].filter(Boolean).join(" ");
    links();
  }
  function links() {
    const q = kwIn.value.trim() || C.q;
    document.querySelectorAll(".vl-sold").forEach(a => { a.href = a.dataset.u.replace("{q}", encodeURIComponent(q)); });
  }
  chips.forEach(b => b.addEventListener("click", () => { userEdited = false; b.setAttribute("aria-pressed", b.getAttribute("aria-pressed") === "true" ? "false" : "true"); buildKw(); }));
  kwIn.addEventListener("input", () => { userEdited = true; links(); });
  links();

  // 値段を読む：「12,000」「1.5万」「９８００円」「¥3,000」。範囲の外（100円未満・1億円超）は外して見せる
  function parsePrices(s) {
    s = String(s || "").normalize("NFKC");
    const ok = [], bad = [];
    // 「12,000」のような桁区切りを先に取り除くため、数字の間のカンマを消してから区切り直す
    const clean = s.replace(/(\d),(?=\d{3}(\D|$))/g, "$1");
    clean.split(/[\s、,;；|\/]+/).map(x => x.trim()).filter(Boolean).forEach(tok => {
      const m = tok.replace(/[¥￥円]/g, "").match(/^(\d+(?:\.\d+)?)(万)?$/);
      if (!m) { bad.push(tok); return; }
      const v = Math.round(parseFloat(m[1]) * (m[2] ? 10000 : 1));
      if (v < 100 || v > 100000000) bad.push(tok); else ok.push(v);
    });
    return { ok, bad };
  }
  const q = (xs, p) => { const i = (xs.length - 1) * p, lo = Math.floor(i), hi = Math.ceil(i); return xs[lo] + (xs[hi] - xs[lo]) * (i - lo); };
  const r100 = n => Math.max(100, Math.round(n / 100) * 100);
  const f100 = n => Math.max(100, Math.floor(n / 100) * 100);
  let band = null;
  function calc() {
    const { ok, bad } = parsePrices($("vl-prices").value), out = $("vl-pres");
    const badTxt = bad.length ? `<p class="vl-warn">${esc(T.help_bad.replace("{x}", bad.slice(0, 8).join("、")))}</p>` : "";
    if (ok.length < 5) { band = null; out.innerHTML = `<p class="vl-need">${esc(T.help_few.replace("{n}", 5 - ok.length))}</p>` + badTxt; return; }
    const all = ok.slice().sort((a, b) => a - b), m0 = q(all, 0.5);
    const kept = all.filter(v => v <= m0 * 3 && v >= m0 / 3), cut = all.filter(v => !(v <= m0 * 3 && v >= m0 / 3));
    const xs = kept.length >= 5 ? kept : all;
    const med = q(xs, 0.5), q1 = q(xs, 0.25), q3 = q(xs, 0.75);
    band = { med: r100(med), q1: f100(q1), q3: r100(q3) };
    const netHref = `${C.net}?item=${encodeURIComponent(C.item)}&p=${band.med}&p2=${Math.max(band.q3, band.med)}`;
    out.innerHTML = `<dl class="vl-dl"><div><dt>${esc(T.r_med)}</dt><dd class="vl-big">${yen(band.med)}</dd></div>` +
      `<div><dt>${esc(T.r_mid)}</dt><dd>${yen(band.q1)}${TO}${yen(band.q3)}</dd></div><div><dt>${esc(T.r_all)}</dt><dd>${yen(xs[0])}${TO}${yen(xs[xs.length - 1])}</dd></div>` +
      `<div><dt>${esc(T.r_n)}</dt><dd>${xs.length}</dd></div></dl>` +
      `<div class="vl-bands"><p><b>${esc(T.r_flea)}</b>${CO}${esc(T.r_flea_t.replace("{a}", yen(band.med)).replace("{b}", yen(Math.max(band.q3, band.med))))}</p>` +
      `<p><b>${esc(T.r_auc)}</b>${CO}${esc(T.r_auc_t.replace("{a}", yen(band.q1)))}</p></div>` +
      (xs === kept && cut.length ? `<p class="hint">${esc(T.help_out.replace("{x}", cut.map(yen).join("、")))}</p>` : "") +
      (xs.length < 20 ? `<p class="hint">${esc(T.r_lt20)}</p>` : "") +
      (q1 > 0 && q3 / q1 > 4 ? `<p class="vl-warn">${esc(T.r_wide)}</p>` : "") + badTxt +
      `<p class="hint">${esc(T.r_how)}</p><p><a class="btn" href="${esc(netHref)}">${esc(T.to_net)}</a></p>`;
    $("vl-price").value = band.med < 3000 ? "lt3" : band.med < 30000 ? "lt30" : "ge30";
    const n3 = $("vl-net3"); if (n3) n3.href = netHref;
    sig("price_helper_used", L);
  }
  $("vl-calc").addEventListener("click", calc);
  $("vl-pclear").addEventListener("click", () => { $("vl-prices").value = ""; $("vl-pres").innerHTML = ""; band = null; $("vl-prices").focus(); });

  // ---------- 3. 売り方 ----------
  function recommend() {
    const ti = $("vl-tier").value, pr = $("vl-price").value, ef = $("vl-eff").value;
    let rec;   // [売り先, 理由の鍵]
    if (ti === "low" || pr === "lt3") rec = [["flea", ti === "low" ? "low" : "flea"], ["auction", "auction"]];
    else if (ti === "high" || pr === "ge30") rec = [["quotes", "quotes"], ["consign", "consign"], ["auction", "auction"]];
    else if (pr === "lt30") rec = [["auction", "auction"], ["flea", "flea"]];
    else rec = [["auction", "auction"], ["quotes", "quotes"]];
    if (ef === "easy" && rec[0][0] !== "quotes") rec = [["quotes", "quotes"], ...rec.filter(x => x[0] !== "quotes")];
    rec = rec.slice(0, 3);
    $("vl-rec").innerHTML = `<h3 class="vl-rech">${esc(T.rec_h)}</h3>` + rec.map(([k, w], i) =>
      `<div class="rv${i ? "" : " top"}"><span class="rn">${i + 1}</span><div><b>${esc(C.ch[k])}</b><p>${esc(T.why[w])}</p><a href="#vl-ch-${k}">↓</a></div></div>`).join("");
    document.querySelectorAll(".vl-tab tr[id]").forEach(tr => tr.classList.toggle("on", rec.some(x => "vl-ch-" + x[0] === tr.id)));
  }
  ["vl-tier", "vl-price", "vl-eff"].forEach(i => $(i).addEventListener("change", () => { recommend(); sig("sell_flow_step", "sell-" + $("vl-tier").value + "-" + $("vl-price").value); }));

  // ---------- 4. 出品文 ----------
  const setRadio = (name, v) => { const r = document.querySelector(`input[name="${name}"][value="${v}"]`); if (r) r.checked = true; };
  function prefillListing(a) {
    const n = (nameIn ? nameIn.value : "").trim();
    if (n && !$("vl-lname").value) $("vl-lname").value = n;
    setRadio("vl-me", a.dots === "yes" || a.label === "yes" ? "print" : (a.dots === "no" && a.light !== "no") ? "hand" : "unk");
    if (["tomo", "shiki", "awase", "nobox"].includes(a.box)) setRadio("vl-bx", a.box);
    const want = { edge: ["シミ"], around: ["シミ", "表装の傷み"], center: ["シミ", "破れ"] }[a.cond] || [];
    document.querySelectorAll('input[name="vl-cd"]').forEach(c => { if (want.includes(c.value)) c.checked = true; });
    $("vl-ivory").hidden = a.jiku !== "ivory";
    listing();
  }
  document.querySelectorAll("[data-subj]").forEach(b => b.addEventListener("click", () => { $("vl-subj").value = b.dataset.subj; listing(); }));
  const len = s => [...s].length;
  function fit(parts, max) {   // [語, 優先度]（小さいほど残す）。上限を超えたら優先度の低い語から外す
    let keep = parts.filter(x => x[0]).map((x, i) => ({ w: x[0], pr: x[1], i }));
    const dropped = [];
    while (len(keep.map(x => x.w).join(" ")) > max && keep.length > 1) {
      const worst = keep.reduce((a, b) => (b.pr > a.pr || (b.pr === a.pr && b.i > a.i)) ? b : a);
      dropped.push(worst.w); keep = keep.filter(x => x !== worst);
    }
    let t = keep.map(x => x.w).join(" ");
    if (len(t) > max) t = [...t].slice(0, max).join("");
    return [t, dropped];
  }
  const num = id => { const v = String($(id).value).normalize("NFKC").replace(/[^0-9.]/g, ""); const f = parseFloat(v); return isFinite(f) && f > 0 && f < 1000 ? String(+f.toFixed(1)) : ""; };
  let madeOnce = false;
  function listing() {
    const name = $("vl-lname").value.trim().slice(0, 40), subj = $("vl-subj").value.trim().slice(0, 30);
    const gr = val("vl-gr"), me = val("vl-me") || "unk", bx = val("vl-bx");
    const cds = [...document.querySelectorAll('input[name="vl-cd"]:checked')].map(c => c.value);
    const boxW = { tomo: "共箱", shiki: "識箱", awase: "合箱", nobox: "" }[bx] || "";
    const meW = me === "hand" ? "肉筆" : me === "print" ? "印刷 複製" : "";
    const parts = [[name || "作者不明", 0], [subj, 1], [meW, me === "print" ? 0 : 2], [gr, 3], ["掛軸", 0], [boxW, 1], [cds.length ? cds[0] + "あり" : "", 4]];
    const [ty, dy] = fit(parts, C.tmax.yahoo), [tm, dm] = fit(parts, C.tmax.mercari);
    $("vl-ty").textContent = ty; $("vl-tm").textContent = tm;
    const cnt = (t, d, max) => T.cnt.replace("{n}", len(t)).replace("{max}", max) + (d.length ? T.drop.replace("{x}", d.join("、")) : "");
    $("vl-cy").textContent = cnt(ty, dy, C.tmax.yahoo); $("vl-cm").textContent = cnt(tm, dm, C.tmax.mercari);
    const s = [num("vl-sz0"), num("vl-sz1"), num("vl-sz2"), num("vl-sz3")];
    const D = [];
    D.push(name ? `落款・箱書きに「${name}」とある掛軸です。真贋は確認していません。` : "作者の分からない掛軸です。");
    if (subj) D.push(`題材：${subj}`);
    if (gr) D.push(`本紙：${gr}`);
    D.push(me === "hand" ? "描き方：肉筆と見られます（ルーペで網点は見えませんでした）。" : me === "print" ? "描き方：印刷（複製）です。" : "描き方：肉筆か印刷かは確かめていません。");
    if (s[0] || s[1]) D.push(`大きさ（本紙）：縦${s[0] || "—"}×横${s[1] || "—"}cm`);
    if (s[2] || s[3]) D.push(`大きさ（全体）：縦${s[2] || "—"}×横${s[3] || "—"}cm`);
    D.push(`箱：${{ tomo: "共箱（作者の箱書き）", shiki: "識箱（作者以外の箱書き）", awase: "合箱（作品と関係のない箱）", nobox: "なし" }[bx] || "（写真でご確認ください）"}`);
    D.push(`状態：${cds.length ? cds.join("、") + "があります（写真でご確認ください）" : "目立つ傷みは見当たりません"}`);
    D.push("", "古い品のため、写真に写らない小さな傷や汚れがある場合があります。写真をよくご確認のうえご検討ください。");
    $("vl-ds").textContent = D.join("\n");
    if (cur === 4 && !madeOnce && (name || subj || gr || bx)) { madeOnce = true; sig("listing_text_made", C.item); }
  }
  document.querySelectorAll(".vl-lform input").forEach(i => i.addEventListener(i.type === "text" ? "input" : "change", listing));

  // 共有されたリンクの #vl-s2 などで開いたとき、その段から
  const h = (location.hash.match(/^#vl-s([1-4])$/) || [])[1];
  show(h ? +h : 1, false);
  syncName();
})();
