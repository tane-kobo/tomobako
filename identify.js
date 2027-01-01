// scripts/antique_identify.py が data/design/antique-identify.js から写す（手で直さない）
/* TOMOBAKO「これは何？」（scripts/antique_identify.py）。
   1) 出てきた言葉を入れる（.idw）：id-words.json の言いかえの表で、品目・作り手・産地・印のページを探す（入れた言葉は送らない）
   2) 見た目で選ぶ（.idpick）：材質 → 形 → 色・印・箱 で候補を並べ替える（?m=&s=&c=&k=&b=&l= でその状態を開ける）
   3) ?for=<状況> の次の一歩（.pnext）
   4) 詳しい方向けの表の絞り込み（.xq・.xsel・.xchk） */
(() => {
  "use strict";
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const sig = (k, v) => { try { if (typeof signal === "function") signal(k, v); } catch (_) { /* 数えられなくてもよい */ } };
  const P = new URLSearchParams(location.search);
  const HL = document.documentElement.lang || "en";
  const LANG = HL === "ja" ? "ja" : /^zh-Hans/.test(HL) ? "zh-Hans" : /^zh/.test(HL) ? "zh-Hant" : "en";
  const DIR = { ja: "ja", en: "en", "zh-Hant": "zh-hant", "zh-Hans": "zh-hans" }[LANG];
  const ZH = LANG.startsWith("zh");
  // 画面の言葉（日本語・英語・繁體・简体）
  const TX = {
    miss: ["見つかりませんでした。字を減らすか、印の接写で画像検索し直すか、見た目で選んでください。", "Nothing found. Try fewer words, search the mark close-up again, or choose by look.", "找不到。請減少字數、用款識的特寫重新以圖搜尋，或依外觀選擇。", "找不到。请减少字数、用款识的特写重新以图搜索，或按外观选择。"],
    pick: ["見た目で選ぶ", "Choose by look", "依外觀選擇", "按外观选择"],
    mark: ["印から探す", "Find by mark", "從款識查", "从款识查"],
  };
  const tx = k => TX[k][{ ja: 0, en: 1, "zh-Hant": 2, "zh-Hans": 3 }[LANG]];

  // ---------- 言葉の正規化（ひらがな・カタカナ・全角半角・長音・旧字・簡体字・「焼」「ware」） ----------
  const MAP = { "燒": "焼", "烧": "焼", "鐵": "鉄", "铁": "鉄", "挂": "掛", "绘": "絵", "繪": "絵", "萨": "薩", "壶": "壺", "锦": "錦", "龙": "龍", "轴": "軸", "钱": "銭", "錢": "銭", "铜": "銅", "银": "銀", "锡": "錫", "镜": "鏡", "剑": "剣", "劍": "剣", "书": "書", "盘": "盤", "陶瓷": "陶磁", "瓷": "磁", "钟": "鐘", "鐘": "鐘", "玻璃": "ガラス", "织": "織", "绸": "紬", "门": "門", "张": "張", "图": "図", "圖": "図", "边": "辺",
    "佛": "仏", "寶": "宝", "兰": "蘭", "畫": "画", "樂": "楽", "濱": "浜", "壽": "寿", "彌": "弥", "寬": "寛", "衞": "衛", "藏": "蔵", "齋": "斎", "萬": "万", "簞": "箪", "瀨": "瀬", "邊": "辺", "製": "製" };
  function norm(s) {
    s = String(s || "").normalize("NFKC").toLowerCase();
    s = s.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").normalize("NFC");
    s = s.replace(/[\u30a1-\u30f6]/g, c => String.fromCharCode(c.charCodeAt(0) - 0x60));
    s = [...s].map(c => MAP[c] || c).join("");
    s = s.replace(/[\s・\-–—_'’`.,、。:：;/()（）「」『』"“”!?！？]/g, "");
    s = s.replace(/焼き|焼|やき|yaki|ware|porcelain|pottery/g, "");
    s = s.replace(/ou/g, "o").replace(/oo/g, "o").replace(/uu/g, "u").replace(/ー/g, "");
    return s;
  }
  const latin = s => /^[a-z0-9]+$/.test(s);
  function lev(a, b, max) {
    if (Math.abs(a.length - b.length) > max) return max + 1;
    let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const cur = [i]; let best = i;
      for (let j = 1; j <= b.length; j++) {
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        if (cur[j] < best) best = cur[j];
      }
      if (best > max) return max + 1;
      prev = cur;
    }
    return prev[b.length];
  }

  let WORDS = null;
  function loadWords(up) {
    if (WORDS) return Promise.resolve(WORDS);
    return fetch(up + "id-words.json").then(r => r.json()).then(j => {
      const keys = [];
      for (const [w, t] of j.k) { const n = norm(w); if (n) keys.push([n, t]); }
      WORDS = { t: j.t, k: keys, zp: j.zp || [] };
      return WORDS;
    });
  }
  function hrefOf(t, up) {
    const [k, i] = t.split(":");
    // 中国語：中国語の版がある所（W.zp）だけ中国語のページへ、ほかは英語のページへ
    const base = up + (!ZH || k === "mark" || (WORDS && WORDS.zp && WORDS.zp.includes(t)) ? DIR : "en") + "/";
    if (k === "kind") { const [it, kd] = i.split("#"); return `${up}${ZH ? "en" : DIR}/item/${it}.html#k-${kd}`; }
    return { item: `${base}item/${i}.html`, maker: `${base}maker/${i}.html`, region: `${base}region/${i}.html`, mark: `${base}mark/${i}.html`, page: `${base}${i}` }[k] || base;
  }
  const KIND = { ja: { item: "品の種類", kind: "種類（細分）", maker: "作り手・窯", region: "産地", mark: "印・銘", page: "ページ" }, en: { item: "Item type", kind: "Sub-type", maker: "Maker / kiln", region: "Region", mark: "Mark", page: "Page" },
    "zh-Hant": { item: "品類", kind: "細分種類", maker: "作者・窯", region: "產地", mark: "款識", page: "頁面" }, "zh-Hans": { item: "品类", kind: "细分种类", maker: "作者・窑", region: "产地", mark: "款识", page: "页面" } };
  function search(q, W) {
    const nq = norm(q);
    if (!nq) return [];
    const toks = String(q).split(/[\s,、・/]+/).map(norm).filter(Boolean);
    const best = {};
    const put = (t, sc) => { if (!best[t] || best[t] < sc) best[t] = sc; };
    for (const [k, t] of W.k) {
      if (k === nq) { put(t, 1000 + k.length); continue; }
      const minLen = latin(k) ? 4 : 2;
      if (k.length >= minLen && nq.includes(k)) put(t, 300 + k.length * 10);
      else if (nq.length >= 3 && k.startsWith(nq)) put(t, 200 + nq.length);
      else if (nq.length >= 2 && !latin(nq) && k.includes(nq)) put(t, 150 + nq.length);
    }
    for (const tk of toks) {
      if (tk.length < 4 || !latin(tk)) continue;
      const max = tk.length >= 7 ? 2 : 1;
      for (const [k, t] of W.k) {
        if (!latin(k) || k.length < 4) continue;
        const d = lev(tk, k, max);
        if (d <= max) put(t, 100 - d * 20 + k.length);
      }
    }
    const KW = { item: 6, kind: 5, maker: 4, mark: 3, page: 2, region: 0 };   // 同じ点なら品目を先に（産地より、手元の品の種類が知りたい）
    return Object.entries(best).map(([t, sc]) => [t, sc + (KW[t.split(":")[0]] || 0)]).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([t]) => t);
  }
  $$(".idw").forEach(box => {
    const up = box.dataset.up || "../../";
    const inp = box.querySelector(".idwq"), out = box.querySelector(".idwr");
    let timer = 0, last = "";
    const run = () => {
      const q = inp.value.trim();
      if (!q) { out.innerHTML = ""; return; }
      loadWords(up).then(W => {
        const r = search(q, W);
        if (!r.length) {
          out.innerHTML = `<li class="miss">${tx("miss")}` +
            ` <a href="${up}${DIR}/id/pick.html">${tx("pick")}</a> · <a href="${up}${DIR}/marks.html">${tx("mark")}</a></li>`;
        } else {
          out.innerHTML = r.map(t => { const n = W.t[t] || {}; const k = t.split(":")[0];
            return `<li><a href="${esc(hrefOf(t, up))}"><b>${esc(n[LANG] || n.en || n.ja || t)}</b><small>${esc(KIND[LANG][k] || "")}</small></a></li>`; }).join("");
        }
        const key = r.length ? "hit" : "miss";
        if (key + q.length !== last) { last = key + q.length; clearTimeout(timer); timer = setTimeout(() => sig("id_word", key), 1500); }
      }).catch(() => {});
    };
    inp.addEventListener("input", run);
    inp.addEventListener("keydown", e => { if (e.key === "Enter") { const a = out.querySelector("a"); if (a) location.href = a.href; } });
    $$(".idw-ex", box).forEach(b => b.addEventListener("click", () => { inp.value = b.textContent; run(); inp.focus(); }));
    if (P.get("q") && !inp.value) { inp.value = P.get("q"); run(); }
  });

  // ---------- 見た目で選ぶ ----------
  const pick = document.querySelector(".idpick:not(.msort)");
  if (pick) {
    const st = { m: P.get("m") || "", s: P.get("s") || "", c: P.get("c") || "", k: P.get("k") || "", b: P.get("b") || "", l: P.get("l") === "1" };
    const forP = P.get("for") || "";
    const list = document.querySelector("ol.cands:not(.rest)"), rest = document.querySelector("ol.cands.rest"), more = document.querySelector(".cmore");
    const cards = $$("li.cand", list);
    const q2 = pick.querySelector(".q2"), q3 = pick.querySelector(".q3"), lt = pick.querySelector(".lt"), ltc = pick.querySelector(".letters");
    const count = document.querySelector(".ccount"), none = document.querySelector(".cnone");
    if (forP) cards.forEach(c => c.querySelectorAll("a").forEach(a => { if (!/^https?:/.test(a.getAttribute("href"))) { const u = a.getAttribute("href"); const [p, h] = u.split("#"); a.setAttribute("href", p + (p.includes("?") ? "&" : "?") + "for=" + encodeURIComponent(forP) + (h ? "#" + h : "")); } }));
    function score(c) {
      const d = c.dataset, has = (a, v) => (d[a] || "").split(" ").includes(v);
      if (st.m && !has("m", st.m)) return -99;
      let sc = 0;
      if (st.s) { if (has("s", st.s)) sc += 4; else return -50; }
      if (st.c) { if (has("c", st.c)) sc += 3; else if (d.c) sc -= 2; }
      const mk = +d.mark;
      if (st.k === "yes") sc += mk; else if (st.k === "no" && mk === 2) sc -= 1;
      if (st.l) sc += d.letters === "1" ? 3 : -1;
      if (st.b === "yes") sc += +d.box;
      if (d.warn === "1") sc -= 0.5;
      return sc;
    }
    function render() {
      $$(".opt", pick).forEach(b => { const q = b.dataset.q, v = b.dataset.v; b.setAttribute("aria-pressed", String(st[q] === v)); });
      q2.hidden = !st.m;
      $$(".opts.sh", q2).forEach(d => { d.hidden = d.dataset.for !== st.m; });
      q3.hidden = !st.s;
      $$(".opts.cl .opt", q3).forEach(b => { b.hidden = !!st.m && !(b.dataset.mats || "").split(" ").includes(st.m); });
      lt.hidden = st.k !== "yes"; if (ltc) ltc.checked = st.l;
      $$(".unkshape", document).forEach(p => { p.hidden = p.dataset.ms !== st.m + ":" + st.s; });
      const scored = cards.map(c => [score(c), c]).filter(([s]) => s > -40).sort((a, b) => b[0] - a[0]);
      cards.forEach(c => { c.hidden = true; });
      const top = st.m ? scored.slice(0, 5) : scored;
      const tail = st.m ? scored.slice(5).filter(([s]) => s > -40) : [];
      top.forEach(([, c]) => { c.hidden = false; list.appendChild(c); });
      rest.innerHTML = ""; tail.forEach(([, c]) => { c.hidden = false; rest.appendChild(c); });
      more.hidden = !tail.length;
      none.hidden = !!scored.length;
      count.textContent = st.m ? (LANG === "en" ? `(${scored.length})` : `（${scored.length}${LANG === "ja" ? "件" : "項"}）`) : "";
      const u = new URLSearchParams();
      for (const k of ["m", "s", "c", "k", "b"]) if (st[k]) u.set(k, st[k]);
      if (st.l) u.set("l", "1");
      if (forP) u.set("for", forP);
      history.replaceState(null, "", location.pathname + (u.toString() ? "?" + u : "") + location.hash);
    }
    pick.addEventListener("click", e => {
      const b = e.target.closest(".opt"); if (!b) return;
      const q = b.dataset.q, v = b.dataset.v;
      st[q] = st[q] === v ? "" : v;
      if (q === "m") { st.s = ""; st.c = ""; sig("id_pick", st.m || "none"); }
      render();
      // 安全の知らせ（銃・弾に見える物など）が出たら、次の問いではなく知らせを見せる（2027-01-01）
      const stop = q === "s" ? pick.querySelector(".idstop:not([hidden])") : null;
      if (stop) { stop.scrollIntoView({ block: "center", behavior: "smooth" }); sig("id_pick", "stop"); return; }
      const nextQ = q === "m" ? q2 : q === "s" ? q3 : null;
      if (nextQ && !nextQ.hidden) nextQ.scrollIntoView({ block: "start", behavior: "smooth" });
    });
    if (ltc) ltc.addEventListener("change", () => { st.l = ltc.checked; render(); });
    pick.querySelector(".reset").addEventListener("click", () => { Object.assign(st, { m: "", s: "", c: "", k: "", b: "", l: false }); render(); pick.scrollIntoView(); });
    render();
    if (st.m && !st.s) setTimeout(() => q2.scrollIntoView({ block: "start" }), 50);
  }

  // ---------- ?for= の次の一歩 ----------
  const fp = P.get("for");
  if (fp) $$(".pnext").forEach(d => { d.hidden = d.dataset.for !== fp; });

  // ---------- 表の絞り込み ----------
  const tables = new Set($$(".xq,.xsel,.xchk").map(x => x.dataset.table));
  tables.forEach(id => {
    const tb = document.getElementById(id); if (!tb) return;
    const rows = $$("tbody tr", tb);
    const ctrls = $$(`[data-table="${id}"]`);
    const cnt = ctrls[0].closest(".xfilter").querySelector(".xcount");
    const run = () => {
      let n = 0;
      const q = ctrls.filter(c => c.classList.contains("xq")).map(c => norm(c.value)).join("");
      rows.forEach(r => {
        let ok = !q || norm(r.dataset.k).includes(q) || (!latin(q) && [...q].every(ch => norm(r.dataset.k).includes(ch)));
        ctrls.forEach(c => {
          if (c.classList.contains("xsel") && c.value && r.dataset[c.dataset.attr] !== c.value) ok = false;
          if (c.classList.contains("xchk") && c.checked && r.dataset[c.dataset.attr] !== c.value) ok = false;
        });
        r.hidden = !ok; if (ok) n++;
      });
      cnt.textContent = LANG === "en" ? `${n} rows` : `${n} ${LANG === "ja" ? "件" : "項"}`;
    };
    ctrls.forEach(c => c.addEventListener(c.tagName === "INPUT" && c.type === "search" ? "input" : "change", run));
    run();
  });

  // ---------- 印の最初の仕分け（.msort）：答えた質問に合わない印を隠し、合う数の多い順に並べる。印に手がかりの無い質問では外さない ----------
  const ms = document.querySelector(".msort");
  if (ms) {
    const st = { f: P.get("f") || "", h: P.get("h") || "", c: P.get("c") || "", w: P.get("w") || "" };
    const list = document.querySelector("ol.mlist"), cards = $$("li.mcand", list), cnt = document.querySelector("#mcands .ccount"), none = document.querySelector("#mcands .cnone");
    const order = new Map(cards.map((c, i) => [c, i]));
    const run = () => {
      $$(".opt", ms).forEach(b => b.setAttribute("aria-pressed", String((st[b.dataset.q] || "") === b.dataset.v && (b.dataset.v !== "" || b.dataset.touched === "1"))));
      const sc = new Map();
      cards.forEach(c => {
        let s = 0, ok = true;
        if (c.dataset.f === "none" && (st.h || st.c || st.w)) ok = false;   // 無印だけの作り手は、付け方・色・場所を答えたら外す
        for (const q of ["f", "h", "c", "w"]) {
          if (!st[q]) continue;
          const vs = (c.dataset[q] || "").split(" ").filter(Boolean);
          if (!vs.length) continue;
          if (vs.includes(st[q])) s += 2; else ok = false;
        }
        c.hidden = !ok; sc.set(c, s);
      });
      cards.slice().sort((a, b) => (sc.get(b) - sc.get(a)) || (order.get(a) - order.get(b))).forEach(c => list.appendChild(c));
      const n = cards.filter(c => !c.hidden).length;
      cnt.textContent = LANG === "en" ? `(${n})` : `（${n}${LANG === "ja" ? "件" : "項"}）`;
      none.hidden = n > 0;
      const u = new URL(location.href);
      ["f", "h", "c", "w"].forEach(q => { if (st[q]) u.searchParams.set(q, st[q]); else u.searchParams.delete(q); });
      history.replaceState(null, "", u);
    };
    ms.addEventListener("click", e => {
      const b = e.target.closest(".opt");
      if (b) {
        const q = b.dataset.q;
        st[q] = st[q] === b.dataset.v ? "" : b.dataset.v;
        $$(`.opt[data-q="${q}"]`, ms).forEach(x => { x.dataset.touched = ""; });
        b.dataset.touched = "1";
        run();
        return;
      }
      if (e.target.closest(".reset")) { Object.keys(st).forEach(k => { st[k] = ""; }); $$(".opt", ms).forEach(x => { x.dataset.touched = ""; }); run(); }
    });
    run();
  }
})();
