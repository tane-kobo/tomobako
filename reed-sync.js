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
      create: "顔認証・指紋で新規登録", login: "ログイン（登録済みの方・別の端末）",
      no_prf: "この端末（ブラウザ）は、パスキーから暗号の鍵を作る仕組み（PRF）に対応していないため、アカウントに預けられません。これまでどおり、この端末の中に保存し、保存したファイルを保存してください。",
      no_pk: "この端末（ブラウザ）はパスキーに対応していません。これまでどおり、この端末の中に保存し、保存したファイルを保存してください。",
      saved: "この端末とアカウントに保存済み・最終同期 {t}", syncing: "アカウントと合わせています…", offline: "この端末に保存済み。つながったら、アカウントにも保存します。",
      err: "アカウントに保存できませんでした（{e}）。この端末には保存されています。", quota: "アカウントの容量がいっぱいです（{u} / {q}）。写真を減らしてください。",
      usage: "アカウントの使用量：{u} / {q}", logout: "この端末でログアウト", del: "アカウントを消す",
      del_q: "アカウントと、預けた目録・写真をすぐに全部消します。この端末の中の目録は残ります。消したものは戻せません。よろしいですか？", deleted: "アカウントを消しました。この端末の中の目録は残っています。",
      warn_del: "このアカウントは {d} に消えます（3年使われないアカウントは消します）。開くと延びます。",
      lost: "パスキー（顔認証・指紋の登録）をなくすと、預けた目録は私たちにも戻せません。iCloud キーチェーンや Google パスワードマネージャーに保存されたパスキーなら、スマホを買い替えても使えます。保存したファイルも時々保存してください。",
      privacy: "預かるもの・預からないもの", cancelled: "取りやめました。",
      fam_h: "家族と分ける", fam_make: "家族に渡すリンクを作る", fam_note: "リンクを開いた家族が、自分のアカウントでこの目録を見たり書き足したりできます。リンクは2日間・1回だけ使えます。鍵はリンクの # の後ろにだけあり、私たちには届きません。",
      fam_link: "このリンクを家族に送ってください（2日間・1回だけ）：", fam_join: "家族の目録に加わる", fam_joined: "家族の目録に加わりました。この端末の品も足し合わせました。", fam_bad: "このリンクは使えません（期限切れ・使用済み・別のサイト）。",
      fam_join_q: "家族の目録に加わると、この端末の目録はその目録と足し合わされます。よろしいですか？", fam_full: "家族の人数の上限です。", share: "送る",
      c_btn: "この品の情報を TOMOBAKO の改善に提供する", c_h: "改善に提供する内容（送る前に確かめてください）",
      c_note: "送るのは下で選んだものだけです。置き場所・手に入れた経緯・譲りたい人・メモ・アカウントは送りません。写真は撮った場所などの記録を消してから送ります。いつでも取り下げられます。写真を公開することはありません（公開するときは、写真ごとに別にお願いします）。",
      c_bg: "背景に家の中・人・住所の分かる物が写っていないか確かめてください。周りを切り取れます。", c_crop: "周りを切り取る", c_send: "この内容で送る", c_cancel: "送らない",
      c_done: "ありがとうございました。取り下げはこの端末の「提供した品」からできます。", c_err: "送れませんでした（{e}）。", c_list: "提供した品", c_withdraw: "取り下げる", c_gone: "取り下げました。",
      c_bonus: "お礼：アカウントの写真の容量 +{mb}MB を受け取る", c_bonus_ok: "写真の容量が増えました。", c_acq: "買った額も送る",
      f: { cat: "品目", sub: "細かい種類", maker: "作り手（推測）", marks: "印・箱の文字", cond: "状態", sold_price: "売れた額", sold_date: "売れた日", acq_price: "買った額" }
    },
    en: {
      intro: "Create a private account with just Face ID or a fingerprint. Your catalogue is encrypted on this device before it is stored, so we cannot read it. No name, email or password.",
      create: "Sign up with Face ID / fingerprint", login: "Log in (already signed up / another device)",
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
      create: "用臉部辨識・指紋註冊", login: "登入（已註冊・其他裝置）",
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
  TX["zh-Hans"] = {"intro": "只用脸部辨识或指纹，就能建立自己专用的账户。目录在这台装置上加密后才寄存，我们也无法读取内容。不需要姓名、电子邮件或密码。", "create": "用脸部识别・指纹注册", "login": "登录（已注册・其他设备）", "no_prf": "这个浏览器不支援用通行密钥产生加密金钥（PRF），因此无法使用账户。请照旧保存在这台装置上，并保存备份文件。", "no_pk": "这个浏览器不支援通行密钥。请照旧保存在这台装置上，并保存备份文件。", "saved": "已保存在这台装置和账户・最后同步 {t}", "syncing": "正在与账户同步…", "offline": "已保存在这台装置。连线后也会保存到账户。", "err": "无法保存到账户（{e}）。已保存在这台装置。", "quota": "账户容量已满（{u} / {q}）。请减少照片。", "usage": "账户使用量：{u} / {q}", "logout": "在这台装置登出", "del": "删除账户", "del_q": "会立即删除账户和寄存的目录・照片。这台装置上的目录会保留。删除后无法复原。确定吗？", "deleted": "已删除账户。这台装置上的目录仍在。", "warn_del": "这个账户将于 {d} 删除（3年未使用的账户会删除）。开启后会延长。", "lost": "若遗失通行密钥，寄存的目录连我们也无法复原。保存在 iCloud 钥匙串或 Google 密码管理器的通行密钥，换手机也能使用。也请不时保存备份文件。", "privacy": "寄存什么・不寄存什么", "cancelled": "已取消。", "fam_h": "与家人共用", "fam_make": "建立给家人的连结", "fam_note": "开启连结的家人可用自己的账户查看并补充这份目录。连结2天内可用1次。金钥只在连结的 # 之后，不会传到我们这里。", "fam_link": "请把这个连结传给家人（2天・1次）：", "fam_join": "加入家人的目录", "fam_joined": "已加入家人的目录，并合并了这台装置上的物品。", "fam_bad": "这个连结无法使用（已过期・已使用・其他网站）。", "fam_join_q": "加入后，这台装置上的目录会与家人的目录合并。确定吗？", "fam_full": "家人人数已达上限。", "share": "传送", "c_btn": "提供这件物品的资讯，协助改善 TOMOBAKO", "c_h": "要提供的内容（传送前请确认）", "c_note": "只传送下方勾选的项目。存放位置・取得经过・继承人・备注・账户都不会传送。照片会先删除拍摄地点等记录。可随时撤回。照片不会公开（若要公开，会另外逐张征求同意）。", "c_bg": "请确认背景没有拍到屋内・人物或可看出地址的东西。可以裁掉周围。", "c_crop": "裁掉周围", "c_send": "以此内容传送", "c_cancel": "不传送", "c_done": "谢谢。可在这台装置的“已提供的物品”撤回。", "c_err": "无法传送（{e}）。", "c_list": "已提供的物品", "c_withdraw": "撤回", "c_gone": "已撤回。", "c_bonus": "谢礼：领取账户照片容量 +{mb}MB", "c_bonus_ok": "照片容量已增加。", "c_acq": "也传送购入价格", "f": {"cat": "品类", "sub": "细类", "maker": "作者（推测）", "marks": "款识・箱上文字", "cond": "状态", "sold_price": "售出金额", "sold_date": "售出日期", "acq_price": "购入价格"}};   // 繁體から OpenCC（t2s）で作って確認

  // 同期の状態・家族の範囲・利用者への明示（2027-01 の試験 D-20270101-02 で足した。中身は実際の動きに合わせる：tools/sync_e2e.js で確かめる）
  const TX2 = {
    ja: {
      saved: "保存済み（この端末とアカウント）・最終同期 {t}", never: "まだ",
      pending: "未同期の変更があります（この端末には保存済み）。まもなくアカウントに保存します。",
      offline: "通信がないため未同期です。この端末には保存済みで、つながったら自動でアカウントに保存します。最終同期 {t}",
      err: "アカウントに保存できませんでした（{e}）。この端末には保存済みですが、未同期です。自動でやり直します。最終同期 {t}",
      relogin: "ログインの期限が切れました。「ログイン」を押すと、未同期の変更もアカウントに保存します。",
      h_login: "ログイン",
      h_menu: "アカウントのメニュー",
      m_acct: "アカウント",
      m_fam: "家族",
      m_recovery: "復元コード",
      m_logout: "ログアウト",
      s_reg: "新規登録",
      s_login: "ログイン",
      s_reg_h: "顔認証・指紋で登録",
      s_reg_p: "ボタンを押して、いつものように顔認証か指紋をするだけです。名前・メール・パスワードは要りません。スマホを替えても、履歴を消しても、目録は消えません。",
      s_nick: "ニックネーム（なくても大丈夫）",
      s_nick_note: "この端末の中だけに保存します。",
      s_reg_go: "顔認証・指紋で登録する",
      s_login_h: "ログイン",
      s_login_go: "顔認証・指紋でログイン",
      s_login_qr: "別のスマホ・パソコンでログイン（QRコード）",
      s_qr_note: "このあと出る画面で「別の端末を使う」などを選び、登録したスマホで QR コードを読み取ります。",
      close: "閉じる",
      done_reg: "登録しました。これで消えても戻せます。",
      done_login: "ログインしました。",
      done_logout: "ログアウトしました。この端末の目録はそのまま見られます。",
      hello: "{n} さん",
      local_only: "この端末だけに保存中（履歴を消すと消えます）",
      local_cta: "アカウントを作る",
      gate_create: "無料でアカウントを作る（顔認証・指紋で1タップ）",
      gate_login: "アカウントをお持ちの方：ログイン",
      gate_h: "わが家の目録をはじめましょう",
      gate_p: "スマホを変えても・履歴を消しても、記録が戻ります。家族と一緒に見られます。", gate_fine: "名前・メール・パスワードは要りません。", h_reg: "新規登録",
      gate_skip: "アカウントなしで試す（この端末の中だけ・消えることがあります）",
      gate_skip2: "アカウントなしで使う（この端末の中だけ）",
      gate_pc: "パソコンでは、Windows Hello・Mac の Touch ID や、スマホで QR コードを読み取る方法で作れることがあります（使えるかは、押したときに確かめます）。",
      gate_no_pk: "この端末では、顔認証・指紋で保存場所を作れません。アカウントなしで使えます。目録が消えないよう、「ファイルに保存・送る」で時々ファイルに残してください。",
      gate_no_prf: "この端末では、顔認証・指紋で保存場所を作れませんでした。アカウントなしで使えます。目録が消えないよう、「ファイルに保存・送る」で時々ファイルに残してください。",
      gate_more: "くわしく",
      retry: "今すぐ同期する",
      fam_scope: "招いた家族は、この目録のすべて（品・写真・置き場所・メモ）を見て、直したり消したりできます。",
      conflict: "{n}件の品で、ほかの端末（家族）と同じ項目を同時に直していました。後から直した方を残しました：{names}",
      fam_count: "この目録を共有している家族：{n}人（上限 {max}人）", fam_none: "まだだれとも共有していません。",
      fam_row: "{d} に加わった家族（番号 {id}）", fam_remove: "共有をやめる",
      fam_remove_q: "この家族との共有をやめますか？相手はこの目録をアカウントから開けなくなります。ただし、相手の端末にすでにある品・写真や、相手が保存した保存したファイルは消せません。",
      fam_removed: "共有をやめました。",
      fam_in: "家族の目録に参加しています（品と写真は、目録の持ち主のアカウントに保存されます）。家族を招けるのは持ち主だけです。",
      fam_leave: "家族の目録から抜ける",
      fam_leave_q: "家族の目録から抜けますか？この端末の目録（家族の品を含む）はこの端末に残り、このあとは自分のアカウントに保存されます。家族の目録に戻るには、もう一度招いてもらいます。",
      fam_left: "家族の目録から抜けました。この端末の品は残っています。",
      fam_gone: "家族の目録の持ち主が共有をやめたか、アカウントを消したため、家族の目録を開けなくなりました。この端末の品は残っていて、このあとは自分のアカウントに保存します。",
      cleared_out: "この端末から消し、この端末ではログアウトしました。アカウントには残っています（「ログイン」で戻せます）。",
      info_h: "保存のしくみと注意（はじめにお読みください）",
      info: [
        "保存する場所：目録と写真は、まずこの端末（ブラウザ）の中に保存します。アカウントを作ると、この端末で暗号にしてから、日本のレンタルサーバー（エックスサーバー）にも預けます。私たちにも中身は読めません。",
        "同期するもの：品の情報（名前・品目・寸法・置き場所・メモ・金額など）、写真、「ウォッチ」の一覧。同期しないもの：保存したファイル、改善に提供した記録、この端末の表示の設定。",
        "最後に同期した時刻：目録の一覧の上と、この欄のいちばん上に出ます。「未同期」と出ているあいだは、変更はこの端末にだけあります。通信がない・サーバーにつながらないときは、自動でやり直します。",
        "保存したファイル：上の「ファイルに保存・送る」で、写真も入った1つのファイルを作れます。暗号にしていないので、ご自分で保管してください。読み込むと、いまの目録に足し合わせます。アカウントを使っていても、時々保存してください。",
        "使える端末の目安：iPhone・iPad・Mac の Safari 18 以降（iCloud キーチェーンのパスキー）、Android・パソコンの新しい Chrome（Google パスワードマネージャーのパスキー）。パスキーを保存する仕組みの対応も要るため、使えるかどうかはアカウントを作るときに確かめ、使えない端末ではそう表示してアカウントを作りません。実際の端末での確認は試験中です。",
        "機種を変えるとき：同じパスキー（iCloud キーチェーン・Google パスワードマネージャーで移ったもの）で「ログイン」を押すと、写真ごと戻ります。ブラウザのデータを消したときも同じです。",
        "パスキーをなくしたとき：私たちは鍵を持っていないので戻せませんが、家族に招き直してもらう・復元コード・保存したファイルのどれかで戻せます。",
        "家族と分ける範囲：招いた家族は、この目録のすべての品・写真・置き場所・メモを見て、直したり消したりできます（品ごとに分ける機能はありません）。招くリンクは2日間・1回だけ使えます。共有をやめたり、家族が抜けたりしても、相手の端末にすでにある品・写真や、相手が保存した保存したファイルは消せません。",
        "同時に直したとき：違う項目なら両方を残します。同じ項目なら、後から直した方を残し、画面でお知らせします。",
        "消すこと：「アカウントを消す」で、預けた目録・写真・パスキーの登録をすぐに全部消します。家族と共有していれば、家族はこの目録を開けなくなります（家族の端末にある品は残ります）。この端末の目録は残ります。サーバーの会社のバックアップに、暗号のまま最大14日残ることがあります。3年使われないアカウントも消します（90日前からお知らせします）。「この端末の目録を全部消す」は、この端末だけを消してログアウトし、アカウントには残します。"
      ]
    },
    en: {
      saved: "Saved (this device and your account) · last sync {t}", never: "never",
      pending: "Changes not yet synced (saved on this device). Saving to your account shortly.",
      offline: "Not synced: no connection. Saved on this device; it will sync automatically when you are back online. Last sync {t}",
      err: "Could not save to your account ({e}). Saved on this device but not synced. Retrying automatically. Last sync {t}",
      relogin: "Your sign-in has expired. Tap \"Log in\" and unsynced changes will be saved to your account.",
      h_login: "Log in",
      h_menu: "Account menu",
      m_acct: "Account",
      m_fam: "Family",
      m_recovery: "Recovery code",
      m_logout: "Log out",
      s_reg: "Sign up",
      s_login: "Log in",
      s_reg_h: "Sign up with Face ID / fingerprint",
      s_reg_p: "Tap the button and use Face ID or your fingerprint as usual. No name, email or password. Your catalogue stays safe when you change phones or clear your history.",
      s_nick: "Nickname (optional)",
      s_nick_note: "Kept on this device only.",
      s_reg_go: "Sign up with Face ID / fingerprint",
      s_login_h: "Log in",
      s_login_go: "Log in with Face ID / fingerprint",
      s_login_qr: "Log in with another phone or computer (QR code)",
      s_qr_note: "On the next screen, choose something like \"Use another device\" and scan the QR code with the phone you signed up on.",
      close: "Close",
      done_reg: "You're signed up. Now you can always get it back.",
      done_login: "You're logged in.",
      done_logout: "Logged out. The catalogue on this device is still here.",
      hello: "{n}",
      local_only: "Saved on this device only (clearing your history deletes it)",
      local_cta: "Create an account",
      gate_create: "Create a free account (one tap with Face ID / fingerprint)",
      gate_login: "Already have an account? Log in",
      gate_h: "Let's start your family catalogue",
      gate_p: "Change phones or clear your history, and your records come back. Your family can see them too.", gate_fine: "No name, email or password needed.", h_reg: "Sign up",
      gate_skip: "Try without an account (this device only · may be lost)",
      gate_skip2: "Use without an account (this device only)",
      gate_pc: "On a computer, Windows Hello, Touch ID on a Mac, or scanning a QR code with your phone may work (we check when you tap the button).",
      gate_no_pk: "This device can't make a Face ID / fingerprint account. You can use it without an account. So you don't lose your catalogue, save a file now and then with \"Save to a file or send\".",
      gate_no_prf: "This device couldn't make a Face ID / fingerprint account. You can use it without an account. So you don't lose your catalogue, save a file now and then with \"Save to a file or send\".",
      gate_more: "More details",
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
      cleared_out: "Deleted from this device and signed out here. Everything is still in your account (\"Log in\" brings it back).",
      info_h: "How saving works (please read first)",
      info: [
        "Where it is kept: your catalogue and photos are saved on this device (in the browser) first. With an account, they are encrypted on this device and then also stored on a rental server in Japan (Xserver). We cannot read them.",
        "What syncs: piece details (name, type, size, location, notes, prices and so on), photos and your watchlist. What does not: backup files, records of contributions, and display settings on this device.",
        "Last sync: shown above the list and at the top of this section. While it says \"not synced\", changes exist only on this device. If there is no connection or the server cannot be reached, it retries automatically.",
        "Backup files: \"Save to a file or send\" above makes one file with all photos. It is not encrypted, so keep it somewhere safe. Importing it merges it into the current catalogue. Save one now and then even if you use an account.",
        "Devices that should work: Safari 18 or later on iPhone, iPad and Mac (passkeys in iCloud Keychain), and recent Chrome on Android and computers (passkeys in Google Password Manager). The password manager must support it too, so this is checked when you create the account; on devices that cannot, we say so and no account is created. Testing on real devices is still in progress.",
        "Changing phones: tap \"Log in\" with the same passkey (moved via iCloud Keychain or Google Password Manager) and everything comes back, photos included. The same applies after clearing browser data.",
        "If you lose your passkey: we cannot restore it because we do not have the key, but a family re-invite, a recovery code or a backup file can.",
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
      relogin: "登入已過期。按「登入」後，尚未同步的變更也會保存到帳戶。",
      h_login: "登入",
      h_menu: "帳戶選單",
      m_acct: "帳戶",
      m_fam: "家人",
      m_recovery: "復原碼",
      m_logout: "登出",
      s_reg: "註冊",
      s_login: "登入",
      s_reg_h: "用臉部辨識・指紋註冊",
      s_reg_p: "按下按鈕，像平常一樣用臉部辨識或指紋即可。不需要姓名、電子郵件或密碼。換手機或清除瀏覽紀錄，目錄都不會消失。",
      s_nick: "暱稱（可不填）",
      s_nick_note: "只保存在這台裝置。",
      s_reg_go: "用臉部辨識・指紋註冊",
      s_login_h: "登入",
      s_login_go: "用臉部辨識・指紋登入",
      s_login_qr: "用其他手機・電腦登入（QR 碼）",
      s_qr_note: "在接下來的畫面選擇「使用其他裝置」等，再用註冊時的手機掃描 QR 碼。",
      close: "關閉",
      done_reg: "已註冊。這樣就算刪除了也能復原。",
      done_login: "已登入。",
      done_logout: "已登出。這台裝置上的目錄仍可查看。",
      hello: "{n}",
      local_only: "只存在這台裝置（清除瀏覽紀錄會消失）",
      local_cta: "建立帳戶",
      gate_create: "免費建立帳戶（用臉部辨識・指紋，一鍵完成）",
      gate_login: "已有帳戶：登入",
      gate_h: "開始建立我家的目錄",
      gate_p: "換手機或清除瀏覽紀錄，紀錄都會回來。也能和家人一起看。", gate_fine: "不需要姓名、電子郵件或密碼。", h_reg: "註冊",
      gate_skip: "不建立帳戶先試用（只存在這台裝置・可能會消失）",
      gate_skip2: "不建立帳戶使用（只存在這台裝置）",
      gate_pc: "在電腦上，可能可以用 Windows Hello、Mac 的 Touch ID，或用手機掃描 QR 碼建立（按下時會確認能否使用）。",
      gate_no_pk: "這台裝置無法用臉部辨識・指紋註冊。可以不建立帳戶使用。為了不讓目錄消失，請不時用「存成檔案・傳送」存成檔案。",
      gate_no_prf: "這台裝置無法用臉部辨識・指紋註冊。可以不建立帳戶使用。為了不讓目錄消失，請不時用「存成檔案・傳送」存成檔案。",
      gate_more: "詳細說明",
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
      cleared_out: "已從這台裝置刪除，並在這台裝置登出。帳戶裡仍保留（按「登入」即可復原）。",
      info_h: "保存的方式與注意事項（請先閱讀）",
      info: [
        "保存的位置：目錄和照片先保存在這台裝置（瀏覽器）裡。建立帳戶後，會在這台裝置上加密，再寄存到日本的租用伺服器（Xserver）。我們也無法讀取內容。",
        "會同步的內容：物品資訊（名稱・品類・尺寸・存放位置・備註・金額等）、照片、「關注清單」。不會同步的內容：備份檔、提供改善的紀錄、這台裝置的顯示設定。",
        "最後同步時間：顯示在目錄清單上方和這一欄的最上方。顯示「尚未同步」時，變更只在這台裝置上。沒有連線或連不上伺服器時，會自動重試。",
        "備份檔：用上方的「存成檔案・傳送」可以建立包含照片的單一檔案。檔案沒有加密，請自行妥善保管。讀取後會合併到目前的目錄。即使使用帳戶，也請不時保存。",
        "可使用的裝置（參考）：iPhone・iPad・Mac 的 Safari 18 以後（iCloud 鑰匙圈的通行密鑰），Android・電腦的新版 Chrome（Google 密碼管理工具的通行密鑰）。也需要保存通行密鑰的服務支援，因此會在建立帳戶時確認；無法使用的裝置會顯示說明，不會建立帳戶。實際裝置的確認仍在測試中。",
        "更換手機時：用同一個通行密鑰（經 iCloud 鑰匙圈・Google 密碼管理工具轉移）按「登入」，連同照片一起復原。清除瀏覽器資料後也一樣。",
        "遺失通行密鑰時：我們沒有金鑰所以無法復原，但可用家人重新邀請・復原碼・備份檔案找回。",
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
      relogin: "登录已过期。按“登录”后，尚未同步的变更也会保存到账户。",
      h_login: "登录",
      h_menu: "账户菜单",
      m_acct: "账户",
      m_fam: "家人",
      m_recovery: "恢复码",
      m_logout: "退出登录",
      s_reg: "注册",
      s_login: "登录",
      s_reg_h: "用脸部识别・指纹注册",
      s_reg_p: "按下按钮，像平常一样用脸部识别或指纹即可。不需要姓名、电子邮件或密码。换手机或清除浏览记录，目录都不会消失。",
      s_nick: "昵称（可不填）",
      s_nick_note: "只保存在这台设备。",
      s_reg_go: "用脸部识别・指纹注册",
      s_login_h: "登录",
      s_login_go: "用脸部识别・指纹登录",
      s_login_qr: "用其他手机・电脑登录（二维码）",
      s_qr_note: "在接下来的画面选择“使用其他设备”等，再用注册时的手机扫描二维码。",
      close: "关闭",
      done_reg: "已注册。这样就算删除了也能恢复。",
      done_login: "已登录。",
      done_logout: "已退出登录。这台设备上的目录仍可查看。",
      hello: "{n}",
      local_only: "只存在这台设备（清除浏览记录会消失）",
      local_cta: "创建账户",
      gate_create: "免费创建账户（用脸部识别・指纹，一键完成）",
      gate_login: "已有账户：登录",
      gate_h: "开始建立我家的目录",
      gate_p: "换手机或清除浏览记录，记录都会回来。也能和家人一起看。", gate_fine: "不需要姓名、电子邮件或密码。", h_reg: "注册",
      gate_skip: "不建立账户先试用（只存在这台设备・可能会消失）",
      gate_skip2: "不建立账户使用（只存在这台设备）",
      gate_pc: "在电脑上，可能可以用 Windows Hello、Mac 的 Touch ID，或用手机扫描二维码建立（按下时会确认能否使用）。",
      gate_no_pk: "这台设备无法用脸部识别・指纹注册。可以不建立账户使用。为了不让目录消失，请不时用“储存・传送备份”存成文件。",
      gate_no_prf: "这台设备无法用脸部识别・指纹注册。可以不建立账户使用。为了不让目录消失，请不时用“储存・传送备份”存成文件。",
      gate_more: "详细说明",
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
      cleared_out: "已从这台设备删除，并在这台设备登出。账户里仍保留（按“登录”即可恢复）。",
      info_h: "保存的方式与注意事项（请先阅读）",
      info: [
        "保存的位置：目录和照片先保存在这台设备（浏览器）里。建立账户后，会在这台设备上加密，再寄存到日本的租用服务器（Xserver）。我们也无法读取内容。",
        "会同步的内容：物品信息（名称・品类・尺寸・存放位置・备注・金额等）、照片、“关注清单”。不会同步的内容：备份文件、提供改善的记录、这台设备的显示设置。",
        "最后同步时间：显示在目录列表上方和这一栏的最上方。显示“尚未同步”时，变更只在这台设备上。没有连线或连不上服务器时，会自动重试。",
        "备份文件：用上方的“储存・传送备份”可以建立包含照片的单一文件。文件没有加密，请自行妥善保管。读取后会合并到目前的目录。即使使用账户，也请不时保存。",
        "可使用的设备（参考）：iPhone・iPad・Mac 的 Safari 18 以后（iCloud 钥匙串的通行密钥），Android・电脑的新版 Chrome（Google 密码管理器的通行密钥）。也需要保存通行密钥的服务支持，因此会在建立账户时确认；无法使用的设备会显示说明，不会建立账户。实际设备的确认仍在测试中。",
        "更换手机时：用同一个通行密钥（经 iCloud 钥匙串・Google 密码管理器转移）按“登录”，连同照片一起恢复。清除浏览器数据后也一样。",
        "遗失通行密钥时：我们没有密钥所以无法恢复，但可用家人重新邀请・恢复码・备份文件找回。",
        "与家人共用的范围：受邀的家人可以查看、修改、删除这份目录的所有物品・照片・存放位置・备注（无法按物品分开共用）。邀请链接2天内可用1次。即使停止共用或家人退出，对方设备上已有的物品・照片，以及对方保存的备份文件，都无法删除。",
        "同时修改时：修改不同项目时，两边都会保留。修改相同项目时，保留较晚的修改，并在画面上告知。",
        "删除：按“删除账户”会立即删除寄存的目录・照片・通行密钥的登录。若与家人共用，家人将无法开启这份目录（家人设备上的物品会保留）。这台设备上的目录会保留。服务器公司的备份中，最多可能以加密状态保留14天。3年未使用的账户也会删除（90天前开始通知）。“删除这台设备上的整份目录”只会清除这台设备并登出，账户里仍保留。"
      ]
    }
  };
  Object.keys(TX2).forEach(k => Object.assign(TX[k], TX2[k]));
  // 復元コード（2027-01-01 オーナー「パソコンで操作する人にはどうしたらいいのですか？」）。パスキーが使えない端末でも、コードでアカウントを開く
  const TX3 = {
    ja: {
      lost: "顔認証の登録をなくしても、家族に招き直してもらう・復元コード・保存したファイルのどれかで戻せます。",   // 2027-01-01 第2回：戻し方3つを短く
      fam_in: "家族の目録に参加しています（品と写真は、目録の持ち主のアカウントに保存されます）。あなたも家族を招けます。外せるのは持ち主だけです。", fam_by: "{who} が招待", fam_you: "あなた", fam_ownr: "持ち主", fam_idn: "番号 {id}", fam_self: "あなた（{d} に加わった）", fam_reinv: "顔認証の登録をなくした家族（持ち主も）は、新しく登録してこのリンクを開けば、また同じ目録を見られます。", nudge_h: "もしものために", nudge_p: "スマホをなくしても戻せるように、どちらか1つをしておくと安心です。", nudge_fam: "家族を招く", nudge_code: "復元コードを控える", nudge_later: "あとで", nudge_famok: "家族がいるので、もしものときも戻せます（家族に招き直してもらえます）。", rec3: "もしものときの戻し方は3つです：① 家族に招き直してもらう ② 復元コード ③ 目録の「ファイルに保存」で保存したファイル。", code_kept: "控えました。これでパソコンや別の端末からも開けます。",
      code_slip: "あなたの復元コード", code_why: "パソコンや別の端末で開くときに使います。人に見せないでください（カードの暗証番号と同じ）。", code_ps: "印刷する／保存する", code_more: "くわしく", code_once: "この欄を閉じると、コードはもう表示されません。なくしたときは、アカウントの欄で作り直せます。", login_qr: "別の端末でQRコードが出たら、アカウントを作ったスマホのカメラで読み取ってください。", code_noph: "最初のスマホが手元にないとき",
      code_h: "復元コード（パソコン・別の端末で開くため）",
      code_what: "復元コードがあれば、顔認証・指紋が使えないパソコンや別の端末でも、このアカウントを開けます。コードを持っている人はだれでも中身をすべて開けるので、銀行のカードの暗証番号と同じように、人に見せず大切に保管してください。私たちはコードを預かっていないため、なくしても教えられません。家族は、それぞれ自分のアカウントで自分のコードを作れます。",
      code_none: "復元コードはまだありません。",
      code_have: "復元コード：{d} に作成済み（コードそのものは、もう表示できません）。",
      code_make: "復元コードを作る", code_remake: "復元コードを作り直す", code_off: "復元コードを無効にする",
      code_remake_q: "新しい復元コードを作ると、今のコードは使えなくなります。よろしいですか？",
      code_off_q: "復元コードを無効にしますか？このあとは、パスキー（顔認証・指紋）でしか開けなくなります。",
      code_offed: "復元コードを無効にしました。",
      code_new: "これがあなたの復元コードです。この欄を閉じると、もう表示できません。印刷するか保存して、人に見せず大切に保管してください。",
      code_print: "印刷する", code_save: "ファイルに保存", code_copy: "コピー", code_done: "控えました（閉じる）", code_copied: "コピーしました。",
      code_filetxt: "{site} の復元コード（{d} 作成）\n\n{code}\n\nこのコードを持っている人は、アカウントの中身をすべて開けます。銀行のカードの暗証番号と同じように、人に見せず大切に保管してください。\n開くとき：{url} の「復元コードで開く」",
      code_login: "復元コードで開く（パソコンなど）",
      code_in: "復元コード（25文字。ハイフン・空白はあってもなくても大丈夫です）",
      code_go: "開く",
      code_bad: "復元コードが違います。もう一度確かめてください。",
      code_typo: "復元コードの文字が足りないか、打ち間違いがあります（25文字）。",
      code_slow: "試した回数が多すぎます。10分ほど待ってから、もう一度お試しください。",
      code_opened: "復元コードで開きました。",
      code_pk_hint: "この端末で顔認証・指紋（Windows Hello・Touch ID など）が使えるなら、「この端末用のパスキーを足す」を押すと、次からはコードなしで開けます。",
      pk_add: "この端末用のパスキーを足す",
      pk_added: "この端末用のパスキーを足しました。次からは顔認証・指紋で開けます。",
      pk_noprf: "この端末では、パスキーを足せませんでした。これからも復元コードで開いてください。",
      other_pk: "このパスキーでは、このアカウントの鍵を開けません。「復元コードで開く」で開いてから、「この端末用のパスキーを足す」を押してください。",
      no_prf_code: "復元コードを持っていれば、「復元コードで開く」で使えます。",
      code_info: "復元コード：パソコンなど顔認証・指紋が使えない端末では、アカウントを作ったときに表示される「復元コード」（25文字）で開けます。コードを持っている人はだれでも中身をすべて開けるので、銀行のカードの暗証番号と同じように保管してください。私たちはコードを預かっていません（サーバーにあるのは、コードで包んだ鍵と、コードを確かめるための印だけ）。作り直す・無効にするは、アカウントの欄からいつでもできます。家族はそれぞれ自分のコードを持てます。"
    },
    en: {
      lost: "If you lose your Face ID / fingerprint sign-in, you can get back in with a family re-invite, a recovery code or a backup file.",   // 2027-01-01 第2回：戻し方3つを短く
      fam_in: "You are in a family catalogue (pieces and photos are stored in the owner's account). You can invite family too. Only the owner can remove people.", fam_by: "invited by {who}", fam_you: "you", fam_ownr: "the owner", fam_idn: "no. {id}", fam_self: "You (joined on {d})", fam_reinv: "A family member who lost their Face ID / fingerprint sign-in (the owner too) can sign up again and open this link to see the same catalogue.", nudge_h: "Just in case", nudge_p: "Do one of these so you can get it back if you lose your phone.", nudge_fam: "Invite family", nudge_code: "Keep a recovery code", nudge_later: "Later", nudge_famok: "You share with family, so you can get it back if you lose your phone (they can invite you again).", rec3: "Three ways to get it back: 1) a family member invites you again, 2) a recovery code, 3) a backup file (saved with \"Save a backup\").", code_kept: "Kept. You can now open the account on a computer or another device too.",
      code_slip: "Your recovery code", code_why: "Use it to open the account on a computer or another device. Keep it private, like a card PIN.", code_ps: "Print / save", code_more: "More details", code_once: "Once you close this box the code will not be shown again. If you lose it, you can make a new one in the account section.", login_qr: "If a QR code appears on another device, scan it with the camera of the phone you made the account on.", code_noph: "I don't have the first phone",
      code_h: "Recovery code (to open on a computer or another device)",
      code_what: "With a recovery code you can open this account on a computer or any device without Face ID or a fingerprint. Anyone who has the code can open everything, so keep it private and safe, like the PIN of a bank card. We do not keep the code, so we cannot tell you if you lose it. Family members can each make their own code in their own account.",
      code_none: "No recovery code yet.",
      code_have: "Recovery code: made on {d} (the code itself can no longer be shown).",
      code_make: "Make a recovery code", code_remake: "Make a new recovery code", code_off: "Turn off the recovery code",
      code_remake_q: "Making a new recovery code stops the current one from working. Continue?",
      code_off_q: "Turn off the recovery code? After this, the account can only be opened with a passkey (Face ID / fingerprint).",
      code_offed: "The recovery code was turned off.",
      code_new: "This is your recovery code. Once you close this box it cannot be shown again. Print it or save it, and keep it private and safe.",
      code_print: "Print", code_save: "Save to a file", code_copy: "Copy", code_done: "I have kept it (close)", code_copied: "Copied.",
      code_filetxt: "Recovery code for {site} (made {d})\n\n{code}\n\nAnyone who has this code can open everything in the account. Keep it private and safe, like the PIN of a bank card.\nTo open: \"Open with a recovery code\" at {url}",
      code_login: "Open with a recovery code (computer etc.)",
      code_in: "Recovery code (25 characters; hyphens and spaces are optional)",
      code_go: "Open",
      code_bad: "That recovery code is not right. Please check it again.",
      code_typo: "The recovery code is too short or has a typo (25 characters).",
      code_slow: "Too many tries. Please wait about 10 minutes and try again.",
      code_opened: "Opened with the recovery code.",
      code_pk_hint: "If this device has Face ID, a fingerprint or Windows Hello / Touch ID, tap \"Add a passkey for this device\" and next time you can open it without the code.",
      pk_add: "Add a passkey for this device",
      pk_added: "A passkey for this device was added. Next time you can open it with Face ID or a fingerprint.",
      pk_noprf: "A passkey could not be added on this device. Keep using the recovery code here.",
      other_pk: "This passkey cannot unlock this account's key. Open with the recovery code first, then tap \"Add a passkey for this device\".",
      no_prf_code: "If you have a recovery code, you can use \"Open with a recovery code\".",
      code_info: "Recovery code: on computers and devices without Face ID or a fingerprint, you can open the account with the 25-character recovery code shown when the account is made. Anyone who has the code can open everything, so keep it like the PIN of a bank card. We do not keep the code (the server only has the key locked with the code and a marker to check it). You can make a new one or turn it off at any time from the account section. Family members can each have their own code."
    },
    "zh-Hant": {
      lost: "即使遺失臉部辨識・指紋登錄，也能用家人重新邀請・復原碼・備份檔案其中一種方式找回。",   // 2027-01-01 第2回：戻し方3つを短く
      fam_in: "你正在使用家人的目錄（物品和照片保存在目錄擁有者的帳戶）。你也可以邀請家人。只有擁有者可以移除家人。", fam_by: "{who} 邀請", fam_you: "你", fam_ownr: "擁有者", fam_idn: "編號 {id}", fam_self: "你（{d} 加入）", fam_reinv: "遺失臉部辨識・指紋登錄的家人（包括擁有者），重新註冊後開啟這個連結，就能再看到同一份目錄。", nudge_h: "以防萬一", nudge_p: "為了手機遺失時也能找回，建議做好其中一項。", nudge_fam: "邀請家人", nudge_code: "保存復原碼", nudge_later: "以後再說", nudge_famok: "你有家人一起使用，萬一時也能找回（請家人重新邀請你）。", rec3: "萬一時有3種找回方式：① 請家人重新邀請 ② 復原碼 ③ 備份檔案（用「存成檔案・傳送」保存的檔案）。", code_kept: "已保存。現在也能在電腦或其他裝置開啟。",
      code_slip: "你的復原碼", code_why: "在電腦或其他裝置開啟時使用。請不要給別人看（和卡片密碼一樣）。", code_ps: "列印／儲存", code_more: "詳細說明", code_once: "關閉這一欄後，復原碼就不會再顯示。遺失時，可以在帳戶欄重新建立。", login_qr: "在其他裝置出現 QR 碼時，請用建立帳戶的手機相機掃描。", code_noph: "手邊沒有第一支手機時",
      code_h: "復原碼（在電腦・其他裝置開啟用）",
      code_what: "有復原碼，即使在無法使用臉部辨識・指紋的電腦或其他裝置，也能開啟這個帳戶。任何持有復原碼的人都能開啟全部內容，請像銀行卡的密碼一樣，不給別人看並妥善保管。我們沒有保存復原碼，遺失了也無法告訴你。家人可以在各自的帳戶建立自己的復原碼。",
      code_none: "尚未建立復原碼。",
      code_have: "復原碼：已於 {d} 建立（復原碼本身無法再顯示）。",
      code_make: "建立復原碼", code_remake: "重新建立復原碼", code_off: "停用復原碼",
      code_remake_q: "建立新的復原碼後，目前的復原碼將無法使用。確定嗎？",
      code_off_q: "要停用復原碼嗎？之後只能用通行密鑰（臉部辨識・指紋）開啟。",
      code_offed: "已停用復原碼。",
      code_new: "這是你的復原碼。關閉這一欄後就無法再顯示。請列印或儲存，不給別人看並妥善保管。",
      code_print: "列印", code_save: "存成檔案", code_copy: "複製", code_done: "已保存（關閉）", code_copied: "已複製。",
      code_filetxt: "{site} 的復原碼（{d} 建立）\n\n{code}\n\n持有這個復原碼的人可以開啟帳戶的全部內容。請像銀行卡的密碼一樣，不給別人看並妥善保管。\n開啟方式：在 {url} 按「用復原碼開啟」",
      code_login: "用復原碼開啟（電腦等）",
      code_in: "復原碼（25個字元，有沒有連字號・空格都可以）",
      code_go: "開啟",
      code_bad: "復原碼不正確，請再確認一次。",
      code_typo: "復原碼的字元不足或有打錯（25個字元）。",
      code_slow: "嘗試次數太多。請等約10分鐘後再試。",
      code_opened: "已用復原碼開啟。",
      code_pk_hint: "如果這台裝置可以使用臉部辨識・指紋（Windows Hello・Touch ID 等），按「為這台裝置新增通行密鑰」，下次就不需要復原碼。",
      pk_add: "為這台裝置新增通行密鑰",
      pk_added: "已為這台裝置新增通行密鑰。下次可用臉部辨識・指紋開啟。",
      pk_noprf: "無法在這台裝置新增通行密鑰。在這台裝置請繼續用復原碼開啟。",
      other_pk: "這個通行密鑰無法開啟這個帳戶的金鑰。請先「用復原碼開啟」，再按「為這台裝置新增通行密鑰」。",
      no_prf_code: "如果有復原碼，可以用「用復原碼開啟」來使用。",
      code_info: "復原碼：在電腦等無法使用臉部辨識・指紋的裝置，可以用建立帳戶時顯示的復原碼（25個字元）開啟。任何持有復原碼的人都能開啟全部內容，請像銀行卡的密碼一樣保管。我們沒有保存復原碼（伺服器上只有用復原碼鎖住的金鑰，以及確認用的標記）。隨時可以在帳戶欄重新建立或停用。家人可以各自持有自己的復原碼。"
    },
    "zh-Hans": {
      lost: "即使丢失脸部识别・指纹登录，也能用家人重新邀请・恢复码・备份文件其中一种方式找回。",   // 2027-01-01 第2回：戻し方3つを短く
      fam_in: "你正在使用家人的目录（物品和照片保存在目录拥有者的账户）。你也可以邀请家人。只有拥有者可以移除家人。", fam_by: "{who} 邀请", fam_you: "你", fam_ownr: "拥有者", fam_idn: "编号 {id}", fam_self: "你（{d} 加入）", fam_reinv: "丢失脸部识别・指纹登录的家人（包括拥有者），重新注册后打开这个链接，就能再看到同一份目录。", nudge_h: "以防万一", nudge_p: "为了手机丢失时也能找回，建议做好其中一项。", nudge_fam: "邀请家人", nudge_code: "保存恢复码", nudge_later: "以后再说", nudge_famok: "你有家人一起使用，万一时也能找回（请家人重新邀请你）。", rec3: "万一时有3种找回方式：① 请家人重新邀请 ② 恢复码 ③ 备份文件（用“储存备份”保存的文件）。", code_kept: "已保存。现在也能在电脑或其他设备开启。",
      code_slip: "你的恢复码", code_why: "在电脑或其他设备开启时使用。请不要给别人看（和卡片密码一样）。", code_ps: "打印／保存", code_more: "详细说明", code_once: "关闭这一栏后，恢复码就不会再显示。遗失时，可以在账户栏重新建立。", login_qr: "在其他设备出现二维码时，请用建立账户的手机相机扫描。", code_noph: "手边没有第一部手机时",
      code_h: "恢复码（在电脑・其他设备开启用）",
      code_what: "有恢复码，即使在无法使用脸部识别・指纹的电脑或其他设备，也能开启这个账户。任何持有恢复码的人都能开启全部内容，请像银行卡的密码一样，不给别人看并妥善保管。我们没有保存恢复码，遗失了也无法告诉你。家人可以在各自的账户建立自己的恢复码。",
      code_none: "尚未建立恢复码。",
      code_have: "恢复码：已于 {d} 建立（恢复码本身无法再显示）。",
      code_make: "建立恢复码", code_remake: "重新建立恢复码", code_off: "停用恢复码",
      code_remake_q: "建立新的恢复码后，目前的恢复码将无法使用。确定吗？",
      code_off_q: "要停用恢复码吗？之后只能用通行密钥（脸部识别・指纹）开启。",
      code_offed: "已停用恢复码。",
      code_new: "这是你的恢复码。关闭这一栏后就无法再显示。请打印或保存，不给别人看并妥善保管。",
      code_print: "打印", code_save: "存成文件", code_copy: "复制", code_done: "已保存（关闭）", code_copied: "已复制。",
      code_filetxt: "{site} 的恢复码（{d} 建立）\n\n{code}\n\n持有这个恢复码的人可以开启账户的全部内容。请像银行卡的密码一样，不给别人看并妥善保管。\n开启方式：在 {url} 按“用恢复码开启”",
      code_login: "用恢复码开启（电脑等）",
      code_in: "恢复码（25个字符，有没有连字号・空格都可以）",
      code_go: "开启",
      code_bad: "恢复码不正确，请再确认一次。",
      code_typo: "恢复码的字符不足或有打错（25个字符）。",
      code_slow: "尝试次数太多。请等约10分钟后再试。",
      code_opened: "已用恢复码开启。",
      code_pk_hint: "如果这台设备可以使用脸部识别・指纹（Windows Hello・Touch ID 等），按“为这台设备添加通行密钥”，下次就不需要恢复码。",
      pk_add: "为这台设备添加通行密钥",
      pk_added: "已为这台设备添加通行密钥。下次可用脸部识别・指纹开启。",
      pk_noprf: "无法在这台设备添加通行密钥。在这台设备请继续用恢复码开启。",
      other_pk: "这个通行密钥无法开启这个账户的密钥。请先“用恢复码开启”，再按“为这台设备添加通行密钥”。",
      no_prf_code: "如果有恢复码，可以用“用恢复码开启”来使用。",
      code_info: "恢复码：在电脑等无法使用脸部识别・指纹的设备，可以用建立账户时显示的恢复码（25个字符）开启。任何持有恢复码的人都能开启全部内容，请像银行卡的密码一样保管。我们没有保存恢复码（服务器上只有用恢复码锁住的密钥，以及确认用的标记）。随时可以在账户栏重新建立或停用。家人可以各自持有自己的恢复码。"
    }
  };
  Object.keys(TX3).forEach(k => Object.assign(TX[k], TX3[k]));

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
  // 復元コード：24文字（Crockford の32文字。0/O・1/I/L・U を紛らわしくない形に）＝120ビット＋確かめの1文字。5文字ずつ区切って見せる
  const CB = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
  const hex = u => Array.from(u, b => b.toString(16).padStart(2, "0")).join("");
  async function hkdfBits(raw, info, salt, n) {
    const base = await crypto.subtle.importKey("raw", raw, "HKDF", false, ["deriveBits"]);
    return new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt: enc.encode(salt), info: enc.encode(info) }, base, n));
  }
  async function codeChk(s) { const h = new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode("reed-sync code " + s))); return CB[h[0] & 31]; }
  async function codeNew() { let s = ""; for (const b of crypto.getRandomValues(new Uint8Array(24))) s += CB[b & 31]; return s + await codeChk(s); }
  const codeNorm = x => String(x || "").toUpperCase().replace(/O/g, "0").replace(/[IL]/g, "1").replace(/[^0-9A-Z]/g, "");
  const codeShow = c => c.match(/.{1,5}/g).join("-");
  async function codeOK(c) { return c.length === 25 && [...c].every(x => CB.includes(x)) && await codeChk(c.slice(0, 24)) === c[24]; }
  // コードから端末の中で作る：探す印（rid）・確かめる印（rv）・鍵を包む鍵（wk）。サーバーに渡すのは rid と rv だけ（サーバーはその要約を持つ）
  async function codeKeys(c, site) {
    const ikm = enc.encode(c.slice(0, 24));
    return { rid: hex(await hkdfBits(ikm, "reed-sync code id v1", site, 128)), rv: hex(await hkdfBits(ikm, "reed-sync code verify v1", site, 256)), wk: await hkdf(ikm, "reed-sync code wrap v1", site) };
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
    let famN = -1;   // 家族の人数（持ち主なら招いた人数、家族なら家族の一覧の人数。まだ分からなければ -1）
    // 来た回数（ブラウザを開き直すごとに1。アカウントがある端末だけ）：もしもの備えの知らせを「2回目に来たとき」に出すため
    try { if (st.token && !sessionStorage.getItem("rs_v_" + o.site)) { sessionStorage.setItem("rs_v_" + o.site, "1"); st.visits = (st.visits || 0) + 1; localStorage.setItem(SK, JSON.stringify(st)); } } catch (e) { /* なし */ }
    let DK = null, busy = false, again = false, timer = 0, me = null, pending = null, retryN = 0, retryT = 0, note = "", gen = 0, lastLink = "", prevN = -1;
    const SALT = enc.encode("reed-sync prf v1 " + o.site);
    const BK = SK + ":base";   // 最後にサーバーと合っていた目録（同時に直したときに、どちらが何を変えたかを見分ける）
    const status0 = o.status.textContent;   // ページに最初から書いてある文（作り直した時の「準備中」など）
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
      else if (!o.status.textContent.trim() || o.status.textContent === status0) { o.status.textContent = txt; o.status.dataset.state = k; }   // 作り直した時の「準備中」の文や空のときだけ（消した・取り消したの知らせは残す）
      if (o.badge) { o.badge.textContent = txt; o.badge.dataset.state = k; o.badge.hidden = false; }
      // アカウントを作る前だけ、一覧の上の注意の隣に「アカウントを作る」を出す（押すとアカウントの欄へ。サイトが o.cta を渡したとき）
      if (o.cta) { o.cta.hidden = k !== "local"; const cb = o.cta.querySelector("button") || o.cta; if (cb.textContent !== t.local_cta) cb.textContent = t.local_cta; }
      drawHead();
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
      return { publicKey: Object.assign({}, k, { challenge: unb64u(k.challenge), user: Object.assign({}, k.user, { id: unb64u(k.user.id) }), excludeCredentials: (k.excludeCredentials || []).map(c => ({ type: c.type, id: unb64u(c.id) })), extensions: { prf: { eval: { first: SALT } } } }) };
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
      return { j, prf, id: cred.id };
    }
    // 自分のデータの鍵（own）から作る鍵：家族の鍵の控え（famd-）と、自分だけの箱（private）。パスキーでも復元コードでも同じ鍵になる
    const ownKey = (raw, what) => hkdf(raw, "reed-sync " + what + " v2", o.site);
    const credTag = async id => hex(new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(id)))).slice(0, 16);
    async function useAccount(j, prf, isNew, credId) {
      if (!prf) { await api("POST", "/logout", {}).catch(() => {}); st.token = ""; saveSt(); throw new Error("no_prf"); }
      st.token = j.token; st.acc = j.account.id; me = j; saveSt();
      const kek = await hkdf(prf, "reed-sync kek v1", o.site);
      // データの鍵（DK）：初めてならここで作り、パスキーから作った鍵（KEK）で包んで「key」として預ける。あとから足したパスキーは「key-<印>」
      let raw = null;
      if (credId) {
        const kn = "key-" + await credTag(credId);
        const r0 = await api("GET", "/blobs/" + kn);
        if (r0.ok) raw = await open(kek, await r0.arrayBuffer(), o.site + "/" + st.acc + "/" + kn).catch(() => null);
      }
      if (!raw) {
        const r = await api("GET", "/blobs/key");
        if (r.ok) raw = await open(kek, await r.arrayBuffer(), o.site + "/" + st.acc + "/key").catch(() => { throw new Error("other_pk"); });
        else if (r.status === 404) {
          raw = crypto.getRandomValues(new Uint8Array(32));
          const p = await api("PUT", "/blobs/key", await seal(kek, raw, o.site + "/" + st.acc + "/key"), { "If-None-Match": "*" });
          if (!p.ok) throw new Error("key " + p.status);
        } else throw new Error("key " + r.status);
      }
      await openOwn(raw, kek, isNew);
    }
    // 自分のデータの鍵が分かったあと（パスキー・復元コードのどちらでも）：家族の目録に加わっていればその鍵へ、同期を始める
    async function openOwn(raw, kek, isNew) {
      const own = await crypto.subtle.importKey("raw", raw, "AES-GCM", true, ["encrypt", "decrypt"]);
      const fk = await ownKey(raw, "fam");
      let use = raw;
      // 家族の目録に加わっているときは、その鍵（famd-<持ち主>。古い形は自分の KEK で包んだ fam-<持ち主>）を使う。別の端末では預けた控えから思い出す
      const lr = await api("GET", "/blobs");
      const names = lr.ok ? ((await lr.json()).blobs || []).map(b => b.name) : [];
      if (!st.owner) { const f = names.find(n => /^famd?-[a-f0-9]{32}$/.test(n)); if (f) st.owner = f.replace(/^famd?-/, ""); }
      if (st.owner && st.owner !== st.acc) {
        let fr = null;
        if (names.includes("famd-" + st.owner)) { const f = await api("GET", "/blobs/famd-" + st.owner); if (f.ok) fr = await open(fk, await f.arrayBuffer(), o.site + "/" + st.acc + "/famd-" + st.owner).catch(() => null); }
        if (!fr && kek && names.includes("fam-" + st.owner)) {
          const f = await api("GET", "/blobs/fam-" + st.owner);
          if (f.ok) fr = await open(kek, await f.arrayBuffer(), o.site + "/" + st.acc + "/fam-" + st.owner).catch(() => null);
          if (fr) await api("PUT", "/blobs/famd-" + st.owner, await seal(fk, fr, o.site + "/" + st.acc + "/famd-" + st.owner), { "If-None-Match": "*" }).catch(() => {});   // 復元コードでも開けるように控える
        }
        if (fr) use = fr; else st.owner = "";
      }
      DK = await crypto.subtle.importKey("raw", use, "AES-GCM", true, ["encrypt", "decrypt"]);
      await kPut(SK, { dk: DK, own });
      await kDel(BK).catch(() => {});
      st.ver = {}; st.dirty = true; saveSt();
      if (isNew) state("syncing");
      await sync();
      draw();
      if (act) {
        closeSheet(); toast(act === "reg" ? t.done_reg : act === "code" ? t.code_opened : t.done_login);
        act = "";
      }
      if (pending) { const pnd = pending; pending = null; famJoin(pnd[0], pnd[1]); }
    }
    let act = "";   // いま押したのが登録（reg）かログイン（login）か：終わったあとの知らせを分ける
    async function ownRaw() { const k = await kGet(SK).catch(() => null); return k && k.own ? new Uint8Array(await crypto.subtle.exportKey("raw", k.own)) : null; }

    // ---------- 復元コード ----------
    let shownCode = "";   // 作った直後だけ画面に出す（保存しない。閉じたら消える）
    async function codeSetup(auto) {
      if (!auto && me && me.recovery && me.recovery.code && !confirm(t.code_remake_q)) return;
      try {
        const raw = await ownRaw(); if (!raw || !st.token) throw new Error("login");
        const c = await codeNew(), k = await codeKeys(c, o.site);
        const wrapped = b64u(await seal(k.wk, raw, o.site + "/" + st.acc + "/code"));
        const r = await api("POST", "/recovery", { rid: k.rid, rv: k.rv, wrapped });
        const j = await jsonOf(r);
        if (!r.ok) throw new Error(j.error || "http " + r.status);
        me = Object.assign(me || {}, j); shownCode = c; st.codeMine = true; st.codeKept = false; saveSt();
        await draw();
        codeSheet(auto);
      } catch (e) {
        if (auto) { closeSheet(); if (/http 404/.test(String(e && e.message))) return; }   // 復元コードの口がまだ無いサーバー：登録はできているので、黙って閉じる（設定からあとで作れる）
        fail(e);
      }
    }
    async function codeLogin() {
      const inp = (sheet && sheet.querySelector("#rs-codein")) || document.getElementById("rs-codein"); const c = codeNorm(inp && inp.value);
      if (!await codeOK(c)) { say(t.code_typo); return; }
      try {
        const k = await codeKeys(c, o.site);
        const r = await fetch(o.api + "/recovery/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ rid: k.rid, rv: k.rv }), credentials: "omit", cache: "no-store", mode: "cors" });
        const j = await jsonOf(r);
        if (r.status === 429) { say(t.code_slow); return; }
        if (!r.ok) { say(j.error === "bad_code" ? t.code_bad : fill(t.err, { e: j.error || r.status, t: when(st.last) })); return; }
        st.token = j.token; st.acc = j.account.id; me = j; saveSt();
        const raw = await open(k.wk, unb64u(j.wrapped), o.site + "/" + st.acc + "/code");
        if (inp) inp.value = "";
        act = "code";
        await openOwn(raw, null, true);
        say(t.code_opened + (pkOK() ? " " + t.code_pk_hint : ""));
      } catch (e) { fail(e); }
    }
    async function pkAdd() {
      if (!pkOK()) { say(t.no_pk); return; }
      try {
        const raw = await ownRaw(); if (!raw) throw new Error("login");
        const r = await api("POST", "/passkeys/options", {});
        if (!r.ok) throw new Error("http " + r.status);
        const opts = await r.json();
        const cred = await navigator.credentials.create(toCreate(opts));
        const res = cred.getClientExtensionResults ? cred.getClientExtensionResults() : {};
        if (!res.prf || res.prf.enabled === false) { say(t.pk_noprf); return; }   // 鍵を作れないパスキーは登録しない（登録すると、開けないパスキーが増えるだけ）
        let prf = res.prf.results && res.prf.results.first;
        if (!prf) {   // 作るときに鍵を返さない端末は、もう一度だけ（このパスキーを名指しで）
          const g = await navigator.credentials.get({ publicKey: { challenge: crypto.getRandomValues(new Uint8Array(32)), rpId: opts.publicKey.rp.id, allowCredentials: [{ type: "public-key", id: cred.rawId }], userVerification: "required", extensions: { prf: { eval: { first: SALT } } } } }).catch(() => null);
          const gr = g && g.getClientExtensionResults ? g.getClientExtensionResults() : {};
          prf = gr.prf && gr.prf.results && gr.prf.results.first;
          if (!prf) { say(t.pk_noprf); return; }
        }
        const v = await api("POST", "/passkeys/verify", regBody(cred));
        const j = await jsonOf(v);
        if (!v.ok) throw new Error(j.error || "http " + v.status);
        const kek = await hkdf(prf, "reed-sync kek v1", o.site);
        const kn = "key-" + await credTag(cred.id);
        const p = await api("PUT", "/blobs/" + kn, await seal(kek, raw, o.site + "/" + st.acc + "/" + kn), { "If-None-Match": "*" });
        if (!p.ok) throw new Error("key " + p.status);
        me = Object.assign(me || {}, j); await draw(); say(t.pk_added);
      } catch (e) { fail(e); }
    }
    function codeBox() {
      if (!shownCode) return "";
      return `<div id="rs-code" class="rs-code" role="group" aria-label="${esc(t.code_slip)}"><p class="rs-codet">${esc(t.code_slip)}</p>` +
        `<p class="rs-codev" id="rs-codev" translate="no" aria-label="${esc(codeShow(shownCode).split("").join(" "))}">${shownCode.match(/.{5}/g).map(g => `<span>${esc(g)}</span>`).join(" ")}</p><p>${esc(t.code_why)}</p>` +
        `<p><button type="button" class="rs-sh-go" data-rs="code_print">${esc(t.code_ps)}</button></p><p><button type="button" class="rs-sh-b2" data-rs="code_done">${esc(t.code_done)}</button></p>` +
        `<details class="rs-more"><summary>${esc(t.code_more)}</summary><p class="hint">${esc(t.code_once)}</p><p class="hint">${esc(t.code_what)}</p>` +
        `<p class="rs-code2"><button type="button" class="rs-sh-b2" data-rs="code_save">${esc(t.code_save)}</button><button type="button" class="rs-sh-b2" data-rs="code_copy">${esc(t.code_copy)}</button></p></details></div>`;
    }
    function codeText() {
      const d = new Date().toLocaleDateString(L);
      return fill(t.code_filetxt, { site: document.title.split(/[|｜\-–—]/)[0].trim() || location.hostname, d, code: codeShow(shownCode), url: location.origin + location.pathname });
    }
    function codeAct(k) {
      if (k === "code_done") { st.codeKept = true; saveSt(); closeSheet(); toast(t.code_kept); say(t.code_kept); return; }
      if (!shownCode) return;
      st.codeKept = true; saveSt();   // 印刷・保存・コピーのどれかをした
      if (k === "code_copy") { (navigator.clipboard ? navigator.clipboard.writeText(codeShow(shownCode)) : Promise.reject()).then(() => say(t.code_copied)).catch(() => { const v = document.getElementById("rs-codev"); if (v) getSelection().selectAllChildren(v); }); }
      else if (k === "code_save") {
        const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([codeText()], { type: "text/plain;charset=utf-8" }));
        a.download = "recovery-code-" + o.site + ".txt"; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
      } else if (k === "code_print") {
        const w = window.open("", "_blank", "noopener=no,width=600,height=700"); if (!w) return;
        w.document.write(`<!doctype html><meta charset="utf-8"><title>${esc(t.code_h)}</title><pre style="font:16px/1.7 system-ui,sans-serif;white-space:pre-wrap;padding:24px">${esc(codeText()).replace(esc(codeShow(shownCode)), `<b style="font:700 26px/1.4 ui-monospace,monospace;letter-spacing:.08em">${esc(codeShow(shownCode))}</b>`)}</pre>`);
        w.document.close(); w.focus(); w.print();
      }
    }
    const CODE = !!(window.crypto && crypto.subtle && o.api);
    // 復元コードで入る所（ログインの画面の中）。「最初のスマホが手元にないとき」を押すと開く
    function codeLoginBox(open) {
      return `<details class="rs-codelogin" id="rs-codelogin"${open ? " open" : ""}><summary>${esc(t.code_noph)}</summary><p><label for="rs-codein">${esc(t.code_in)}</label><br>` +
        `<input type="text" id="rs-codein" autocomplete="off" autocapitalize="characters" spellcheck="false" inputmode="text" maxlength="40" translate="no"> <button type="button" class="btn rs-sh-go" data-rs="code_go">${esc(t.code_go)}</button></p></details>`;
    }
    // 復元コードを見せる画面（登録した直後・作り直したとき）。携帯の暗証番号の紙のように：大きな字・ひと言・ボタン1つ
    function codeSheet(auto) {
      openSheet("code");
      sheet.innerHTML = `<div class="rs-sh-box"><div class="rs-sh-top"><h2 id="rs-sh-h">${esc(auto ? t.done_reg : t.code_slip)}</h2><button type="button" class="rs-sh-x" data-sh="close" aria-label="${esc(t.close)}">×</button></div>` +
        codeBox() + `<p class="rs-sh-msg" role="status"></p></div>`;
      const f = sheet.querySelector("[data-rs=code_print]"); if (f) f.focus();
    }
    // はじめの画面・アカウントの欄の「最初のスマホが手元にないとき」→ ログインの画面で復元コードの欄を開く
    function codeOpen() {
      openSheet("login");
      const d = sheet.querySelector("#rs-codelogin"); if (d) d.open = true;
      const i = sheet.querySelector("#rs-codein"); if (i) i.focus();
    }
    // ---------- もしもの備えの知らせ（一度だけ。3品目を足したとき・2回目に来たとき、早いほう） ----------
    // 登録は顔認証だけで終わらせ、備え（家族を招く・復元コード）はあとで一度だけ聞く。家族がいれば「家族がいるので戻せます」とだけ言う。
    function nudge() {
      if (st.nudged || !(st.token && DK) || !me || !CODE || shownCode || (sheet && !sheet.hidden)) return;
      const n = o.itemCount ? o.itemCount() : 0;
      if (!((st.visits || 0) >= 2 || (st.nbase != null && n >= 3 && n > st.nbase))) return;   // 品の数で出すのは、この端末で登録して、そのあと品を足したときだけ
      const member = st.owner && st.owner !== st.acc;
      if (famN < 0 && !member) return;   // 家族の人数が分かってから
      const fam = member || famN > 0, has = me.recovery && me.recovery.code;
      st.nudged = true; saveSt();
      if (has) return;   // もう復元コードがある
      css();
      let el = document.getElementById("rs-nudge");
      if (!el) { el = document.createElement("div"); el.id = "rs-nudge"; el.className = "rs-nudge noprint"; el.setAttribute("role", "region"); el.setAttribute("aria-label", t.nudge_h); document.body.appendChild(el); el.addEventListener("click", nudgeClick); }
      el.innerHTML = `<p class="rs-nh">${esc(t.nudge_h)}</p>` +
        (fam ? `<p>${esc(t.nudge_famok)}</p><details class="rs-nmore"><summary>${esc(t.code_more)}</summary><p class="rs-nfine">${esc(t.rec3)}</p><p><button type="button" class="rs-nb2" data-nd="code">${esc(t.nudge_code)}</button></p></details>`
             : `<p>${esc(t.nudge_p)}</p><p class="rs-nbs"><button type="button" class="rs-nb1" data-nd="fam">${esc(t.nudge_fam)}</button><button type="button" class="rs-nb2" data-nd="code">${esc(t.nudge_code)}</button></p>` +
               `<details class="rs-nmore"><summary>${esc(t.code_more)}</summary><p class="rs-nfine">${esc(t.rec3)}</p></details>`) +
        `<p class="rs-nlater"><button type="button" class="rs-nb3" data-nd="later">${esc(t.nudge_later)}</button></p>`;
      el.hidden = false;
      const ts = document.getElementById("rs-toast"); if (ts) ts.hidden = true;   // 重ねない
    }
    function nudgeClick(e) {
      const b = e.target.closest("[data-nd]"); if (!b) return;
      const el = document.getElementById("rs-nudge"); if (el) el.hidden = true;
      const k = b.dataset.nd;
      if (k === "code") codeSetup(false);
      else if (k === "fam") { panel("fam"); setTimeout(() => { const f = document.querySelector("#rs-famout") && document.querySelector("[data-rs=fam]"); if (f) f.focus(); }, 400); }
    }
    function codeSettings() {
      const rc = me && me.recovery, has = rc && rc.code;
      // やさしい知らせ：コードが無いとき・この端末で作ったのに控えずに閉じた（画面を離れた）とき。控えたら出さない
      return `<h4 id="rs-codeh">${esc(t.code_h)}</h4>` + `<p class="hint">${esc(has ? fill(t.code_have, { d: new Date(rc.code * 1000).toLocaleDateString(L) }) : t.code_none)}</p>` +
        `<details class="rs-more"><summary>${esc(t.code_more)}</summary><p class="hint">${esc(t.code_what)}</p></details>` +
        `<p><button type="button" class="btn ghost" data-rs="code_make">${esc(has ? t.code_remake : t.code_make)}</button>` + (has ? ` <button type="button" class="btn ghost" data-rs="code_off">${esc(t.code_off)}</button>` : "") +
        (pkOK() ? ` <button type="button" class="btn ghost" data-rs="pk_add">${esc(t.pk_add)}</button>` : "") + `</p>`;
    }
    async function create() {
      act = "reg";
      if (!pkOK()) { say(t.no_pk); return; }
      try {
        if (PublicKeyCredential.getClientCapabilities) {
          const cap = await PublicKeyCredential.getClientCapabilities().catch(() => ({}));
          if (cap && cap["extension:prf"] === false) { noPrf = true; drawGate(); say(t.no_prf); return; }
        }
        const r = await api("POST", "/register/options", {});
        if (!r.ok) throw new Error("http " + r.status);
        const cred = await navigator.credentials.create(toCreate(await r.json()));
        const res = cred.getClientExtensionResults ? cred.getClientExtensionResults() : {};
        if (!res.prf || res.prf.enabled === false) {   // PRF の無い認証器：作った分は消して、端末だけのままにする
          const v0 = await api("POST", "/register/verify", regBody(cred)); const j0 = await jsonOf(v0);
          if (v0.ok) { st.token = j0.token; await api("DELETE", "/account").catch(() => {}); st.token = ""; saveSt(); }
          noPrf = true; drawGate(); say(t.no_prf); return;
        }
        const v = await api("POST", "/register/verify", regBody(cred));
        const j = await jsonOf(v);
        if (!v.ok) throw new Error(j.error || "http " + v.status);
        st.token = j.token; st.acc = j.account.id; saveSt();
        let prf = res.prf.results && res.prf.results.first;
        if (!prf) { const g = await loginFlow(); prf = g.prf; Object.assign(j, g.j); }   // 作るときに鍵を返さない端末は、もう一度だけ顔認証
        // 登録は顔認証だけで終わる（2027-01-01 オーナー「復元コード面倒では」）。もしもの備え（家族・復元コード）は、あとで一度だけ知らせる（nudge）
        st.nbase = o.itemCount ? o.itemCount() : 0; st.visits = 1; try { sessionStorage.setItem("rs_v_" + o.site, "1"); } catch (e) { /* なし */ }
        await useAccount(j, prf, true, cred.id);
      } catch (e) { fail(e); }
    }
    function regBody(cred) {
      const r = cred.response;
      return { id: cred.id, clientDataJSON: b64u(r.clientDataJSON), authenticatorData: b64u(r.getAuthenticatorData()), publicKey: b64u(r.getPublicKey()), alg: r.getPublicKeyAlgorithm() };
    }
    async function login() {
      act = "login";
      if (!pkOK()) { say(t.no_pk); return; }
      try { const g = await loginFlow(); await useAccount(g.j, g.prf, true, g.id); } catch (e) { fail(e); }
    }
    function fail(e) {
      const m = String(e && (e.message || e.name) || e);
      if (e && e.name === "NotAllowedError") { say(t.cancelled); return; }
      if (m === "no_prf") { noPrf = true; drawGate(); }
      say(m === "no_prf" ? t.no_prf + " " + t.no_prf_code : m === "other_pk" ? t.other_pk : fill(t.err, { e: m.slice(0, 60), t: when(st.last) }));
    }
    function say(s) {
      o.status.textContent = s;
      const gm = o.gate && !o.gate.hidden && o.gate.querySelector(".rs-gate-msg");   // はじめの画面にも知らせる（作れない理由は画面そのものが言い直すので、むずかしい文は重ねない）
      if (gm) gm.textContent = s === t.no_prf || s === t.no_pk ? "" : s;
      const sm = sheet && !sheet.hidden && sheet.querySelector(".rs-sh-msg");
      if (sm) { if (s === t.no_prf || s === t.no_pk) openSheet(sheetTab); else sm.textContent = s; }
    }

    // ---------- 右上の「ログイン」・人のマークのメニュー・「新規登録／ログイン」の画面（よくあるサイトと同じ形。2027-01-01 オーナー、docs/UX_PRINCIPLES.md） ----------
    // サイトが o.headerAt（この要素の前に入れる）を渡したときだけ。見た目は下の CSS（部品の中だけで完結。サイトの色の変数があれば使う）。
    let hd = null, sheet = null, sheetTab = "reg", lastFocus = null;
    const ICON = '<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><circle cx="12" cy="8.5" r="4" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M4.5 20.5c1.2-4 4.2-6 7.5-6s6.3 2 7.5 6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
    function css() {
      if (document.getElementById("rs-css")) return;
      const c = document.createElement("style"); c.id = "rs-css";
      c.textContent = `/* サイトの button の決まりより強くする（クラスを重ねる） */.rs-hd{position:relative;display:flex;align-items:center}
.rs-hd.rs-hd.rs-hd .rs-hd-in{min-height:44px;min-width:44px;padding:0 14px;border:1px solid currentColor;border-radius:999px;background:transparent;color:inherit;font:inherit;font-size:15px;font-weight:600;cursor:pointer;white-space:nowrap}
.rs-hd.rs-hd.rs-hd .rs-hd-reg{min-height:44px;min-width:44px;padding:0 12px;margin-right:6px;border:1px solid var(--ink,#1c1a17);border-radius:999px;background:var(--ink,#1c1a17);color:#fff;font:inherit;font-size:15px;font-weight:700;cursor:pointer;white-space:nowrap}
@media (max-width:420px){.rs-hd.rs-hd.rs-hd .rs-hd-reg,.rs-hd.rs-hd.rs-hd .rs-hd-in{padding:0 10px;font-size:14px}.rs-hd.rs-hd.rs-hd .rs-hd-reg{margin-right:4px}}
.rs-hd.rs-hd.rs-hd .rs-hd-me{width:44px;height:44px;border-radius:50%;border:1px solid currentColor;background:transparent;color:inherit;display:grid;place-items:center;cursor:pointer;padding:0}
.rs-hd.rs-hd.rs-hd .rs-menu{position:absolute;right:0;top:calc(100% + 6px);min-width:220px;background:#fff;color:#222;border:1px solid #d9d4cc;border-radius:12px;box-shadow:0 8px 28px rgba(0,0,0,.16);padding:6px;z-index:1000}
.rs-hd.rs-hd.rs-hd .rs-menu .rs-me{padding:10px 12px 6px;font-size:14px;color:#666;border-bottom:1px solid #eee;margin-bottom:4px}
.rs-hd.rs-hd.rs-hd .rs-menu button{display:block;width:100%;min-height:48px;text-align:left;background:none;border:0;border-radius:8px;padding:0 12px;font:inherit;font-size:16px;color:inherit;cursor:pointer}
.rs-hd.rs-hd.rs-hd .rs-menu button:hover,.rs-hd.rs-hd.rs-hd .rs-menu button:focus-visible{background:#f3efe8}.rs-hd.rs-hd.rs-hd .rs-menu .rs-danger{color:#a3261b}
.rs-sheet{position:fixed;inset:0;z-index:10000;background:rgba(0,0,0,.45);display:flex;align-items:flex-end;justify-content:center}
.rs-sheet[hidden]{display:none}
.rs-sheet.rs-sheet.rs-sheet .rs-sh-box{background:#fff;color:#222;width:100%;max-width:480px;max-height:92vh;overflow:auto;border-radius:18px 18px 0 0;padding:16px 20px 28px;font-size:17px;line-height:1.65;box-sizing:border-box}
@media (min-width:700px){.rs-sheet{align-items:center}.rs-sheet.rs-sheet.rs-sheet .rs-sh-box{border-radius:18px}}
.rs-sheet.rs-sheet.rs-sheet .rs-sh-top{display:flex;align-items:center;justify-content:space-between;gap:8px}
.rs-sheet.rs-sheet.rs-sheet .rs-sh-top h2{margin:0;font-size:21px;line-height:1.35}
.rs-sheet.rs-sheet.rs-sheet .rs-sh-x{width:44px;height:44px;border:0;background:#f1ede6;border-radius:50%;font-size:24px;line-height:1;cursor:pointer;color:#333;flex:none}
.rs-sheet.rs-sheet.rs-sheet .rs-sh-tabs{display:grid;grid-template-columns:1fr 1fr;gap:4px;background:#f1ede6;border-radius:12px;padding:4px;margin:14px 0 16px}
.rs-sheet.rs-sheet.rs-sheet .rs-sh-tabs button{min-height:46px;border:0;border-radius:9px;background:transparent;font:inherit;font-size:16px;font-weight:600;color:#555;cursor:pointer}
.rs-sheet.rs-sheet.rs-sheet .rs-sh-tabs button[aria-selected=true]{background:#fff;color:#111;box-shadow:0 1px 3px rgba(0,0,0,.12)}
.rs-sheet.rs-sheet.rs-sheet .rs-sh-box p{margin:0 0 14px}
.rs-sheet.rs-sheet.rs-sheet .rs-sh-go,.rs-sheet.rs-sheet.rs-sheet .rs-sh-b2,.rs-sheet.rs-sheet.rs-sheet .rs-sh-b3{display:flex;align-items:center;justify-content:center;width:100%;min-height:56px;border-radius:12px;font:inherit;font-size:17px;font-weight:700;cursor:pointer;padding:8px 14px;text-align:center;box-sizing:border-box}
.rs-sheet.rs-sheet.rs-sheet .rs-sh-go{background:var(--ink,#1f1d1a);color:#fff;border:0}
.rs-sheet.rs-sheet.rs-sheet .rs-sh-b2{background:#fff;color:#222;border:1.5px solid #222;font-weight:600;min-height:52px;font-size:16px}
.rs-sheet.rs-sheet.rs-sheet .rs-sh-b3{background:none;border:0;color:#555;text-decoration:underline;font-weight:400;font-size:16px;min-height:44px}
.rs-sheet.rs-sheet.rs-sheet .rs-sh-nick{display:block;font-size:16px;margin:0 0 4px}.rs-sheet.rs-sheet.rs-sheet .rs-sh-nick input{display:block;width:100%;min-height:48px;font:inherit;font-size:17px;padding:0 12px;margin-top:6px;border:1px solid #bbb;border-radius:10px;box-sizing:border-box}
.rs-sheet.rs-sheet.rs-sheet .rs-sh-fine{font-size:15px;color:#666}.rs-sheet.rs-sheet.rs-sheet .rs-sh-msg{font-weight:600;color:#8a3b12}.rs-sheet.rs-sheet.rs-sheet .rs-sh-msg:empty{display:none}.rs-sheet.rs-sheet.rs-sheet .rs-sh-slot:empty{display:none}
.rs-sheet.rs-sheet.rs-sheet .rs-sh-why{font-weight:600;color:#8a3b12}
.rs-toast{position:fixed;left:50%;bottom:96px;transform:translateX(-50%);width:max-content;box-sizing:border-box;line-height:1.5;z-index:10001;background:#1f1d1a;color:#fff;padding:14px 20px;border-radius:12px;font-size:16px;max-width:calc(100vw - 32px);box-shadow:0 6px 20px rgba(0,0,0,.25)}
body.rs-sheet-open{overflow:hidden}
.rs-nudge{position:fixed;left:50%;bottom:max(16px,env(safe-area-inset-bottom));transform:translateX(-50%);width:calc(100vw - 24px);max-width:440px;box-sizing:border-box;z-index:9998;background:#fff;color:#222;border:1px solid #d9d4cc;border-radius:16px;box-shadow:0 10px 32px rgba(0,0,0,.2);padding:14px 16px 8px;font-size:16px;line-height:1.6}
.rs-nudge[hidden]{display:none}.rs-nudge.rs-nudge.rs-nudge p{margin:0 0 10px}.rs-nudge.rs-nudge.rs-nudge .rs-nh{font-weight:700;font-size:17px;margin:0 0 4px}
.rs-nudge.rs-nudge.rs-nudge .rs-nbs{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.rs-nudge.rs-nudge.rs-nudge button{min-height:48px;border-radius:12px;font:inherit;font-size:16px;font-weight:600;cursor:pointer;padding:0 10px}
.rs-nudge.rs-nudge.rs-nudge .rs-nb1{background:var(--ink,#1f1d1a);color:#fff;border:0}.rs-nudge.rs-nudge.rs-nudge .rs-nb2{background:#fff;color:#222;border:1.5px solid #222}
.rs-nudge.rs-nudge.rs-nudge .rs-nb3{min-height:44px;background:none;border:0;color:#555;text-decoration:underline;font-weight:400;width:100%}
.rs-nudge.rs-nudge.rs-nudge .rs-nmore{border:0;background:none;padding:0;margin:0 0 4px}.rs-nudge.rs-nudge.rs-nudge .rs-nmore summary{min-height:44px;display:flex;align-items:center;cursor:pointer;color:#555;font-size:15px}.rs-nudge.rs-nudge.rs-nudge .rs-nfine{font-size:15px;color:#555}
body.rs-sheet-open .rs-toast{top:max(16px,env(safe-area-inset-top));bottom:auto}
.rs-sheet.rs-sheet.rs-sheet .rs-code{margin:14px 0 0;text-align:center}.rs-sheet.rs-sheet.rs-sheet .rs-codet{margin:0 0 4px;font-weight:700;font-size:16px;color:#555}
.rs-sheet.rs-sheet.rs-sheet .rs-codev{font:700 clamp(22px,6.4vw,30px)/1.55 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;letter-spacing:.06em;margin:6px 0 12px;padding:12px 8px;background:#f7f3ec;border:1px dashed #b9ad9a;border-radius:12px;user-select:all;-webkit-user-select:all}
.rs-sheet.rs-sheet.rs-sheet .rs-codev span{white-space:nowrap;display:inline-block;margin:0 .12em}
.rs-sheet.rs-sheet.rs-sheet .rs-code .rs-more{text-align:left;margin:4px 0 0}.rs-sheet.rs-sheet.rs-sheet .rs-more summary{min-height:44px;cursor:pointer;display:flex;align-items:center;color:#555;font-size:16px}.rs-sheet.rs-sheet.rs-sheet .rs-more .hint{font-size:15px;color:#555}
.rs-sheet.rs-sheet.rs-sheet .rs-code2{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.rs-sheet.rs-sheet.rs-sheet .rs-codelogin{margin:4px 0 14px}.rs-sheet.rs-sheet.rs-sheet .rs-codelogin summary{min-height:44px;cursor:pointer;display:flex;align-items:center;color:#333;font-size:16px;text-decoration:underline}
.rs-sheet.rs-sheet.rs-sheet #rs-codein{display:block;width:100%;min-height:52px;box-sizing:border-box;font:600 19px/1.2 ui-monospace,monospace;letter-spacing:.05em;padding:0 12px;margin:6px 0 10px;border:1px solid #bbb;border-radius:10px;text-transform:uppercase}`;
      document.head.appendChild(c);
    }
    function toast(msg) {
      if (!msg) return; css();
      let el = document.getElementById("rs-toast");
      if (!el) { el = document.createElement("div"); el.id = "rs-toast"; el.className = "rs-toast"; el.setAttribute("role", "status"); document.body.appendChild(el); }
      el.textContent = msg; el.hidden = false; clearTimeout(el._t); el._t = setTimeout(() => { el.hidden = true; }, 4000);
    }
    function drawHead() {
      if (!o.headerAt) return;
      if (!hd) {
        const at = typeof o.headerAt === "function" ? o.headerAt() : o.headerAt; if (!at) return;
        css(); hd = document.createElement("div"); hd.className = "rs-hd noprint"; at.parentNode.insertBefore(hd, at);
        hd.addEventListener("click", headClick);
        document.addEventListener("click", e => { if (hd && !hd.contains(e.target)) menu(false); });
        document.addEventListener("keydown", e => { if (e.key === "Escape") { menu(false); if (sheet && !sheet.hidden) closeSheet(); } });
      }
      const inn = !!(st.token && DK), key = inn ? "in:" + (st.nick || "") : "out";
      if (hd.dataset.k === key) return; hd.dataset.k = key;
      hd.innerHTML = inn
        ? `<button type="button" class="rs-hd-me" id="rs-hd-me" aria-haspopup="true" aria-expanded="false" aria-controls="rs-menu" aria-label="${esc(t.h_menu)}">${ICON}</button>` +
          `<div class="rs-menu" id="rs-menu" hidden>` + (st.nick ? `<div class="rs-me">${esc(fill(t.hello, { n: st.nick }))}</div>` : "") +
          `<button type="button" data-rm="acct">${esc(t.m_acct)}</button><button type="button" data-rm="fam">${esc(t.m_fam)}</button>` +
          (CODE ? `<button type="button" data-rm="recovery">${esc(t.m_recovery)}</button>` : "") +   // 復元コード（アカウントの欄の「復元コード」へ）
          `<button type="button" data-rm="logout">${esc(t.m_logout)}</button><button type="button" class="rs-danger" data-rm="del">${esc(t.del)}</button></div>`
        : `<button type="button" class="rs-hd-reg" id="rs-hd-reg">${esc(t.h_reg || t.s_reg)}</button><button type="button" class="rs-hd-in" id="rs-hd-in">${esc(t.h_login)}</button>`;   // よくあるサイトと同じ：右上に「新規登録」「ログイン」
    }
    function menu(on) {
      const m = hd && hd.querySelector(".rs-menu"), b = hd && hd.querySelector(".rs-hd-me"); if (!m || !b) return;
      m.hidden = !on; b.setAttribute("aria-expanded", on ? "true" : "false");
      if (on) { const f = m.querySelector("button"); if (f) f.focus(); }
    }
    const panel = k => { if (o.panel) o.panel(k); else if (o.el) o.el.scrollIntoView({ block: "start" }); };
    async function logout() { await signOut(); say(""); draw(); toast(t.done_logout); }
    async function delAccount() {
      if (!confirm(t.del_q)) return;
      const r = await api("DELETE", "/account").catch(() => null);
      if (r && r.ok) { st = { ver: {}, tomb: {}, contrib: st.contrib }; DK = null; me = null; saveSt(); await kDel(SK).catch(() => {}); await kDel(BK).catch(() => {}); say(t.deleted); draw(); toast(t.deleted); }
      else fail(new Error(r ? "http " + r.status : "offline"));
    }
    function headClick(e) {
      if (e.target.closest(".rs-hd-in")) { openSheet("login"); return; }
      if (e.target.closest(".rs-hd-reg")) { openSheet("reg"); return; }
      if (e.target.closest(".rs-hd-me")) { const m = hd.querySelector(".rs-menu"); menu(m && m.hidden); return; }
      const b = e.target.closest("[data-rm]"); if (!b) return;
      menu(false);
      const k = b.dataset.rm;
      if (k === "acct" || k === "fam") panel(k);
      else if (k === "recovery") { panel("recovery"); setTimeout(() => { const h = document.getElementById("rs-codeh"); if (h) h.scrollIntoView({ block: "start" }); }, 350); }
      else if (k === "logout") logout();
      else if (k === "del") delAccount();
    }
    function openSheet(tab) {
      css(); sheetTab = tab === "login" ? "login" : tab === "code" ? "code" : "reg";
      if (!sheet) {
        sheet = document.createElement("div"); sheet.className = "rs-sheet"; sheet.hidden = true;
        sheet.setAttribute("role", "dialog"); sheet.setAttribute("aria-modal", "true"); sheet.setAttribute("aria-labelledby", "rs-sh-h");
        document.body.appendChild(sheet);
        sheet.addEventListener("click", sheetClick);
        sheet.addEventListener("keydown", e => { if (e.key === "Enter" && e.target && e.target.id === "rs-codein") { e.preventDefault(); codeLogin(); } });
      }
      if (sheet.hidden) lastFocus = document.activeElement;
      const reg = sheetTab === "reg", can = pkOK() && !noPrf;
      const why = !pkOK() ? t.gate_no_pk : noPrf ? t.gate_no_prf : "";
      sheet.innerHTML = `<div class="rs-sh-box"><div class="rs-sh-top"><h2 id="rs-sh-h">${esc(reg ? t.s_reg_h : t.s_login_h)}</h2><button type="button" class="rs-sh-x" data-sh="close" aria-label="${esc(t.close)}">×</button></div>` +
        `<div class="rs-sh-tabs" role="tablist"><button type="button" role="tab" id="rs-tab-reg" aria-selected="${reg}" data-sh="reg">${esc(t.s_reg)}</button><button type="button" role="tab" id="rs-tab-login" aria-selected="${!reg}" data-sh="login">${esc(t.s_login)}</button></div>` +
        (!can ? `<p class="rs-sh-why">${esc(why)}</p><p><button type="button" class="rs-sh-go" data-sh="nouse">${esc(t.gate_skip2)}</button></p>` + (CODE ? `<div class="rs-sh-slot" data-slot="recovery-login">${codeLoginBox()}</div>` : "")
          : reg ? `<p>${esc(t.s_reg_p)}</p><label class="rs-sh-nick">${esc(t.s_nick)}<input id="rs-nick" type="text" maxlength="30" autocomplete="nickname" value="${esc(st.nick || "")}"></label><p class="rs-sh-fine">${esc(t.s_nick_note)}</p>` +
                  `<p><button type="button" class="rs-sh-go" data-sh="create">${esc(t.s_reg_go)}</button></p>`
          : `<p><button type="button" class="rs-sh-go" data-sh="signin">${esc(t.s_login_go)}</button></p><p><button type="button" class="rs-sh-b2" data-sh="qr">${esc(t.s_login_qr)}</button></p>` +
            `<p class="rs-sh-fine" id="rs-sh-qrnote">${esc(t.s_qr_note)}</p>${CODE ? `<div class="rs-sh-slot" data-slot="recovery-login">${codeLoginBox()}</div>` : ""}`) +   // 復元コードでログイン（パソコン・1台目のスマホが手元にないとき）
        `<p class="rs-sh-msg" role="status"></p></div>`;
      sheet.hidden = false; document.body.classList.add("rs-sheet-open");
      const f = sheet.querySelector(".rs-sh-go"); if (f) f.focus();
    }
    function closeSheet() {
      if (!sheet || sheet.hidden) return;
      sheet.hidden = true; document.body.classList.remove("rs-sheet-open");
      if (shownCode) { shownCode = ""; draw(); }   // 控えずに閉じた人には、アカウントの欄で「控えましたか？」と知らせる（codeSettings）
      if (lastFocus && lastFocus.focus) lastFocus.focus();
    }
    function sheetClick(e) {
      if (e.target === sheet) { closeSheet(); return; }   // 外側を押すと閉じる
      const r = e.target.closest("[data-rs]");
      if (r) { const k = r.dataset.rs; if (k === "code_go") codeLogin(); else if (/^code_(done|copy|save|print)$/.test(k)) codeAct(k); return; }
      const b = e.target.closest("[data-sh]"); if (!b) return;
      const k = b.dataset.sh;
      if (k === "close" || k === "nouse") closeSheet();
      else if (k === "reg" || k === "login") openSheet(k);
      else if (k === "create") { const n = sheet.querySelector("#rs-nick"); st.nick = n ? n.value.replace(/[\u0000-\u001f]/g, " ").trim().slice(0, 30) : ""; saveSt(); create(); }   // ニックネームは端末の中だけ（サーバーへは送らない）
      else if (k === "signin") login();
      else if (k === "qr") { const q = sheet.querySelector("#rs-sh-qrnote"); if (q) q.hidden = false; login(); }   // ブラウザが QR コードの画面を出す（同じログインの呼び出し）
    }
    o.cta && o.cta.addEventListener("click", e => { if (e.target.closest("button")) openSheet("reg"); });

    // ---------- はじめの画面（アカウントが先。2027-01-01 オーナー「最初からアカウントを作って記録するものに」） ----------
    // サイトが o.gate（入れ物）を渡したときだけ。アカウントが無く、サイトの中身が空（o.isEmpty）で、「アカウントなしで試す」を選んでいないときに出す。
    // 出ているあいだは body に rs-gated を付ける（サイトの CSS が目録・旅のメモの本体を隠す）。アカウントなしで足した品は、あとで作ったときにアカウントへ足し合わせる。
    let noPrf = false, capChecked = false;
    const gateOn = () => !!(o.gate && !(st.token && DK) && !st.skip && (!o.isEmpty || o.isEmpty()));
    function drawGate() {
      if (!o.gate) return;
      const on = gateOn();
      o.gate.hidden = !on; document.body.classList.toggle("rs-gated", on);
      if (o.onGate) o.onGate(on);
      if (!on) { if (o.gate.dataset.k) { o.gate.innerHTML = ""; o.gate.dataset.k = ""; } return; }   // 隠すときは中身も外す（同じボタンが2か所に残らないように）
      const can = pkOK() && !noPrf, why = !pkOK() ? t.gate_no_pk : noPrf ? t.gate_no_prf : "";
      const key = can ? "can" : why;
      if (o.gate.dataset.k === key) return;   // 同じ形なら描き直さない（知らせの文を消さないため）
      o.gate.dataset.k = key;
      // 携帯の初期設定の画面のように：題・ひと言・大きなボタン1つ・次の道。むずかしい話（パスキー・暗号・PRF・パソコン）は「くわしく」の中だけ
      const tech = !pkOK() ? t.no_pk : noPrf ? t.no_prf : "";
      o.gate.innerHTML = `<h2 class="rs-gate-h">${esc(t.gate_h)}</h2>` +
        // 2027-01-01 オーナー「直感的にアカウントを作れない」：よくあるサイトと同じ形。大きな「無料でアカウントを作る」1つ＋その下に小さな「お持ちの方：ログイン」
        (can ? `<p class="rs-gate-p">${esc(t.gate_p)}</p><p><button type="button" class="btn rs-gate-go" data-rs="create">${goLabel(t.gate_create)}</button></p>` +
               `<p class="rs-gate-fine">${esc(t.gate_fine || "")}</p><p class="rs-gate-lg"><button type="button" class="linkb rs-gate-login" data-rs="login">${esc(t.gate_login)}</button></p>`
             : `<p class="rs-gate-why">${esc(why)}</p><p><button type="button" class="btn rs-gate-go" data-rs="skip">${esc(t.gate_skip2)}</button></p>`) +
        (CODE ? `<div class="rs-gate-slot" data-slot="recovery"><p class="rs-gate-code"><button type="button" class="linkb" data-rs="code_show">${esc(t.code_noph)}</button></p></div>` : "") +   // 復元コード（パソコン・1台目のスマホが手元にないとき）
        `<p class="rs-gate-msg" role="status"></p>` +
        (can ? `<p class="rs-gate-skip"><button type="button" class="linkb" data-rs="skip">${esc(t.gate_skip)}</button></p>` : "") +
        `<details class="rs-gate-more"><summary>${esc(t.gate_more)}</summary>` + (tech ? `<p class="hint rs-gate-tech">${esc(tech)}</p>` : "") +
        `<p class="hint">${esc(t.intro)}</p><p class="hint">${esc(t.gate_pc)}</p><p class="hint">${esc(t.lost)}</p>` + info() + `</details>`;
      if (can && !capChecked && window.PublicKeyCredential && PublicKeyCredential.getClientCapabilities) {   // PRF が無いと先に分かる端末では、はじめからそう言う
        capChecked = true;
        PublicKeyCredential.getClientCapabilities().then(c => { if (c && c["extension:prf"] === false) { noPrf = true; drawGate(); } }).catch(() => {});
      }
    }
    // 「無料でアカウントを作る（顔認証・指紋で1タップ）」：かっこの中は2行目に小さく
    function goLabel(x) { const m = /^(.+?)\s*[（(](.+)[）)]$/.exec(x || ""); return m ? `<span>${esc(m[1])}</span><small>${esc(m[2])}</small>` : esc(x); }
    o.gate && o.gate.addEventListener("click", e => {
      const b = e.target.closest("[data-rs]"); if (!b) return;
      const k = b.dataset.rs;
      if (k === "create") create();
      else if (k === "login") login();
      else if (k === "skip") { st.skip = true; saveSt(); drawGate(); if (o.onSkip) o.onSkip(); }
      else if (k === "code_show") codeOpen();
    });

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
      // 目録ぜんたいの設定（家族に目安を見せるか・頭文字を見せるか）：新しく変えた方
      if (R.opt && R.opt.v && typeof R.opt.v === "object" && (R.opt.u || 0) > (S.optU || 0)) { S.opt = Object.assign({}, S.opt || {}, R.opt.v); S.optU = R.opt.u; changed = true; }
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
          const body = { items: S.items, watch: S.watch, tomb: st.tomb, ...(S.opt && S.optU ? { opt: { v: S.opt, u: S.optU } } : {}), cf: cf.concat(mine.filter(n => !cf.some(c => c.n === n && c.by === st.dev)).map(n => ({ n, at: Date.now(), by: st.dev }))).slice(-20) };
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
      const ownR = await ownRaw(); if (!ownR) return;
      const keys = { kek: await ownKey(ownR, "private") };   // 自分だけの箱：自分のデータの鍵から作る（パスキーでも復元コードでも開ける）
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
    const later = () => { gen++; st.dirty = true; saveSt(); note = ""; state(navigator.onLine ? "pending" : "offline"); clearTimeout(timer); timer = setTimeout(sync, 2500); setTimeout(nudge, 600); };

    // ---------- 画面 ----------
    const info = () => `<details class="rs-info"><summary>${esc(t.info_h)}</summary><ul>${t.info.concat(t.code_info ? [t.code_info] : [], t.rec3 ? [t.rec3] : []).map(x => `<li>${esc(x)}</li>`).join("")}</ul>` + (PRIV ? `<p class="hint"><a href="${esc(PRIV)}">${esc(t.privacy)}</a></p>` : "") + `</details>`;
    async function draw() {
      drawGate(); drawHead();
      const el = o.el; if (!el) return;
      if (!pkOK() && !(st.token && DK)) { el.innerHTML = `<p class="hint">${esc(t.no_pk)} ${esc(t.no_prf_code)}</p>` + (CODE ? `<p><button type="button" class="btn" data-rs="code_show">${esc(t.code_noph)}</button></p>` : "") + info(); if (o.status.textContent === status0) o.status.textContent = ""; return; }
      if (!st.token || !DK) {
        el.innerHTML = `<p>${esc(t.intro)}</p><p><button type="button" class="btn" data-rs="create">${esc(t.create)}</button> <button type="button" class="btn ghost" data-rs="login">${esc(t.login)}</button></p>` +
          (t.login_qr && CODE ? `<p class="hint" id="rs-loginqr">${esc(t.login_qr)}</p><p><button type="button" class="btn ghost" data-rs="code_show">${esc(t.code_noph)}</button></p>` : "") +
          `<p class="hint">${esc(t.lost)}</p>` + info();
        if (o.badge && o.badge.dataset.state !== "relogin") { state("local"); }
        return;
      }
      if (!me) { const r = await api("GET", "/me").catch(() => null); if (r && r.ok) me = await r.json(); }
      const left = me && me.account ? me.account.delete_after * 1000 - Date.now() : 1e12;
      const member = st.owner && st.owner !== st.acc;
      let fam = "";
      // 家族の一覧の1行：加わった日・だれが招いたか（家族のだれでも招ける・招き直せるため）
      const who = by => by === st.acc ? t.fam_you : by === (st.owner || st.acc) ? t.fam_ownr : fill(t.fam_idn, { id: by.slice(0, 6) });
      const row = m => { const d = new Date(m.created * 1000).toLocaleDateString(L); return (m.id === st.acc ? fill(t.fam_self, { d }) : fill(t.fam_row, { d, id: m.id.slice(0, 6) })) + (m.invited_by ? "・" + fill(t.fam_by, { who: who(m.invited_by) }) : ""); };
      const invite = `<p class="hint" id="rs-reinv">${esc(t.fam_reinv)}</p><p><button type="button" class="btn ghost" data-rs="fam">${esc(t.fam_make)}</button></p><p id="rs-famout" class="hint"></p>`;
      if (member) {
        const r = await api("GET", "/members").catch(() => null);
        const fl = r && r.ok ? ((await jsonOf(r)).family || []) : [];
        famN = Math.max(1, fl.length);
        fam = `<p class="hint">${esc(t.fam_in)}</p>` + (fl.length ? `<ul class="rs-mem">` + fl.map(m => `<li><span>${esc(row(m))}</span></li>`).join("") + `</ul>` : "") + invite +
          `<p><button type="button" class="btn ghost" data-rs="leave">${esc(t.fam_leave)}</button></p>`;
      } else {
        const r = await api("GET", "/members").catch(() => null);
        const ms = r && r.ok ? ((await jsonOf(r)).members || []) : [];
        famN = r && r.ok ? ms.length : famN;
        const max = me && me.quota ? me.quota.family : "";
        if (prevN >= 0 && ms.length !== prevN) lastLink = "";   // 人数が変わった＝渡したリンクは使われた（または外した）ので、古いリンクは出さない
        prevN = ms.length;
        fam = `<p class="hint">${esc(t.fam_note)}</p><p id="rs-famn">${esc(ms.length ? fill(t.fam_count, { n: ms.length, max }) : t.fam_none)}</p>` +
          (ms.length ? `<ul class="rs-mem">` + ms.map(m => `<li><span>${esc(row(m))}</span> <button type="button" class="btn ghost" data-rs="unshare" data-id="${esc(m.id)}">${esc(t.fam_remove)}</button></li>`).join("") + `</ul>` : "") +
          (t.fam_scope ? `<p class="hint" id="rs-famscope">${esc(t.fam_scope)}</p>` : "") +   // 家族に見えて直せる範囲（オーナーの決定 2027-01-01：全部を共有。品ごとの共有はない）
          (ms.length ? invite : `<p><button type="button" class="btn ghost" data-rs="fam">${esc(t.fam_make)}</button></p><p id="rs-famout" class="hint"></p>`);
      }
      el.innerHTML = `<p><button type="button" class="btn ghost" data-rs="retry" id="rs-retry" hidden>${esc(t.retry)}</button></p>` +
        (me ? `<p class="hint">${esc(fill(t.usage, { u: mb(me.usage.bytes), q: mb(me.quota.bytes) }))}</p>` : "") +
        (left < 90 * 864e5 ? `<p class="cat-warn">${esc(fill(t.warn_del, { d: new Date(me.account.delete_after * 1000).toLocaleDateString(L) }))}</p>` : "") +
        `<h4>${esc(t.fam_h)}</h4>` + fam +
        codeSettings() +
        `<p class="hint">${esc(t.lost)}</p><p><button type="button" class="btn ghost" data-rs="logout">${esc(t.logout)}</button> <button type="button" class="ghost cat-clear" data-rs="del">${esc(t.del)}</button></p>` + info();
      showLink(); nudge();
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
        if (old) for (const n of ["fam-" + old, "famd-" + old]) { const v = await famVer(n); if (v) await api("DELETE", "/blobs/" + n, null, { "If-Match": `"v${v}"` }).catch(() => {}); }
        if (!keys || !keys.own) throw new Error("key");
        DK = keys.own;   // 自分のデータの鍵に戻る
        await kPut(SK, { dk: DK, own: keys.own });
      } catch (e) { await signOut(); }
      draw();
      await sync();
      say(msg);
    }
    async function famVer(name) {
      const r = await api("GET", "/blobs"); if (!r.ok) return 0;
      const b = ((await r.json()).blobs || []).find(x => x.name === name); return b ? b.version : 0;
    }
    o.el && o.el.addEventListener("click", async e => {
      const b = e.target.closest("[data-rs]"); if (!b) return;
      const k = b.dataset.rs;
      if (k === "create") create();
      else if (k === "login") login();
      else if (k === "retry") { retryN = 0; sync(); }
      else if (k === "logout") logout();
      else if (k === "del") delAccount();
      else if (k === "code_go") codeLogin();
      else if (k === "code_make") codeSetup(false);
      else if (k === "code_off") {
        if (!confirm(t.code_off_q)) return;
        const r = await api("DELETE", "/recovery").catch(() => null);
        if (r && r.ok) { shownCode = ""; me = null; await draw(); say(t.code_offed); } else fail(new Error(r ? "http " + r.status : "offline"));
      }
      else if (k === "pk_add") pkAdd();
      else if (k === "code_show") codeOpen();
      else if (/^code_(done|copy|save|print)$/.test(k)) codeAct(k);
      else if (k === "fam") famMake();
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

    o.el && o.el.addEventListener("keydown", e => { if (e.key === "Enter" && e.target && e.target.id === "rs-codein") { e.preventDefault(); codeLogin(); } });

    // ---------- 家族と分ける（目録の鍵を、リンクの # の後ろの合い言葉で包む） ----------
    async function famMake() {
      try {
        const secret = crypto.getRandomValues(new Uint8Array(32));
        const wk = await hkdf(secret, "reed-sync share v1", o.site);
        const raw = new Uint8Array(await crypto.subtle.exportKey("raw", DK));
        const ownerId = st.owner || st.acc;
        const wrapped = await seal(wk, enc.encode(JSON.stringify({ o: ownerId, k: b64u(raw) })), o.site + "/share");
        // 家族（持ち主でない人）が招くときは、持ち主の番号を付ける。サーバーはその人が今も一員かを確かめる
        const r = await api("POST", "/shares", ownerId !== st.acc ? { wrapped: b64u(wrapped), owner: ownerId } : { wrapped: b64u(wrapped) });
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
        // 自分の別の端末（パスキーでも復元コードでも）で開けるように、自分のデータの鍵から作った鍵で包んで預ける
        const fk = await ownKey(new Uint8Array(await crypto.subtle.exportKey("raw", keys.own)), "fam");
        await api("PUT", "/blobs/famd-" + j.owner, await seal(fk, raw, o.site + "/" + st.acc + "/famd-" + j.owner), { "If-None-Match": "*" });
        DK = await crypto.subtle.importKey("raw", raw, "AES-GCM", true, ["encrypt", "decrypt"]);
        await kPut(SK, { dk: DK, own: keys.own });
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
      // 前の形（{dk, kek}）の端末：自分のデータの鍵（own）を覚え直す（復元コード・家族の鍵の控えに要る）
      if (keys && keys.dk && !keys.own && st.token) {
        try {
          let own = null;
          if (!st.owner || st.owner === st.acc) own = keys.dk;
          else if (keys.kek) { const r = await api("GET", "/blobs/key"); if (r.ok) own = await crypto.subtle.importKey("raw", await open(keys.kek, await r.arrayBuffer(), o.site + "/" + st.acc + "/key"), "AES-GCM", true, ["encrypt", "decrypt"]); }
          if (own) await kPut(SK, { dk: keys.dk, own });
        } catch (e) { /* 次に開いたとき */ }
      }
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
      changed: () => { if (DK) later(); else drawGate(); },
      gate: () => drawGate(),
      openSheet: tab => openSheet(tab),   // サイトの「ログイン・新規登録」のボタンから   // サイトの中身が変わったとき（古い記録の取り込みなど）に、はじめの画面を出すか決め直す
      account: () => !!(st.token && DK),
      member: () => !!(st.token && DK && st.owner && st.owner !== st.acc),   // 家族の目録に加わった人（持ち主ではない）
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
