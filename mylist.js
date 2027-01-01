// scripts/antique_tools.py が data/design/antique-mylist.js から写す（手で直さない）
const ML_ADD_T = {"ja": {"add": "目録に入れる", "again": "目録に入っています。もう1点入れる"}, "en": {"add": "Add to my catalogue", "again": "In your catalogue. Add another"}, "zh-Hant": {"add": "加入我的目錄", "again": "已在目錄中。再加一件"}, "zh-Hans": {"add": "加入我的目录", "again": "已在目录中。再加一件"}};
/* TOMOBAKO「目録に入れる」のボタン（scripts/antique_tools.py の add_button の置き場所に作る）。
   2026-12-31 から「持っている品の記録」は「わが家の骨董の目録」（catalog.html・catalog.js）になった。
   ボタンは目録の入力の画面を、品目・作り手・写真で調べるのページの入力（読めた字・大きさ・メモ）を入れた状態で開く（#add=…）。
   ここでは何も保存しない（保存は目録で「記録する」を押したとき）。写真そのものは渡さない。 */
(() => {
  "use strict";
  const $ = i => document.getElementById(i);
  const hl = (document.documentElement.lang || "ja");
  const AL = /^zh-hans/i.test(hl) ? "zh-Hans" : /^zh/i.test(hl) ? "zh-Hant" : /^en/i.test(hl) ? "en" : "ja";
  const T = ML_ADD_T[AL];
  let have = [];
  try { have = (JSON.parse(localStorage.getItem("tb_catalog_v1") || "{}").items || []); } catch (e) { have = []; }
  function photoFields() {
    const nameEl = $("ph-itemname"), v = i => ($(i) && $(i).value || "").trim();
    return { add: nameEl && nameEl.dataset.id || "", name: nameEl && nameEl.dataset.id ? nameEl.textContent.trim() : "", marks: v("ph-chars"), h: v("ph-h"), w: v("ph-w"), notes: v("ph-note") };
  }
  // 「次にすること」の「家族と相談する一覧に入れる」も、品目を入れた状態で目録を開く（2027-01-01 利用確認の観察：空の入力から始まっていた）
  document.querySelectorAll("a[data-cat-add]").forEach(a => a.addEventListener("click", () => {
    a.href = a.getAttribute("href").split("#")[0] + "#" + new URLSearchParams({ add: a.dataset.catAdd }).toString();
    if (typeof signal === "function") signal("catalog_from", "item-next");
  }));
  document.querySelectorAll("[data-ml-add]").forEach(box => {
    const kind = box.dataset.mlAdd, id = box.dataset.id || "";
    const href = (box.dataset.href || "mylist.html").replace(/mylist\.html$/, "catalog.html");
    const inCat = kind === "item" ? have.some(x => x.cat === id) : kind === "maker" ? have.some(x => x.maker && x.maker === box.dataset.n) : false;
    box.innerHTML = `<a class="btn ghost ml-addb" href="${href}"></a>`;
    const a = box.querySelector("a");
    a.textContent = inCat ? T.again : T.add;
    a.addEventListener("click", () => {
      const p = new URLSearchParams();
      if (kind === "item") { p.set("add", id); }
      else if (kind === "maker") { p.set("add", ""); p.set("mid", id); p.set("maker", box.dataset.n || ""); }
      else { const f = photoFields(); Object.entries(f).forEach(([k, v]) => { if (v || k === "add") p.set(k, v); }); }
      a.href = `${href}#${p.toString()}`;
      if (typeof signal === "function") signal("catalog_from", kind);
    });
  });
})();
