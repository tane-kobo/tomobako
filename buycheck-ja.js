// scripts/antique_buycheck.py が data/design/antique-mine.js と antique-buycheck-ja.js から写す（手で直さない）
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
/* TOMOBAKO「この出品を確かめる」日本語版（ja/check.html。scripts/antique_buycheck.py が buycheck-ja.js に写す）。
   国内で初めてネットで骨董を買う人向け：言葉の意味・先に確かめる点・売り手に頼む写真の文・見送る目安に当たる点。
   貼った文は、この端末の中で使うだけで送らない・保存しない。本物かどうかは判断しない。値段の位置は出さない（象牙の値段はどの版でも出さない）。
   言葉を見つける正規表現は words-data.js の GLOSSARY と words-cats.js の CAT_TERMS（en/check.html と同じ）。意味は C.words（buycheck_ja.json）。
   数えるのは件数だけ：buy_check_ja/<品目>・seller_q_copy/check_ja（signal.js）。 */
(() => {
  "use strict";
  const $ = i => document.getElementById(i);
  const C = JSON.parse($("bc-data").textContent);
  const SAMPLE = JSON.parse($("bc-sample-text").textContent);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const sig = (k, n) => { if (typeof signal === "function") signal(k, n); };
  const ITEMS = Object.fromEntries(C.items.map(x => [x.id, x]));
  const pickId = () => { const v = $("bc-item").value.trim(); if (!v) return ""; const m = C.items.find(x => x.j === v) || C.items.find(x => x.j.includes(v) || v.includes(x.j)); return m ? m.id : ""; };
  const DICT = [].concat(typeof GLOSSARY !== "undefined" ? GLOSSARY : [], typeof CAT_TERMS !== "undefined" ? CAT_TERMS : []);
  const RX = DICT.map(d => { try { return new RegExp(d.p, "g"); } catch (e) { return null; } });
  const LV = { warn: "注意して読む言葉", note: "知っておく言葉", ok: "良い印の言葉" };
  const NORET = /ノークレーム|ノーリターン|返品不可|返品.{0,4}(できません|お断り|受け付けません)/;
  const AUTH = /本物|真作|鑑定済|鑑定書|正規品|保証書/;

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
    for (const x of C.items) { let s = 0; for (const w of x.w) if (text.includes(w)) s += w.length; if (s > score) { score = s; best = x; } }
    return score >= 2 ? best : null;
  }

  function message(keys, asks) {
    const M = C.msg;
    return M.open + (keys.length ? M.photos.replace("{list}", keys.map(k => C.ph[k]).join(M.sep)) : "") + asks.map(a => a.ja).join("") + M.close;
  }

  function mark(ids) {
    document.querySelectorAll(".ck-walk li").forEach(li => li.classList.toggle("hit", ids.includes(li.id)));
  }


  // 確かめを保存（押したときだけ。目録のページを開くと、アカウントがあれば自分だけの箱へ）・似た品をお持ちです（scripts/antique_buycheck.py が前に写す antique-mine.js）
  const M = window.TBMine;
  let rec = null;
  const plain = s => { const d = document.createElement("div"); d.innerHTML = s; return d.textContent.trim(); };
  function saveUI() {
    return `<div class="bc-save"><button type="button" class="btn ghost" id="bc-save">この確かめを保存する</button><p class="bc-saved" id="bc-saved" role="status"></p>`
      + `<p class="hint">保存すると、わが家の目録の「気になる」に出ます（アカウントがあれば暗号にして別の端末にも。家族には見えません）。</p></div>`;
  }
  document.addEventListener("click", e => {
    if (!e.target || e.target.id !== "bc-save" || !rec || !M) return;
    const id = M.save(rec);
    $("bc-saved").innerHTML = id ? `保存しました。<a href="${C.up}ja/catalog.html#int">目録の「気になる」で見る</a>` : "保存できませんでした（この端末の保存場所がいっぱいです）。";
    if (id) e.target.disabled = true;
  });
  let lastKey = "";
  function run() {
    const text = $("bc-text").value.trim();
    const pick = pickId();
    const out = $("bc-out");
    if (!text && !pick) { out.innerHTML = ""; mark([]); return; }
    const x = pick ? ITEMS[pick] : detect(text);
    const rs = C.restrict.filter(r => new RegExp(r.p).test(text));
    const all = terms(text);
    const ts = all.filter(d => C.words[d.jp]);
    const other = all.length - ts.length;
    const warns = ts.filter(d => C.words[d.jp].lvl === "warn");
    const noret = NORET.test(text), auth = AUTH.test(text);
    const phKeys = C.pg[x ? x.g : "other"] || C.pg.other;
    const asks = Object.values(C.asks).filter(a => !a.items || (x && a.items.includes(x.id)));

    const first = [];
    rs.forEach(r => first.push(`<b>決まりのある物：</b>${esc(r.t)} <a href="${C.up}${esc(r.link)}">決まりを読む</a>`));
    if (auth) first.push("<b>「本物」「鑑定」の言葉は、売り手の説明です。</b>だれの鑑定か、鑑定書や箱書きの写真があるかを確かめます。TOMOBAKO は本物かどうかを判断しません。");
    if (noret) first.push("<b>返品を受けない書き方です。</b>届いてから困らないよう、傷や直しの場所の写真を先に頼みます。");
    warns.slice(0, 3).forEach(d => first.push(`<b>${esc(d.jp)}：</b>${esc(C.words[d.jp].m)}`));
    if (x && x.rp && first.length < 3) first.push(`<b>${esc(x.j)}には写し（まねた物）もあります。</b>確かめる点は <a href="${C.up}ja/item/${esc(x.id)}.html">${esc(x.j)}のページ</a> に。`);
    if (first.length < 3) first.push("<b>下の写真が出品に無ければ、買う前に頼みます。</b>");

    const walk = [];
    if (rs.length) walk.push("w-rule");
    if (auth) walk.push("w-auth");
    if (noret && warns.length) walk.push("w-ret");
    mark(walk);

    let h = `<section class="bc-sum">`
      + `<p class="bc-type"><span>品の種類</span>${x ? `<b>${esc(x.j)}</b> <small>${pick ? "選んだ種類" : "出品の言葉から"}</small>` : `<b>分かりませんでした</b> <small>上で選べます</small>`}</p>`
      + (M && x ? M.box(x.id, text, "ja", C.up) : "")
      + `<h2 class="bc-sum-h">先に確かめること</h2><ol class="bc-first">${first.slice(0, 3).map(s => `<li>${s}</li>`).join("")}</ol>`
      + (walk.length ? `<p class="ck-hit"><a href="#ck-walk">見送る目安に当たる点が ${walk.length} つあります</a></p>` : "")
      + `<p class="bc-go"><a class="btn" href="#bc-ask-d" id="bc-go-ask">売り手に写真を頼む文</a><a class="btn ghost" href="#ck-ret">返品と送り方</a></p></section>`;

    h += `<details class="bc-d" id="bc-ask-d"><summary>売り手に頼む写真 <small>文ができています</small></summary>`
      + `<p>出品にもう写っている物に印を付けると、残りだけを頼む文になります。</p>`
      + `<ul class="bc-ph">${phKeys.map(k => `<li><label><input type="checkbox" value="${esc(k)}"> ${esc(C.ph[k])}</label></li>`).join("")}</ul>`
      + `<p class="bc-msg" id="bc-msg">${esc(message(phKeys, asks))}</p>`
      + `<p><button type="button" class="btn" data-copy="bc-msg" id="bc-copy">文をコピーする</button></p>`
      + `<p class="hint">メルカリでは、商品ページのコメントで写真の追加を頼めます。ヤフオクは出品者への質問から。</p></details>`;
    h += `<details class="bc-d"${ts.length ? "" : " open"}><summary>この出品の言葉 <small>${ts.length}</small></summary>`
      + (ts.length ? `<ul class="terms">${ts.map(d => { const w = C.words[d.jp]; return `<li class="${esc(w.lvl)}"><div class="th"><b class="jpw">${esc(d.jp)}</b> <small>${esc(LV[w.lvl] || "")}</small></div><p>${esc(w.m)}</p></li>`; }).join("")}</ul>`
        : `<p>状態や箱の言葉は見つかりませんでした。出品の説明の文をそのまま貼ってください。</p>`)
      + `<p class="hint">${other > 0 ? `ほかに ${other} 語（道具・カメラ・着物などの言葉）があります。` : ""}<a href="${C.up}ja/words/index.html">出品・検索で使われる言葉</a></p></details>`;
    const acq = new URLSearchParams({ add: "acquired" }); if (x) acq.set("type", x.id); if (text) acq.set("words", text.slice(0, 1200));
    h += `<p class="bc-acq"><a class="btn ghost" id="bc-acq" href="${C.up}ja/catalog.html?${acq.toString()}">買ったら、わが家の目録に記録する</a><br><small class="hint">売り手の説明はそのまま、自分のメモとは分けて残します。この端末の中だけです。</small></p>`;
    rec = { k: "ja", type: x ? x.id : "", tn: x ? x.j : "", first: first.slice(0, 3).map(plain), text: text.slice(0, 300) };
    out.innerHTML = h + saveUI();
    bindAsk(phKeys, asks);

    const key = x ? x.id : "none";
    if (key !== lastKey) { lastKey = key; (typeof signalLater === "function" ? signalLater : f => f())(() => sig("buy_check_ja", key)); }
  }

  function bindAsk(keys, asks) {
    const box = document.querySelector(".bc-ph");
    if (!box) return;
    box.addEventListener("change", () => { $("bc-msg").textContent = message(keys.filter(k => !box.querySelector(`input[value="${k}"]`).checked), asks); });
    $("bc-copy").addEventListener("click", () => sig("seller_q_copy", "check_ja"));
    $("bc-go-ask").addEventListener("click", e => { e.preventDefault(); const d = $("bc-ask-d"); d.open = true; d.scrollIntoView({ behavior: "smooth", block: "start" }); });
  }

  let tm = null;
  const later = () => { clearTimeout(tm); tm = setTimeout(run, 250); };
  ["bc-text", "bc-item"].forEach(i => $(i).addEventListener("input", later));
  $("bc-sample").addEventListener("click", () => { $("bc-text").value = SAMPLE; $("bc-item").value = ""; run(); $("bc-out").scrollIntoView({ behavior: "smooth", block: "start" }); });
  $("bc-clear").addEventListener("click", () => { $("bc-text").value = ""; $("bc-item").value = ""; run(); $("bc-text").focus(); });
  const q = new URLSearchParams(location.search);
  if (q.get("item") && ITEMS[q.get("item")]) $("bc-item").value = ITEMS[q.get("item")].j;
  run();
})();
