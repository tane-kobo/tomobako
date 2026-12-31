// scripts/antique_kinds.py が data/design/antique-kinds.js から写す（手で直さない）
// 種類を見分ける（品目のページの #kinds）と、詳しい方向けの種類の一覧の絞り込み。scripts/antique_kinds.py
(function () {
  if (window.__tbKinds) return; window.__tbKinds = 1;
  function openHash() {
    const h = decodeURIComponent(location.hash || "");
    if (!h.startsWith("#k-")) return;
    const li = document.getElementById(h.slice(1));
    const d = li && li.querySelector("details");
    if (d) { d.open = true; li.scrollIntoView({ block: "start" }); }
  }
  document.querySelectorAll(".dp-kinds").forEach(sec => {
    const box = sec.querySelector(".kqs"), list = sec.querySelector(".klist");
    if (!box || !list) return;
    box.hidden = false;
    const items = [...list.children];
    const order = new Map(items.map((li, i) => [li, i]));
    const sel = {};
    const out = box.querySelector(".kmatch"), reset = box.querySelector(".kreset");
    function score(li) {
      const a = (li.dataset.a || "").split(" "), qs = (li.dataset.q || "").split(" ");
      let s = 0, ok = true;
      for (const [q, v] of Object.entries(sel)) {
        if (!qs.includes(q)) continue;          // この問いに答えの決まりが無い種類は、どれでも合う
        if (a.includes(q + ":" + v)) s += 2; else ok = false;
      }
      return ok ? s + 1 : 0;
    }
    function run() {
      const n = Object.keys(sel).length;
      const sc = items.map(li => [li, n ? score(li) : 1]);
      sc.sort((x, y) => (y[1] - x[1]) || (order.get(x[0]) - order.get(y[0])));
      sc.forEach(([li, s]) => { li.classList.toggle("off", n > 0 && s === 0); list.appendChild(li); });
      const m = sc.filter(([, s]) => s > 0).length;
      out.textContent = n ? (out.dataset.t || "{n}").replace("{n}", m) : "";
      reset.hidden = !n;
    }
    box.addEventListener("click", e => {
      const b = e.target.closest("button.opt");
      if (b) {
        const q = b.dataset.q, v = b.dataset.v, on = b.getAttribute("aria-pressed") !== "true";
        box.querySelectorAll(`button.opt[data-q="${q}"]`).forEach(x => x.setAttribute("aria-pressed", "false"));
        if (on) { b.setAttribute("aria-pressed", "true"); sel[q] = v; } else delete sel[q];
        run();
      } else if (e.target.closest(".kreset")) {
        for (const k of Object.keys(sel)) delete sel[k];
        box.querySelectorAll("button.opt").forEach(x => x.setAttribute("aria-pressed", "false"));
        run();
      }
    });
  });
  const f = document.querySelector(".kfilter");
  if (f) {
    const norm = s => s.toLowerCase().normalize("NFKC").replace(/[\s\-・ー]/g, "").replace(/[\u30a1-\u30f6]/g, c => String.fromCharCode(c.charCodeAt(0) - 0x60));
    f.addEventListener("input", () => {
      const q = norm(f.value.trim());
      document.querySelectorAll("tr[data-k]").forEach(tr => { tr.hidden = !!q && !norm(tr.dataset.k + tr.textContent).includes(q); });
      document.querySelectorAll(".xitem[id]").forEach(s => { const rows = s.querySelectorAll("tr[data-k]"); if (rows.length) s.hidden = ![...rows].some(r => !r.hidden); });
    });
  }
  openHash();
  window.addEventListener("hashchange", openHash);
})();
