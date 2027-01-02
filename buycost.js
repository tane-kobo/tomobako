// scripts/antique_buycheck.py が data/design/antique-buycost.js から写す（手で直さない）
/* TOMOBAKO 総額の計算（en|zh-hant|zh-hans/cost.html。scripts/antique_buycheck.py が buycost.js に写す）。
   入れた金額はこの端末の中で計算するだけで送らない・保存しない。数えるのは件数だけ：landed_calc/<送り先>・landed_px/<代行>。
   幅：国内送料が空なら Buyee の案内の範囲、代行の方案（保険）は 0〜上限、国際送料は日本郵便の米国あての航空便（低）〜EMS（高）。 */
(() => {
  "use strict";
  const $ = i => document.getElementById(i);
  const C = JSON.parse($("cs-data").textContent), T = C.t;
  const fmt = new Intl.NumberFormat(C.lang === "en" ? "en-US" : C.lang, { maximumFractionDigits: 0 });
  const yen = n => (C.lang === "en" ? "¥" + fmt.format(Math.round(n)) : fmt.format(Math.round(n)) + (C.lang === "zh-Hans" ? " 日元" : " 日圓"));
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const num = i => { const v = parseFloat($(i).value); return isFinite(v) && v >= 0 ? v : null; };
  const val = n => (document.querySelector(`input[name="${n}"]:checked`) || {}).value;
  const sig = (k, n) => { if (typeof signal === "function") signal(k, n); };
  const today = new Date().toISOString().slice(0, 10);

  function intl(w, dest) {
    if (w === "q") { const q = num("cs-quote"); return q == null ? null : [q, q, ""]; }
    if (dest !== "us") return null;
    const kg = +w, r = C.rates.find(x => x.kg === kg);
    if (!r) return null;
    let ems = r.ems, note = T.intl_us;
    if (today >= C.next.from) {
      const n = C.next.ems.find(x => x.kg === kg);
      if (!n) return [null, null, T.intl_5new];
      ems = n.yen; note += " " + T.intl_new.replace("{d}", C.next.from);
    }
    return [Math.min(r.air, ems), Math.max(r.air, ems), note];
  }

  function run() {
    const pid = val("cs_px"), p = C.px.find(x => x.id === pid) || C.px[0];
    $("cs-ownw").hidden = p.fee != null;
    $("cs-ownl").href = p.u;
    const w = val("cs_w");
    $("cs-qw").hidden = w !== "q";
    const dest = $("cs-dest").value;
    const item = num("cs-item") || 0;
    const domIn = num("cs-dom");
    const dom = domIn == null ? [C.dom.lo, C.dom.hi] : [domIn, domIn];
    const fee = p.fee != null ? p.fee : num("cs-own");
    const plan = p.plan || [0, 0];
    const pay = num("cs-pay") || 0;
    const it = intl(w, dest);
    const notes = [];
    const rows = [[T.r_item, item, item], [T.r_fee, fee, fee], [T.r_plan, plan[0], plan[1]], [T.r_dom, dom[0], dom[1]], [T.r_pay, pay, pay]];
    if (it && it[0] != null) { rows.push([T.r_intl, it[0], it[1]]); if (it[2]) notes.push(it[2]); }
    else { rows.push([T.r_intl, null, null]); notes.push(it && it[2] ? it[2] : T.intl_none); }
    const taxp = num("cs-tax");
    const base = s => item + (s === 0 ? dom[0] : dom[1]) + (it && it[0] != null ? it[s] : 0);
    if (taxp != null) rows.push([T.r_tax, base(0) * taxp / 100, base(1) * taxp / 100]);
    else { rows.push([T.r_tax, null, null]); notes.push(T.tax_note); }
    if (fee == null) notes.push(`${p.n}: ${T.check}`);
    const lo = rows.reduce((a, r) => a + (r[1] || 0), 0), hi = rows.reduce((a, r) => a + (r[2] || 0), 0);
    const fx = num("cs-fx");
    const fxs = fx ? ` <small>≈ ${fmt.format(Math.round(lo / fx))} – ${fmt.format(Math.round(hi / fx))}</small>` : "";
    $("cs-tot").innerHTML = item ? `<b>${yen(lo)} – ${yen(hi)}</b>${fxs}` : "—";
    $("cs-mini").hidden = !item; $("cs-mini-t").textContent = item ? `${yen(lo)} – ${yen(hi)}` : "";
    $("cs-rows").innerHTML = rows.map(r => `<tr><th scope="row">${esc(r[0])}</th>` + (r[1] == null ? `<td class="n" colspan="2">${esc(T.unknown)}</td>` : `<td class="n">${yen(r[1])}</td><td class="n">${yen(r[2])}</td>`) + "</tr>").join("");
    $("cs-notes").innerHTML = notes.map(n => `<li>${esc(n)}</li>`).join("");
    if (item) signalLater(() => { sig("landed_calc", dest); sig("landed_px", p.id); });
  }

  const q = new URLSearchParams(location.search);
  if (q.get("price")) $("cs-item").value = q.get("price").replace(/[^0-9]/g, "");
  if (q.get("to") && [...$("cs-dest").options].some(o => o.value === q.get("to"))) $("cs-dest").value = q.get("to");
  if (location.hash === "#rules") { const d = $("rules"); if (d) { d.open = true; setTimeout(() => d.scrollIntoView(), 50); } }
  if (q.get("tax")) { $("cs-tax").value = q.get("tax"); $("cs-tax").closest("details").open = true; }
  $("cs-f").addEventListener("input", run);
  $("cs-f").addEventListener("change", run);
  run();
})();
