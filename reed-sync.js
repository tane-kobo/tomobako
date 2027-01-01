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

  // 同期の状態・家族の範囲・利用者への明示（2027-01 の試験 D-20270101-02 で足した。中身は実際の動きに合わせる：tools/sync_e2e.js で確かめる）
  const TX2 = {
    ja: {
      saved: "保存済み（この端末とアカウント）・最終同期 {t}", never: "まだ",
      pending: "未同期の変更があります（この端末には保存済み）。まもなくアカウントに保存します。",
      offline: "通信がないため未同期です。この端末には保存済みで、つながったら自動でアカウントに保存します。最終同期 {t}",
      err: "アカウントに保存できませんでした（{e}）。この端末には保存済みですが、未同期です。自動でやり直します。最終同期 {t}",
      relogin: "ログインの期限が切れました。「作ったアカウントで開く」を押すと、未同期の変更もアカウントに保存します。",
      local_only: "いまは、この端末の中だけに保存しています（アカウントは未作成）",
      retry: "今すぐ同期する",
      fam_scope: "招いた家族は、この目録のすべて（品・写真・置き場所・メモ）を見て、直したり消したりできます。",
      conflict: "{n}件の品で、ほかの端末（家族）と同じ項目を同時に直していました。後から直した方を残しました：{names}",
      fam_count: "この目録を共有している家族：{n}人（上限 {max}人）", fam_none: "まだだれとも共有していません。",
      fam_row: "{d} に加わった家族（番号 {id}）", fam_remove: "共有をやめる",
      fam_remove_q: "この家族との共有をやめますか？相手はこの目録をアカウントから開けなくなります。ただし、相手の端末にすでにある品・写真や、相手が保存した控えのファイルは消せません。",
      fam_removed: "共有をやめました。",
      fam_in: "家族の目録に参加しています（品と写真は、目録の持ち主のアカウントに保存されます）。家族を招けるのは持ち主だけです。",
      fam_leave: "家族の目録から抜ける",
      fam_leave_q: "家族の目録から抜けますか？この端末の目録（家族の品を含む）はこの端末に残り、このあとは自分のアカウントに保存されます。家族の目録に戻るには、もう一度招いてもらいます。",
      fam_left: "家族の目録から抜けました。この端末の品は残っています。",
      fam_gone: "家族の目録の持ち主が共有をやめたか、アカウントを消したため、家族の目録を開けなくなりました。この端末の品は残っていて、このあとは自分のアカウントに保存します。",
      cleared_out: "この端末から消し、この端末ではログアウトしました。アカウントには残っています（「作ったアカウントで開く」で戻せます）。",
      info_h: "保存のしくみと注意（はじめにお読みください）",
      info: [
        "保存する場所：目録と写真は、まずこの端末（ブラウザ）の中に保存します。アカウントを作ると、この端末で暗号にしてから、日本のレンタルサーバー（エックスサーバー）にも預けます。私たちにも中身は読めません。",
        "同期するもの：品の情報（名前・品目・寸法・置き場所・メモ・金額など）、写真、「ウォッチ」の一覧。同期しないもの：控えのファイル、改善に提供した記録、この端末の表示の設定。",
        "最後に同期した時刻：目録の一覧の上と、この欄のいちばん上に出ます。「未同期」と出ているあいだは、変更はこの端末にだけあります。通信がない・サーバーにつながらないときは、自動でやり直します。",
        "控えのファイル：上の「控えを保存・送る」で、写真も入った1つのファイルを作れます。暗号にしていないので、ご自分で保管してください。読み込むと、いまの目録に足し合わせます。アカウントを使っていても、時々保存してください。",
        "使える端末の目安：iPhone・iPad・Mac の Safari 18 以降（iCloud キーチェーンのパスキー）、Android・パソコンの新しい Chrome（Google パスワードマネージャーのパスキー）。パスキーを保存する仕組みの対応も要るため、使えるかどうかはアカウントを作るときに確かめ、使えない端末ではそう表示してアカウントを作りません。実際の端末での確認は試験中です。",
        "機種を変えるとき：同じパスキー（iCloud キーチェーン・Google パスワードマネージャーで移ったもの）で「作ったアカウントで開く」を押すと、写真ごと戻ります。ブラウザのデータを消したときも同じです。",
        "パスキーをなくしたとき：預けた目録は、私たちにも戻せません（鍵を持っていないため）。控えのファイルがあれば、そこから戻せます。",
        "家族と分ける範囲：招いた家族は、この目録のすべての品・写真・置き場所・メモを見て、直したり消したりできます（品ごとに分ける機能はありません）。招くリンクは2日間・1回だけ使えます。共有をやめたり、家族が抜けたりしても、相手の端末にすでにある品・写真や、相手が保存した控えのファイルは消せません。",
        "同時に直したとき：違う項目なら両方を残します。同じ項目なら、後から直した方を残し、画面でお知らせします。",
        "消すこと：「アカウントを消す」で、預けた目録・写真・パスキーの登録をすぐに全部消します。家族と共有していれば、家族はこの目録を開けなくなります（家族の端末にある品は残ります）。この端末の目録は残ります。サーバーの会社のバックアップに、暗号のまま最大14日残ることがあります。3年使われないアカウントも消します（90日前からお知らせします）。「この端末の目録を全部消す」は、この端末だけを消してログアウトし、アカウントには残します。"
      ]
    },
    en: {
      saved: "Saved (this device and your account) · last sync {t}", never: "never",
      pending: "Changes not yet synced (saved on this device). Saving to your account shortly.",
      offline: "Not synced: no connection. Saved on this device; it will sync automatically when you are back online. Last sync {t}",
      err: "Could not save to your account ({e}). Saved on this device but not synced. Retrying automatically. Last sync {t}",
      relogin: "Your sign-in has expired. Tap \"Open my account\" and unsynced changes will be saved to your account.",
      local_only: "Saved on this device only for now (no account)",
      retry: "Sync now",
      fam_scope: "Invited family can see, edit and delete everything in this catalogue, including photos, locations and notes.",
      conflict: "{n} piece(s) had the same field changed at the same time on another device (family). The later change was kept: {names}",
      fam_count: "Family members sharing this catalogue: {n} (limit {max})", fam_none: "Not shared with anyone yet.",
      fam_row: "Family member who joined on {d} (no. {id})", fam_remove: "Stop sharing",
      fam_remove_q: "Stop sharing with this family member? They will no longer be able to open this catalogue from their account. Pieces and photos already on their device, and backup files they saved, cannot be deleted.",
      fam_removed: "Sharing stopped.",
      fam_in: "You are in a family catalogue (pieces and photos are stored in the owner's account). Only the owner can invite people.",
      fam_leave: "Leave the family catalogue",
      fam_leave_q: "Leave the family catalogue? The catalogue on this device (including family pieces) stays on this device and will be saved to your own account from now on. To rejoin, ask to be invited again.",
      fam_left: "You left the family catalogue. Pieces on this device are still here.",
      fam_gone: "The family catalogue can no longer be opened: the owner stopped sharing or deleted their account. Pieces on this device are still here and will be saved to your own account from now on.",
      cleared_out: "Deleted from this device and signed out here. Everything is still in your account (\"Open my account\" brings it back).",
      info_h: "How saving works (please read first)",
      info: [
        "Where it is kept: your catalogue and photos are saved on this device (in the browser) first. With an account, they are encrypted on this device and then also stored on a rental server in Japan (Xserver). We cannot read them.",
        "What syncs: piece details (name, type, size, location, notes, prices and so on), photos and your watchlist. What does not: backup files, records of contributions, and display settings on this device.",
        "Last sync: shown above the list and at the top of this section. While it says \"not synced\", changes exist only on this device. If there is no connection or the server cannot be reached, it retries automatically.",
        "Backup files: \"Save or send a backup\" above makes one file with all photos. It is not encrypted, so keep it somewhere safe. Importing it merges it into the current catalogue. Save one now and then even if you use an account.",
        "Devices that should work: Safari 18 or later on iPhone, iPad and Mac (passkeys in iCloud Keychain), and recent Chrome on Android and computers (passkeys in Google Password Manager). The password manager must support it too, so this is checked when you create the account; on devices that cannot, we say so and no account is created. Testing on real devices is still in progress.",
        "Changing phones: tap \"Open my account\" with the same passkey (moved via iCloud Keychain or Google Password Manager) and everything comes back, photos included. The same applies after clearing browser data.",
        "If you lose your passkey: nobody, including us, can recover the stored catalogue (we do not have the key). A backup file can restore it.",
        "What family sharing covers: invited family members can see, edit and delete every piece, photo, location and note in this catalogue (there is no per-piece sharing). An invitation link works once, for 2 days. If you stop sharing or a member leaves, pieces and photos already on their device, and backup files they saved, cannot be deleted.",
        "Editing at the same time: if different fields were changed, both are kept. If the same field was changed, the later change is kept and you are told on screen.",
        "Deleting: \"Delete account\" immediately deletes the stored catalogue, photos and passkey registration. Family members you shared with can no longer open it (pieces on their devices stay). The catalogue on this device stays. The server company's backups may keep the encrypted data for up to 14 days. Accounts unused for 3 years are deleted (with notice from 90 days before). \"Delete the whole catalogue on this device\" clears this device only and signs out here; your account keeps everything."
      ]
    },
    "zh-Hant": {
      saved: "已保存（這台裝置和帳戶）・最後同步 {t}", never: "尚未",
      pending: "有尚未同步的變更（已保存在這台裝置）。稍後會保存到帳戶。",
      offline: "沒有連線，尚未同步。已保存在這台裝置，連線後會自動保存到帳戶。最後同步 {t}",
      err: "無法保存到帳戶（{e}）。已保存在這台裝置，但尚未同步。會自動重試。最後同步 {t}",
      relogin: "登入已過期。按「開啟已建立的帳戶」後，尚未同步的變更也會保存到帳戶。",
      local_only: "目前只保存在這台裝置（尚未建立帳戶）",
      retry: "立即同步",
      fam_scope: "受邀的家人可以查看、修改、刪除這份目錄的所有內容，包括照片・存放位置・備註。",
      conflict: "有 {n} 件物品，在其他裝置（家人）同時修改了相同的項目。已保留較晚的修改：{names}",
      fam_count: "共用這份目錄的家人：{n} 人（上限 {max} 人）", fam_none: "尚未與任何人共用。",
      fam_row: "{d} 加入的家人（編號 {id}）", fam_remove: "停止共用",
      fam_remove_q: "要停止與這位家人共用嗎？對方將無法從帳戶開啟這份目錄。但對方裝置上已有的物品・照片，以及對方保存的備份檔，無法刪除。",
      fam_removed: "已停止共用。",
      fam_in: "你正在使用家人的目錄（物品和照片保存在目錄擁有者的帳戶）。只有擁有者可以邀請家人。",
      fam_leave: "退出家人的目錄",
      fam_leave_q: "要退出家人的目錄嗎？這台裝置上的目錄（包含家人的物品）會留在這台裝置，之後保存到你自己的帳戶。若要再加入，請對方再次邀請。",
      fam_left: "已退出家人的目錄。這台裝置上的物品仍在。",
      fam_gone: "目錄擁有者已停止共用或刪除了帳戶，因此無法再開啟家人的目錄。這台裝置上的物品仍在，之後會保存到你自己的帳戶。",
      cleared_out: "已從這台裝置刪除，並在這台裝置登出。帳戶裡仍保留（按「開啟已建立的帳戶」即可復原）。",
      info_h: "保存的方式與注意事項（請先閱讀）",
      info: [
        "保存的位置：目錄和照片先保存在這台裝置（瀏覽器）裡。建立帳戶後，會在這台裝置上加密，再寄存到日本的租用伺服器（Xserver）。我們也無法讀取內容。",
        "會同步的內容：物品資訊（名稱・品類・尺寸・存放位置・備註・金額等）、照片、「關注清單」。不會同步的內容：備份檔、提供改善的紀錄、這台裝置的顯示設定。",
        "最後同步時間：顯示在目錄清單上方和這一欄的最上方。顯示「尚未同步」時，變更只在這台裝置上。沒有連線或連不上伺服器時，會自動重試。",
        "備份檔：用上方的「儲存・傳送備份」可以建立包含照片的單一檔案。檔案沒有加密，請自行妥善保管。讀取後會合併到目前的目錄。即使使用帳戶，也請不時保存。",
        "可使用的裝置（參考）：iPhone・iPad・Mac 的 Safari 18 以後（iCloud 鑰匙圈的通行密鑰），Android・電腦的新版 Chrome（Google 密碼管理工具的通行密鑰）。也需要保存通行密鑰的服務支援，因此會在建立帳戶時確認；無法使用的裝置會顯示說明，不會建立帳戶。實際裝置的確認仍在測試中。",
        "更換手機時：用同一個通行密鑰（經 iCloud 鑰匙圈・Google 密碼管理工具轉移）按「開啟已建立的帳戶」，連同照片一起復原。清除瀏覽器資料後也一樣。",
        "遺失通行密鑰時：寄存的目錄連我們也無法復原（我們沒有金鑰）。若有備份檔，可以從備份檔復原。",
        "與家人共用的範圍：受邀的家人可以查看、修改、刪除這份目錄的所有物品・照片・存放位置・備註（無法按物品分開共用）。邀請連結2天內可用1次。即使停止共用或家人退出，對方裝置上已有的物品・照片，以及對方保存的備份檔，都無法刪除。",
        "同時修改時：修改不同項目時，兩邊都會保留。修改相同項目時，保留較晚的修改，並在畫面上告知。",
        "刪除：按「刪除帳戶」會立即刪除寄存的目錄・照片・通行密鑰的登錄。若與家人共用，家人將無法開啟這份目錄（家人裝置上的物品會保留）。這台裝置上的目錄會保留。伺服器公司的備份中，最多可能以加密狀態保留14天。3年未使用的帳戶也會刪除（90天前開始通知）。「刪除這台裝置上的整份目錄」只會清除這台裝置並登出，帳戶裡仍保留。"
      ]
    },
    "zh-Hans": {
      saved: "已保存（这台设备和账户）・最后同步 {t}", never: "尚未",
      pending: "有尚未同步的变更（已保存在这台设备）。稍后会保存到账户。",
      offline: "没有连线，尚未同步。已保存在这台设备，连线后会自动保存到账户。最后同步 {t}",
      err: "无法保存到账户（{e}）。已保存在这台设备，但尚未同步。会自动重试。最后同步 {t}",
      relogin: "登录已过期。按“开启已建立的账户”后，尚未同步的变更也会保存到账户。",
      local_only: "目前只保存在这台设备（尚未建立账户）",
      retry: "立即同步",
      fam_scope: "受邀的家人可以查看、修改、删除这份目录的所有内容，包括照片・存放位置・备注。",
      conflict: "有 {n} 件物品，在其他设备（家人）同时修改了相同的项目。已保留较晚的修改：{names}",
      fam_count: "共用这份目录的家人：{n} 人（上限 {max} 人）", fam_none: "尚未与任何人共用。",
      fam_row: "{d} 加入的家人（编号 {id}）", fam_remove: "停止共用",
      fam_remove_q: "要停止与这位家人共用吗？对方将无法从账户开启这份目录。但对方设备上已有的物品・照片，以及对方保存的备份文件，无法删除。",
      fam_removed: "已停止共用。",
      fam_in: "你正在使用家人的目录（物品和照片保存在目录拥有者的账户）。只有拥有者可以邀请家人。",
      fam_leave: "退出家人的目录",
      fam_leave_q: "要退出家人的目录吗？这台设备上的目录（包含家人的物品）会留在这台设备，之后保存到你自己的账户。若要再加入，请对方再次邀请。",
      fam_left: "已退出家人的目录。这台设备上的物品仍在。",
      fam_gone: "目录拥有者已停止共用或删除了账户，因此无法再开启家人的目录。这台设备上的物品仍在，之后会保存到你自己的账户。",
      cleared_out: "已从这台设备删除，并在这台设备登出。账户里仍保留（按“开启已建立的账户”即可恢复）。",
      info_h: "保存的方式与注意事项（请先阅读）",
      info: [
        "保存的位置：目录和照片先保存在这台设备（浏览器）里。建立账户后，会在这台设备上加密，再寄存到日本的租用服务器（Xserver）。我们也无法读取内容。",
        "会同步的内容：物品信息（名称・品类・尺寸・存放位置・备注・金额等）、照片、“关注清单”。不会同步的内容：备份文件、提供改善的记录、这台设备的显示设置。",
        "最后同步时间：显示在目录列表上方和这一栏的最上方。显示“尚未同步”时，变更只在这台设备上。没有连线或连不上服务器时，会自动重试。",
        "备份文件：用上方的“储存・传送备份”可以建立包含照片的单一文件。文件没有加密，请自行妥善保管。读取后会合并到目前的目录。即使使用账户，也请不时保存。",
        "可使用的设备（参考）：iPhone・iPad・Mac 的 Safari 18 以后（iCloud 钥匙串的通行密钥），Android・电脑的新版 Chrome（Google 密码管理器的通行密钥）。也需要保存通行密钥的服务支持，因此会在建立账户时确认；无法使用的设备会显示说明，不会建立账户。实际设备的确认仍在测试中。",
        "更换手机时：用同一个通行密钥（经 iCloud 钥匙串・Google 密码管理器转移）按“开启已建立的账户”，连同照片一起恢复。清除浏览器数据后也一样。",
        "遗失通行密钥时：寄存的目录连我们也无法恢复（我们没有密钥）。若有备份文件，可以从备份文件恢复。",
        "与家人共用的范围：受邀的家人可以查看、修改、删除这份目录的所有物品・照片・存放位置・备注（无法按物品分开共用）。邀请链接2天内可用1次。即使停止共用或家人退出，对方设备上已有的物品・照片，以及对方保存的备份文件，都无法删除。",
        "同时修改时：修改不同项目时，两边都会保留。修改相同项目时，保留较晚的修改，并在画面上告知。",
        "删除：按“删除账户”会立即删除寄存的目录・照片・通行密钥的登录。若与家人共用，家人将无法开启这份目录（家人设备上的物品会保留）。这台设备上的目录会保留。服务器公司的备份中，最多可能以加密状态保留14天。3年未使用的账户也会删除（90天前开始通知）。“删除这台设备上的整份目录”只会清除这台设备并登出，账户里仍保留。"
      ]
    }
  };
  Object.keys(TX2).forEach(k => Object.assign(TX[k], TX2[k]));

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
    // サイトごとの言葉（o.tx[言語]）で上書きできる（Jimoto Japan は「旅・旅の仲間」の言葉。TOMOBAKO は「目録・家族」のまま）
    const base = TX[L] || TX[L.slice(0, 2)] || (L === "ja" ? TX.ja : TX.en);
    const t = Object.assign({}, base, (o.tx && (o.tx[L] || o.tx[L.slice(0, 2)] || (L === "ja" ? o.tx.ja : o.tx.en))) || {});
    t.info = (o.tx && ((o.tx[L] || {}).info || (o.tx[L.slice(0, 2)] || {}).info)) || base.info;
    const PRIV = o.privacyUrl === undefined ? "catalog-privacy.html" : o.privacyUrl;   // null なら説明のページへのリンクを出さない
    const fill = (s, v) => s.replace(/\{(\w+)\}/g, (_, k) => v[k] != null ? v[k] : "");
    const SK = "rs_" + o.site;
    let st = {};
    try { st = JSON.parse(localStorage.getItem(SK) || "{}") || {}; } catch (e) { st = {}; }
    st.ver = st.ver || {}; st.tomb = st.tomb || {}; st.contrib = st.contrib || [];
    if (!st.dev) st.dev = b64u(crypto.getRandomValues(new Uint8Array(6)));   // この端末の目印（ぶつかりの知らせを、ほかの端末にも出すため。サーバーには暗号の中でだけ届く）
    const saveSt = () => { try { localStorage.setItem(SK, JSON.stringify(st)); } catch (e) { /* 小さいので通常は入る */ } };
    let DK = null, busy = false, again = false, timer = 0, me = null, pending = null, retryN = 0, retryT = 0, note = "", gen = 0, lastLink = "", prevN = -1;
    const SALT = enc.encode("reed-sync prf v1 " + o.site);
    const BK = SK + ":base";   // 最後にサーバーと合っていた目録（同時に直したときに、どちらが何を変えたかを見分ける）
    // 同期の状態は、一覧の上（badge）と「控え」のアカウントの欄（status）の両方に出す。data-state で色を変える
    const when = ms => {
      if (!ms) return t.never;
      const d = new Date(ms), loc = L === "en" ? "en-GB" : L, hm = d.toLocaleTimeString(loc, { hour: "2-digit", minute: "2-digit" });
      return d.toDateString() === new Date().toDateString() ? hm : d.toLocaleDateString(loc, { month: "numeric", day: "numeric" }) + " " + hm;
    };
    function state(k, e) {
      const txt = k === "ok" ? fill(t.saved, { t: when(st.last) }) + (note ? " " + note : "") : k === "syncing" ? t.syncing : k === "pending" ? t.pending
        : k === "offline" ? fill(t.offline, { t: when(st.last) }) : k === "relogin" ? t.relogin : k === "quota" ? e : k === "local" ? t.local_only
        : fill(t.err, { e: String(e || "").slice(0, 60), t: when(st.last) });
      if (k !== "local") { o.status.textContent = txt; o.status.dataset.state = k; }
      if (o.badge) { o.badge.textContent = txt; o.badge.dataset.state = k; o.badge.hidden = false; }
      const rb = document.getElementById("rs-retry"); if (rb) rb.hidden = !["err", "offline", "pending", "quota"].includes(k);
    }
    function retryLater() {
      clearTimeout(retryT);
      const ms = [15e3, 60e3, 300e3][Math.min(retryN, 2)]; retryN++;
      retryT = setTimeout(() => { if (DK) sync(); }, ms);
    }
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
      await kDel(BK).catch(() => {});
      st.ver = {}; st.dirty = true; saveSt();
      if (isNew) state("syncing");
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
      say(m === "no_prf" ? t.no_prf : fill(t.err, { e: m.slice(0, 60), t: when(st.last) }));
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
    const same = (x, y) => JSON.stringify(x === undefined ? null : x) === JSON.stringify(y === undefined ? null : y);
    // 写真の一覧は id で足し合わせる：どちらかで足した写真は残し、どちらかで外した写真（前回の合った状態にはあった物）は外す
    function mergePh(l, r, b) {
      const bi = new Set((b || []).map(p => p.id)), li = new Set((l || []).map(p => p.id)), ri = new Set((r || []).map(p => p.id));
      const out = [];
      for (const p of (l || []).concat(r || [])) {
        if (out.some(q => q.id === p.id)) continue;
        if (bi.has(p.id) && (!li.has(p.id) || !ri.has(p.id))) continue;
        out.push(p);
      }
      return out;
    }
    function mergeInto(S, R, B) {
      // 前回サーバーと合っていた状態（B）と比べて、こちらだけ・あちらだけが変えた項目はそれぞれ残す。
      // 同じ項目を両方で変えたときは、後から直した方（u が新しい方）を残し、conflicts に名前を入れて画面で知らせる
      let changed = false;
      const conflicts = [];
      const tomb = Object.assign({}, R.tomb || {}, st.tomb);
      Object.entries(R.tomb || {}).forEach(([k, v]) => { if (!st.tomb[k] || st.tomb[k] < v) st.tomb[k] = v; });
      const byId = new Map(S.items.map(x => [x.id, x]));
      const base = new Map(((B && B.items) || []).map(x => [x.id, x]));
      for (const r of R.items || []) {
        if (!r || !r.id) continue;
        if (tomb[r.id] && tomb[r.id] >= (r.u || 0)) continue;
        const l = byId.get(r.id);
        if (!l) { byId.set(r.id, r); changed = true; continue; }
        if (same(l, r)) continue;
        // サイトが自分で足し合わせる品（Jimoto の候補リスト：人ごとの票・変更の印を持つ）
        const cm = o.mergeItem ? o.mergeItem(l, r, base.get(r.id)) : null;
        if (cm) { if (!same(cm.item, l)) { byId.set(r.id, cm.item); changed = true; } (cm.conflicts || []).forEach(n => conflicts.push(n)); continue; }
        const b = base.get(r.id);
        if (!b) { if ((r.u || 0) > (l.u || 0)) { byId.set(r.id, r); changed = true; } continue; }
        const lc = !same(l, b), rc = !same(r, b);
        if (!lc) { byId.set(r.id, r); changed = true; continue; }
        if (!rc) continue;
        const m = {}, newer = (r.u || 0) > (l.u || 0) ? r : l;
        let clash = false;
        for (const k of new Set(Object.keys(l).concat(Object.keys(r)))) {
          if (k === "u") continue;
          if (k === "ph") { m.ph = mergePh(l.ph, r.ph, b.ph); continue; }
          if (same(l[k], r[k])) m[k] = l[k];
          else if (same(l[k], b[k])) m[k] = r[k];
          else if (same(r[k], b[k])) m[k] = l[k];
          else { m[k] = newer[k]; clash = true; }
          if (m[k] === undefined) delete m[k];
        }
        m.u = Math.max(l.u || 0, r.u || 0);
        if (clash) conflicts.push(m.name || m.n || m.id);
        byId.set(r.id, m); changed = true;
      }
      for (const [id, x] of byId) if (tomb[id] && tomb[id] >= (x.u || 0)) { byId.delete(id); changed = true; }
      (R.watch || []).forEach(w => { if (w && w.k && !S.watch.some(y => y.k === w.k)) { S.watch.push(w); changed = true; } });
      S.items = [...byId.values()];
      const old = Date.now() - 400 * 864e5;
      Object.keys(st.tomb).forEach(k => { if (st.tomb[k] < old) delete st.tomb[k]; });
      return { changed, conflicts };
    }
    async function sync() {
      if (!st.token || !DK || !o.api) return;
      if (busy) { again = true; return; }
      if (!navigator.onLine) { state("offline"); retryLater(); return; }
      busy = true; state("syncing");
      try {
        let conflicts = [], done = false, cf = [];
        for (let round = 0; round < 4; round++) {
          const g0 = gen;
          const lr = await api("GET", q("/blobs"));
          if (lr.status === 403 && st.owner && st.owner !== st.acc) { busy = false; await famLost(t.fam_gone); return; }
          if (!lr.ok) throw new Error("http " + lr.status);
          const list = (await lr.json()).blobs || [];
          const remote = Object.fromEntries(list.map(b => [b.name, b]));
          let S = o.getState(), merged = false;
          const rc = remote.catalog;
          if (rc && rc.version !== st.ver.catalog) {
            const g = await api("GET", q("/blobs/catalog"));
            if (!g.ok) throw new Error("http " + g.status);
            const R = JSON.parse(dec.decode(await open(DK, await g.arrayBuffer(), aad("catalog"))));
            const B = await kGet(BK).catch(() => null);
            S = JSON.parse(JSON.stringify(S));
            const mr = mergeInto(S, R, B);
            merged = mr.changed; conflicts = conflicts.concat(mr.conflicts.filter(n => !conflicts.includes(n)));
            cf = (R.cf || []).filter(c => c && c.at > Date.now() - 7 * 864e5);
            // ほかの端末で「同じ項目がぶつかった」記録：自分の入力が置き換わったかもしれないので、こちらにも知らせる
            const seen = st.cfSeen || 0, theirs = cf.filter(c => c.by !== st.dev && c.at > seen);
            theirs.forEach(c => { if (!conflicts.includes(c.n)) conflicts.push(c.n); });
            if (cf.length) st.cfSeen = Math.max(seen, ...cf.map(c => c.at));
            st.ver.catalog = rc.version;
          }
          // 写真：預けていない物を送り、預けてあって端末に無い物を受け取る（失敗は隠さない：未同期として出す）
          const want = new Set(S.items.flatMap(x => (x.ph || []).map(p => p.id)));
          for (const id of want) {
            if (remote[photoName(id)]) {
              if (!(await o.photoGet(id))) {
                const g = await api("GET", q("/blobs/" + photoName(id)));
                if (!g.ok) throw new Error("photo " + g.status);
                await unpackPhoto(id, await open(DK, await g.arrayBuffer(), aad(photoName(id))));
              }
              continue;
            }
            const pk = await packPhoto(id); if (!pk) continue;
            const p = await api("PUT", q("/blobs/" + photoName(id)), await seal(DK, pk, aad(photoName(id))), { "If-None-Match": "*" });
            if (p.status === 413) { const j = await jsonOf(p); throw Object.assign(new Error("quota"), { j }); }
            if (!p.ok && p.status !== 412) throw new Error("photo " + p.status);
          }
          if (merged) o.setState(S);
          const mine = conflicts.filter(n => !cf.some(c => c.n === n && c.by !== st.dev));
          const body = { items: S.items, watch: S.watch, tomb: st.tomb, cf: cf.concat(mine.filter(n => !cf.some(c => c.n === n && c.by === st.dev)).map(n => ({ n, at: Date.now(), by: st.dev }))).slice(-20) };
          const needPut = merged || st.dirty || !rc || body.cf.length !== cf.length;
          if (needPut) {
            const h = rc ? { "If-Match": `"v${st.ver.catalog}"` } : { "If-None-Match": "*" };
            const p = await api("PUT", q("/blobs/catalog"), await seal(DK, enc.encode(JSON.stringify(body)), aad("catalog")), h);
            if (p.status === 412) { st.ver.catalog = -1; continue; }   // 別の端末が先に書いた：読み直して足し合わせる
            if (p.status === 413) { const j = await jsonOf(p); throw Object.assign(new Error("quota"), { j }); }
            if (!p.ok) throw new Error("http " + p.status);
            st.ver.catalog = (await p.json()).version;
          }
          await kPut(BK, JSON.parse(JSON.stringify(body))).catch(() => {});
          // どの品も使わなくなった写真は消す
          for (const b of list) if (b.name.startsWith("ph-") && !want.has(b.name.slice(3))) await api("DELETE", q("/blobs/" + b.name), null, { "If-Match": `"v${b.version}"` }).catch(() => {});
          if (gen === g0) st.dirty = false;   // 合わせている間に直した分は、次の回（again）で送る
          st.last = Date.now(); saveSt(); done = true;
          break;
        }
        if (!done) throw new Error("busy");
        if (o.getPrivate) await syncPrivate();
        retryN = 0; clearTimeout(retryT);
        if (conflicts.length) note = fill(t.conflict, { n: conflicts.length, names: conflicts.slice(0, 5).join("・") });
        state(st.dirty ? "pending" : "ok");
      } catch (e) {
        if (e && e.message === "quota") state("quota", fill(t.quota, { u: mb(e.j && e.j.usage), q: mb(e.j && e.j.quota) }));
        else if (!navigator.onLine) { state("offline"); retryLater(); }
        else if (!st.token) { DK = null; state("relogin"); draw(); }
        else { state("err", e && e.message || e); retryLater(); }
      } finally {
        busy = false;
        if (again) { again = false; setTimeout(sync, 500); }
      }
    }
    // 自分だけの品（Jimoto：旅の条件・診断の答え・飛行機など）：家族・旅の仲間と分けている目録とは別に、いつも自分のアカウントの「private」に、
    // パスキーから作った自分の鍵（KEK）で暗号にして預ける。仲間はこの箱を読めない（持ち主だけの名前。サーバーも owner を付けない呼び出しだけ）。
    // 形：{items: [{id, u, ...}]}。品ごとに新しい方（u）が勝つ。消すときは中身を空（v: null）にした品を新しい u で残す。
    async function syncPrivate() {
      const keys = await kGet(SK).catch(() => null); if (!keys || !keys.kek) return;
      const A = o.site + "/" + st.acc + "/private";
      for (let round = 0; round < 3; round++) {
        const lr = await api("GET", "/blobs"); if (!lr.ok) throw new Error("http " + lr.status);
        const rb = ((await lr.json()).blobs || []).find(b => b.name === "private");
        const L0 = o.getPrivate() || { items: [] };
        const byId = new Map((L0.items || []).map(x => [x.id, x]));
        let changedLocal = false, needPut = !rb || st.pdirty;
        if (rb && rb.version !== st.ver.private) {
          const g = await api("GET", "/blobs/private"); if (!g.ok) throw new Error("http " + g.status);
          const R = JSON.parse(dec.decode(await open(keys.kek, await g.arrayBuffer(), A)));
          const rIds = new Set();
          for (const r of R.items || []) {
            if (!r || !r.id) continue; rIds.add(r.id);
            const l = byId.get(r.id);
            if (!l || (r.u || 0) > (l.u || 0)) { byId.set(r.id, r); changedLocal = true; }
            else if ((l.u || 0) > (r.u || 0)) needPut = true;
          }
          for (const id of byId.keys()) if (!rIds.has(id)) needPut = true;
          st.ver.private = rb.version;
        } else if (rb && !needPut) {
          // サーバーは前回のまま：こちらで変わった品があれば送る
          needPut = (L0.items || []).some(x => (x.u || 0) > (st.plast || 0));
        }
        const out = { items: [...byId.values()] };
        if (changedLocal) o.setPrivate(out);
        if (needPut) {
          const h = rb ? { "If-Match": `"v${st.ver.private}"` } : { "If-None-Match": "*" };
          const p = await api("PUT", "/blobs/private", await seal(keys.kek, enc.encode(JSON.stringify(out)), A), h);
          if (p.status === 412) { st.ver.private = -1; continue; }
          if (p.status === 413) { const j = await jsonOf(p); throw Object.assign(new Error("quota"), { j }); }
          if (!p.ok) throw new Error("http " + p.status);
          st.ver.private = (await p.json()).version;
        }
        st.pdirty = false; st.plast = Date.now(); saveSt();
        return;
      }
      throw new Error("busy");
    }
    const mb = n => n ? (n / 1048576).toFixed(1) + " MB" : "—";
    const later = () => { gen++; st.dirty = true; saveSt(); note = ""; state(navigator.onLine ? "pending" : "offline"); clearTimeout(timer); timer = setTimeout(sync, 2500); };

    // ---------- 画面 ----------
    const info = () => `<details class="rs-info"><summary>${esc(t.info_h)}</summary><ul>${t.info.map(x => `<li>${esc(x)}</li>`).join("")}</ul>` + (PRIV ? `<p class="hint"><a href="${esc(PRIV)}">${esc(t.privacy)}</a></p>` : "") + `</details>`;
    async function draw() {
      const el = o.el; if (!el) return;
      if (!pkOK()) { el.innerHTML = `<p class="hint">${esc(t.no_pk)}</p>` + info(); return; }
      if (!st.token || !DK) {
        el.innerHTML = `<p>${esc(t.intro)}</p><p><button type="button" class="btn" data-rs="create">${esc(t.create)}</button> <button type="button" class="btn ghost" data-rs="login">${esc(t.login)}</button></p>` +
          `<p class="hint">${esc(t.lost)}</p>` + info();
        if (o.badge && o.badge.dataset.state !== "relogin") { state("local"); }
        return;
      }
      if (!me) { const r = await api("GET", "/me").catch(() => null); if (r && r.ok) me = await r.json(); }
      const left = me && me.account ? me.account.delete_after * 1000 - Date.now() : 1e12;
      const member = st.owner && st.owner !== st.acc;
      let fam = "";
      if (member) {
        fam = `<p class="hint">${esc(t.fam_in)}</p><p><button type="button" class="btn ghost" data-rs="leave">${esc(t.fam_leave)}</button></p>`;
      } else {
        const r = await api("GET", "/members").catch(() => null);
        const ms = r && r.ok ? ((await jsonOf(r)).members || []) : [];
        const max = me && me.quota ? me.quota.family : "";
        if (prevN >= 0 && ms.length !== prevN) lastLink = "";   // 人数が変わった＝渡したリンクは使われた（または外した）ので、古いリンクは出さない
        prevN = ms.length;
        fam = `<p class="hint">${esc(t.fam_note)}</p><p id="rs-famn">${esc(ms.length ? fill(t.fam_count, { n: ms.length, max }) : t.fam_none)}</p>` +
          (ms.length ? `<ul class="rs-mem">` + ms.map(m => `<li><span>${esc(fill(t.fam_row, { d: new Date(m.created * 1000).toLocaleDateString(L), id: m.id.slice(0, 6) }))}</span> <button type="button" class="btn ghost" data-rs="unshare" data-id="${esc(m.id)}">${esc(t.fam_remove)}</button></li>`).join("") + `</ul>` : "") +
          (t.fam_scope ? `<p class="hint" id="rs-famscope">${esc(t.fam_scope)}</p>` : "") +   // 家族に見えて直せる範囲（オーナーの決定 2027-01-01：全部を共有。品ごとの共有はない）
          `<p><button type="button" class="btn ghost" data-rs="fam">${esc(t.fam_make)}</button></p><p id="rs-famout" class="hint"></p>`;
      }
      el.innerHTML = `<p><button type="button" class="btn ghost" data-rs="retry" id="rs-retry" hidden>${esc(t.retry)}</button></p>` +
        (me ? `<p class="hint">${esc(fill(t.usage, { u: mb(me.usage.bytes), q: mb(me.quota.bytes) }))}</p>` : "") +
        (left < 90 * 864e5 ? `<p class="cat-warn">${esc(fill(t.warn_del, { d: new Date(me.account.delete_after * 1000).toLocaleDateString(L) }))}</p>` : "") +
        `<h4>${esc(t.fam_h)}</h4>` + fam +
        `<p class="hint">${esc(t.lost)}</p><p><button type="button" class="btn ghost" data-rs="logout">${esc(t.logout)}</button> <button type="button" class="ghost cat-clear" data-rs="del">${esc(t.del)}</button></p>` + info();
      showLink();
      const k = o.status.dataset.state; const rb = document.getElementById("rs-retry"); if (rb) rb.hidden = !["err", "offline", "pending", "quota"].includes(k);
    }
    async function signOut() {
      await api("POST", "/logout", {}).catch(() => {});
      st.token = ""; st.owner = ""; st.ver = {}; DK = null; me = null; note = ""; saveSt();
      await kDel(SK).catch(() => {}); await kDel(BK).catch(() => {});
    }
    // 家族の目録から外れた（外された・抜けた・持ち主がアカウントを消した）：自分の鍵に戻し、端末の品はそのまま自分のアカウントへ
    async function famLost(msg) {
      const keys = await kGet(SK).catch(() => null);
      const old = st.owner; st.owner = ""; st.ver = {}; st.dirty = true; saveSt();
      await kDel(BK).catch(() => {});
      try {
        if (old) await api("DELETE", "/blobs/fam-" + old, null, { "If-Match": `"v${await famVer(old)}"` }).catch(() => {});
        const r = await api("GET", "/blobs/key");
        if (!r.ok || !keys || !keys.kek) throw new Error("key " + r.status);
        const raw = await open(keys.kek, await r.arrayBuffer(), o.site + "/" + st.acc + "/key");
        DK = await crypto.subtle.importKey("raw", raw, "AES-GCM", true, ["encrypt", "decrypt"]);
        await kPut(SK, { dk: DK, kek: keys.kek });
      } catch (e) { await signOut(); }
      draw();
      await sync();
      say(msg);
    }
    async function famVer(owner) {
      const r = await api("GET", "/blobs"); if (!r.ok) return 0;
      const b = ((await r.json()).blobs || []).find(x => x.name === "fam-" + owner); return b ? b.version : 0;
    }
    o.el && o.el.addEventListener("click", async e => {
      const b = e.target.closest("[data-rs]"); if (!b) return;
      const k = b.dataset.rs;
      if (k === "create") create();
      else if (k === "login") login();
      else if (k === "retry") { retryN = 0; sync(); }
      else if (k === "logout") { await signOut(); say(""); draw(); }
      else if (k === "del") {
        if (!confirm(t.del_q)) return;
        const r = await api("DELETE", "/account").catch(() => null);
        if (r && r.ok) { st = { ver: {}, tomb: {}, contrib: st.contrib }; DK = null; me = null; saveSt(); await kDel(SK).catch(() => {}); await kDel(BK).catch(() => {}); say(t.deleted); draw(); }
        else fail(new Error(r ? "http " + r.status : "offline"));
      } else if (k === "fam") famMake();
      else if (k === "unshare") {
        if (!confirm(t.fam_remove_q)) return;
        const r = await api("DELETE", "/members/" + b.dataset.id).catch(() => null);
        if (r && r.ok) { await draw(); say(t.fam_removed); } else fail(new Error(r ? "http " + r.status : "offline"));
      } else if (k === "leave") {
        if (!confirm(t.fam_leave_q)) return;
        const r = await api("DELETE", "/members/" + st.owner).catch(() => null);
        if (r && r.ok) await famLost(t.fam_left); else fail(new Error(r ? "http " + r.status : "offline"));
      }
    });

    // ---------- 家族と分ける（目録の鍵を、リンクの # の後ろの合い言葉で包む） ----------
    async function famMake() {
      if (st.owner && st.owner !== st.acc) { say(t.fam_in); return; }
      try {
        const secret = crypto.getRandomValues(new Uint8Array(32));
        const wk = await hkdf(secret, "reed-sync share v1", o.site);
        const raw = new Uint8Array(await crypto.subtle.exportKey("raw", DK));
        const ownerId = st.owner || st.acc;
        const wrapped = await seal(wk, enc.encode(JSON.stringify({ o: ownerId, k: b64u(raw) })), o.site + "/share");
        const r = await api("POST", "/shares", { wrapped: b64u(wrapped) });
        const j = await jsonOf(r);
        if (!r.ok) { say(j.error === "family_full" ? t.fam_full : fill(t.err, { e: j.error || r.status, t: when(st.last) })); return; }
        const link = location.origin + location.pathname + "#rs-share=" + j.id + "." + b64u(secret);
        lastLink = link; showLink();
      } catch (e) { fail(e); }
    }
    function showLink() {
      const out = document.getElementById("rs-famout"); if (!out || !lastLink) return;
      const link = lastLink;
      {
        out.innerHTML = `${esc(t.fam_link)}<br><input type="text" readonly value="${esc(link)}" style="width:100%"> ` + (navigator.share ? `<button type="button" class="btn ghost" id="rs-famshare">${esc(t.share)}</button>` : "");
        const sb = document.getElementById("rs-famshare");
        if (sb) sb.addEventListener("click", () => navigator.share({ url: link }).catch(() => {}));
      }
    }
    async function famJoin(id, secret) {
      if (!st.token || !DK) { pending = [id, secret]; if (o.reveal) o.reveal(); say(t.fam_join + "：" + t.login + " / " + t.create); return; }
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
        await kDel(BK).catch(() => {});
        await sync();
        await draw(); say(t.fam_joined);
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
      if (DK) state(st.dirty ? "pending" : "ok");
      draw();
      const m = /#rs-share=([a-f0-9]{32})\.([A-Za-z0-9_-]{43})/.exec(location.hash);
      if (m) famJoin(m[1], m[2]);
      else if (DK) sync();
    })();
    // すでに目録を開いているタブに、家族のリンクを貼って開いたとき（# だけが変わり、読み直されない）
    addEventListener("hashchange", () => { const m = /#rs-share=([a-f0-9]{32})\.([A-Za-z0-9_-]{43})/.exec(location.hash); if (m) famJoin(m[1], m[2]); });
    addEventListener("online", () => { if (DK) sync(); });
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && DK) sync(); });

    return {
      changed: () => { if (DK) later(); },
      photoGone: () => { if (DK) later(); },
      itemGone: id => { st.tomb[id] = Date.now(); saveSt(); if (DK) later(); },
      editorOpened: (id) => contribButton(id),
      editorClosed: () => { curId = null; if (o.contribEl) o.contribEl.innerHTML = ""; },
      syncNow: sync,
      // 「この端末の目録を全部消す」：アカウントには残し、この端末ではログアウトする（しないと次の同期で戻ってくる）
      privateChanged: () => { st.pdirty = true; if (DK) later(); else saveSt(); },
      panelShown: () => { if (DK && st.token) { me = null; draw(); } },
      deviceCleared: async () => { if (st.token || DK) { clearTimeout(timer); await signOut(); st.tomb = {}; saveSt(); draw(); say(t.cleared_out); } }
    };
  }
  window.ReedSync = { attach, _test: { seal, open, hkdf, b64u, unb64u } };
})();
