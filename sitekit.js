// scripts/sitekit.py が作る（手で直さない。元は data/design/sitekit.js と sitekit.i18n.json）
const SK_T = {"ja": {"q_label": "サイト内を検索", "q_ph": "サイト内を検索（{ex}）", "q_go": "検索", "q_none": "「{q}」に合うページは見つかりませんでした。", "q_none_note": "見つからなかった言葉は、匿名の件数として数え、ページを足す参考にします。", "q_count": "{n}件", "saved_link": "保存した一覧", "save": "保存", "saved": "保存済み", "save_l": "「{n}」を保存", "save_calc": "この結果をメモに保存", "save_calc_done": "保存しました（保存した一覧で見られます）", "toast": "保存しました", "toast_open": "保存した一覧を見る", "removed": "保存を外しました", "fb_q": "このページは役に立ちましたか？", "helpful": "役に立った", "wrong": "情報が違う", "thanks": "ありがとうございます。いただいた印は、匿名の件数として、確かめ直しの順番に使います。", "w_q": "どこが違いましたか？（押したボタンだけを匿名で数えます。文章は送りません）", "w_old": "古い・変わった", "w_fact": "事実の誤り", "w_link": "リンク切れ", "w_other": "そのほか", "sv_h1": "保存した一覧", "sv_lead": "このサイトで保存したページと、メモに保存した計算の結果です。", "sv_local": "アカウントは不要です。保存した内容とメモはこの端末（ブラウザ）の中にだけ置かれ、外へは送られません。別の端末へ移すときは「ファイルに書き出す」を使います。", "sv_empty": "まだ保存したものはありません。各ページの「☆ 保存」や、計算の下の「この結果をメモに保存」を押すと、ここに集まります。", "sv_note_ph": "メモ（この端末にだけ保存。名前や連絡先は書かない）", "sv_del": "外す", "sv_exp": "ファイルに書き出す", "sv_imp": "ファイルから読み込む", "sv_copy": "文字でコピー", "sv_copied": "コピーしました", "sv_print": "印刷する", "sv_clear": "すべて消す", "sv_clear_q": "保存したものとメモをすべて消します。よろしいですか？", "sv_imp_ok": "{n}件を読み込みました", "sv_imp_bad": "読み込めませんでした（このサイトで書き出したファイルを選んでください）", "sv_calc": "計算", "sv_page": "ページ", "sv_open": "開く", "sv_privacy_h": "数えているもの・数えていないもの", "sv_privacy": "サイトを良くするために、どのページや機能が使われたか（保存・役に立った・情報が違う・検索の言葉と結果の件数）を、個人の分からない件数として数えています。検索の言葉は、同じ言葉が3回以上あったときだけ参考にし、メールアドレス・URL・電話番号の形を含む言葉は送りません。名前・メール・位置・入力した金額や文章は送りません。ブラウザの「トラッキング拒否」の設定があるときは、何も送りません。", "w_more": "詳しく書いて知らせる（お問い合わせ）"}, "en": {"q_label": "Search this site", "q_ph": "Search this site (e.g. {ex})", "q_go": "Search", "q_none": "No pages match “{q}”.", "q_none_note": "Searches with no results are counted anonymously and help decide which pages to add.", "q_count": "{n} results", "saved_link": "Saved", "save": "Save", "saved": "Saved", "save_l": "Save “{n}”", "save_calc": "Save this result to my notes", "save_calc_done": "Saved (see your saved list)", "toast": "Saved", "toast_open": "View saved", "removed": "Removed", "fb_q": "Was this page useful?", "helpful": "Helpful", "wrong": "Something's wrong", "thanks": "Thank you. Your tap is counted anonymously and helps decide what to re-check first.", "w_q": "What was wrong? (Only the button you tap is counted, anonymously. No text is sent.)", "w_old": "Out of date", "w_fact": "Factual error", "w_link": "Broken link", "w_other": "Other", "sv_h1": "Saved", "sv_lead": "Pages you saved on this site.", "sv_local": "No account needed. Saved items and notes stay in this browser on this device and are never sent anywhere. To move them to another device, use “Export to a file”.", "sv_empty": "Nothing saved yet. Tap “☆ Save” on any page and it will appear here.", "sv_note_ph": "Note (stays on this device; no names or contact details)", "sv_del": "Remove", "sv_exp": "Export to a file", "sv_imp": "Import from a file", "sv_copy": "Copy as text", "sv_copied": "Copied", "sv_print": "Print", "sv_clear": "Delete all", "sv_clear_q": "Delete all saved items and notes?", "sv_imp_ok": "Imported {n} items", "sv_imp_bad": "Couldn't read that file (choose a file exported from this site).", "sv_calc": "Result", "sv_page": "Page", "sv_open": "Open", "sv_privacy_h": "What is counted, and what is not", "sv_privacy": "To improve the site we count, anonymously, which pages and features are used (saves, helpful / something's wrong, search words and how many results they found). A search word is only looked at once the same word has been searched three times or more, and words that look like an e-mail address, a URL or a phone number are never sent. No names, e-mail, location, or the amounts and text you type are sent. If your browser has Do Not Track or Global Privacy Control turned on, nothing is sent.", "w_more": "Tell us the details (contact form)"}, "zh-Hant": {"q_label": "站內搜尋", "q_ph": "站內搜尋（例：{ex}）", "q_go": "搜尋", "q_none": "沒有符合「{q}」的頁面。", "q_none_note": "沒有結果的搜尋會以匿名方式計數，用來決定要增加哪些頁面。", "q_count": "{n} 筆結果", "saved_link": "已儲存", "save": "儲存", "saved": "已儲存", "save_l": "儲存「{n}」", "save_calc": "把這個結果存到我的筆記", "save_calc_done": "已儲存（見已儲存清單）", "toast": "已儲存", "toast_open": "查看已儲存", "removed": "已移除", "fb_q": "這個頁面有幫助嗎？", "helpful": "有幫助", "wrong": "內容有誤", "thanks": "謝謝。你按的按鈕會以匿名方式計數，用來決定優先重新確認哪些內容。", "w_q": "哪裡有誤？（只匿名計算你按的按鈕，不會傳送文字。）", "w_old": "資訊過時", "w_fact": "事實錯誤", "w_link": "連結失效", "w_other": "其他", "sv_h1": "已儲存", "sv_lead": "你在本站儲存的頁面。", "sv_local": "不需要帳號。儲存的項目與筆記只留在這台裝置的瀏覽器裡，不會傳到任何地方。要移到其他裝置，請用「匯出為檔案」。", "sv_empty": "還沒有儲存任何東西。在任何頁面按「☆ 儲存」，就會出現在這裡。", "sv_note_ph": "筆記（只留在這台裝置；請勿寫姓名或聯絡方式）", "sv_del": "移除", "sv_exp": "匯出為檔案", "sv_imp": "從檔案匯入", "sv_copy": "複製為文字", "sv_copied": "已複製", "sv_print": "列印", "sv_clear": "全部刪除", "sv_clear_q": "要刪除所有儲存的項目與筆記嗎？", "sv_imp_ok": "已匯入 {n} 項", "sv_imp_bad": "無法讀取這個檔案（請選擇從本站匯出的檔案）。", "sv_calc": "結果", "sv_page": "頁面", "sv_open": "開啟", "sv_privacy_h": "會計算什麼、不會計算什麼", "sv_privacy": "為了改善網站，我們以匿名方式計算哪些頁面與功能被使用（儲存、有幫助／內容有誤、搜尋詞與找到的結果數）。同一個搜尋詞被搜尋三次以上才會被查看，看起來像電子郵件、網址或電話號碼的詞絕不會傳送。不會傳送姓名、電子郵件、位置，也不會傳送你輸入的金額與文字。如果瀏覽器開啟了「不追蹤」或 Global Privacy Control，則什麼都不傳送。", "w_more": "寫下詳細告訴我們（聯絡我們）"}, "zh-Hans": {"q_label": "站内搜索", "q_ph": "站内搜索（例：{ex}）", "q_go": "搜索", "q_none": "没有符合「{q}」的页面。", "q_none_note": "没有结果的搜索会以匿名方式计数，用来决定要增加哪些页面。", "q_count": "{n} 笔结果", "saved_link": "已保存", "save": "保存", "saved": "已保存", "save_l": "保存「{n}」", "save_calc": "把这个结果存到我的笔记", "save_calc_done": "已保存（见已保存清单）", "toast": "已保存", "toast_open": "查看已保存", "removed": "已移除", "fb_q": "这个页面有帮助吗？", "helpful": "有帮助", "wrong": "内容有误", "thanks": "谢谢。你按的按钮会以匿名方式计数，用来决定优先重新确认哪些内容。", "w_q": "哪里有误？（只匿名计算你按的按钮，不会传送文字。）", "w_old": "信息过时", "w_fact": "事实错误", "w_link": "链接失效", "w_other": "其他", "sv_h1": "已保存", "sv_lead": "你在本站保存的页面。", "sv_local": "不需要账号。保存的项目与笔记只留在这台设备的浏览器里，不会传到任何地方。要移到其他设备，请用「导出为文件」。", "sv_empty": "还没有保存任何东西。在任何页面按「☆ 保存」，就会出现在这里。", "sv_note_ph": "笔记（只留在这台设备；请勿写姓名或联络方式）", "sv_del": "移除", "sv_exp": "导出为文件", "sv_imp": "从文件导入", "sv_copy": "复制为文本", "sv_copied": "已复制", "sv_print": "打印", "sv_clear": "全部删除", "sv_clear_q": "要删除所有保存的项目与笔记吗？", "sv_imp_ok": "已导入 {n} 项", "sv_imp_bad": "无法读取这个文件（请选择从本站导出的文件）。", "sv_calc": "结果", "sv_page": "页面", "sv_open": "开启", "sv_privacy_h": "会计算什么、不会计算什么", "sv_privacy": "为了改善网站，我们以匿名方式计算哪些页面与功能被使用（保存、有帮助／内容有误、搜索词与找到的结果数）。同一个搜索词被搜索三次以上才会被查看，看起来像电子邮件、网址或电话号码的词绝不会传送。不会传送姓名、电子邮件、位置，也不会传送你输入的金额与文字。如果浏览器开启了「不追踪」或 Global Privacy Control，则什么都不传送。", "w_more": "写下详细情况告诉我们（联系我们）"}};
const SK_C = {"site": "antique", "saved": {"ja": "ja/saved.html", "en": "en/saved.html", "zh-Hant": "zh-hant/saved.html", "zh-Hans": "zh-hans/saved.html"}, "calc": {"ja/listing.html": ".outs", "en/words/index.html": "#sum", "ja/words/index.html": "#sum"}, "contact": {"ja": "ja/contact.html", "en": "en/contact.html", "zh-Hant": "zh-hant/contact.html", "zh-Hans": "zh-hans/contact.html"}};
// 共通の部品（どのサイトでも同じ）：サイト内検索・保存（登録なし・この端末だけ）・役に立った／情報が違う。docs/PRINCIPLES.md 6・7
// scripts/sitekit.py が各サイトの直下に sitekit.js として写す（先頭に文言 SK_T と設定 SK_C を足す）。手で直すのはこのファイル。
// 文言は data/design/sitekit.i18n.json（言語を足すときはそこに1組足す）。
// 送るのは、決まった種類の印と、ページの id・件数の区分だけ（GoatCounter・匿名。signal.js の signal()）。
// 検索の言葉だけは送る（Enter・結果を選んだとき・入力が止まって3秒。旅のサイトの検索と同じ形・同じ除外。使うのは3回以上の言葉だけ）。
// 「トラッキング拒否（Do Not Track / GPC）」の設定がある端末からは、何も送らない。保存とメモは localStorage にだけ置く。
(() => {
  "use strict";
  const SCRIPT = document.currentScript;
  const ROOT = SCRIPT ? new URL(".", SCRIPT.src).href : new URL("./", location.href).href;
  const LANG = (document.documentElement.lang || "ja").split("-")[0];
  const T = SK_T[document.documentElement.lang] || SK_T[LANG] || SK_T.ja || SK_T[Object.keys(SK_T)[0]];   // zh-Hant・zh-Hans は字体ごとの組
  const C = SK_C;
  const SITE = C.site;
  const KEY = "sk_saved_v1_" + SITE, KF = "sk_fb_v1_" + SITE, MAXI = 300;
  const f = (s, o) => String(s).replace(/\{(\w+)\}/g, (m, k) => (k in o ? o[k] : m));
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const clean = (s, n) => String(s ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, n);
  const keyOf = s => String(s || "").toLowerCase().replace(/[^a-z0-9_-]/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "").slice(0, 60);
  const rel = location.href.startsWith(ROOT) ? decodeURIComponent(location.href.slice(ROOT.length).split(/[?#]/)[0]) || "index.html" : "";
  const okRel = u => typeof u === "string" && /^[a-z0-9_\-/.]+\.html(#[^\s"'<>\\]{0,2000})?$/.test(u) && !u.includes("..");
  const dnt = () => navigator.doNotTrack === "1" || window.doNotTrack === "1" || navigator.msDoNotTrack === "1" || navigator.globalPrivacyControl === true;
  const track = (kind, key) => { if (!dnt() && typeof signal === "function") signal(kind, key); };
  // 「情報が違う」のあと：文章で詳しく知らせたい人のための、お問い合わせのページ（種類「情報の誤りの報告」と、このページを入れた状態）
  const moreLink = () => {
    const c = (C.contact || {})[document.documentElement.lang] || (C.contact || {})[LANG] || (C.contact || {}).en || Object.values(C.contact || {})[0];
    if (!c || !T.w_more) return "";
    const u = ROOT + c + "?type=error&from=" + encodeURIComponent(location.origin + location.pathname);
    return `<p class="sk-fb-more"><a href="${esc(u)}">${esc(T.w_more)} →</a></p>`;
  };
  // 検索の言葉の送り方は旅のサイトの検索（data/design/hotel-total-search.js）と同じ決まり：/<サイト>/req/s0|s1|s4/<言葉>（件数の区分 0・1〜3・4以上）。
  // 40字まで。メール・URL・6桁以上の数字・電話番号の形の言葉は送らない（Pi でも trip_signals.clean_term で外す）
  const unsafe = q => /@|https?:|www\.|\.(com|net|org|jp|io)\b|\d{6,}|\d{2,4}[-\s()]\d{2,4}[-\s]\d{3,4}|\+\d{6,}/.test(q.replace(/(\d)[\s-](?=\d)/g, "$1-"));
  function logQuery(q, total) {
    const t = String(q || "").normalize("NFKC").replace(/[\u0000-\u001f]/g, " ").replace(/\s+/g, " ").trim().toLowerCase().slice(0, 40);
    if (!t || (t.length < 2 && /^[\x00-\x7f]*$/.test(t)) || unsafe(t) || dnt() || !(window.goatcounter && window.goatcounter.count)) return;
    window.goatcounter.count({ path: `/${SITE}/req/s${total === 0 ? "0" : total <= 3 ? "1" : "4"}/` + encodeURIComponent(t), event: true });
  }
  const pageKey = keyOf(rel.replace(/\.html$/, "").replace(/\//g, "-")) || "index";
  const savedHref = ROOT + (C.saved[LANG] || C.saved.ja || "saved.html");

  // ---------- 表記ゆれをそろえる（scripts/sitekit.py の norm と同じ決まり） ----------
  const LAT = { "ā": "a", "â": "a", "á": "a", "à": "a", "ī": "i", "î": "i", "í": "i", "ū": "u", "û": "u", "ú": "u", "ü": "u", "ē": "e", "ê": "e", "é": "e", "è": "e", "ō": "o", "ô": "o", "ó": "o", "ö": "o" };
  function norm(s) {
    s = String(s || "").normalize("NFKC").toLowerCase();
    s = s.replace(/[\u30a1-\u30f6]/g, c => String.fromCharCode(c.charCodeAt(0) - 0x60));
    s = s.replace(/[āâáàīîíūûúüēêéèōôóö]/g, c => LAT[c]);
    s = s.replace(/[\s・·\-_'’.,/()（）「」『』【】!?！？:：;；"“”]/g, "");
    return s.replace(/ou|oo|oh(?![aiueo])/g, "o").replace(/uu/g, "u");
  }

  // かなをローマ字に（「そばちょこ」で sobachoko の言葉も探せるように。ヘボン式のおおよそ）
  const KR = { "きゃ": "kya", "きゅ": "kyu", "きょ": "kyo", "しゃ": "sha", "しゅ": "shu", "しょ": "sho", "ちゃ": "cha", "ちゅ": "chu", "ちょ": "cho", "にゃ": "nya", "にゅ": "nyu", "にょ": "nyo",
    "ひゃ": "hya", "ひゅ": "hyu", "ひょ": "hyo", "みゃ": "mya", "みゅ": "myu", "みょ": "myo", "りゃ": "rya", "りゅ": "ryu", "りょ": "ryo", "ぎゃ": "gya", "ぎゅ": "gyu", "ぎょ": "gyo",
    "じゃ": "ja", "じゅ": "ju", "じょ": "jo", "びゃ": "bya", "びゅ": "byu", "びょ": "byo", "ぴゃ": "pya", "ぴゅ": "pyu", "ぴょ": "pyo" };
  const K1 = "あ:a い:i う:u え:e お:o か:ka き:ki く:ku け:ke こ:ko さ:sa し:shi す:su せ:se そ:so た:ta ち:chi つ:tsu て:te と:to な:na に:ni ぬ:nu ね:ne の:no は:ha ひ:hi ふ:fu へ:he ほ:ho ま:ma み:mi む:mu め:me も:mo や:ya ゆ:yu よ:yo ら:ra り:ri る:ru れ:re ろ:ro わ:wa を:o ん:n が:ga ぎ:gi ぐ:gu げ:ge ご:go ざ:za じ:ji ず:zu ぜ:ze ぞ:zo だ:da ぢ:ji づ:zu で:de ど:do ば:ba び:bi ぶ:bu べ:be ぼ:bo ぱ:pa ぴ:pi ぷ:pu ぺ:pe ぽ:po ぁ:a ぃ:i ぅ:u ぇ:e ぉ:o ゃ:ya ゅ:yu ょ:yo ゔ:vu"
    .split(" ").reduce((o, x) => { const [k, v] = x.split(":"); o[k] = v; return o; }, {});
  function romaji(s) {
    if (!/^[\u3041-\u309fー]+$/.test(s)) return "";
    let out = "";
    for (let i = 0; i < s.length; i++) {
      const two = s.slice(i, i + 2);
      if (KR[two]) { out += KR[two]; i++; continue; }
      const c = s[i];
      if (c === "っ") { const nx = KR[s.slice(i + 1, i + 3)] || K1[s[i + 1]] || ""; out += nx ? (nx[0] === "c" ? "t" : nx[0]) : ""; continue; }
      if (c === "ー") continue;
      out += K1[c] || "";
    }
    return out.replace(/ou|oo|oh(?![aiueo])/g, "o").replace(/uu/g, "u");
  }

  // ---------- 保存（この端末だけ） ----------
  function load() {
    let v = null; try { v = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
    const st = { v: 1, items: {} };
    for (const it of Object.values((v && v.items) || {})) { const x = normItem(it); if (x) st.items[x.k] = x; }
    return st;
  }
  function normItem(it) {
    if (!it || typeof it !== "object") return null;
    const k = clean(it.k, 80).replace(/[^A-Za-z0-9_:\-]/g, ""); if (!k) return null;
    return { k, n: clean(it.n, 100) || k, u: okRel(it.u) ? String(it.u).slice(0, 2200) : "", t: it.t === "calc" ? "calc" : "page",
      r: clean(it.r, 600), m: clean(it.m, 500), at: Number.isFinite(+it.at) ? +it.at : Date.now() };
  }
  function store(st) {
    const xs = Object.values(st.items).sort((a, b) => b.at - a.at).slice(0, MAXI);
    st.items = Object.fromEntries(xs.map(x => [x.k, x]));
    try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {}
    document.dispatchEvent(new CustomEvent("sksaved"));
  }
  let st = load();
  let toastT = null;
  function toast(msg, link) {
    let el = document.getElementById("sk-toast");
    if (!el) { el = document.createElement("div"); el.id = "sk-toast"; el.className = "sk-toast"; el.setAttribute("role", "status"); document.body.appendChild(el); }
    el.innerHTML = esc(msg) + (link ? ` <a href="${esc(savedHref)}">${esc(T.toast_open)} →</a>` : "");
    el.classList.add("on"); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove("on"), 3200);
  }
  const STAR = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M12 3.6l2.5 5.2 5.7.8-4.1 4 1 5.6-5.1-2.7-5.1 2.7 1-5.6-4.1-4 5.7-.8z" fill="var(--skf,none)" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>';
  function paintSave(b) {
    const on = !!st.items[b.dataset.k];
    b.classList.toggle("on", on); b.setAttribute("aria-pressed", String(on));
    b.querySelector("span").textContent = on ? T.saved : T.save;
  }
  document.querySelectorAll("[data-sk-save]").forEach(box => {
    const k = clean(box.dataset.skSave, 80).replace(/[^A-Za-z0-9_:\-]/g, ""); if (!k) return;
    const n = clean(box.dataset.skName || (document.querySelector("main h1") || {}).textContent, 100);
    const u = clean(box.dataset.skUrl || rel + (box.id ? "#" + box.id : ""), 200);
    const b = document.createElement("button");
    b.type = "button"; b.className = "sk-sv"; b.dataset.k = k; b.setAttribute("aria-label", f(T.save_l, { n }));
    b.innerHTML = STAR + "<span></span>";
    b.addEventListener("click", () => {
      st = load();
      if (st.items[k]) { delete st.items[k]; store(st); track("unsave", keyOf(k)); toast(T.removed); }
      else { st.items[k] = normItem({ k, n, u, t: "page", at: Date.now() }); store(st); track("save", keyOf(k)); toast(T.toast, true); }
      document.querySelectorAll(".sk-sv").forEach(paintSave);
    });
    (box.querySelector(".sk-act-in") || box).appendChild(b); paintSave(b);
  });
  document.addEventListener("sksaved", () => { st = load(); document.querySelectorAll(".sk-sv").forEach(paintSave); });

  // ---------- 計算・下書きの結果をメモに保存（入力の値はアドレスの # の後ろに入れて戻せるようにする。# の後ろはどこにも送られない） ----------
  const fields = () => [...document.querySelectorAll("main input[id], main select[id], main textarea[id]")].filter(x => x.type !== "file" && x.type !== "button" && !x.closest(".sk-search"));
  function restore() {
    const m = location.hash.match(/^#skf=(.+)$/); if (!m) return;
    let o = null; try { o = JSON.parse(decodeURIComponent(m[1])); } catch (e) { return; }
    if (!o || typeof o !== "object") return;
    for (const el of fields()) {
      if (!(el.id in o)) continue;
      if (el.type === "checkbox" || el.type === "radio") el.checked = !!o[el.id]; else el.value = String(o[el.id]).slice(0, 2000);
      el.dispatchEvent(new Event("input", { bubbles: true })); el.dispatchEvent(new Event("change", { bubbles: true }));
    }
  }
  const calcSel = (C.calc || {})[rel];
  if (calcSel) {
    restore();
    const res = document.querySelector(calcSel);
    if (res) {
      const b = document.createElement("button");
      b.type = "button"; b.className = "sk-calc"; b.innerHTML = STAR + `<span>${esc(T.save_calc)}</span>`;
      b.addEventListener("click", () => {
        const o = {};
        for (const el of fields()) o[el.id] = el.type === "checkbox" || el.type === "radio" ? el.checked : el.value;
        const r = clean(res.value || res.innerText || res.textContent, 600);
        const h1 = clean((document.querySelector("main h1") || {}).textContent, 60);
        const d = new Date(), enc = encodeURIComponent(JSON.stringify(o));
        const k = "c:" + keyOf(rel.replace(/\.html$/, "")) + "-" + d.getTime().toString(36);
        st = load();
        st.items[k] = normItem({ k, n: h1 + " " + d.toLocaleString(LANG, { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" }), u: rel + (enc.length <= 1800 ? "#skf=" + enc : ""), t: "calc", r, at: d.getTime() });
        store(st); track("save", "calc-" + pageKey); toast(T.save_calc_done, true);
      });
      res.after(b);
    }
  }

  // ---------- 役に立った／情報が違う（押したボタンの種類とページの id だけを数える） ----------
  let fb = {}; try { fb = JSON.parse(localStorage.getItem(KF) || "{}") || {}; } catch (e) {}
  const fbDone = k => { fb[k] = 1; try { localStorage.setItem(KF, JSON.stringify(fb)); } catch (e) {} };
  document.querySelectorAll("[data-sk-fb]").forEach(box => {
    const k = keyOf(box.dataset.skFb) || pageKey;
    if (fb[k]) { box.innerHTML = `<p class="sk-fb-t">${esc(T.thanks)}</p>`; return; }
    box.innerHTML = `<p class="sk-fb-q">${esc(T.fb_q)}</p><div class="sk-fb-b"><button type="button" data-v="helpful">${esc(T.helpful)}</button><button type="button" data-v="wrong">${esc(T.wrong)}</button></div>`
      + `<div class="sk-fb-w" hidden><p>${esc(T.w_q)}</p><div class="sk-fb-b">` + ["old", "fact", "link", "other"].map(w => `<button type="button" data-w="${w}">${esc(T["w_" + w])}</button>`).join("") + "</div></div>";
    box.addEventListener("click", e => {
      const b = e.target.closest("button"); if (!b) return;
      if (b.dataset.v === "helpful") { track("helpful", k); fbDone(k); box.innerHTML = `<p class="sk-fb-t">${esc(T.thanks)}</p>`; }
      else if (b.dataset.v === "wrong") { box.querySelector(".sk-fb-w").hidden = false; b.disabled = true; }
      else if (b.dataset.w) { track("wrong", k); track("wrong-" + b.dataset.w, k); fbDone(k); box.innerHTML = `<p class="sk-fb-t">${esc(T.thanks)}</p>` + moreLink(); }
    });
  });

  // ---------- サイト内検索 ----------
  let IDX = null, loading = null;
  function index() {
    if (IDX) return Promise.resolve(IDX);
    if (loading) return loading;
    loading = new Promise(res => {
      if (window.SK_IDX) { IDX = window.SK_IDX; res(IDX); return; }
      const s = document.createElement("script"); s.src = ROOT + "sk-index.js";
      s.onload = () => { IDX = window.SK_IDX || []; res(IDX); }; s.onerror = () => { IDX = []; res(IDX); };
      document.head.appendChild(s);
    });
    return loading;
  }
  // 1件：[u, 題名, 区分, そろえた言葉（説明・見出し・データの読みや呼び名）, 言語, 本文の言葉]
  function find(q) {
    const toks = String(q).split(/[\s\u3000]+/).map(norm).filter(Boolean).map(t => [t, romaji(t)].filter(Boolean));
    if (!toks.length) return [];
    const out = [];
    for (const it of IDX) {
      const nt = norm(it[1]), kw = it[3] || "", body = it[5] || "";
      let s = 0, ok = true;
      for (const vs of toks) {
        let best = 0;
        for (const t of vs) best = Math.max(best, nt.startsWith(t) ? 6 : nt.includes(t) ? 4 : kw.includes(t) ? 3 : body.includes(t) ? 1 : 0);
        if (!best) { ok = false; break; }
        s += best;
      }
      if (!ok) continue;
      if (it[4] && it[4] !== LANG) s -= 5;   // ほかの言語のページは、同じ言語のページのあとに
      out.push([s - nt.length / 200, it]);
    }
    return out.sort((a, b) => b[0] - a[0]).map(x => x[1]);
  }
  document.querySelectorAll("form.sk-search").forEach(form => {
    const inp = form.querySelector("input"), box = form.querySelector(".sk-res");
    let hits = [], cur = -1, idle = null;
    const sent = new Set();
    function report(final) {
      const q = clean(inp.value, 40); if (!q) return;
      const k = norm(q); if (sent.has(k)) return; sent.add(k);
      logQuery(q, hits.length);
    }
    function draw() {
      const q = inp.value.trim();
      if (!q) { box.hidden = true; box.innerHTML = ""; inp.setAttribute("aria-expanded", "false"); return; }
      hits = find(q).slice(0, 8);
      cur = -1;
      box.innerHTML = hits.length
        ? hits.map((h, i) => `<a role="option" id="skr-${i}" href="${esc(ROOT + h[0])}"${h[4] && h[4] !== LANG ? ` lang="${esc(h[4])}"` : ""}><b>${esc(h[1])}</b>${h[2] ? `<small>${esc(h[2])}</small>` : ""}</a>`).join("")
        : `<p class="sk-none">${esc(f(T.q_none, { q }))}<small>${esc(T.q_none_note)}</small></p>`;
      box.hidden = false; inp.setAttribute("aria-expanded", "true");
      clearTimeout(idle); idle = setTimeout(() => report("idle"), 3000);
    }
    const go = () => index().then(draw);
    inp.addEventListener("focus", () => { index(); }, { once: true });
    inp.addEventListener("input", go);
    inp.addEventListener("keydown", e => {
      const as = box.querySelectorAll("a");
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        if (!as.length) return; e.preventDefault();
        cur = (cur + (e.key === "ArrowDown" ? 1 : -1) + as.length) % as.length;
        as.forEach((a, i) => a.classList.toggle("cur", i === cur)); inp.setAttribute("aria-activedescendant", "skr-" + cur);
      } else if (e.key === "Escape") { box.hidden = true; }
    });
    form.addEventListener("submit", e => {
      e.preventDefault();
      index().then(() => {
        draw(); clearTimeout(idle); report("enter");
        // 1件目へ勝手に移らない：矢印で選んだとき・候補が1件だけのときだけ移る。それ以外は候補を見せて選んでもらう（外れたときに何が起きたか分かるように）
        const as = box.querySelectorAll("a"), a = cur >= 0 ? as[cur] : (as.length === 1 ? as[0] : null);
        if (a) { track("search_pick", "page"); location.href = a.href; }
        else if (as.length) { as[0].focus({ preventScroll: true }); box.scrollIntoView({ block: "nearest" }); }
      });
    });
    box.addEventListener("click", e => { if (e.target.closest("a")) { clearTimeout(idle); report("pick"); track("search_pick", "page"); } });
    document.addEventListener("click", e => { if (!form.contains(e.target)) box.hidden = true; });
    const pre = new URLSearchParams(location.search).get("sk");
    if (pre && form === document.querySelector("form.sk-search")) { inp.value = pre.slice(0, 60); go(); }
  });

  // ---------- 保存した一覧のページ ----------
  const R = document.getElementById("sk-saved");
  if (!R) return;
  const list = R.querySelector(".sk-list");
  function render() {
    st = load();
    const xs = Object.values(st.items).sort((a, b) => b.at - a.at);
    R.classList.toggle("is-empty", !xs.length);
    if (!xs.length) { list.innerHTML = `<li class="sk-empty">${esc(T.sv_empty)}</li>`; return; }
    list.innerHTML = xs.map(x => `<li data-k="${esc(x.k)}"><div class="sk-top"><span class="sk-kind">${esc(x.t === "calc" ? T.sv_calc : T.sv_page)}</span>`
      + `<a href="${esc(x.u ? ROOT + x.u : "#")}">${esc(x.n)}</a><button type="button" class="sk-del" data-act="del" aria-label="${esc(T.sv_del)}">×</button></div>`
      + (x.r ? `<p class="sk-r">${esc(x.r)}</p>` : "")
      + `<textarea data-act="note" rows="${x.m ? 2 : 1}" maxlength="500" placeholder="${esc(T.sv_note_ph)}" aria-label="${esc(T.sv_note_ph)}">${esc(x.m)}</textarea><p class="sk-pnote">${esc(x.m)}</p></li>`).join("");
  }
  list.addEventListener("click", e => {
    const b = e.target.closest("[data-act=del]"); if (!b) return;
    const k = b.closest("li").dataset.k; st = load(); delete st.items[k]; store(st); render();
  });
  list.addEventListener("input", e => {
    const t = e.target.closest("[data-act=note]"); if (!t) return;
    const k = t.closest("li").dataset.k; st = load(); if (st.items[k]) { st.items[k].m = clean(t.value, 500); store(st); }
    t.nextElementSibling.textContent = t.value;
  });
  const btn = (id, fn) => { const b = R.querySelector("#" + id); if (b) b.addEventListener("click", fn); };
  btn("sk-exp", () => {
    const blob = new Blob([JSON.stringify({ site: SITE, v: 1, items: Object.values(load().items) }, null, 1)], { type: "application/json" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = SITE + "-saved.json"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });
  btn("sk-imp", () => R.querySelector("#sk-file").click());
  const fileIn = R.querySelector("#sk-file");
  if (fileIn) fileIn.addEventListener("change", () => {
    const fl = fileIn.files && fileIn.files[0]; if (!fl) return;
    fl.text().then(s => {
      let o = null; try { o = JSON.parse(s); } catch (e) {}
      if (!o || o.site !== SITE || !Array.isArray(o.items)) { toast(T.sv_imp_bad); return; }
      st = load(); let n = 0;
      for (const it of o.items) { const x = normItem(it); if (x && !st.items[x.k]) { st.items[x.k] = x; n++; } }
      store(st); render(); toast(f(T.sv_imp_ok, { n }));
    });
    fileIn.value = "";
  });
  btn("sk-copy", e => {
    const xs = Object.values(load().items).sort((a, b) => b.at - a.at);
    const txt = xs.map(x => "・" + x.n + (x.u ? "\n  " + ROOT + x.u.split("#skf=")[0] : "") + (x.r ? "\n  " + x.r : "") + (x.m ? "\n  " + x.m : "")).join("\n");
    const b = e.currentTarget, o = b.textContent;
    (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(() => { b.textContent = T.sv_copied; setTimeout(() => { b.textContent = o; }, 1500); }, () => {});
  });
  btn("sk-print", () => window.print());
  btn("sk-clear", () => { if (confirm(T.sv_clear_q)) { store({ v: 1, items: {} }); render(); } });
  render();
})();
