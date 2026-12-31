// scripts/contact_form.py が作る（手で直さない。元は data/design/contact.js と contact.i18n.json）
const CF_T = {"ja": {"title": "お問い合わせ｜{site}", "desc": "{site}への、情報の誤りの報告・掲載や削除の依頼・提携や取材のお問い合わせ。このページの入力欄から送れます。メール（contact@reed-field.com）でも受け付けています。", "h1": "お問い合わせ", "lead": "情報の誤りの報告、掲載・削除の依頼、提携・取材のお問い合わせを受け付けています。名前や登録は要りません。", "f_type": "種類", "t_error": "情報の誤りの報告", "t_listing": "掲載・削除の依頼", "t_partner": "提携・取材", "t_other": "その他", "f_site": "サイト", "s_hotel-total": "Jimoto Japan（日本の旅）", "s_antique": "TOMOBAKO 共箱（骨董・古美術・フリマの道具）", "s_reed-field": "Reed Field（運営者・サイト全体）", "f_msg": "内容", "msg_hint": "どのページの、どこが、どう違うかなど、できるだけ具体的に書いてください。出典があれば添えてください（{max}字まで）。", "f_email": "返信先メールアドレス", "email_hint": "返信が必要な場合だけ入れてください。空のままでも送れます。", "f_page": "送信元のページ", "page_hint": "このサイトの前のページから来たときに自動で入ります。そのまま送られます。要らなければ消してください。", "clear": "消す", "req": "必須", "opt": "任意", "count": "{n} / {max}字", "submit": "送信", "submit_mail": "メールのアプリで送る", "sending": "送信しています…", "sent_h": "送信しました", "sent_p": "お問い合わせありがとうございます。送った内容は次のとおりです。返信先を入れた場合は、内容を確かめたうえでメールで返信します（日数がかかることがあります）。", "mailed_h": "メールのアプリを開きました", "mailed_p": "内容を入れたメールの画面が開いていれば、そこで「送信」を押すと届きます。開かないときは、下のメールアドレスにコピーして送ってください。", "again": "別のお問い合わせを書く", "fail_h": "送信できませんでした", "fail_p": "通信が切れているか、ブラウザの設定などで送信が止められたようです。入力した内容は残っています。メールのアプリで送るか、もう一度お試しください。", "retry": "もう一度送信", "err_title": "入力を確かめてください", "err_type": "種類を選んでください。", "err_msg": "内容を入れてください。", "err_long": "{max}字以内にしてください（いま {n} 字）。", "err_email": "メールアドレスの形を確かめてください（例：name@example.com）。返信が要らなければ空のままで大丈夫です。", "err_page": "送信元のページは {max} 字以内にしてください。", "privacy_h": "送る内容と扱い", "pv_what": "送るのは、上の欄に入れたもの（種類・サイト・内容・返信先メールアドレス・送信元のページ）だけです。名前・住所・電話番号は要りません。", "pv_google": "「送信」を押すと、内容は Google フォーム（Google LLC のサービス）を通して、運営者 Reed Field だけが読める場所に届きます。Google のプライバシーポリシーも適用されます。", "pv_mail": "今は、メールで受け付けています。「メールのアプリで送る」を押すと、入れた内容が入ったメールの画面が開きます。実際に送るかどうかは、メールの画面で決められます。", "pv_use": "返信と、やり取りの記録のためだけに使い、受け取ってから {months} か月たったものは消します。法令にもとづく場合を除き、第三者には渡しません。", "pv_count": "このページで数えるのは「送った」「メールのアプリを開いた」の回数と種類だけです（匿名）。書いた内容は数えません。", "pv_more": "くわしくはプライバシーポリシー", "mail_h": "メールでのお問い合わせ", "mail_line": "宛先：", "mail_note": "入力欄が使えないとき、写真などのファイルを添えたいときは、メールでどうぞ。", "copy": "コピー", "copied": "コピーしました", "copy_fail": "コピーできませんでした。長押しして選んでください", "reply_lang": "", "noscript": "この入力欄は JavaScript を使います。JavaScript が使えないときは、メールでお送りください。", "hp": "この欄は空のままにしてください", "mail_subject": "【{site}】{type}", "mail_intro": "（このメールは {site} のお問い合わせのページから作りました）", "summary_none": "（なし）", "pv_page_h": "お問い合わせのページ", "back": "入力に戻る"}, "en": {"title": "Contact | {site}", "desc": "Report a mistake, request a listing or removal, or ask about partnerships and press. Send it from this page or by email.", "h1": "Contact us", "lead": "Report a mistake, ask us to list or remove something, or get in touch about partnerships and press. No name or sign-up needed.", "f_type": "What is it about?", "t_error": "Report a mistake", "t_listing": "Ask to list or remove something", "t_partner": "Partnership or press", "t_other": "Something else", "f_site": "Site", "s_hotel-total": "Jimoto Japan (travel in Japan)", "s_antique": "TOMOBAKO (Japanese antiques, marketplace tools)", "s_reed-field": "Reed Field (operator, all sites)", "f_msg": "Message", "msg_hint": "Please be as specific as you can: which page, what is wrong and what it should say. Add a source if you have one (up to {max} characters).", "f_email": "Email for our reply", "email_hint": "Only if you would like a reply. You can leave it empty.", "f_page": "Page you came from", "page_hint": "Filled in automatically when you came from a page on this site, and sent as shown. Delete it if you prefer.", "clear": "Clear", "req": "Required", "opt": "Optional", "count": "{n} / {max} characters", "submit": "Send", "submit_mail": "Send with my email app", "sending": "Sending…", "sent_h": "Sent", "sent_p": "Thank you for getting in touch. This is what you sent. If you left an email address, we will reply after checking (it may take a few days).", "mailed_h": "Your email app should now be open", "mailed_p": "If an email with your message has opened, press Send there. If nothing opened, copy the address below and email us directly.", "again": "Write another message", "fail_h": "Couldn't send", "fail_p": "You may be offline, or your browser or an extension blocked sending. Your message is still here. Send it with your email app or try again.", "retry": "Try again", "err_title": "Please check the following", "err_type": "Please choose what it is about.", "err_msg": "Please write a message.", "err_long": "Please keep it to {max} characters (now {n}).", "err_email": "Please check the email address (for example name@example.com). Leave it empty if you don't need a reply.", "err_page": "Please keep the page address to {max} characters.", "privacy_h": "What is sent and how it is handled", "pv_what": "Only what you enter above is sent (topic, site, message, reply email and the page you came from). We don't need your name, address or phone number.", "pv_google": "When you press Send, your message goes through Google Forms (a Google LLC service) to a place only the operator, Reed Field, can read. Google's privacy policy also applies.", "pv_mail": "For now we take messages by email. “Send with my email app” opens an email with what you entered; you decide in your email app whether to send it.", "pv_use": "We use it only to reply and keep a record of the exchange, and delete it {months} months after we receive it. We don't pass it to anyone else unless the law requires it.", "pv_count": "This page counts, anonymously, only how often messages are sent or the email app is opened, and the topic. Nothing you write is counted.", "pv_more": "Privacy policy", "mail_h": "Contact us by email", "mail_line": "Address: ", "mail_note": "If the form doesn't work for you, or you want to attach a photo or file, please email us.", "copy": "Copy", "copied": "Copied", "copy_fail": "Couldn't copy. Press and hold to select it", "reply_lang": "We reply in English or Japanese.", "noscript": "This form needs JavaScript. If it is turned off, please email us instead.", "hp": "Leave this field empty", "mail_subject": "[{site}] {type}", "mail_intro": "(Written on the {site} contact page)", "summary_none": "(none)", "pv_page_h": "Contact page", "back": "Back to the form"}, "zh-Hant": {"title": "聯絡我們 | {site}", "desc": "向 {site} 回報資訊錯誤、提出刊登或刪除的要求、洽詢合作與採訪。可在本頁送出，也可寄信到 contact@reed-field.com。", "h1": "聯絡我們", "lead": "受理資訊錯誤的回報、刊登與刪除的要求、合作與採訪的洽詢。不需要姓名或註冊。", "f_type": "類別", "t_error": "回報資訊錯誤", "t_listing": "刊登・刪除的要求", "t_partner": "合作・採訪", "t_other": "其他", "f_site": "網站", "s_hotel-total": "Jimoto Japan（日本旅遊）", "s_antique": "TOMOBAKO（日本古董・二手交易工具）", "s_reed-field": "Reed Field（營運者・全部網站）", "f_msg": "內容", "msg_hint": "請盡量具體寫出是哪一頁、哪裡、怎麼不對。如有出處請一併附上（最多 {max} 字）。", "f_email": "回覆用的電子郵件", "email_hint": "需要回覆時才填寫。留空也可以送出。", "f_page": "來源頁面", "page_hint": "從本站其他頁面過來時會自動填入，並照樣送出。不需要的話請刪除。", "clear": "刪除", "req": "必填", "opt": "選填", "count": "{n} / {max} 字", "submit": "送出", "submit_mail": "用郵件 App 寄出", "sending": "送出中…", "sent_h": "已送出", "sent_p": "感謝您的聯絡。送出的內容如下。如有填寫回覆用的電子郵件，我們確認內容後會以郵件回覆（可能需要幾天）。", "mailed_h": "已開啟郵件 App", "mailed_p": "如果已開啟填好內容的郵件畫面，請在那裡按「傳送」。如果沒有開啟，請複製下方的地址直接寄信。", "again": "寫另一則訊息", "fail_h": "無法送出", "fail_p": "可能是網路中斷，或瀏覽器設定等擋下了傳送。您輸入的內容仍保留著。請用郵件 App 寄出，或再試一次。", "retry": "再試一次", "err_title": "請確認輸入內容", "err_type": "請選擇類別。", "err_msg": "請填寫內容。", "err_long": "請在 {max} 字以內（目前 {n} 字）。", "err_email": "請確認電子郵件的格式（例：name@example.com）。不需要回覆的話留空即可。", "err_page": "來源頁面請在 {max} 字以內。", "privacy_h": "送出的內容與處理方式", "pv_what": "只會送出上面欄位填寫的內容（類別・網站・內容・回覆用的電子郵件・來源頁面）。不需要姓名、地址或電話。", "pv_google": "按下「送出」後，內容會經由 Google 表單（Google LLC 的服務）送到只有營運者 Reed Field 能讀取的地方。也適用 Google 的隱私權政策。", "pv_mail": "目前以電子郵件受理。按「用郵件 App 寄出」會開啟填好內容的郵件畫面，是否寄出由您在郵件畫面決定。", "pv_use": "只用於回覆與保留往來紀錄，收到後滿 {months} 個月即刪除。除依法令要求外，不會提供給第三方。", "pv_count": "本頁只以匿名方式計算「送出」「開啟郵件 App」的次數與類別，不計算您寫的內容。", "pv_more": "隱私權政策（英文）", "mail_h": "以電子郵件聯絡", "mail_line": "地址：", "mail_note": "無法使用輸入欄，或想附上照片等檔案時，請寄電子郵件。", "copy": "複製", "copied": "已複製", "copy_fail": "無法複製，請長按選取", "reply_lang": "我們以英文或日文回覆。", "noscript": "此輸入欄需要 JavaScript。無法使用時請寄電子郵件。", "hp": "此欄請保持空白", "mail_subject": "[{site}] {type}", "mail_intro": "（此郵件由 {site} 的聯絡頁面產生）", "summary_none": "（無）", "pv_page_h": "聯絡頁面", "back": "回到輸入畫面"}, "zh-Hans": {"title": "联系我们 | {site}", "desc": "向 {site} 报告信息错误、提出刊登或删除的请求、洽谈合作与采访。可在本页提交，也可发邮件到 contact@reed-field.com。", "h1": "联系我们", "lead": "受理信息错误的报告、刊登与删除的请求、合作与采访的洽谈。无需姓名或注册。", "f_type": "类别", "t_error": "报告信息错误", "t_listing": "刊登・删除的请求", "t_partner": "合作・采访", "t_other": "其他", "f_site": "网站", "s_hotel-total": "Jimoto Japan（日本旅游）", "s_antique": "TOMOBAKO（日本古董・二手交易工具）", "s_reed-field": "Reed Field（运营者・全部网站）", "f_msg": "内容", "msg_hint": "请尽量具体写明是哪一页、哪里、怎样不对。如有出处请一并附上（最多 {max} 字）。", "f_email": "回复用的电子邮箱", "email_hint": "需要回复时才填写。留空也可以提交。", "f_page": "来源页面", "page_hint": "从本站其他页面过来时会自动填入，并照样提交。不需要的话请删除。", "clear": "删除", "req": "必填", "opt": "选填", "count": "{n} / {max} 字", "submit": "提交", "submit_mail": "用邮件 App 发送", "sending": "正在提交…", "sent_h": "已提交", "sent_p": "感谢您的联系。提交的内容如下。如填写了回复用的邮箱，我们确认内容后会通过邮件回复（可能需要几天）。", "mailed_h": "已打开邮件 App", "mailed_p": "如果已打开填好内容的邮件页面，请在那里点「发送」。如果没有打开，请复制下面的地址直接发邮件。", "again": "写另一条留言", "fail_h": "无法提交", "fail_p": "可能是网络中断，或浏览器设置等阻止了发送。您输入的内容仍然保留。请用邮件 App 发送，或再试一次。", "retry": "再试一次", "err_title": "请确认输入内容", "err_type": "请选择类别。", "err_msg": "请填写内容。", "err_long": "请在 {max} 字以内（目前 {n} 字）。", "err_email": "请确认邮箱的格式（例：name@example.com）。不需要回复的话留空即可。", "err_page": "来源页面请在 {max} 字以内。", "privacy_h": "提交的内容与处理方式", "pv_what": "只会提交上面栏目填写的内容（类别・网站・内容・回复用的邮箱・来源页面）。无需姓名、地址或电话。", "pv_google": "点「提交」后，内容会经由 Google 表单（Google LLC 的服务）送到只有运营者 Reed Field 能读取的地方。同时适用 Google 的隐私政策。在中国大陆可能无法使用 Google 表单，这时请用邮件发送。", "pv_mail": "目前通过电子邮件受理。点「用邮件 App 发送」会打开填好内容的邮件页面，是否发送由您在邮件页面决定。", "pv_use": "仅用于回复与保留往来记录，收到后满 {months} 个月即删除。除依法律要求外，不会提供给第三方。", "pv_count": "本页只以匿名方式统计「提交」「打开邮件 App」的次数与类别，不统计您写的内容。", "pv_more": "隐私政策（英文）", "mail_h": "通过电子邮件联系", "mail_line": "地址：", "mail_note": "无法使用输入栏，或想附上照片等文件时，请发电子邮件。", "copy": "复制", "copied": "已复制", "copy_fail": "无法复制，请长按选取", "reply_lang": "我们用英文或日文回复。", "noscript": "此输入栏需要 JavaScript。无法使用时请发电子邮件。", "hp": "此栏请保持空白", "mail_subject": "[{site}] {type}", "mail_intro": "（此邮件由 {site} 的联系页面生成）", "summary_none": "（无）", "pv_page_h": "联系页面", "back": "返回输入页面"}};
const CF_C = {"site": "antique", "mail": "contact@reed-field.com", "max": 2000, "maxPage": 500, "types": {"error": "情報の誤りの報告", "listing": "掲載・削除の依頼", "partner": "提携・取材", "other": "その他"}, "sites": {"hotel-total": "Jimoto Japan", "antique": "TOMOBAKO", "reed-field": "Reed Field"}, "names": {"ja": "TOMOBAKO 共箱", "en": "TOMOBAKO", "zh-Hant": "TOMOBAKO", "zh-Hans": "TOMOBAKO"}, "hosts": ["https://jimotojapan.jp/", "https://tomobako.jp/", "https://reed-field.com/", "https://tane-kobo.github.io/seed-sites/furima-tools/"], "entry": {"type": "1912361331", "site": "1579847659", "message": "289518446", "email": "931849588", "page": "1909282115"}};
// お問い合わせのページの動き（4つのサイト共通）。scripts/contact_form.py が各サイトの直下に contact.js として写す（先頭に文言 CF_T と設定 CF_C）。
// 手で直すのはこのファイル。文言は data/design/contact.i18n.json。
// - ページを開いただけでは、どこにも通信しない。送るのは「送信」を押したときだけ。
// - フォームに Google フォームの送り先（action）が書かれているときだけ、そこへ裏で送る（設定は config/contact_form.json）。
//   送れなかったとき・送り先が無いときは、同じ内容を入れたメール（CF_C.mail 宛て）をメールのアプリで開く。
// - 種類とサイトは、ページの言語に関係なく、フォームの選択肢と同じ日本語の字（CF_C.types・CF_C.sites）で送る。
// - 数えるのは contact_sent/<種類>・contact_mailto/<種類> だけ（signal.js・匿名）。書いた内容は数えない。
(() => {
  "use strict";
  const form = document.getElementById("cf");
  if (!form) return;
  const T = CF_T[document.documentElement.lang] || CF_T.ja || CF_T[Object.keys(CF_T)[0]];
  const C = CF_C;
  const $ = id => document.getElementById(id);
  const f = (s, o) => String(s).replace(/\{(\w+)\}/g, (m, k) => (k in o ? o[k] : m));
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const NAME = C.names[document.documentElement.lang] || Object.values(C.names)[0];
  const G = form.dataset.g === "1" && /^https:\/\/docs\.google\.com\/forms\/d\/e\/[A-Za-z0-9_-]+\/formResponse$/.test(form.getAttribute("action") || "") && C.entry;
  const msg = $("cf-msg"), mail = $("cf-email"), pageIn = $("cf-page"), site = $("cf-site"), send = $("cf-send");
  const radios = [...form.querySelectorAll('input[type="radio"]')];
  const track = (kind, key) => { if (typeof signal === "function") signal(kind, key); };
  const len = s => [...String(s)].length;   // 絵文字・漢字も1字として数える

  // ---------- 来たときの状態：種類（?type=）・送信元のページ（?from= か、自分たちのサイトの前のページ） ----------
  const q = new URLSearchParams(location.search);
  const want = q.get("type");
  const r0 = radios.find(r => r.dataset.k === want);
  if (r0) r0.checked = true;
  const ours = u => {
    try {
      const x = new URL(u, location.href);
      if (!/^https?:$/.test(x.protocol)) return "";
      const s = x.origin + x.pathname + x.search;
      const okHost = x.origin === location.origin || C.hosts.some(h => s.startsWith(h));
      if (!okHost || /\/contact\.html$/.test(x.pathname)) return "";
      return s.slice(0, C.maxPage);
    } catch (e) { return ""; }
  };
  pageIn.value = ours(q.get("from") || "") || ours(document.referrer || "");
  const clr = $("cf-page-clear");
  const paintClear = () => { clr.hidden = !pageIn.value; };   // 消すものがあるときだけ「消す」を出す
  clr.addEventListener("click", () => { pageIn.value = ""; paintClear(); pageIn.focus(); });
  pageIn.addEventListener("input", paintClear);
  paintClear();

  // ---------- 文字数 ----------
  const cnt = $("cf-count");
  const paintCount = () => {
    const n = len(msg.value);
    cnt.textContent = f(cnt.dataset.t, { n, max: C.max });
    cnt.classList.toggle("over", n > C.max);
  };
  msg.addEventListener("input", paintCount);
  paintCount();

  // ---------- 確かめる ----------
  const setErr = (el, box, text) => {
    const b = $(box);
    b.textContent = text || ""; b.hidden = !text;
    if (el) { if (text) el.setAttribute("aria-invalid", "true"); else el.removeAttribute("aria-invalid"); }
  };
  const EMAIL = /^[^\s@<>()[\]\\,;:"]+@[^\s@<>()[\]\\,;:"]+\.[^\s@<>()[\]\\,;:"]{2,}$/;
  function check() {
    const errs = [];
    const typ = radios.find(r => r.checked);
    setErr(null, "cf-type-err", typ ? "" : T.err_type);
    $("cf-type").classList.toggle("bad", !typ);
    if (!typ) errs.push(["cf-type", T.err_type]);
    const m = msg.value.trim(), n = len(msg.value);
    const me = !m ? T.err_msg : n > C.max ? f(T.err_long, { max: C.max, n }) : "";
    setErr(msg, "cf-msg-err", me); if (me) errs.push(["cf-msg", me]);
    const e = mail.value.trim();
    const ee = e && !EMAIL.test(e) ? T.err_email : "";
    setErr(mail, "cf-email-err", ee); if (ee) errs.push(["cf-email", ee]);
    const pe = len(pageIn.value) > C.maxPage ? f(T.err_page, { max: C.maxPage }) : "";
    setErr(pageIn, "cf-page-err", pe); if (pe) errs.push(["cf-page", pe]);
    const box = $("cf-errs");
    if (errs.length) {
      box.innerHTML = `<p><b>${esc(T.err_title)}</b></p><ul>` + errs.map(([id, t]) => `<li><a href="#${id}">${esc(t)}</a></li>`).join("") + "</ul>";
      box.hidden = false;
    } else { box.hidden = true; box.innerHTML = ""; }
    return errs;
  }
  $("cf-errs").addEventListener("click", e => {
    const a = e.target.closest("a[href^='#']"); if (!a) return;
    e.preventDefault();
    const el = $(a.getAttribute("href").slice(1));
    const t = el && (el.matches("fieldset") ? el.querySelector("input") : el);
    if (t) { t.focus(); t.scrollIntoView({ block: "center" }); }
  });
  // 一度送ろうとしたあとは、直すたびに確かめ直す（直ったものから消える）
  let tried = false;
  form.addEventListener("input", () => { if (tried) check(); });
  form.addEventListener("change", () => { if (tried) check(); });

  // ---------- 送る中身 ----------
  function values() {
    const typ = radios.find(r => r.checked);
    const so = site.options[site.selectedIndex];
    return {
      k: typ ? typ.dataset.k : "", type: typ ? C.types[typ.dataset.k] : "", typeLocal: typ ? typ.parentNode.textContent.trim() : "",
      sk: so ? so.dataset.k : "", site: so ? so.value : "", siteLocal: so ? so.textContent.trim() : "",
      message: msg.value.trim(), email: mail.value.trim(), page: pageIn.value.trim(),
    };
  }
  function mailto(v) {
    const lab = s => document.querySelector(`label[for="${s}"]`)?.childNodes[0]?.textContent.trim() || s;
    const lines = [
      f(T.mail_intro, { site: NAME }), "",
      `${T.f_type.replace(/[?？]$/, "")}: ${v.typeLocal}${v.typeLocal !== v.type ? ` (${v.type})` : ""}`,
      `${lab("cf-site")}: ${v.site}`,
      `${lab("cf-page")}: ${v.page || T.summary_none}`,
      `${lab("cf-email")}: ${v.email || T.summary_none}`, "",
      `${lab("cf-msg")}:`, v.message,
    ];
    const subj = f(T.mail_subject, { site: v.site, type: v.type + (v.typeLocal !== v.type ? ` / ${v.typeLocal}` : "") });
    return `mailto:${C.mail}?subject=${encodeURIComponent(subj)}&body=${encodeURIComponent(lines.join("\n"))}`;
  }
  function summary(v) {
    const lab = s => document.querySelector(`label[for="${s}"]`)?.childNodes[0]?.textContent.trim() || s;
    const rows = [[T.f_type, v.typeLocal], [lab("cf-site"), v.siteLocal], [lab("cf-msg"), v.message], [lab("cf-email"), v.email || T.summary_none], [lab("cf-page"), v.page || T.summary_none]];
    $("cf-sum").innerHTML = rows.map(([k, x]) => `<dt>${esc(k)}</dt><dd>${esc(x)}</dd>`).join("");
  }

  // ---------- 結果の画面 ----------
  function done(kind, v) {
    const h = $("cf-done-h"), p = $("cf-done-p"), act = $("cf-done-act");
    h.textContent = T[kind + "_h"]; p.textContent = T[kind + "_p"];
    summary(v);
    const btn = (id, label, cls) => `<button type="button" id="${id}" class="${cls || "cf-btn"}">${esc(label)}</button>`;
    act.innerHTML = kind === "sent" ? btn("cf-again", T.again, "cf-sub")
      : kind === "fail" ? `<a class="cf-btn" id="cf-fail-mail" href="${esc(mailto(v))}">${esc(T.submit_mail)}</a>` + btn("cf-retry", T.retry, "cf-sub") + btn("cf-back", T.back, "cf-sub")
      : `<a class="cf-sub" id="cf-mail-again" href="${esc(mailto(v))}">${esc(T.submit_mail)}</a>` + btn("cf-back", T.back, "cf-sub");
    $("cf-done").classList.toggle("bad", kind === "fail");
    form.hidden = kind === "sent" || kind === "mailed" || kind === "fail";
    $("cf-done").hidden = false;
    h.focus();
    $("cf-done").scrollIntoView({ block: "start" });
  }
  $("cf-done").addEventListener("click", e => {
    const b = e.target.closest("button, a"); if (!b) return;
    if (b.id === "cf-again") { form.reset(); paintCount(); pageIn.value = ""; paintClear(); tried = false; back(); }
    else if (b.id === "cf-back") back();
    else if (b.id === "cf-retry") { back(); form.requestSubmit ? form.requestSubmit() : send.click(); }
    else if (b.id === "cf-fail-mail" || b.id === "cf-mail-again") track("contact_mailto", values().k);
  });
  function back() {
    $("cf-done").hidden = true; form.hidden = false;
    send.disabled = false; send.textContent = G ? T.submit : T.submit_mail;
    const first = radios.find(r => r.checked) || radios[0];
    (msg.value ? msg : first).focus();
  }

  // ---------- 送信 ----------
  let busy = false;
  form.addEventListener("submit", async e => {
    e.preventDefault();
    if (busy) return;
    tried = true;
    const errs = check();
    if (errs.length) { $("cf-errs").focus(); return; }
    const v = values();
    if ($("cf-hp").value) { done("sent", v); return; }   // 迷惑な自動投稿（見えない欄に入力がある）は送らずに終える
    if (!G) {
      track("contact_mailto", v.k);
      location.href = mailto(v);
      done("mailed", v);
      return;
    }
    if (navigator.onLine === false) { done("fail", v); return; }
    busy = true; send.disabled = true; send.textContent = T.sending;
    const body = new URLSearchParams();
    body.set(`entry.${C.entry.type}`, v.type);
    body.set(`entry.${C.entry.site}`, v.site);
    body.set(`entry.${C.entry.message}`, v.message);
    body.set(`entry.${C.entry.email}`, v.email);
    body.set(`entry.${C.entry.page}`, v.page);
    const ctl = typeof AbortController === "function" ? new AbortController() : null;
    const tm = setTimeout(() => ctl && ctl.abort(), 15000);
    try {
      // 返事の中身は読めない（no-cors）。届かなかった（通信が切れた・止められた）ときだけ失敗になる
      await fetch(form.getAttribute("action"), { method: "POST", mode: "no-cors", credentials: "omit", referrerPolicy: "no-referrer", body, signal: ctl ? ctl.signal : undefined });
      track("contact_sent", v.k);
      done("sent", v);
    } catch (err) {
      done("fail", v);
    } finally {
      clearTimeout(tm); busy = false; send.disabled = false; send.textContent = T.submit;
    }
  });

  // ---------- メールアドレスのコピー ----------
  document.querySelectorAll(".cf-copy").forEach(b => b.addEventListener("click", async () => {
    const out = b.parentNode.querySelector(".cf-copied");
    try { await navigator.clipboard.writeText(b.dataset.cfCopy); out.textContent = T.copied; }
    catch (e) {
      const a = $("cf-addr"); const r = document.createRange(); r.selectNodeContents(a);
      const s = getSelection(); s.removeAllRanges(); s.addRange(r);
      out.textContent = T.copy_fail;
    }
    setTimeout(() => { out.textContent = ""; }, 2500);
  }));
})();
