/* このページを送る（共有のボタン）。外のスクリプト・追跡なし：各サービスの「共有のURL」を開くだけ（docs/PRESENCE.md）。
   ページには <div class="shr" data-shr></div> だけを置き（scripts/presence.py）、ボタンはここで作る（ページを重くしないため）。
   送るのはそのページの正式なURL（canonical）と題名だけ。押された回数だけを匿名で数える（signal.js の signal("share", ...)）。 */
(function () {
  "use strict";
  var box = document.querySelector("[data-shr]");
  if (!box) return;
  var hl = (document.documentElement.lang || "ja").toLowerCase();
  var L = hl.indexOf("zh-hans") === 0 || hl === "zh-cn" ? "zh-hans" : hl.indexOf("zh") === 0 ? "zh-hant" : hl.indexOf("ko") === 0 ? "ko" : hl.indexOf("en") === 0 ? "en" : "ja";
  var W = {
    ja: { h: "このページを送る", copy: "リンクをコピー", copied: "コピーしました", app: "アプリで送る", qr: "QRコード", qrh: "スマホで読み取ると、このページが開きます", close: "閉じる" },
    en: { h: "Share this page", copy: "Copy link", copied: "Copied", app: "Share via app", qr: "QR code", qrh: "Scan with a phone to open this page", close: "Close" },
    ko: { h: "이 페이지 공유하기", copy: "링크 복사", copied: "복사했습니다", app: "카카오톡 등 앱으로 공유", qr: "QR 코드", qrh: "휴대폰으로 스캔하면 이 페이지가 열립니다", close: "닫기" },
    "zh-hans": { h: "分享这个页面", copy: "复制链接", copied: "已复制", app: "用其他应用分享", qr: "微信（二维码）", qrh: "用微信“扫一扫”打开本页，再点右上角分享给朋友", close: "关闭" },
    "zh-hant": { h: "分享這個頁面", copy: "複製連結", copied: "已複製", app: "用其他應用程式分享", qr: "QR 碼", qrh: "用手機掃描即可開啟本頁", close: "關閉" }
  }[L];
  var canon = document.querySelector('link[rel="canonical"]');
  var url = (canon && canon.href) || location.href.split("#")[0].split("?")[0];
  var ogt = document.querySelector('meta[property="og:title"]');
  var title = (ogt && ogt.content) || document.title;
  var e = encodeURIComponent;
  var NET = {
    line: ["LINE", "https://social-plugins.line.me/lineit/share?url=" + e(url)],
    x: ["X", "https://x.com/intent/post?text=" + e(title) + "&url=" + e(url)],
    threads: ["Threads", "https://www.threads.net/intent/post?text=" + e(title + " " + url)],
    fb: ["Facebook", "https://www.facebook.com/sharer/sharer.php?u=" + e(url)],
    wa: ["WhatsApp", "https://wa.me/?text=" + e(title + " " + url)],
    naver: ["NAVER", "https://share.naver.com/web/shareView?url=" + e(url) + "&title=" + e(title)],
    weibo: ["微博", "https://service.weibo.com/share/share.php?url=" + e(url) + "&title=" + e(title)]
  };
  // 言語ごとに、その言語の人がふだん使うものを先に（docs/USERS.md）。海外の人は LINE をあまり使わない：英語は WhatsApp を先に、LINE は日本語と繁体字（台湾）だけ
  var ORDER = { ja: ["line", "x", "threads", "fb"], en: ["wa", "x", "fb", "threads"], ko: ["naver", "fb", "x"],
    "zh-hans": ["weibo", "wa"], "zh-hant": ["line", "fb", "threads"] }[L];
  function count(k) { try { if (typeof signal === "function") signal("share", L + "_" + k); } catch (_) { /* 数えられなくても共有はできる */ } }
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var b = '<p class="shr-h">' + esc(W.h) + '</p><div class="shr-b">';
  if (navigator.share) b += '<button type="button" class="shr-x shr-app" data-k="app">' + esc(W.app) + "</button>";
  ORDER.forEach(function (k) { b += '<a class="shr-x" href="' + esc(NET[k][1]) + '" target="_blank" rel="noopener noreferrer" data-k="' + k + '">' + esc(NET[k][0]) + "</a>"; });
  b += '<button type="button" class="shr-x" data-k="qr">' + esc(W.qr) + "</button>";
  b += '<button type="button" class="shr-x" data-k="copy">' + esc(W.copy) + "</button></div>";
  box.insertAdjacentHTML("afterbegin", b);   // ページに置いたリンク（宿・ブログに貼れるカード）は残す
  var me = document.currentScript && document.currentScript.src;
  function qr() {
    var show = function () {
      var d = document.createElement("dialog");
      d.className = "shr-dlg";
      d.innerHTML = window.QR.svg(url, 220) + '<p>' + esc(W.qrh) + '</p><p class="shr-u">' + esc(url) + '</p><button type="button" class="shr-x">' + esc(W.close) + "</button>";
      document.body.appendChild(d);
      d.querySelector("button").addEventListener("click", function () { d.close(); d.remove(); });
      d.addEventListener("close", function () { d.remove(); });
      if (d.showModal) d.showModal(); else d.setAttribute("open", "");
    };
    if (window.QR) return show();
    var s = document.createElement("script");
    s.src = (me || "share.js").replace(/share\.js(\?.*)?$/, "qr.js");
    s.onload = show;
    document.head.appendChild(s);
  }
  box.addEventListener("click", function (ev) {
    var t = ev.target.closest("[data-k]");
    if (!t) return;
    var k = t.getAttribute("data-k");
    count(k);
    if (k === "copy") {
      ev.preventDefault();
      var done = function () { var o = t.textContent; t.textContent = W.copied; setTimeout(function () { t.textContent = o; }, 1600); };
      if (navigator.clipboard) navigator.clipboard.writeText(url).then(done, function () { window.prompt(W.copy, url); });
      else window.prompt(W.copy, url);
    } else if (k === "app") {
      navigator.share({ title: title, url: url }).catch(function () { /* 閉じただけ */ });
    } else if (k === "qr") {
      qr();
    }
  });
})();
