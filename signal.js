const SITE_ID = "antique";
// 匿名の「件数」だけを数える仕組み（全試作で共通。scripts/build_pages.py が各サイトに配る。手で直すのは data/design/signal.js）
// 送るのは、あらかじめ決めた分類の名前（例：用語の名前、荷物の大きさの番号）だけ。入力した文章・金額・個人の情報は送らない。
// 例外は request()：利用者が自分でボタンを押したときだけ、短い言葉を送る（その旨を画面に書く）。
const SIG = { sent: new Set(), t: null, touched: false };
function signal(kind, key) {
  key = String(key ?? "").toLowerCase().replace(/[^a-z0-9_-]/g, "").slice(0, 60);
  if (!key || !kind) return;
  const path = `/${SITE_ID}/ev/${kind}/${key}`;
  if (SIG.sent.has(path)) return;  // 同じ印は、1回の表示につき1回だけ
  SIG.sent.add(path);
  if (window.goatcounter && window.goatcounter.count) window.goatcounter.count({ path, event: true });
}
// 入力が落ち着いてから（2秒）数える。最初の表示の例のままでは数えない
function signalLater(fn) { if (!SIG.touched) return; clearTimeout(SIG.t); SIG.t = setTimeout(fn, 2000); }
document.addEventListener("input", () => { SIG.touched = true; }, true);
function request(kind, text) {
  const t = String(text || "").replace(/[\s\u3000]+/g, " ").replace(/[0-9０-９@＠]/g, "").trim().slice(0, 30);
  if (!t || !(window.goatcounter && window.goatcounter.count)) return false;
  window.goatcounter.count({ path: `/${SITE_ID}/req/${kind}/${encodeURIComponent(t)}`, event: true });
  return true;
}
