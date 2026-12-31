// scripts/antique_catalog.py が data/design/reed-sync.js から写す（手で直さない）
/* reed-sync（サイトに依らない部品）：パスキー（顔認証・指紋）だけのアカウントに、端末で暗号にした控えを預ける。
   - 名前・メール・パスワードは聞かない。暗号の鍵はパスキーの PRF（WebAuthn の拡張）から端末の中で作り、サーバーには送らない。
   - PRF が使えない端末では、アカウントを作らず「この端末の中だけ＋控えのファイル」のまま（合い言葉のかわりの仕組みは作らない）。
   - 端末の中が先（オフラインでも使える）。つながったときに、版（ETag）を見て足し合わせてから送る。
   - サイトは attach({site, api, rp, ...}) で渡す。TOMOBAKO の目録（catalog.js）が使う。Jimoto Japan も同じ形で使える（docs/XSERVER_SYNC.md）。
   - 改善への提供（本人が選んだ品だけ・アカウントとつながない）も、設定で有効なときだけ出す。 */
(function () {
  "use strict";
  const enc = new TextEncoder(), dec = new TextDecoder();
  const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const unb64u = s => { const b = atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4)); const u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  const TX = {
    ja: {
      intro: "顔認証・指紋だけで、自分専用のアカウントを作れます。目録はこの端末で暗号にしてから預けるので、私たちにも中身は読めません。名前・メールアドレス・パスワードは要りません。",
      create: "顔認証・指紋でアカウントを作る", login: "作ったアカウントで開く（別の端末など）",
      no_prf: "この端末（ブラウザ）は、パスキーから暗号の鍵を作る仕組み（PRF）に対応していないため、アカウントに預けられません。これまでどおり、この端末の中に保存し、控えのファイルを保存してください。",
      no_pk: "この端末（ブラウザ）はパスキーに対応していません。これまでどおり、この端末の中に保存し、控えのファイルを保存してください。",
      saved: "この端末とアカウントに保存済み・最終同期 {t}", syncing: "アカウントと合わせています…", offline: "この端末に保存済み。つながったら、アカウントにも保存します。",
      err: "アカウントに保存できませんでした（{e}）。この端末には保存されています。", quota: "アカウントの容量がいっぱいです（{u} / {q}）。写真を減らしてください。",
      usage: "アカウントの使用量：{u} / {q}", logout: "この端末でログアウト", del: "アカウントを消す",
      del_q: "アカウントと、預けた目録・写真をすぐに全部消します。この端末の中の目録は残ります。消したものは戻せません。よろしいですか？", deleted: "アカウントを消しました。この端末の中の目録は残っています。",
      warn_del: "このアカウントは {d} に消えます（3年使われないアカウントは消します）。開くと延びます。",
      lost: "パスキー（顔認証・指紋の登録）をなくすと、預けた目録は私たちにも戻せません。iCloud キーチェーンや Google パスワードマネージャーに保存されたパスキーなら、スマホを買い替えても使えます。控えのファイルも時々保存してください。",
      privacy: "預かるもの・預からないもの", cancelled: "取りやめました。",
      fam_h: "家族と分ける", fam_make: "家族に渡すリンクを作る", fam_note: "リンクを開いた家族が、自分のアカウントでこの目録を見たり書き足したりできます。リンクは2日間・1回だけ使えます。鍵はリンクの # の後ろにだけあり、私たちには届きません。",
      fam_link: "このリンクを家族に送ってください（2日間・1回だけ）：", fam_join: "家族の目録に加わる", fam_joined: "家族の目録に加わりました。この端末の品も足し合わせました。", fam_bad: "このリンクは使えません（期限切れ・使用済み・別のサイト）。",
      fam_join_q: "家族の目録に加わると、この端末の目録はその目録と足し合わされます。よろしいですか？", fam_full: "家族の人数の上限です。", share: "送る",
      c_btn: "この品の情報を TOMOBAKO の改善に提供する", c_h: "改善に提供する内容（送る前に確かめてください）",
      c_note: "送るのは下で選んだものだけです。置き場所・手に入れた経緯・引き継ぐ人・メモ・アカウントは送りません。写真は撮った場所などの記録を消してから送ります。いつでも取り下げられます。写真を公開することはありません（公開するときは、写真ごとに別にお願いします）。",
      c_bg: "背景に家の中・人・住所の分かる物が写っていないか確かめてください。周りを切り取れます。", c_crop: "周りを切り取る", c_send: "この内容で送る", c_cancel: "送らない",
      c_done: "ありがとうございました。取り下げはこの端末の「提供した品」からできます。", c_err: "送れませんでした（{e}）。", c_list: "提供した品", c_withdraw: "取り下げる", c_gone: "取り下げました。",
      c_bonus: "お礼：アカウントの写真の容量 +{mb}MB を受け取る", c_bonus_ok: "写真の容量が増えました。", c_acq: "買った額も送る",
      f: { cat: "品目", sub: "細かい種類", maker: "作り手（推測）", marks: "印・箱の文字", cond: "状態", sold_price: "売れた額", sold_date: "売れた日", acq_price: "買った額" }
    },
    en: {
      intro: "Create a private account with just Face ID or a fingerprint. Your catalogue is encrypted on this device before it is stored, so we cannot read it. No name, email or password.",
      create: "Create an account with Face ID / fingerprint", login: "Open my account (another device)",
      no_prf: "This browser cannot make an encryption key from a passkey (the PRF extension), so the account is not available. Keep saving on this device and save backup files.",
      no_pk: "This browser does not support passkeys. Keep saving on this device and save backup files.",
      saved: "Saved on this device and in your account · last sync {t}", syncing: "Syncing with your account…", offline: "Saved on this device. It will be saved to your account when you are online.",
      err: "Could not save to your account ({e}). It is saved on this device.", quota: "Your account is full ({u} / {q}). Remove some photos.",
      usage: "Account storage: {u} / {q}", logout: "Sign out on this device", del: "Delete account",
      del_q: "This deletes your account and everything stored in it right away. The catalogue on this device stays. This cannot be undone. Continue?", deleted: "Account deleted. The catalogue on this device is still here.",
      warn_del: "This account will be deleted on {d} (accounts unused for 3 years are deleted). Opening it extends the date.",
      lost: "If you lose your passkey, nobody, including us, can recover the stored catalogue. Passkeys saved in iCloud Keychain or Google Password Manager move to a new phone. Save a backup file now and then too.",
      privacy: "What we store and what we don't", cancelled: "Cancelled.",
      fam_h: "Share with family", fam_make: "Make a link for a family member", fam_note: "Whoever opens the link can view and add to this catalogue with their own account. The link works once, for 2 days. The key is only after the # in the link and never reaches us.",
      fam_link: "Send this link to your family member (once, 2 days):", fam_join: "Join the family catalogue", fam_joined: "You joined the family catalogue. Items on this device were merged in.", fam_bad: "This link cannot be used (expired, used, or another site).",
      fam_join_q: "Joining merges this device's catalogue into the family catalogue. Continue?", fam_full: "The family is full for this plan.", share: "Send",
      c_btn: "Contribute this piece's details to improve TOMOBAKO", c_h: "What will be sent (check before sending)",
      c_note: "Only what you tick below is sent. Location, provenance, heirs, notes and your account are never sent. Photo location data is removed before sending. You can withdraw at any time. Photos are never published without asking you separately for each photo.",
      c_bg: "Check that the background shows no rooms, people or anything with an address. You can crop the edges.", c_crop: "Crop the edges", c_send: "Send this", c_cancel: "Don't send",
      c_done: "Thank you. You can withdraw it from \"Contributed pieces\" on this device.", c_err: "Could not send ({e}).", c_list: "Contributed pieces", c_withdraw: "Withdraw", c_gone: "Withdrawn.",
      c_bonus: "Thank-you: get +{mb} MB of photo storage", c_bonus_ok: "Photo storage increased.", c_acq: "Also send the price paid",
      f: { cat: "Type", sub: "Sub-type", maker: "Maker (guess)", marks: "Marks / box writing", cond: "Condition", sold_price: "Sold for", sold_date: "Sold on", acq_price: "Price paid" }
    },
    "zh-Hant": {
      intro: "只用臉部辨識或指紋，就能建立自己專用的帳戶。目錄在這台裝置上加密後才寄存，我們也無法讀取內容。不需要姓名、電子郵件或密碼。",
      create: "用臉部辨識・指紋建立帳戶", login: "開啟已建立的帳戶（其他裝置等）",
      no_prf: "這個瀏覽器不支援用通行密鑰產生加密金鑰（PRF），因此無法使用帳戶。請照舊保存在這台裝置上，並保存備份檔案。",
      no_pk: "這個瀏覽器不支援通行密鑰。請照舊保存在這台裝置上，並保存備份檔案。",
      saved: "已保存在這台裝置和帳戶・最後同步 {t}", syncing: "正在與帳戶同步…", offline: "已保存在這台裝置。連線後也會保存到帳戶。",
      err: "無法保存到帳戶（{e}）。已保存在這台裝置。", quota: "帳戶容量已滿（{u} / {q}）。請減少照片。",
      usage: "帳戶使用量：{u} / {q}", logout: "在這台裝置登出", del: "刪除帳戶",
      del_q: "會立即刪除帳戶和寄存的目錄・照片。這台裝置上的目錄會保留。刪除後無法復原。確定嗎？", deleted: "已刪除帳戶。這台裝置上的目錄仍在。",
      warn_del: "這個帳戶將於 {d} 刪除（3年未使用的帳戶會刪除）。開啟後會延長。",
      lost: "若遺失通行密鑰，寄存的目錄連我們也無法復原。保存在 iCloud 鑰匙圈或 Google 密碼管理工具的通行密鑰，換手機也能使用。也請不時保存備份檔案。",
      privacy: "寄存什麼・不寄存什麼", cancelled: "已取消。",
      fam_h: "與家人共用", fam_make: "建立給家人的連結", fam_note: "開啟連結的家人可用自己的帳戶查看並補充這份目錄。連結2天內可用1次。金鑰只在連結的 # 之後，不會傳到我們這裡。",
      fam_link: "請把這個連結傳給家人（2天・1次）：", fam_join: "加入家人的目錄", fam_joined: "已加入家人的目錄，並合併了這台裝置上的物品。", fam_bad: "這個連結無法使用（已過期・已使用・其他網站）。",
      fam_join_q: "加入後，這台裝置上的目錄會與家人的目錄合併。確定嗎？", fam_full: "家人人數已達上限。", share: "傳送",
      c_btn: "提供這件物品的資訊，協助改善 TOMOBAKO", c_h: "要提供的內容（傳送前請確認）",
      c_note: "只傳送下方勾選的項目。存放位置・取得經過・繼承人・備註・帳戶都不會傳送。照片會先刪除拍攝地點等紀錄。可隨時撤回。照片不會公開（若要公開，會另外逐張徵求同意）。",
      c_bg: "請確認背景沒有拍到屋內・人物或可看出地址的東西。可以裁掉周圍。", c_crop: "裁掉周圍", c_send: "以此內容傳送", c_cancel: "不傳送",
      c_done: "謝謝。可在這台裝置的「已提供的物品」撤回。", c_err: "無法傳送（{e}）。", c_list: "已提供的物品", c_withdraw: "撤回", c_gone: "已撤回。",
      c_bonus: "謝禮：領取帳戶照片容量 +{mb}MB", c_bonus_ok: "照片容量已增加。", c_acq: "也傳送購入價格",
      f: { cat: "品類", sub: "細類", maker: "作者（推測）", marks: "款識・箱上文字", cond: "狀態", sold_price: "售出金額", sold_date: "售出日期", acq_price: "購入價格" }
    }
  };
  TX["zh-Hans"] = {"intro": "只用脸部辨识或指纹，就能建立自己专用的账户。目录在这台装置上加密后才寄存，我们也无法读取内容。不需要姓名、电子邮件或密码。", "create": "用脸部辨识・指纹建立账户", "login": "开启已建立的账户（其他装置等）", "no_prf": "这个浏览器不支援用通行密钥产生加密金钥（PRF），因此无法使用账户。请照旧保存在这台装置上，并保存备份文件。", "no_pk": "这个浏览器不支援通行密钥。请照旧保存在这台装置上，并保存备份文件。", "saved": "已保存在这台装置和账户・最后同步 {t}", "syncing": "正在与账户同步…", "offline": "已保存在这台装置。连线后也会保存到账户。", "err": "无法保存到账户（{e}）。已保存在这台装置。", "quota": "账户容量已满（{u} / {q}）。请减少照片。", "usage": "账户使用量：{u} / {q}", "logout": "在这台装置登出", "del": "删除账户", "del_q": "会立即删除账户和寄存的目录・照片。这台装置上的目录会保留。删除后无法复原。确定吗？", "deleted": "已删除账户。这台装置上的目录仍在。", "warn_del": "这个账户将于 {d} 删除（3年未使用的账户会删除）。开启后会延长。", "lost": "若遗失通行密钥，寄存的目录连我们也无法复原。保存在 iCloud 钥匙串或 Google 密码管理器的通行密钥，换手机也能使用。也请不时保存备份文件。", "privacy": "寄存什么・不寄存什么", "cancelled": "已取消。", "fam_h": "与家人共用", "fam_make": "建立给家人的连结", "fam_note": "开启连结的家人可用自己的账户查看并补充这份目录。连结2天内可用1次。金钥只在连结的 # 之后，不会传到我们这里。", "fam_link": "请把这个连结传给家人（2天・1次）：", "fam_join": "加入家人的目录", "fam_joined": "已加入家人的目录，并合并了这台装置上的物品。", "fam_bad": "这个连结无法使用（已过期・已使用・其他网站）。", "fam_join_q": "加入后，这台装置上的目录会与家人的目录合并。确定吗？", "fam_full": "家人人数已达上限。", "share": "传送", "c_btn": "提供这件物品的资讯，协助改善 TOMOBAKO", "c_h": "要提供的内容（传送前请确认）", "c_note": "只传送下方勾选的项目。存放位置・取得经过・继承人・备注・账户都不会传送。照片会先删除拍摄地点等记录。可随时撤回。照片不会公开（若要公开，会另外逐张征求同意）。", "c_bg": "请确认背景没有拍到屋内・人物或可看出地址的东西。可以裁掉周围。", "c_crop": "裁掉周围", "c_send": "以此内容传送", "c_cancel": "不传送", "c_done": "谢谢。可在这台装置的“已提供的物品”撤回。", "c_err": "无法传送（{e}）。", "c_list": "已提供的物品", "c_withdraw": "撤回", "c_gone": "已撤回。", "c_bonus": "谢礼：领取账户照片容量 +{mb}MB", "c_bonus_ok": "照片容量已增加。", "c_acq": "也传送购入价格", "f": {"cat": "品类", "sub": "细类", "maker": "作者（推测）", "marks": "款识・箱上文字", "cond": "状态", "sold_price": "售出金额", "sold_date": "售出日期", "acq_price": "购入价格"}};   // 繁體から OpenCC（t2s）で作って確認

  // ---------- 端末の中の鍵と状態 ----------
  function idb() {
    return new Promise((res, rej) => { const r = indexedDB.open("reed_sync", 1); r.onupgradeneeded = () => r.result.createObjectStore("k"); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  }
  async function kGet(k) { const d = await idb(); return new Promise((res, rej) => { const q = d.transaction("k").objectStore("k").get(k); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); }); }
  async function kPut(k, v) { const d = await idb(); return new Promise((res, rej) => { const t = d.transaction("k", "readwrite"); t.objectStore("k").put(v, k); t.oncomplete = res; t.onerror = () => rej(t.error); }); }
  async function kDel(k) { const d = await idb(); return new Promise((res, rej) => { const t = d.transaction("k", "readwrite"); t.objectStore("k").delete(k); t.oncomplete = res; t.onerror = () => rej(t.error); }); }

  async function hkdf(raw, info, salt) {
    const base = await crypto.subtle.importKey("raw", raw, "HKDF", false, ["deriveKey"]);
    return crypto.subtle.deriveKey({ name: "HKDF", hash: "SHA-256", salt: enc.encode(salt), info: enc.encode(info) }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
  }
  async function seal(key, data, aad) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: enc.encode(aad) }, key, data));
    const out = new Uint8Array(3 + 12 + ct.length); out.set(enc.encode("RS1"), 0); out.set(iv, 3); out.set(ct, 15); return out;
  }
  async function open(key, buf, aad) {
    const u = new Uint8Array(buf);
    if (dec.decode(u.slice(0, 3)) !== "RS1") throw new Error("format");
    return new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: u.slice(3, 15), additionalData: enc.encode(aad) }, key, u.slice(15)));
  }

  function attach(o) {
    const L = (document.documentElement.lang || "ja").replace(/^zh-hant$/i, "zh-Hant").replace(/^zh-hans$/i, "zh-Hans");
    const t = TX[L] || TX[L.slice(0, 2)] || TX.ja;
    const fill = (s, v) => s.replace(/\{(\w+)\}/g, (_, k) => v[k] != null ? v[k] : "");
    const SK = "rs_" + o.site;
    let st = {};
    try { st = JSON.parse(localStorage.getItem(SK) || "{}") || {}; } catch (e) { st = {}; }
    st.ver = st.ver || {}; st.tomb = st.tomb || {}; st.contrib = st.contrib || [];
    const saveSt = () => { try { localStorage.setItem(SK, JSON.stringify(st)); } catch (e) { /* 小さいので通常は入る */ } };
    let DK = null, busy = false, again = false, timer = 0, me = null, pending = null;
    const SALT = enc.encode("reed-sync prf v1 " + o.site);
    const aad = name => o.site + "/" + (st.owner || st.acc || "") + "/" + name;

    // ---------- 通信 ----------
    async function api(method, path, body, extra) {
      const h = Object.assign({}, extra || {});
      if (st.token) h.Authorization = "Bearer " + st.token;
      let b = body;
      if (body && !(body instanceof Uint8Array)) { b = JSON.stringify(body); h["Content-Type"] = "application/json"; }
      else if (body) h["Content-Type"] = "application/octet-stream";
      const r = await fetch(o.api + path, { method, headers: h, body: b, credentials: "omit", cache: "no-store", mode: "cors" });
      if (r.status === 401 && st.token) { st.token = ""; saveSt(); }
      return r;
    }
    const jsonOf = async r => { try { return await r.json(); } catch (e) { return {}; } };
    const q = path => path + (st.owner && st.owner !== st.acc ? (path.includes("?") ? "&" : "?") + "owner=" + st.owner : "");

    // ---------- パスキー ----------
    const pkOK = () => !!(window.PublicKeyCredential && navigator.credentials && window.crypto && crypto.subtle && o.api);
    function toCreate(p) {
      const k = p.publicKey;
      return { publicKey: Object.assign({}, k, { challenge: unb64u(k.challenge), user: Object.assign({}, k.user, { id: unb64u(k.user.id) }), extensions: { prf: { eval: { first: SALT } } } }) };
    }
    async function loginFlow() {
      const r = await api("POST", "/login/options", {});
      if (!r.ok) throw new Error("http " + r.status);
      const k = (await r.json()).publicKey;
      const cred = await navigator.credentials.get({ publicKey: Object.assign({}, k, { challenge: unb64u(k.challenge), extensions: { prf: { eval: { first: SALT } } } }) });
      const res = cred.getClientExtensionResults ? cred.getClientExtensionResults() : {};
      const prf = res.prf && res.prf.results && res.prf.results.first;
      const v = await api("POST", "/login/verify", { id: cred.id, clientDataJSON: b64u(cred.response.clientDataJSON), authenticatorData: b64u(cred.response.authenticatorData), signature: b64u(cred.response.signature), userHandle: cred.response.userHandle ? b64u(cred.response.userHandle) : "" });
      const j = await jsonOf(v);
      if (!v.ok) throw new Error(j.error || "http " + v.status);
      return { j, prf };
    }
    async function useAccount(j, prf, isNew) {
      if (!prf) { await api("POST", "/logout", {}).catch(() => {}); st.token = ""; saveSt(); throw new Error("no_prf"); }
      st.token = j.token; st.acc = j.account.id; me = j; saveSt();
      const kek = await hkdf(prf, "reed-sync kek v1", o.site);
      // 目録の鍵（DK）：初めてならここで作り、パスキーから作った鍵（KEK）で包んで「key」として預ける
      const r = await api("GET", "/blobs/key");
      let raw;
      if (r.ok) raw = await open(kek, await r.arrayBuffer(), o.site + "/" + st.acc + "/key");
      else if (r.status === 404) {
        raw = crypto.getRandomValues(new Uint8Array(32));
        const p = await api("PUT", "/blobs/key", await seal(kek, raw, o.site + "/" + st.acc + "/key"), { "If-None-Match": "*" });
        if (!p.ok) throw new Error("key " + p.status);
      } else throw new Error("key " + r.status);
      // 家族の目録に加わっているときは、その鍵（自分の KEK で包んだ fam-<持ち主>）を使う。別の端末では預けた fam- から思い出す
      if (!st.owner) { const lr = await api("GET", "/blobs"); if (lr.ok) { const f = ((await lr.json()).blobs || []).find(b => /^fam-[a-f0-9]{32}$/.test(b.name)); if (f) st.owner = f.name.slice(4); } }
      if (st.owner && st.owner !== st.acc) {
        const f = await api("GET", "/blobs/fam-" + st.owner);
        if (f.ok) raw = await open(kek, await f.arrayBuffer(), o.site + "/" + st.acc + "/fam-" + st.owner); else st.owner = "";
      }
      DK = await crypto.subtle.importKey("raw", raw, "AES-GCM", true, ["encrypt", "decrypt"]);
      await kPut(SK, { dk: DK, kek });
      st.ver = {}; st.dirty = true; saveSt();
      if (isNew) o.status.textContent = t.syncing;
      await sync();
      draw();
      if (pending) { const pnd = pending; pending = null; famJoin(pnd[0], pnd[1]); }
    }
    async function create() {
      if (!pkOK()) { say(t.no_pk); return; }
      try {
        if (PublicKeyCredential.getClientCapabilities) {
          const cap = await PublicKeyCredential.getClientCapabilities().catch(() => ({}));
          if (cap && cap["extension:prf"] === false) { say(t.no_prf); return; }
        }
        const r = await api("POST", "/register/options", {});
        if (!r.ok) throw new Error("http " + r.status);
        const cred = await navigator.credentials.create(toCreate(await r.json()));
        const res = cred.getClientExtensionResults ? cred.getClientExtensionResults() : {};
        if (!res.prf || res.prf.enabled === false) {   // PRF の無い認証器：作った分は消して、端末だけのままにする
          const v0 = await api("POST", "/register/verify", regBody(cred)); const j0 = await jsonOf(v0);
          if (v0.ok) { st.token = j0.token; await api("DELETE", "/account").catch(() => {}); st.token = ""; saveSt(); }
          say(t.no_prf); return;
        }
        const v = await api("POST", "/register/verify", regBody(cred));
        const j = await jsonOf(v);
        if (!v.ok) throw new Error(j.error || "http " + v.status);
        st.token = j.token; st.acc = j.account.id; saveSt();
        let prf = res.prf.results && res.prf.results.first;
        if (!prf) { const g = await loginFlow(); prf = g.prf; Object.assign(j, g.j); }   // 作るときに鍵を返さない端末は、もう一度だけ顔認証
        await useAccount(j, prf, true);
      } catch (e) { fail(e); }
    }
    function regBody(cred) {
      const r = cred.response;
      return { id: cred.id, clientDataJSON: b64u(r.clientDataJSON), authenticatorData: b64u(r.getAuthenticatorData()), publicKey: b64u(r.getPublicKey()), alg: r.getPublicKeyAlgorithm() };
    }
    async function login() {
      if (!pkOK()) { say(t.no_pk); return; }
      try { const g = await loginFlow(); await useAccount(g.j, g.prf, true); } catch (e) { fail(e); }
    }
    function fail(e) {
      const m = String(e && (e.message || e.name) || e);
      if (e && e.name === "NotAllowedError") { say(t.cancelled); return; }
      say(m === "no_prf" ? t.no_prf : fill(t.err, { e: m.slice(0, 60) }));
    }
    function say(s) { o.status.textContent = s; }

    // ---------- 同期 ----------
    const photoName = id => "ph-" + id;
    async function packPhoto(id) {
      const r = await o.photoGet(id); if (!r || !r.full) return null;
      const full = new Uint8Array(await r.full.arrayBuffer());
      const head = enc.encode(JSON.stringify({ t: r.full.type || "image/jpeg" }));
      const out = new Uint8Array(4 + head.length + full.length);
      new DataView(out.buffer).setUint32(0, head.length); out.set(head, 4); out.set(full, 4 + head.length); return out;
    }
    async function unpackPhoto(id, u) {
      const n = new DataView(u.buffer, u.byteOffset).getUint32(0), meta = JSON.parse(dec.decode(u.slice(4, 4 + n)));
      const full = new Blob([u.slice(4 + n)], { type: meta.t || "image/jpeg" });
      let thumb = full; try { thumb = (await o.makeThumb(full)) || full; } catch (e) { /* 大きいまま */ }
      await o.photoPut({ id, full, thumb });
    }
    function mergeInto(S, R) {
      // 新しい方（u）が勝つ。消した品は「消した印（tomb）」で伝える
      let changed = false;
      const tomb = Object.assign({}, R.tomb || {}, st.tomb);
      Object.entries(R.tomb || {}).forEach(([k, v]) => { if (!st.tomb[k] || st.tomb[k] < v) st.tomb[k] = v; });
      const byId = new Map(S.items.map(x => [x.id, x]));
      for (const r of R.items || []) {
        if (!r || !r.id) continue;
        if (tomb[r.id] && tomb[r.id] >= (r.u || 0)) continue;
        const l = byId.get(r.id);
        if (!l || (r.u || 0) > (l.u || 0)) { byId.set(r.id, r); changed = true; }
      }
      for (const [id, x] of byId) if (tomb[id] && tomb[id] >= (x.u || 0)) { byId.delete(id); changed = true; }
      (R.watch || []).forEach(w => { if (w && w.k && !S.watch.some(y => y.k === w.k)) { S.watch.push(w); changed = true; } });
      S.items = [...byId.values()];
      const old = Date.now() - 400 * 864e5;
      Object.keys(st.tomb).forEach(k => { if (st.tomb[k] < old) delete st.tomb[k]; });
      return changed;
    }
    async function sync() {
      if (!st.token || !DK || !o.api) return;
      if (busy) { again = true; return; }
      if (!navigator.onLine) { say(t.offline); return; }
      busy = true; say(t.syncing);
      try {
        for (let round = 0; round < 3; round++) {
          const lr = await api("GET", q("/blobs"));
          if (!lr.ok) throw new Error("http " + lr.status);
          const list = (await lr.json()).blobs || [];
          const remote = Object.fromEntries(list.map(b => [b.name, b]));
          let S = o.getState(), merged = false;
          const rc = remote.catalog;
          if (rc && rc.version !== st.ver.catalog) {
            const g = await api("GET", q("/blobs/catalog"));
            if (!g.ok) throw new Error("http " + g.status);
            const R = JSON.parse(dec.decode(await open(DK, await g.arrayBuffer(), aad("catalog"))));
            S = JSON.parse(JSON.stringify(S));
            merged = mergeInto(S, R);
            st.ver.catalog = rc.version;
          }
          // 写真：預けていない物を送り、預けてあって端末に無い物を受け取る
          const want = new Set(S.items.flatMap(x => (x.ph || []).map(p => p.id)));
          for (const id of want) {
            if (remote[photoName(id)]) { if (!(await o.photoGet(id))) { const g = await api("GET", q("/blobs/" + photoName(id))); if (g.ok) await unpackPhoto(id, await open(DK, await g.arrayBuffer(), aad(photoName(id)))); } continue; }
            const pk = await packPhoto(id); if (!pk) continue;
            const p = await api("PUT", q("/blobs/" + photoName(id)), await seal(DK, pk, aad(photoName(id))), { "If-None-Match": "*" });
            if (p.status === 413) { const j = await jsonOf(p); throw Object.assign(new Error("quota"), { j }); }
          }
          if (merged) o.setState(S);
          const body = { items: S.items, watch: S.watch, tomb: st.tomb };
          const needPut = merged || st.dirty || !rc;
          if (needPut) {
            const h = rc ? { "If-Match": `"v${st.ver.catalog}"` } : { "If-None-Match": "*" };
            const p = await api("PUT", q("/blobs/catalog"), await seal(DK, enc.encode(JSON.stringify(body)), aad("catalog")), h);
            if (p.status === 412) { st.ver.catalog = -1; continue; }   // 別の端末が先に書いた：読み直して足し合わせる
            if (p.status === 413) { const j = await jsonOf(p); throw Object.assign(new Error("quota"), { j }); }
            if (!p.ok) throw new Error("http " + p.status);
            st.ver.catalog = (await p.json()).version;
          }
          // どの品も使わなくなった写真は消す
          for (const b of list) if (b.name.startsWith("ph-") && !want.has(b.name.slice(3))) await api("DELETE", q("/blobs/" + b.name), null, { "If-Match": `"v${b.version}"` }).catch(() => {});
          st.dirty = false; st.last = Date.now(); saveSt();
          break;
        }
        say(fill(t.saved, { t: new Date(st.last).toLocaleTimeString(L === "en" ? "en-GB" : L, { hour: "2-digit", minute: "2-digit" }) }));
        if (o.badge) o.badge.textContent = fill(t.saved, { t: new Date(st.last).toLocaleTimeString(L === "en" ? "en-GB" : L, { hour: "2-digit", minute: "2-digit" }) });
      } catch (e) {
        if (e && e.message === "quota") say(fill(t.quota, { u: mb(e.j && e.j.usage), q: mb(e.j && e.j.quota) }));
        else if (!navigator.onLine) say(t.offline);
        else if (!st.token) { DK = null; draw(); }
        else say(fill(t.err, { e: String(e && e.message || e).slice(0, 60) }));
      } finally {
        busy = false;
        if (again) { again = false; setTimeout(sync, 500); }
      }
    }
    const mb = n => n ? (n / 1048576).toFixed(1) + " MB" : "—";
    const later = () => { st.dirty = true; saveSt(); clearTimeout(timer); timer = setTimeout(sync, 2500); };

    // ---------- 画面 ----------
    async function draw() {
      const el = o.el; if (!el) return;
      if (!pkOK()) { el.innerHTML = `<p class="hint">${esc(t.no_pk)}</p>`; return; }
      if (!st.token || !DK) {
        el.innerHTML = `<p>${esc(t.intro)}</p><p><button type="button" class="btn" data-rs="create">${esc(t.create)}</button> <button type="button" class="btn ghost" data-rs="login">${esc(t.login)}</button></p>` +
          `<p class="hint">${esc(t.lost)}</p><p class="hint"><a href="catalog-privacy.html">${esc(t.privacy)}</a></p>`;
        return;
      }
      if (!me) { const r = await api("GET", "/me").catch(() => null); if (r && r.ok) me = await r.json(); }
      const left = me && me.account ? me.account.delete_after * 1000 - Date.now() : 1e12;
      el.innerHTML = (me ? `<p class="hint">${esc(fill(t.usage, { u: mb(me.usage.bytes), q: mb(me.quota.bytes) }))}</p>` : "") +
        (left < 90 * 864e5 ? `<p class="cat-warn">${esc(fill(t.warn_del, { d: new Date(me.account.delete_after * 1000).toLocaleDateString(L) }))}</p>` : "") +
        `<h4>${esc(t.fam_h)}</h4><p class="hint">${esc(t.fam_note)}</p><p><button type="button" class="btn ghost" data-rs="fam">${esc(t.fam_make)}</button></p><p id="rs-famout" class="hint"></p>` +
        `<p class="hint">${esc(t.lost)}</p><p><button type="button" class="btn ghost" data-rs="logout">${esc(t.logout)}</button> <button type="button" class="ghost cat-clear" data-rs="del">${esc(t.del)}</button></p>` +
        `<p class="hint"><a href="catalog-privacy.html">${esc(t.privacy)}</a></p>`;
    }
    o.el && o.el.addEventListener("click", async e => {
      const b = e.target.closest("[data-rs]"); if (!b) return;
      const k = b.dataset.rs;
      if (k === "create") create();
      else if (k === "login") login();
      else if (k === "logout") { await api("POST", "/logout", {}).catch(() => {}); st.token = ""; st.owner = ""; DK = null; me = null; saveSt(); await kDel(SK).catch(() => {}); say(""); draw(); }
      else if (k === "del") {
        if (!confirm(t.del_q)) return;
        const r = await api("DELETE", "/account").catch(() => null);
        if (r && r.ok) { st = { ver: {}, tomb: {}, contrib: st.contrib }; DK = null; me = null; saveSt(); await kDel(SK).catch(() => {}); say(t.deleted); draw(); }
        else fail(new Error(r ? "http " + r.status : "offline"));
      } else if (k === "fam") famMake();
    });

    // ---------- 家族と分ける（目録の鍵を、リンクの # の後ろの合い言葉で包む） ----------
    async function famMake() {
      try {
        const secret = crypto.getRandomValues(new Uint8Array(32));
        const wk = await hkdf(secret, "reed-sync share v1", o.site);
        const raw = new Uint8Array(await crypto.subtle.exportKey("raw", DK));
        const ownerId = st.owner || st.acc;
        const wrapped = await seal(wk, enc.encode(JSON.stringify({ o: ownerId, k: b64u(raw) })), o.site + "/share");
        const r = await api("POST", "/shares", { wrapped: b64u(wrapped) });
        const j = await jsonOf(r);
        if (!r.ok) { say(j.error === "family_full" ? t.fam_full : fill(t.err, { e: j.error || r.status })); return; }
        const link = location.origin + location.pathname + "#rs-share=" + j.id + "." + b64u(secret);
        const out = document.getElementById("rs-famout");
        out.innerHTML = `${esc(t.fam_link)}<br><input type="text" readonly value="${esc(link)}" style="width:100%"> ` + (navigator.share ? `<button type="button" class="btn ghost" id="rs-famshare">${esc(t.share)}</button>` : "");
        const sb = document.getElementById("rs-famshare");
        if (sb) sb.addEventListener("click", () => navigator.share({ url: link }).catch(() => {}));
      } catch (e) { fail(e); }
    }
    async function famJoin(id, secret) {
      if (!st.token || !DK) { pending = [id, secret]; say(t.fam_join + "：" + t.login + " / " + t.create); return; }
      if (!confirm(t.fam_join_q)) return;
      try {
        const r = await api("POST", "/shares/" + id + "/claim", {});
        const j = await jsonOf(r);
        if (!r.ok) { say(t.fam_bad); return; }
        const wk = await hkdf(unb64u(secret), "reed-sync share v1", o.site);
        const inner = JSON.parse(dec.decode(await open(wk, unb64u(j.wrapped), o.site + "/share")));
        const raw = unb64u(inner.k);
        const keys = await kGet(SK);
        // 自分の別の端末でも開けるように、自分の KEK で包んで預ける
        await api("PUT", "/blobs/fam-" + j.owner, await seal(keys.kek, raw, o.site + "/" + st.acc + "/fam-" + j.owner), { "If-None-Match": "*" });
        DK = await crypto.subtle.importKey("raw", raw, "AES-GCM", true, ["encrypt", "decrypt"]);
        await kPut(SK, { dk: DK, kek: keys.kek });
        st.owner = j.owner; st.ver = {}; st.dirty = true; saveSt();
        history.replaceState(null, "", location.pathname + location.search);
        await sync();
        say(t.fam_joined); draw();
      } catch (e) { say(t.fam_bad); }
    }

    // ---------- 改善への提供（本人が選んだ品・選んだ項目だけ。アカウントの合い言葉は付けない） ----------
    let curId = null;
    function contribButton(id) {
      curId = id;
      if (!o.contrib || !o.contribEl) return;
      o.contribEl.innerHTML = `<p><button type="button" class="btn ghost" data-rc="open">${esc(t.c_btn)}</button></p><div id="rc-box"></div>` + contribList();
    }
    function contribList() {
      const xs = st.contrib.filter(c => c.item === curId);
      if (!xs.length) return "";
      return `<p class="hint">${esc(t.c_list)}：` + xs.map(c => `${esc(new Date(c.at).toLocaleDateString(L))} <button type="button" class="linkb" data-rc="wd" data-id="${esc(c.id)}">${esc(t.c_withdraw)}</button>` + (c.bonus ? ` <button type="button" class="linkb" data-rc="bonus" data-id="${esc(c.id)}">${esc(fill(t.c_bonus, { mb: c.mb || "" }))}</button>` : "")).join(" · ") + "</p>";
    }
    async function cleanPhoto(blob, trim) {
      // 描き直すと、撮った場所・機種などの記録（EXIF）は残らない。周りを trim（0〜0.3）だけ切る
      const im = await createImageBitmap(blob, { imageOrientation: "from-image" });
      const sx = Math.round(im.width * trim), sy = Math.round(im.height * trim), sw = im.width - 2 * sx, sh = im.height - 2 * sy;
      const sc = Math.min(1, 1200 / Math.max(sw, sh));
      const c = document.createElement("canvas"); c.width = Math.round(sw * sc); c.height = Math.round(sh * sc);
      c.getContext("2d").drawImage(im, sx, sy, sw, sh, 0, 0, c.width, c.height); if (im.close) im.close();
      return new Promise(res => c.toBlob(res, "image/jpeg", 0.85));
    }
    function payload(x, pick) {
      const f = {};
      const add = (k, v) => { if (pick[k] && v !== "" && v != null) f[k] = typeof v === "number" ? v : String(v).slice(0, 200); };
      add("cat", x.cat); add("sub", x.band); add("maker", x.maker); add("marks", x.marks); add("cond", x.cond);
      if (x.st === "sold") { add("sold_price", x.soldp === "" ? "" : Number(x.soldp)); add("sold_date", x.soldd); }
      add("acq_price", x.acqp === "" ? "" : Number(x.acqp));
      return f;
    }
    async function contribOpen() {
      const x = o.current(); if (!x || !x.cat) { document.getElementById("rc-box").innerHTML = `<p class="hint">${esc(t.f.cat)}?</p>`; return; }
      const keys = ["cat", "sub", "maker", "marks", "cond"].concat(x.st === "sold" ? ["sold_price", "sold_date"] : []).concat(x.acqp !== "" ? ["acq_price"] : []);
      const val = { cat: o.catName(x.cat), sub: o.bandName(x.cat, x.band), maker: x.maker, marks: x.marks, cond: x.cond, sold_price: x.soldp, sold_date: x.soldd, acq_price: x.acqp };
      const box = document.getElementById("rc-box");
      box.innerHTML = `<div class="cat-first"><h4>${esc(t.c_h)}</h4><p class="hint">${esc(t.c_note)}</p><ul class="rc-f">` +
        keys.filter(k => val[k] !== "" && val[k] != null).map(k => `<li><label><input type="checkbox" data-k="${k}" ${k === "acq_price" ? "" : "checked"}> ${esc(k === "acq_price" ? t.c_acq : t.f[k])}：${esc(val[k])}</label></li>`).join("") + `</ul>` +
        `<p class="hint">${esc(t.c_bg)}</p><div class="rc-ph">` + (x.ph || []).map(p => `<label class="rc-p"><input type="checkbox" data-ph="${esc(p.id)}"> <img data-rcph="${esc(p.id)}" alt="" width="96" height="96"></label>`).join("") + `</div>` +
        ((x.ph || []).length ? `<label>${esc(t.c_crop)} <input type="range" id="rc-trim" min="0" max="30" value="0"></label>` : "") +
        `<p class="hint">JSON：</p><pre id="rc-prev" class="rc-prev"></pre>` +
        `<p><button type="button" class="btn" data-rc="send">${esc(t.c_send)}</button> <button type="button" class="btn ghost" data-rc="close">${esc(t.c_cancel)}</button></p><p id="rc-msg" class="hint" role="status"></p></div>`;
      for (const im of box.querySelectorAll("img[data-rcph]")) { const r = await o.photoGet(im.dataset.rcph); if (r && r.thumb) im.src = URL.createObjectURL(r.thumb); }
      const prev = () => { const pick = Object.fromEntries([...box.querySelectorAll("input[data-k]")].map(i => [i.dataset.k, i.checked])); const n = box.querySelectorAll("input[data-ph]:checked").length;
        document.getElementById("rc-prev").textContent = JSON.stringify({ fields: payload(x, pick), photos: n ? `[${n}]` : [] }, null, 1); };
      box.addEventListener("change", prev); prev();
    }
    async function contribSend() {
      const x = o.current(); const box = document.getElementById("rc-box"); const m = document.getElementById("rc-msg");
      const pick = Object.fromEntries([...box.querySelectorAll("input[data-k]")].map(i => [i.dataset.k, i.checked]));
      const trim = (Number((document.getElementById("rc-trim") || {}).value) || 0) / 100;
      try {
        const photos = [];
        for (const i of box.querySelectorAll("input[data-ph]:checked")) { const r = await o.photoGet(i.dataset.ph); if (r && r.full) photos.push(b64u(await (await cleanPhoto(r.full, trim)).arrayBuffer())); }
        const r = await fetch(o.api + "/contrib", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ fields: payload(x, pick), photos }), credentials: "omit", cache: "no-store" });
        const j = await jsonOf(r);
        if (!r.ok) { m.textContent = fill(t.c_err, { e: j.error || r.status }); return; }
        st.contrib.push({ id: j.id, wk: j.withdraw_key, item: x.id, at: Date.now(), bonus: j.bonus || "", mb: "" }); saveSt();
        box.innerHTML = `<p class="hint">${esc(t.c_done)}</p>`;
        contribButton(curId);
      } catch (e) { m.textContent = fill(t.c_err, { e: String(e && e.message || e).slice(0, 40) }); }
    }
    o.contribEl && o.contribEl.addEventListener("click", async e => {
      const b = e.target.closest("[data-rc]"); if (!b) return;
      const k = b.dataset.rc;
      if (k === "open") contribOpen();
      else if (k === "close") document.getElementById("rc-box").innerHTML = "";
      else if (k === "send") contribSend();
      else if (k === "wd") {
        const c = st.contrib.find(y => y.id === b.dataset.id); if (!c) return;
        const r = await fetch(o.api + "/contrib/" + c.id, { method: "DELETE", headers: { "X-Withdraw-Key": c.wk }, credentials: "omit" }).catch(() => null);
        if (r && (r.ok || r.status === 404)) { st.contrib = st.contrib.filter(y => y.id !== c.id); saveSt(); contribButton(curId); say(t.c_gone); }
      } else if (k === "bonus") {
        const c = st.contrib.find(y => y.id === b.dataset.id); if (!c || !st.token) { say(t.login); return; }
        const r = await api("POST", "/bonus/redeem", { bonus: c.bonus }).catch(() => null);
        if (r && r.ok) { c.bonus = ""; saveSt(); me = null; contribButton(curId); say(t.c_bonus_ok); draw(); }
      }
    });

    // ---------- はじまり ----------
    (async () => {
      const keys = await kGet(SK).catch(() => null);
      if (keys && keys.dk && st.token) DK = keys.dk;
      draw();
      const m = /#rs-share=([a-f0-9]{32})\.([A-Za-z0-9_-]{43})/.exec(location.hash);
      if (m) famJoin(m[1], m[2]);
      else if (DK) sync();
    })();
    addEventListener("online", () => { if (DK) sync(); });
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && DK) sync(); });

    return {
      changed: () => { if (DK) later(); },
      photoGone: () => { if (DK) later(); },
      itemGone: id => { st.tomb[id] = Date.now(); saveSt(); if (DK) later(); },
      editorOpened: (id) => contribButton(id),
      editorClosed: () => { curId = null; if (o.contribEl) o.contribEl.innerHTML = ""; },
      syncNow: sync
    };
  }
  window.ReedSync = { attach, _test: { seal, open, hkdf, b64u, unb64u } };
})();
