// scripts/antique_photo.py が data/design/antique-photo.js から写す（手で直さない）
// TOMOBAKO「写真で調べる」（scripts/antique_photo.py が photo.js として写す）。
// 守ること：写真は端末の外に送らない。選んだ写真は URL.createObjectURL で、この画面に出すだけ（保存しない・送らない・localStorage にも入れない）。
// 数えるのは件数だけ（signal.js）：photo_open・photo_pick・prompt_copy・check_click。写真の中身・名前・大きさは数えない。
(() => {
  "use strict";
  const C = JSON.parse(document.getElementById("ph-data").textContent);
  const L = C.lang, T = C.t, $ = id => document.getElementById(id);
  const B = C.base || "";   // 中国語のページ（zh-hant/・zh-hans/）では品目・作り手・印のページは英語の版（../en/）へ
  const nm = it => L === "ja" ? it.ja : (L.startsWith("zh") && it.zh && it.zh[L]) || it.en;
  const sig = (k, v) => { if (typeof signal === "function") signal(k, v); };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  sig("photo_open", L);

  // ---------- 写真（この画面の中だけ） ----------
  const S = { photos: [], cur: -1, z: 1, r: 0, x: 0, y: 0, con: false };
  const stages = [...document.querySelectorAll("[data-stage]")];
  const tools = document.querySelector("#ph-main .ph-tools");
  function addFiles(list) {
    const fs = [...(list || [])].filter(f => /^image\//.test(f.type) || /\.(heic|heif|jpe?g|png|webp|gif)$/i.test(f.name || ""));
    if (!fs.length) return;
    for (const f of fs.slice(0, 20 - S.photos.length)) S.photos.push({ url: URL.createObjectURL(f) });
    S.cur = S.photos.length - 1; reset(false); draw();
    sig("photo_pick", L);
    if (location.hash !== "#ph-s2") $("ph-s2").scrollIntoView({ behavior: "smooth", block: "start" });
  }
  ["ph-file", "ph-cam"].forEach(id => $(id).addEventListener("change", e => { addFiles(e.target.files); e.target.value = ""; }));
  function reset(d = true) { S.z = 1; S.r = 0; S.x = 0; S.y = 0; if (d) apply(); }
  function apply() {
    for (const st of stages) {
      const im = st.querySelector("img");
      if (!im) continue;
      im.style.transform = `translate(${S.x}px, ${S.y}px) scale(${S.z}) rotate(${S.r}deg)`;
      im.style.filter = S.con ? "grayscale(1) contrast(1.9)" : "";
      st.classList.toggle("zoomed", S.z > 1.01);
    }
    const b = tools.querySelector("[data-act=con]"); b.setAttribute("aria-pressed", S.con ? "true" : "false");
  }
  function draw() {
    const p = S.photos[S.cur];
    for (const st of stages) {
      let im = st.querySelector("img");
      const empty = st.querySelector(".ph-empty");
      if (!p) { if (im) im.remove(); if (empty) empty.hidden = false; st.classList.remove("has"); continue; }
      if (!im) { im = document.createElement("img"); im.alt = ""; im.draggable = false; im.addEventListener("error", () => { $("ph-err").hidden = false; }); im.addEventListener("load", () => { $("ph-err").hidden = true; }); st.appendChild(im); }
      if (im.src !== p.url) im.src = p.url;
      if (empty) empty.hidden = true;
      st.classList.add("has");
    }
    tools.hidden = !p;
    $("ph-thumbs").innerHTML = S.photos.map((x, i) => `<li><button type="button" class="ph-th" data-i="${i}"${i === S.cur ? ' aria-current="true"' : ""} aria-label="${i + 1}"><img src="${x.url}" alt=""></button></li>`).join("");
    apply();
  }
  $("ph-thumbs").addEventListener("click", e => { const b = e.target.closest(".ph-th"); if (!b) return; S.cur = +b.dataset.i; reset(false); draw(); });
  tools.addEventListener("click", e => {
    const b = e.target.closest("[data-act]"); if (!b) return;
    const a = b.dataset.act;
    if (a === "zin") S.z = Math.min(8, S.z * 1.4);
    if (a === "zout") { S.z = Math.max(1, S.z / 1.4); if (S.z === 1) { S.x = 0; S.y = 0; } }
    if (a === "rot") S.r = (S.r + 90) % 360;
    if (a === "con") S.con = !S.con;
    if (a === "reset") { reset(false); S.con = false; }
    if (a === "clear") { S.photos.forEach(x => URL.revokeObjectURL(x.url)); S.photos = []; S.cur = -1; S.con = false; reset(false); $("ph-err").hidden = true; }
    draw();
  });
  // 指で動かす・2本の指で広げる（拡大しているときだけ写真を動かす。等倍のときは画面のスクロールのまま）
  for (const st of stages) {
    const pts = new Map(); let base = null;
    st.addEventListener("pointerdown", e => { if (!S.photos.length) return; pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (pts.size === 2) { const [a, b] = [...pts.values()]; base = { d: Math.hypot(a.x - b.x, a.y - b.y), z: S.z }; } if (S.z > 1 || pts.size === 2) st.setPointerCapture(e.pointerId); });
    st.addEventListener("pointermove", e => {
      if (!pts.has(e.pointerId)) return;
      const prev = pts.get(e.pointerId); const cur = { x: e.clientX, y: e.clientY }; pts.set(e.pointerId, cur);
      if (pts.size === 2 && base) { const [a, b] = [...pts.values()]; S.z = Math.min(8, Math.max(1, base.z * Math.hypot(a.x - b.x, a.y - b.y) / (base.d || 1))); if (S.z === 1) { S.x = 0; S.y = 0; } apply(); }
      else if (pts.size === 1 && S.z > 1) { S.x += cur.x - prev.x; S.y += cur.y - prev.y; apply(); }
    });
    const up = e => { pts.delete(e.pointerId); if (pts.size < 2) base = null; };
    ["pointerup", "pointercancel", "pointerleave"].forEach(k => st.addEventListener(k, up));
  }

  // ---------- 質問で絞る ----------
  const val = n => (document.querySelector(`input[name=${n}]:checked`) || {}).value || "";
  const params = new URLSearchParams(location.search);
  const from = C.items[params.get("item")] ? params.get("item") : "";
  const norm = s => String(s).toLowerCase().normalize("NFKC").replace(/[\s・]/g, "").replace(/樂/g, "楽").replace(/濱/g, "浜").replace(/寬/g, "寛").replace(/齋/g, "斎").replace(/壽/g, "寿").replace(/衞/g, "衛");
  const cards = [...document.querySelectorAll("#ph-cands .ph-c")];
  function filter() {
    const mat = val("pmat"), shape = val("pshape"), mark = val("pmark"), kind = mark === "yes" ? val("pkind") : "";
    $("ph-markq").hidden = mark !== "yes";
    let n = 0;
    cards.forEach((c, i) => {
      const ok = (!mat || c.dataset.mat.split(" ").includes(mat)) && (!shape || c.dataset.shape.split(" ").includes(shape));
      c.hidden = !ok; if (ok) n++;
      let o = i + 10;
      if (kind === "letters" && c.dataset.letters) o = i;
      if (c.dataset.id === from) o = -1;
      c.style.order = o;
    });
    $("ph-n").textContent = n ? T.count.replace("{n}", n) : T.count0;
    makers(mat, mark, kind);
    prompt();
  }
  function makers(mat, mark, kind) {
    const chars = norm($("ph-chars").value);
    $("ph-marks").href = B + "marks.html" + (chars ? "?q=" + encodeURIComponent($("ph-chars").value.trim()) : "");
    const box = $("ph-makers"), none = $("ph-mk0"), sec = box.closest(".ph-mk");
    if (mark !== "yes" && mark !== "no" && !chars) { sec.hidden = true; return; }
    sec.hidden = false;
    const cat = { porcelain: "ceramics", pottery: "ceramics", metal: "tools" }[mat];
    if (mat && !cat) { box.innerHTML = ""; none.hidden = false; return; }
    const has = (m, xs) => xs.some(t => m.tags.includes(t));
    const out = C.makers.filter(m => (!cat || m.cat === cat)
      && (mark !== "no" || m.tags.includes("unmarked"))
      && (kind !== "letters" || has(m, ["letters", "backstamp", "wreath"]) || /[a-z]/i.test(m.mc))
      && (kind !== "kanji" || has(m, ["kanji", "seal"]) || /[\u4e00-\u9fff]/.test(m.mc))
      && (kind !== "picture" || has(m, ["mountain", "water", "picture"]))
      && (!chars || [...m.w, m.mc].some(s => [...chars].every(ch => norm(s).includes(ch)))));
    out.sort((a, b) => (b.md ? 1 : 0) - (a.md ? 1 : 0));
    const show = (chars || kind || mark === "no") ? out : out.filter(m => m.md);
    box.innerHTML = show.slice(0, 6).map(m => `<li><a href="${B}maker/${m.id}.html${m.md ? "#mark" : ""}"><b>${esc(m.n)}</b><span class="mk-sub"${L !== "ja" ? ' lang="ja"' : ""}>${esc(m.sub)}</span>`
      + `<span class="mk-desc${m.md ? "" : " none"}">${esc(m.md || "")}</span></a></li>`).join("");
    none.hidden = !!show.length;
  }
  document.querySelectorAll(".ph-q input[type=radio]").forEach(x => x.addEventListener("change", filter));
  $("ph-chars").addEventListener("input", filter);

  // ---------- 見比べる ----------
  function compare(id, scroll) {
    const tpl = $("ref-" + id); if (!tpl) return;
    $("ph-refbox").replaceChildren(tpl.content.cloneNode(true));
    const it = C.items[id]; $("ph-refname").textContent = it ? "：" + nm(it) : "";
    cards.forEach(c => c.classList.toggle("on", c.dataset.id === id));
    if (scroll) $("ph-cmpbox").scrollIntoView({ behavior: "smooth", block: "start" });
  }
  // ---------- 質問文 ----------
  let item = "";
  function choose(id, scroll) {
    item = C.items[id] ? id : "";
    const it = C.items[item];
    $("ph-itemname").textContent = it ? nm(it) : T.ask_none;
    $("ph-itemname").dataset.id = item;   // 「記録に追加」（mylist.js）が読む
    $("ph-itemclr").hidden = !it;
    prompt(); checks();
    if (scroll) $("ph-s4").scrollIntoView({ behavior: "smooth", block: "start" });
  }
  document.addEventListener("click", e => {
    const c = e.target.closest(".ph-cmp"); if (c) { compare(c.dataset.id, true); return; }
    const u = e.target.closest(".ph-use"); if (u) { choose(u.dataset.id, true); return; }
  });
  $("ph-itemclr").addEventListener("click", () => choose(""));
  const ZH = {
    "zh-Hant": { mat: { porcelain: "瓷器", pottery: "陶器", metal: "金屬", lacquer: "漆器", wood: "木", glass: "玻璃", paper: "紙", textile: "布", other: "其他（象牙・角・骨・石等）" },
      shape: { dish: "盤・缽", cup: "碗・杯", vessel: "瓶・壺・鐵瓶", box: "盒・家具", flat: "掛軸・版畫・畫框", figure: "人偶・擺件・像", tool: "工具・刀具・時鐘", coin: "硬幣・紙鈔", wear: "衣物・布" },
      kind: { kanji: "漢字", kana: "日文假名", letters: "拉丁字母（英文等）", picture: "圖案・符號", unreadable: "無法辨讀・模糊" } },
    "zh-Hans": { mat: { porcelain: "瓷器", pottery: "陶器", metal: "金属", lacquer: "漆器", wood: "木", glass: "玻璃", paper: "纸", textile: "布", other: "其他（象牙・角・骨・石等）" },
      shape: { dish: "盘・钵", cup: "碗・杯", vessel: "瓶・壶・铁壶", box: "盒・家具", flat: "挂轴・版画・画框", figure: "人偶・摆件・像", tool: "工具・刀具・时钟", coin: "硬币・纸钞", wear: "衣物・布" },
      kind: { kanji: "汉字", kana: "日文假名", letters: "拉丁字母（英文等）", picture: "图案・符号", unreadable: "无法辨读・模糊" } },
  };
  const lab = (pl, g, k) => !k ? "" : pl === "ja" ? C.labels[g][k][0] : pl === "en" ? C.labels[g][k][1] : ZH[pl][g][k];
  function prompt() {
    const pl = val("plang") || L;
    const it = C.items[item];
    const mat = val("pmat"), shape = val("pshape"), mark = val("pmark"), kind = mark === "yes" ? val("pkind") : "";
    const chars = $("ph-chars").value.trim(), h = $("ph-h").value.trim(), w = $("ph-w").value.trim(), note = $("ph-note").value.trim();
    const zh = pl.startsWith("zh"), tw = pl === "zh-Hant";
    const W = pl === "ja" ? {
      intro: "古い品物について、添えた写真を見て、考えられることと確かめ方を教えてください。\n（写真：全体・底や裏の印・箱書き・傷や直しの所）",
      know: "■ 分かっていること", mat: "材質（自分の見立て）", shape: "形", mark: "底や裏の印・文字", yes: "ある", no: "見当たらない", chars: "読めた字", size: "大きさ", hh: "高さ 約", ww: "幅 約", cand: "調べている品目の候補", note: "メモ",
      ask: "■ お願い",
      q: ["写真の印・銘・箱書きの文字を1字ずつ読んでください。読めない字は「？」とし、右から左や縦書きの可能性も考えてください。",
          "考えられる品目・産地・作り手を、可能性の高い順に3つまで、それぞれの理由とともに挙げてください。",
          "作られた時代は「江戸後期〜明治」のような幅で答え、その根拠を書いてください。",
          "手に取って確かめるとよい所を挙げてください。",
          "写し・複製・後から組み合わせた品に当てはまる点がないか、見分け方を教えてください。",
          "本物か偽物か、いくらで売れるかは断定しないでください。分からないことは「分からない」と書き、確かめる方法（どこを見るか・どんな専門家に見せるか）を示してください。"],
      also: "この品目では、特に次の点についても：", repro: "この品目でよく言われる写し・複製：", markpts: "印について知られていること：", foreign: "",
    } : pl === "en" ? {
      intro: "Please look at the attached photos of an old Japanese piece and tell me what it might be and how to check.\n(Photos: the whole piece, the mark on the base, the box, any damage or repairs)",
      know: "■ What I know", mat: "Material (my guess)", shape: "Shape", mark: "Mark or writing on the base", yes: "yes", no: "none found", chars: "Characters I could read", size: "Size", hh: "height about ", ww: "width about ", cand: "Item type I am considering", note: "Notes",
      ask: "■ Please",
      q: ["Read the characters in the mark, signature or box inscription one by one. Write “?” for any you cannot read, and consider right-to-left and vertical reading.",
          "List up to three possible item types, regions or makers, most likely first, each with your reasons.",
          "Give the date as a range (for example “late Edo to Meiji”) and explain what it is based on.",
          "List what I should check with the piece in my hands.",
          "Tell me whether anything suggests a copy, reproduction or mismatched parts, and how to tell.",
          "Do not state that it is genuine or fake, or what it is worth. Say “unknown” where you are unsure, and tell me how to check (what to look at, what kind of specialist to ask)."],
      also: "For this type, please also cover:", repro: "Copies and reproductions known for this type:", markpts: "What is known about marks on this type:", foreign: "",
    } : tw ? {
      intro: "請看附上的日本老物件照片，告訴我它可能是什麼，以及如何確認。\n（照片：整體、底部的款識、木盒、損傷或修補處）",
      know: "■ 已知資訊", mat: "材質（我的判斷）", shape: "形狀", mark: "底部款識・文字", yes: "有", no: "沒有找到", chars: "能讀出的字", size: "尺寸", hh: "高約 ", ww: "寬約 ", cand: "正在查的品類", note: "備註",
      ask: "■ 請你",
      q: ["逐字讀出照片中款識、落款或木盒題字的文字。讀不出的字寫「？」，並考慮由右至左或直書的可能。",
          "按可能性高低列出最多三個可能的品類、產地或作者，並說明理由。",
          "製作年代請用範圍回答（例如「江戶後期〜明治」），並說明依據。",
          "列出拿在手上時應該確認的地方。",
          "告訴我是否有仿品、複製品或後配（如蓋與身不同套）的跡象，以及如何分辨。",
          "請不要斷定真偽或價格。不確定的請寫「不知道」，並說明確認的方法（看哪裡、請哪類專家看）。"],
      also: "這個品類請特別說明以下幾點：", repro: "這個品類常見的仿品・複製品：", markpts: "這個品類款識的已知資訊：", foreign: "（英文）",
    } : {
      intro: "请看附上的日本老物件照片，告诉我它可能是什么，以及如何确认。\n（照片：整体、底部的款识、木盒、损伤或修补处）",
      know: "■ 已知信息", mat: "材质（我的判断）", shape: "形状", mark: "底部款识・文字", yes: "有", no: "没有找到", chars: "能读出的字", size: "尺寸", hh: "高约 ", ww: "宽约 ", cand: "正在查的品类", note: "备注",
      ask: "■ 请你",
      q: ["逐字读出照片中款识、落款或木盒题字的文字。读不出的字写“？”，并考虑从右到左或竖写的可能。",
          "按可能性高低列出最多三个可能的品类、产地或作者，并说明理由。",
          "制作年代请用范围回答（例如“江户后期〜明治”），并说明依据。",
          "列出拿在手上时应该确认的地方。",
          "告诉我是否有仿品、复制品或后配（如盖与身不同套）的迹象，以及如何分辨。",
          "请不要断定真伪或价格。不确定的请写“不知道”，并说明确认的方法（看哪里、请哪类专家看）。"],
      also: "这个品类请特别说明以下几点：", repro: "这个品类常见的仿品・复制品：", markpts: "这个品类款识的已知信息：", foreign: "（英文）",
    };
    const dot = pl === "en" ? "- " : "・";
    const sep = pl === "en" ? ": " : "：";
    const lines = [W.intro, "", W.know];
    if (mat) lines.push(dot + W.mat + sep + lab(pl, "mat", mat));
    if (shape) lines.push(dot + W.shape + sep + lab(pl, "shape", shape));
    if (mark === "yes") lines.push(dot + W.mark + sep + W.yes + (kind ? (pl === "en" ? " (" + lab(pl, "kind", kind) + ")" : "（" + lab(pl, "kind", kind) + "）") : ""));
    if (mark === "no") lines.push(dot + W.mark + sep + W.no);
    if (chars) lines.push(dot + W.chars + sep + (pl === "en" ? "“" + chars + "”" : "「" + chars + "」"));
    if (h || w) lines.push(dot + W.size + sep + [h ? W.hh + h + " cm" : "", w ? W.ww + w + " cm" : ""].filter(Boolean).join(pl === "en" ? ", " : "・"));
    if (it) lines.push(dot + W.cand + sep + it.ja + (pl === "ja" ? "（" + it.en + "）" : zh && it.zh && it.zh[pl] ? "／" + it.zh[pl] + " (" + it.en + ")" : " (" + it.en + ")"));
    if (note) lines.push(dot + W.note + sep + note);
    if (lines.length === 3) lines.pop();
    else lines.push("");
    lines.push(W.ask);
    // 品目ごとの点：その言葉の訳があればそれを、無ければ英語の文を「（英文）」と書いて出す
    const pts = k => { if (!it) return [[], false]; const own = it[k][pl]; if (own && own.length) return [own, false]; return [it[k].en || [], !!W.foreign]; };
    const block = (k, head) => { const [xs, en] = pts(k); if (!xs.length) return; lines.push("   " + head.replace(/：$/, (en ? W.foreign : "") + "：")); xs.forEach(x => lines.push("   " + dot + x)); };
    W.q.forEach((q, i) => {
      lines.push(`${i + 1}. ${q}`);
      if (i === 0) block("mark", W.markpts);
      if (i === 3) block("first", W.also);
      if (i === 4) block("repro", W.repro);
    });
    const ta = $("ph-prompt");
    ta.value = lines.join("\n");
    ta.lang = pl;
  }
  ["ph-h", "ph-w", "ph-note"].forEach(id => $(id).addEventListener("input", prompt));
  document.querySelectorAll("input[name=plang]").forEach(x => x.addEventListener("change", prompt));
  $("ph-copy").addEventListener("click", () => {
    const ta = $("ph-prompt"), b = $("ph-copy");
    const done = () => { b.textContent = T.copied; b.classList.add("ok"); setTimeout(() => { b.textContent = T.copy; b.classList.remove("ok"); }, 1600); };
    const fallback = () => { ta.focus(); ta.select(); try { document.execCommand("copy"); done(); } catch (e) { /* 選ばれた状態のまま：長押しでコピーできる */ } };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(ta.value).then(done, fallback); else fallback();
    sig("prompt_copy", item || "general");
  });

  // ---------- 答えを確かめる ----------
  function checks() {
    const it = C.items[item];
    const chars = $("ph-chars").value.trim();
    const page = it ? it.url : B + "items.html";
    const href = {
      marks: B + "marks.html" + (chars ? "?q=" + encodeURIComponent(chars) : ""),
      identify: it && it.identify ? page + "#dp-identify" : page,
      repro: it && it.identify ? page + "#dp-identify" : page,
      periods: it && it.periods ? page + "#dp-periods" : page,
      prices: it && it.prices ? page + "#dp-prices" : C.sell,
      sell: C.sell,
    };
    document.querySelectorAll("#ph-check a[data-ck]").forEach(a => { a.href = href[a.dataset.ck]; });
    const rp = document.querySelector("#ph-check .ph-repro");
    const xs = it ? ((it.repro[L] && it.repro[L].length ? it.repro[L] : it.repro.en) || []) : [];
    rp.hidden = !xs.length;
    rp.textContent = xs.length ? T.repro_from + " " + xs.join(L === "ja" ? "／" : " / ") : "";
  }
  $("ph-check").addEventListener("click", e => { const a = e.target.closest("a[data-ck]"); if (a) sig("check_click", a.dataset.ck); });
  $("ph-check").addEventListener("change", e => { const li = e.target.closest("li"); if (li) li.classList.toggle("done", e.target.checked); });
  $("ph-chars").addEventListener("input", checks);

  filter();
  if (from) { choose(from, false); compare(from, false); } else { checks(); }
  window.addEventListener("pagehide", () => S.photos.forEach(x => URL.revokeObjectURL(x.url)));
})();
