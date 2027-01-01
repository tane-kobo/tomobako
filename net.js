// scripts/antique_tools.py が data/design/antique-net.js から写す（手で直さない）
/* TOMOBAKO「手取りの計算」（scripts/antique_tools.py が ja/net.html・en/net.html に使う）。
   入れた数字はこの端末の中で計算するだけ。共有のリンクに入れるのは数字（値段・箱の大きさ・送料）と品目の名前の鍵だけ。
   数えるのは件数だけ：calc_done/<言語>（入力が落ち着いたとき。2秒たつ前に送る・印刷を押したときも。2027-01-01 利用確認で、すぐ送ると数えられていなかった）・calc_share・calc_print（signal.js）。 */
(() => {
  "use strict";
  const $ = i => document.getElementById(i);
  const C = JSON.parse($("nt-data").textContent), T = C.t, L = C.lang;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const yen = n => T.yen.replace("{n}", Math.round(n).toLocaleString("ja-JP"));
  const fee = (p, rate) => C.round === "ceil" ? Math.ceil(p * rate) : C.round === "round" ? Math.round(p * rate) : Math.floor(p * rate);
  const num = id => { const r = String($(id).value).trim(); if (/^[-−]/.test(r)) return 0;   // マイナスは使わない（2026-12-31：「-100」が100円として計算されていた）
    const v = parseInt(r.replace(/[^0-9]/g, ""), 10); return isFinite(v) && v > 0 ? v : 0; };
  const q = new URLSearchParams(location.search);
  const item = C.items[q.get("item") || ""] ? q.get("item") : "";

  // 来た文脈を引き継ぐ（共有のリンク・品目のページから）
  const qn = k => { const v = parseInt(q.get(k) || "", 10); return isFinite(v) && v > 0 ? String(v) : ""; };
  if (qn("p")) $("nt-p").value = qn("p");
  if (qn("p2")) { $("nt-p2").value = qn("p2"); openRange(true); }
  const qs = q.get("s") || (item && C.big.includes(item) ? "big" : "");
  if ([...$("nt-s").options].some(o => o.value === qs)) $("nt-s").value = qs;
  if (qn("sx")) $("nt-sx").value = qn("sx");
  if (item) $("nt-for").textContent = T.for.replace("{n}", C.items[item]);

  function openRange(on) {
    $("nt-p2box").hidden = !on; $("nt-rangeb").setAttribute("aria-expanded", on ? "true" : "false");
    if (on) $("nt-rangeb").hidden = true;
  }
  $("nt-rangeb").addEventListener("click", () => { openRange(true); $("nt-p2").focus(); });

  // 送料：売り先ごと（null＝分からない＝引かない）。PK の順で画面に並ぶ
  const PK = ["mercari", "yahoo", "rakuma"];
  const each = f => Object.fromEntries(PK.map(k => [k, f(k)]));
  function shipping() {
    const s = $("nt-s").value;
    $("nt-sxbox").hidden = s !== "own";
    if (s === "own") { const v = num("nt-sx"); return { ...each(() => v || null), kind: v ? "own" : "" }; }
    if (C.ship[s]) return { ...each(k => C.ship[s][k]), kind: "table" };
    if (s === "big") return { ...each(() => null), kind: "big" };
    return { ...each(() => null), kind: "" };
  }
  const span = (a, b) => (b && b !== a) ? `${T.approx}${yen(Math.min(a, b))}${T.range_sep}${yen(Math.max(a, b))}` : `${T.approx}${yen(a)}`;
  const spanNet = (a, b) => (b !== null && b !== a) ? `${T.approx}${yen(Math.max(0, Math.min(a, b)))}${T.range_sep}${yen(Math.max(0, Math.max(a, b)))}` : `${T.approx}${yen(Math.max(0, a))}`;

  function card(id, x, net, rows) {
    const ch = T.ch[id];
    const [lh, lt] = ch.link || [];
    return `<li class="nt-c nt-${id}"><h3>${esc(ch.n)}</h3>` +
      `<p class="nt-net">${net}</p>` + (rows ? `<p class="nt-brk">${rows}</p>` : "") +
      `<dl><dt>${esc(T.money)}</dt><dd>${esc(ch.money)}</dd><dt>${esc(T.effort)}</dt><dd>${esc(ch.effort)}</dd><dt>${esc(T.watch)}</dt><dd>${esc(ch.watch)}</dd></dl>` +
      (lh ? `<p class="nt-l noprint"><a href="${esc(lh)}">${esc(lt)} →</a></p>` : "") + `</li>`;
  }

  let last = "";
  function run() {
    const p1 = num("nt-p"), p2raw = $("nt-p2box").hidden ? 0 : num("nt-p2");
    const sh = shipping();
    const acts = $("nt-acts");
    if (!p1) { $("nt-res").innerHTML = `<p class="nt-empty">${esc(T.empty)}</p>`; acts.hidden = true; $("nt-pin").textContent = ""; return; }
    const p2 = p2raw && p2raw !== p1 ? p2raw : 0;
    const lo = p2 ? Math.min(p1, p2) : p1, hi = p2 ? Math.max(p1, p2) : 0;
    const netOf = (p, rate, s) => p - fee(p, rate) - (s || 0);
    const pf = pk => {
      const rate = C.rate[pk];
      // この値段では使えない便（例：ラクマのゆうパックは750円以上の品物）＝送料を引かずに、そう書く
      const min = sh.kind === "table" && C.shipmin && C.shipmin[$("nt-s").value] ? C.shipmin[$("nt-s").value][pk] || 0 : 0;
      const under = min && lo < min;
      const s = under ? null : sh[pk];
      const a = netOf(lo, rate, s), b = hi ? netOf(hi, rate, s) : null;
      const feeTxt = hi ? `${yen(fee(lo, rate))}${T.range_sep}${yen(fee(hi, rate))}` : yen(fee(lo, rate));
      let shipTxt;
      const sl = sh.kind === "table" && C.shipl && C.shipl[$("nt-s").value] ? C.shipl[$("nt-s").value][pk] : "";
      if (s !== null && s !== undefined) shipTxt = `${esc(T.ship)} ${yen(s)}` + (sl ? `${L === "ja" ? "（" : " ("}${esc(sl)}${L === "ja" ? "）" : ")"}` : "");
      else if (under) shipTxt = esc(T.ship_min.replace("{n}", yen(min)));
      else if (sh.kind === "big") shipTxt = pk === "mercari" ? esc(T.ship_big_m.replace("{ex}", C.large.slice(0, 3).map(z => `${z[0]}: ${yen(z[1])}`).join(" / "))) : esc(T.ship_big_y);
      else shipTxt = esc(T.ship_unknown);
      const neg = (b !== null ? Math.max(a, b) : a) <= 0;
      return { a, b, s, html: neg ? `<b class="nt-neg">${esc(T.minus)}</b>` : `<span class="nt-k">${esc(T.net)}</span> <b>${spanNet(a, b)}</b>`,
        rows: `${esc(T.fee)} ${feeTxt}${L === "ja" ? "（" : " ("}${Math.round(rate * 100)}%${L === "ja" ? "）・" : ") · "}${shipTxt}` };
    };
    const R = each(pf), m = R.mercari, y = R.yahoo, r = R.rakuma;
    const pTxt = span(lo, hi).replace(T.approx, "");
    const best = Math.max(0, Math.min(...PK.map(k => R[k].a)));
    let sum = `<div class="nt-sum"><h2 class="sec">${esc(T.sum_h)}</h2><p class="nt-sum1">${esc(T.sum).replace("{p}", `<b>${pTxt}</b>`).replace("{m}", `<b>${spanNet(m.a, m.b).replace(T.approx, "")}</b>`).replace("{y}", `<b>${spanNet(y.a, y.b).replace(T.approx, "")}</b>`).replace("{r}", `<b>${spanNet(r.a, r.b).replace(T.approx, "")}</b>`)}` +
      (PK.some(k => sh[k] === null) ? ` <span class="nt-ns">${esc(T.sum_noship)}</span>` : "") + `</p>` +
      (best > 0 ? `<p>${esc(T.sum_buy).replace("{x}", `<b>${yen(best)}</b>`)}</p>` : "") + `</div>`;
    const cards = [
      card("kaitori", null, `<b>${esc(T.ch.kaitori.net)}</b>`, ""),
      card("mercari", null, m.html, m.rows),
      card("yahoo", null, y.html, y.rows),
      card("rakuma", null, r.html, r.rows),
      card("consign", null, `<b>${esc(T.ch.consign.net)}</b>`, ""),
      card("give", null, `<b>${esc(T.ch.give.net)}</b>`, ""),
    ];
    $("nt-res").innerHTML = sum + `<ul class="nt-cards">${cards.join("")}</ul>`;
    acts.hidden = false;
    const opt = $("nt-s").options[$("nt-s").selectedIndex];
    $("nt-pin").textContent = `${T.p}: ${pTxt} / ${T.s}: ${opt ? opt.text : ""}${$("nt-s").value === "own" && num("nt-sx") ? " " + yen(num("nt-sx")) : ""}`;
    // 共有のリンク（数字だけ）
    const u = new URLSearchParams();
    u.set("p", String(lo)); if (hi) u.set("p2", String(hi));
    if ($("nt-s").value) u.set("s", $("nt-s").value);
    if ($("nt-s").value === "own" && num("nt-sx")) u.set("sx", String(num("nt-sx")));
    if (item) u.set("item", item);
    last = location.origin + location.pathname + "?" + u.toString();
    if (history.replaceState) history.replaceState(null, "", "?" + u.toString());
    if (typeof signalLater === "function") signalLater(() => signal("calc_done", L));
  }
  ["nt-p", "nt-p2", "nt-sx"].forEach(i => $(i).addEventListener("input", run));
  $("nt-s").addEventListener("change", run);
  $("nt-copy").addEventListener("click", () => {
    const b = $("nt-copy"), o = b.textContent;
    const done = () => { b.textContent = T.copied; setTimeout(() => { b.textContent = o; }, 1500); };
    if (navigator.clipboard) navigator.clipboard.writeText(last).then(done, () => { prompt("", last); });
    else prompt("", last);
    if (typeof signal === "function") { signal("calc_done", L); signal("calc_share", L); }
  });
  if (navigator.share) {
    $("nt-share").hidden = false;
    $("nt-share").addEventListener("click", () => { navigator.share({ title: document.title, url: last }).catch(() => {}); if (typeof signal === "function") { signal("calc_done", L); signal("calc_share", L); } });
  }
  $("nt-print").addEventListener("click", () => { if (typeof signal === "function") { signal("calc_done", L); signal("calc_print", L); } window.print(); });
  run();
})();
