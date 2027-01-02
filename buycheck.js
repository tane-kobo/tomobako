// scripts/antique_buycheck.py が data/design/antique-mine.js と antique-buycheck.js から写す（手で直さない）
/* TOMOBAKO「この出品を確かめる」（ja/en check.html）と、わが家の目録をつなぐ小さな部品（scripts/antique_buycheck.py が buycheck.js・buycheck-ja.js の前に写す）。
   2027-01-01 コレクター向け：
   - 似た品をお持ちです：目録（この端末の tb_catalog_v1）に、品の種類が同じで、作家の名前が出品の文に出てくる品があれば知らせる（買い過ぎ・重複の防止）。
     種類だけ同じなら、目立たない1行で点数だけ。本物かどうか・値段は言わない。目録の中身はどこにも送らない。
   - 確かめを保存：押したときだけ、品の種類・先に確かめる3点・出品の文のはじめ（300字まで）・メモを、この端末の tb_int_v1 に入れる。
     目録のページを開くと、アカウントがあれば「自分だけの箱」（private・持ち主の鍵で暗号）に入り、別の端末にも出る。家族の目録には入れない。 */
window.TBMine = (() => {
  "use strict";
  const norm = s => String(s || "").replace(/[\s\u3000・（）()「」]/g, "").toLowerCase();
  function items() {
    try { return ((JSON.parse(localStorage.getItem("tb_catalog_v1") || "{}").items) || []).filter(x => !["sold", "gave", "disposed"].includes(x.st || "keep")); } catch (e) { return []; }
  }
  // 種類（品目の id）が同じで、作家の名前（2字以上）が出品の文にある品。names は出品の文
  function similar(type, text) {
    if (!type) return { strong: [], same: 0 };
    const t = norm(text), xs = items().filter(x => x.cat === type);
    const strong = xs.filter(x => { const m = norm(x.maker); return m.length >= 2 && t.includes(m); });
    return { strong, same: xs.length };
  }
  const IK = "tb_int_v1";
  function save(rec) {
    let st; try { st = JSON.parse(localStorage.getItem(IK)) || {}; } catch (e) { st = {}; }
    st.items = st.items || {};
    const now = Date.now(), id = "c:" + now.toString(36);
    st.items[id] = { id, u: now, v: Object.assign({ at: now }, rec) };
    try { localStorage.setItem(IK, JSON.stringify(st)); return id; } catch (e) { return ""; }
  }
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  // 出品の結果の上に出す箱（strong があるときだけ）と、種類だけ同じときの1行
  function box(type, text, L, up) {
    const s = similar(type, text), cat = `${up}${L === "ja" ? "ja" : "en"}/catalog.html`;
    if (s.strong.length) {
      const names = s.strong.slice(0, 3).map(x => x.name || x.maker).map(esc).join(L === "ja" ? "・" : ", ");
      return `<p class="bc-mine" role="note"><b>${L === "ja" ? "似た品をお持ちです：" : "You already own something similar: "}</b>${names}${s.strong.length > 3 ? (L === "ja" ? ` ほか${s.strong.length - 3}点` : ` and ${s.strong.length - 3} more`) : ""}`
        + `<br><small>${L === "ja" ? "作家と品の種類が、わが家の目録の品と同じです。" : "Same maker and item type as pieces in your family catalogue."} <a href="${cat}">${L === "ja" ? "目録で見る" : "See them in your catalogue"}</a></small></p>`;
    }
    if (s.same) return `<p class="bc-mine2"><a href="${cat}">${L === "ja" ? `同じ種類の品が、わが家の目録に${s.same}点あります` : `Your family catalogue has ${s.same} piece${s.same > 1 ? "s" : ""} of this type`}</a></p>`;
    return "";
  }
  return { items, similar, save, box };
})();
/* TOMOBAKO「この出品を確かめる」（en/check.html。scripts/antique_buycheck.py が buycheck.js に写す）。
   貼った文と値段は、この端末の中で使うだけで送らない・保存しない。鑑定はしない（値段の幅は「本物なら」の条件つき）。
   使う辞書：words-data.js の GLOSSARY（px: "block" は代行で買えない言葉）と words-cats.js の CAT_TERMS。
   数えるのは件数だけ：buy_check/<品目>・buy_check_price/<in|above|below|none|blocked>・buy_check_stop/<決まりの種類|proxy>・seller_q_copy/check（signal.js）。 */
(() => {
  "use strict";
  const $ = i => document.getElementById(i);
  const C = JSON.parse($("bc-data").textContent);
  const SAMPLE = JSON.parse($("bc-sample-text").textContent);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const yen = n => "¥" + Math.round(n).toLocaleString("en-US");
  const sig = (k, n) => { if (typeof signal === "function") signal(k, n); };
  const ITEMS = Object.fromEntries(C.items.map(x => [x.id, x]));
  const BYNAME = Object.fromEntries(C.items.map(x => [x.n.toLowerCase(), x.id]));
  const pickId = () => { const v = $("bc-item").value.trim().toLowerCase(); if (!v) return ""; if (BYNAME[v]) return BYNAME[v]; const m = C.items.find(x => x.n.toLowerCase().startsWith(v) || x.n.toLowerCase().includes(v)); return m ? m.id : ""; };
  const DICT = [].concat(typeof GLOSSARY !== "undefined" ? GLOSSARY : [], typeof CAT_TERMS !== "undefined" ? CAT_TERMS : []);
  const RX = DICT.map(d => { try { return new RegExp(d.p, "g"); } catch (e) { return null; } });
  const LV = { warn: "Read before buying", note: "Worth knowing", ok: "Good sign" };

  function terms(text) {
    const hits = [];
    DICT.forEach((d, i) => { const r = RX[i]; if (!r) return; r.lastIndex = 0; let m;
      while ((m = r.exec(text))) { if (!m[0]) { r.lastIndex++; continue; } hits.push({ s: m.index, e: m.index + m[0].length, d }); } });
    hits.sort((a, b) => (b.e - b.s) - (a.e - a.s) || a.s - b.s);   // 長く当たった言葉を先に
    const used = [], seen = new Set(), out = [];
    for (const h of hits) {
      if (used.some(u => h.s < u.e && u.s < h.e)) continue;
      used.push(h);
      if (seen.has(h.d.jp)) continue;
      seen.add(h.d.jp); out.push(h);
    }
    return out.sort((a, b) => a.s - b.s).map(h => h.d);
  }

  function detect(text) {
    let best = null, score = 0;
    for (const x of C.items) {
      let s = 0;
      for (const w of x.w) if (text.includes(w)) s += w.length;
      if (s > score) { score = s; best = x; }
    }
    return score >= 2 ? best : null;
  }

  function restrictHits(text) { return C.restrict.filter(r => new RegExp(r.p).test(text)); }

  function bandSel(x) {
    const w = $("bc-bandw"), s = $("bc-band");
    if (!x || x.b.length < 2) { w.hidden = true; s.innerHTML = ""; return; }
    if (s.dataset.item !== x.id) {
      s.innerHTML = x.b.map((b, i) => `<option value="${i}">${esc(b.l)}</option>`).join("");
      s.dataset.item = x.id;
    }
    w.hidden = false;
  }

  function position(price, b) {
    if (!(price > 0) || !b) return null;
    if (price < b.lo) return "below";
    if (price > b.hi) return "above";
    return "in";
  }

  function message(keys, asks) {
    const M = C.msg;
    const lj = keys.map(k => C.ph[k].ja).join(M.sep), le = keys.map(k => C.ph[k].en.toLowerCase()).join("; ");
    const ja = M.open + (keys.length ? M.photos.replace("{list}", lj) : "") + asks.map(a => a.ja).join("") + M.close;
    const en = M.open_en + " " + (keys.length ? M.photos_en.replace("{list}", le) + " " : "") + asks.map(a => a.en).join(" ") + (asks.length ? " " : "") + M.close_en;
    return { ja, en };
  }


  // 確かめを保存（押したときだけ。目録のページを開くと、アカウントがあれば自分だけの箱へ）・似た品をお持ちです（scripts/antique_buycheck.py が前に写す antique-mine.js）
  const M = window.TBMine;
  let rec = null;
  const plain = s => { const d = document.createElement("div"); d.innerHTML = s; return d.textContent.trim(); };
  function saveUI() {
    return `<div class="bc-save"><button type="button" class="btn ghost" id="bc-save">Save this check</button><p class="bc-saved" id="bc-saved" role="status"></p>`
      + `<p class="hint">Saved checks appear under “Following” in your family catalogue (encrypted in your account on your other devices too, if you have one; family cannot see them).</p></div>`;
  }
  document.addEventListener("click", e => {
    if (!e.target || e.target.id !== "bc-save" || !rec || !M) return;
    const id = M.save(rec);
    $("bc-saved").innerHTML = id ? `Saved. <a href="${C.up}en/catalog.html#int">See it in your catalogue</a>` : "Could not save (this device's storage is full).";
    if (id) e.target.disabled = true;
  });
  let lastKey = "";
  function run() {
    const text = $("bc-text").value.trim();
    const price = parseFloat($("bc-price").value);
    const pick = pickId();
    const out = $("bc-out");
    if (!text && !pick) { out.innerHTML = ""; bandSel(null); return; }
    const x = pick ? ITEMS[pick] : detect(text);
    bandSel(x);
    const rs = restrictHits(text);
    const ts = terms(text);
    const blocks = ts.filter(d => d.px === "block");
    const warns = ts.filter(d => d.lvl === "warn" && d.px !== "block");
    const noPrice = rs.some(r => r.nopx);
    const b = x && x.b.length ? x.b[Math.min(+($("bc-band").value || 0), x.b.length - 1)] : null;
    const pos = noPrice ? "blocked" : position(price, b);
    const group = x ? x.g : "other";
    const phKeys = (C.pg[group] || C.pg.other);
    const asks = Object.entries(C.asks).filter(([k, a]) => !a.items || (x && a.items.includes(x.id))).map(([k, a]) => a);

    // 先に確かめる3点
    const first = [];
    rs.forEach(r => first.push(`<b>Export or sale rules:</b> ${esc(r.en)}`));
    if (blocks.length) first.push(`<b>A proxy probably cannot buy this:</b> the listing says ${blocks.map(d => `<span lang="ja">${esc(d.jp)}</span>`).join(", ")}. ${esc(blocks[0].m)}`);
    warns.slice(0, 2).forEach(d => first.push(`<b lang="ja">${esc(d.jp)}</b> (${esc(d.en)}): ${esc(d.m)}`));
    if (pos === "below") first.push("<b>The price is below our rough range.</b> This can be a bargain, but low prices also come with copies, damage or a thin description. Treat it as a reason to check more, not as a verdict.");
    if (x && x.rp.length && first.length < 3) first.push(`<b>Copies exist for this type:</b> ${esc(x.rp[0].t)}.`);
    if (first.length < 3) first.push("<b>Ask for the photos listed below</b> before you bid, if the listing does not show them.");

    // ひと目で分かる結果（2027-01-01 オーナー「直感的に」）：上にまとめの1枚、詳しいことはたたむ。本物かどうかの判定はしないので、信号の色は使わない
    const lab = { in: "Within our rough range", above: "Above our rough range", below: "Below our rough range", blocked: "No price position for ivory" };
    const why = { in: "Similar pieces usually sell in this range. It says nothing about whether this piece is genuine or in the condition described.",
      above: "Higher prices can be justified by the maker, condition, size or a signed box. Compare sold prices for the same maker and condition before you bid.",
      below: "Low prices also come with copies, later pieces, damage or a thin description. Ask for the photos and read the copy checks." };
    let bar = "";
    if (b && !noPrice) {
      const top = Math.max(b.hi * 1.5, price > 0 ? price * 1.1 : 0), pc = v => Math.max(0, Math.min(100, v / top * 100)).toFixed(1);
      bar = `<div class="bc-bar" role="img" aria-label="${esc(b.r)}${pos ? ". " + yen(price) + ": " + lab[pos] : ""}"><span class="bc-band-r" style="left:${pc(b.lo)}%;width:${(pc(b.hi) - pc(b.lo)).toFixed(1)}%"></span>`
        + (pos ? `<span class="bc-mark" style="left:${pc(price)}%"><i></i></span>` : "") + `</div>`
        + `<div class="bc-bar-l"><span style="left:${pc(b.lo)}%">${yen(b.lo)}</span><span style="left:${pc(b.hi)}%">${yen(b.hi)}</span></div>`;
    }
    const priceLine = noPrice ? `<p class="bc-pos"><b>${lab.blocked}:</b> it cannot leave Japan.</p>`
      : !b ? `<p class="hint">${x ? "We do not have a price range for this type yet." : "Choose the item type above to compare the price."}</p>`
      : pos ? `<p class="bc-pos"><b>${yen(price)} · ${lab[pos]}</b></p>` : `<p class="hint">Enter the price above to see where it sits in ${esc(b.r.replace(/^Roughly about /, ""))}.</p>`;
    let h = `<section class="bc-sum" aria-live="polite">`
      + `<p class="bc-type">${x ? `<span>Item type</span><b>${esc(x.n)}</b> <small>${pick ? "chosen by you" : "from the listing words"}</small>` : `<span>Item type</span><b>Not recognised</b> <small>choose it above</small>`}</p>`
      + (b && !noPrice ? `<p class="bc-range"><span>${esc(b.l)}</span> <small>rough guide, as of ${esc(b.as)}</small></p>` : "") + bar + priceLine
      + (pos && why[pos] ? `<p class="hint">${why[pos]}</p>` : "")
      + (M && x ? M.box(x.id, text, "en", C.up) : "")
      + `<h2 class="bc-sum-h">Check these first</h2><ol class="bc-first">${first.slice(0, 3).map(s => `<li>${s}</li>`).join("")}</ol>`
      + `<p class="bc-go"><a class="btn" href="${C.up}en/cost.html${price > 0 ? "?price=" + Math.round(price) : ""}">Work out the total cost</a><a class="btn ghost" href="#bc-ask-d" id="bc-go-ask">Ask the seller</a></p></section>`;

    if (rs.length) h += `<section class="caution"><h2 class="sec">Rules that apply</h2><ul class="facts">${rs.map(r => `<li>${esc(r.en)} <a href="${C.up}${esc(r.link)}">Read the rules</a></li>`).join("")}</ul></section>`;

    // 詳しいこと（たたむ）
    const m = message(phKeys, asks);
    h += `<details class="bc-d" id="bc-ask-d"><summary>Ask the seller for photos <small>message ready in Japanese</small></summary>`
      + `<p>Tick what the listing already shows. The message asks only for the rest.</p>`
      + `<ul class="bc-ph">${phKeys.map(k => `<li><label><input type="checkbox" value="${esc(k)}"> ${esc(C.ph[k].en)}</label></li>`).join("")}</ul>`
      + `<p class="bc-msg" id="bc-msg" lang="ja">${esc(m.ja)}</p>`
      + `<p class="hint" id="bc-msg-en">In English: “${esc(m.en)}”</p>`
      + `<p><button type="button" class="btn" data-copy="bc-msg" id="bc-copy">Copy the Japanese message</button></p>`
      + `<p class="hint">Proxy services usually cannot message the seller for you. Send it only where the marketplace or your proxy lets you ask a question. <a href="${C.up}en/ask.html${x ? "?q=" + (x.id === "tetsubin" ? "leak,lid" : x.g === "ceramics" ? "hairline" : x.id === "kakejiku" ? "painted" : "repair") : ""}">More questions (condition, shipping, price)</a></p></details>`;
    if (x && x.rp.length) h += `<details class="bc-d"><summary>Copies of ${esc(x.n)}: what to look at <small>${x.rp.length}</small></summary><ul class="bc-rp">${x.rp.map(r => `<li><b>${esc(r.t)}</b>${r.k ? `<span>Look at: ${esc(r.k)}</span>` : ""}</li>`).join("")}</ul><p class="hint">Points to check, not proof either way. <a href="${C.up}en/expert/repro.html">Sources</a> · <a href="${C.up}en/item/${esc(x.id)}.html">The ${esc(x.n)} page</a></p></details>`;
    h += `<details class="bc-d"${ts.length ? "" : " open"}><summary>Words in this listing <small>${ts.length}</small></summary>`
      + (ts.length ? `<ul class="terms">${ts.map(d => `<li class="${esc(d.lvl || "note")}"><div class="th"><span lang="ja" class="jpw">${esc(d.jp)}</span> <b>${esc(d.en)}</b> <small>${esc(d.px === "block" ? "Stops a proxy" : (LV[d.lvl] || ""))}</small></div><p>${esc(d.m)}</p></li>`).join("")}</ul>` : `<p>No listing terms found. Paste the Japanese text, not a translation.</p>`)
      + `<p class="hint"><a href="${C.up}en/words/index.html">Full listing decoder</a></p></details>`;
    if (b && !noPrice) h += `<details class="bc-d"><summary>About this price range</summary><p>The range assumes the piece is genuine and as described. It comes from sale trends on Japanese sites and is not a valuation. Proxy fees, shipping and import charges come on top.</p><p><a href="${C.up}en/go/price.html">How to read sold prices in Japan</a></p></details>`;
    // 買ったら記録（docs/BUYER_CONCEPT.md P1-6）：品目・値段・出品の説明（そのまま）を目録の「買った品」へ。中身はリンクの中だけ（送らない）
    const acq = new URLSearchParams({ add: "acquired" }); if (x) acq.set("type", x.id); if (price > 0) acq.set("price", String(Math.round(price))); if (text) acq.set("words", text.slice(0, 1200));
    h += `<p class="bc-acq"><a class="btn" id="bc-acq" href="${C.up}en/catalog.html?${acq.toString()}">Bought it? Record it in your family catalogue</a><br><small class="hint">Saves the seller's words as they are, kept separate from your own notes. Stays on your device.</small></p>`;
    h += `<p class="bc-go"><a class="btn ghost" href="${C.up}en/buyer.html#routes">Ways to buy and what they cost</a><a class="btn ghost" href="${C.up}en/buyer.html">Buying from Japan, step by step</a></p>`;
    rec = { k: "en", type: x ? x.id : "", tn: x ? x.n : "", first: first.slice(0, 3).map(plain), text: text.slice(0, 300), price: price > 0 ? price : "" };
    out.innerHTML = h + saveUI();
    bindAsk(phKeys, asks);

    const key = (x ? x.id : "none") + "|" + (pos || "none");
    if (key !== lastKey) { lastKey = key; signalLater(() => { sig("buy_check", x ? x.id : "none"); sig("buy_check_price", pos || "none"); rs.forEach(r => sig("buy_check_stop", r.id)); if (blocks.length) sig("buy_check_stop", "proxy"); }); }
  }

  function bindAsk(keys, asks) {
    const box = document.querySelector(".bc-ph");
    if (!box) return;
    box.addEventListener("change", () => {
      const rest = keys.filter(k => !box.querySelector(`input[value="${k}"]`).checked);
      const m = message(rest, asks);
      $("bc-msg").textContent = m.ja;
      $("bc-msg-en").textContent = `In English: “${m.en}”`;
    });
    $("bc-copy").addEventListener("click", () => sig("seller_q_copy", "check"));
    $("bc-go-ask").addEventListener("click", e => { e.preventDefault(); const d = $("bc-ask-d"); d.open = true; d.scrollIntoView({ behavior: "smooth", block: "start" }); });
  }

  let tm = null;
  const later = () => { clearTimeout(tm); tm = setTimeout(run, 250); };
  ["bc-text", "bc-price", "bc-item"].forEach(i => $(i).addEventListener("input", later));
  $("bc-band").addEventListener("change", run);
  $("bc-sample").addEventListener("click", () => { $("bc-text").value = SAMPLE; $("bc-price").value = "15000"; $("bc-item").value = ""; run(); $("bc-out").scrollIntoView({ behavior: "smooth", block: "start" }); });
  $("bc-clear").addEventListener("click", () => { $("bc-text").value = ""; $("bc-price").value = ""; $("bc-item").value = ""; run(); $("bc-text").focus(); });
  const q = new URLSearchParams(location.search);
  if (q.get("item") && ITEMS[q.get("item")]) $("bc-item").value = ITEMS[q.get("item")].n;
  run();
})();
