/* =====================================================================
   처음 만나는 기독교 문화 · 들어올 때 도우미 (cc-entry.js)
   ---------------------------------------------------------------------
   2026-12-15 · 홍지훈 요청 — "네 좋습니다. 시작할께요"
   (카드 사이트에도 '카톡 안 창 빠져나가기'와 '홈 화면 안내'를 넣자는 제안에 대한 답.
    그림과 질문 노트의 qp-entry.js(12/9)를 카드 책에 맞게 고쳐 옮겼어요.)

   왜 필요한가요
   - 모은 카드(내 카드 책)는 그 기기의 그 브라우저에만 적혀요(index.html 의 'book-v1').
   - 카톡에서 링크를 누르면 카톡 안의 작은 창에서 열려요. 그 창은 크롬·사파리와 저장 공간이
     따로라서, 거기서 모은 카드는 크롬·사파리로 열면 보이지 않아요.
   - 아이폰 사파리는 일주일 넘게 들르지 않은 사이트의 기록을 지울 수 있어요. 홈 화면 아이콘으로
     열면 사파리와 따로 날을 세서 훨씬 오래 남아요.

   하는 일
   1) 카톡 안 창 → 같은 주소를 크롬·사파리로 엽니다(탭마다 한 번). 카톡 창에서 모은 카드가 있으면
      주소의 # 뒤에 실어 함께 옮겨요(# 뒤는 서버로 가지 않아요). 받은 쪽은 '기록 파일 불러오기'와
      같은 규칙으로 합쳐요(카드는 더하기만, 날짜는 이른 쪽, 지우는 것은 없음).
      카톡 창 맨 위에는 '크롬·사파리로 열기' 한 줄이 남아요(넘기지 못했을 때 직접 누르게).
   2) 그 밖의 앱 안 창(밴드·네이버·인스타그램·페이스북·라인 등) → 바로 넘길 방법이 없어서
      맨 위에 '다른 브라우저로 열기' 안내 한 줄만.
   3) 휴대폰에서 카드를 꽂을 때('카드 책에 꽂았어요' 창) → '홈 화면에 두기' 안내 한 줄(기기마다 한 번).
   4) 내 카드 책 › 기록 보관의 '홈 화면에 올리는 방법 보기' 단추 → 기기에 맞춘 안내 창.
   첫 화면에서 저절로 띄우는 창은 없어요(처음 오면 검수 안내 창이 먼저 떠서, 겹치지 않게).

   다른 파일에서 쓰는 법: CCEntry.homeGuide() · CCEntry.afterCollect(모은 장수) · CCEntry.canGuide()
   붙이는 곳: index.html <head>의 <meta charset> 바로 다음
   (카드 책이 기록을 읽기 전에 카톡에서 옮겨 온 카드를 먼저 합치려고 defer 없이 불러요).
   ===================================================================== */
(function () {
  "use strict";
  var w = window, d = document, ua = navigator.userAgent || "";
  var KAKAO = /KAKAOTALK/i.test(ua);
  /* 바깥 브라우저로 바로 넘길 방법이 없는 앱 안 창들. '; wv)'는 안드로이드 앱 안 창 표시예요. */
  var INAPP = !KAKAO && /BAND\/|NAVER\(inapp|Instagram|FBAN|FBAV|FB_IAB|\bLine\/|DaumApps|everytimeApp|; wv\)/i.test(ua);
  var IOS = /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/.test(ua) && (navigator.maxTouchPoints || 0) > 1);
  var ANDROID = /Android/i.test(ua);
  var SAMSUNG = /SamsungBrowser/i.test(ua);
  var KEY = "book-v1";          /* index.html 의 카드 책 기록 이름과 같아야 해요 */
  var CARRY = "#cc-carry=";     /* 카톡에서 옮겨 오는 카드가 실리는 자리 */
  var MAX = 6000;               /* 옮길 글자 수 한도(카톡이 넘겨줄 주소 길이를 생각해서) */
  var ID = /^[a-z0-9][a-z0-9-]*$/i, DEEP = /^deep[23]-[a-z0-9-]+$/;

  function ss(k, v) { try { if (v === undefined) return sessionStorage.getItem(k); if (v === null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, v); } catch (e) {} return null; }
  function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) {} return null; }
  function readBook() { try { var b = JSON.parse(localStorage.getItem(KEY) || "null"); return b && typeof b === "object" ? b : null; } catch (e) { return null; } }
  function gotN(b) { return b && b.got && typeof b.got === "object" ? Object.keys(b.got).length : 0; }
  function achN(o) { return o && o.ach && typeof o.ach === "object" ? Object.keys(o.ach).filter(function (k) { return o.ach[k]; }).length : 0; }
  function b64e(s) { return btoa(unescape(encodeURIComponent(s))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); }
  function b64d(s) { s = s.replace(/-/g, "+").replace(/_/g, "/"); while (s.length % 4) s += "="; return decodeURIComponent(escape(atob(s))); }

  /* ---------- 카톡에서 넘어온 표시: 기억만 하고 주소에서는 지워요 ---------- */
  try {
    var sp = new URLSearchParams(location.search);
    if (sp.get("from") === "kakao") {
      if (!KAKAO) ss("cc-from-kakao", "1");
      sp.delete("from");
      var qs = sp.toString();
      history.replaceState(history.state, "", location.pathname + (qs ? "?" + qs : "") + location.hash);
    }
  } catch (e) {}

  /* ---------- 카톡에서 옮겨 온 카드 합치기 (카드 책이 기록을 읽기 전에) ----------
     index.html 의 mergeRecord 와 같은 규칙: 없는 카드는 더하고, 있는 카드는 더 이른 날짜를 남기고,
     꽂은 차례는 옮겨 온 쪽을 앞에, '본 표시'는 합치고, 깊이 읽기 기록은 더 많이 한 쪽을 남겨요. */
  (function takeCarry() {
    var h = location.hash; if (h.indexOf(CARRY) !== 0) return;
    var route = "", added = 0;
    try {
      var o = JSON.parse(b64d(h.slice(CARRY.length)));
      if (o && typeof o.r === "string" && o.r.indexOf(CARRY) !== 0 && /^#[\w%.\-=&\/~]*$/.test(o.r)) route = o.r;
      var src = o && o.book;
      if (src && src.got && typeof src.got === "object") {
        var P = readBook() || {};
        if (!P.got || typeof P.got !== "object") P.got = {};
        if (!Array.isArray(P.ord)) P.ord = [];
        if (!P.seen || typeof P.seen !== "object") P.seen = {};
        Object.keys(src.got).forEach(function (id) {
          var v = src.got[id], cur = P.got[id];
          if (!ID.test(id) || (typeof v !== "string" && v !== true)) return;
          if (!cur) { P.got[id] = v; added++; }
          else if (typeof v === "string" && typeof cur === "string" && v < cur) P.got[id] = v;
        });
        var had = {}, ord = [];
        (Array.isArray(src.ord) ? src.ord : []).concat(P.ord).forEach(function (id) { if (typeof id === "string" && ID.test(id) && !had[id]) { had[id] = 1; ord.push(id); } });
        P.ord = ord;
        if (src.seen && typeof src.seen === "object") Object.keys(src.seen).forEach(function (k) { if (ID.test(k)) P.seen[k] = 1; });
        localStorage.setItem(KEY, JSON.stringify(P));
      }
      if (o && o.deep && typeof o.deep === "object") Object.keys(o.deep).forEach(function (k) {
        var v = o.deep[k]; if (!DEEP.test(k) || !v || typeof v !== "object") return;
        var cur = null; try { cur = JSON.parse(localStorage.getItem(k) || "null"); } catch (e) {}
        if (achN(v) > achN(cur)) localStorage.setItem(k, JSON.stringify(v));
      });
    } catch (e) {}
    try { history.replaceState(history.state, "", location.pathname + location.search + route); } catch (e) {}
    if (added) ss("cc-carried", String(added));
  })();

  /* ---------- 1) 카톡 안 창 → 크롬·사파리 (모은 카드가 있으면 함께) ---------- */
  function pack() {
    var b = readBook(); if (!gotN(b)) return "";
    var deep = {};
    try { for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (DEEP.test(k)) deep[k] = JSON.parse(localStorage.getItem(k)); } } catch (e) {}
    var o = { v: 1, r: location.hash.indexOf(CARRY) === 0 ? "" : location.hash,
      book: { got: b.got, ord: Array.isArray(b.ord) ? b.ord : [], seen: b.seen && typeof b.seen === "object" ? b.seen : {} }, deep: deep };
    var s = b64e(JSON.stringify(o));
    if (s.length > MAX) { o.deep = {}; s = b64e(JSON.stringify(o)); }          /* 길면 깊이 읽기 기록은 빼고 */
    if (s.length > MAX) { o.book.seen = {}; s = b64e(JSON.stringify(o)); }     /* 그래도 길면 '본 표시'도 빼고 */
    if (s.length > MAX) { o.book.ord = []; s = b64e(JSON.stringify(o)); }     /* 그래도 길면 꽂은 차례도 빼요(카드는 남아요) */
    return s.length > MAX ? "" : s;
  }
  function kakaoOut() {
    try {
      var u = new URL(location.href); u.searchParams.set("from", "kakao");
      var c = pack();
      u.hash = c ? CARRY.slice(1) + c : (location.hash.indexOf(CARRY) === 0 ? "" : location.hash.slice(1));
      var go = "kakaotalk://web/openExternal?url=" + encodeURIComponent(u.toString());
      if (typeof w.CC_OPEN_OUT === "function") w.CC_OPEN_OUT(go);   /* 시험할 때만 바꿔 끼우는 자리 (평소에는 없음) */
      else location.href = go;
    } catch (e) {}
  }
  if (KAKAO && ss("cc-kakao-tried") !== "1") { ss("cc-kakao-tried", "1"); kakaoOut(); }

  /* ---------- 글 ---------- */
  var T = {
    kakaoBar: "카카오톡 안의 창에서 열려 있어요. 여기서 모은 카드는 이 창에만 남아요.",
    kakaoBtn: "크롬·사파리로 열기",
    kakaoMore: function (n) { return n ? " 모은 카드 " + n + "장도 함께 옮겨요." : ""; },
    inappBar: "앱 안의 창에서 열려 있어요. 모은 카드가 이 창에만 남을 수 있으니, ⋯ 메뉴에서 '다른 브라우저로 열기'를 눌러 주세요.",
    close: "닫기",
    carried: function (n) { return "카카오톡에서 모은 카드 " + n + "장을 옮겨 왔어요."; },
    tip: "모은 카드는 이 휴대폰의 브라우저에만 남아요. 홈 화면에 올려 두면 더 오래 지킬 수 있어요.",
    tipBtn: "방법 보기",
    gTitle: "홈 화면에 두면, 모은 카드가 오래 남아요",
    gBody: "카드 책은 모은 카드를 이 휴대폰의 브라우저에 적어 둬요. 홈 화면에 아이콘으로 두고 앞으로 그 아이콘으로 열면, 기록이 훨씬 오래 남아요.",
    iosSteps: ["화면 아래(또는 위)의 공유 단추 <SHARE> 를 누르세요.", "목록을 조금 내려 '홈 화면에 추가'를 누르세요.", "오른쪽 위 '추가'를 누르면 끝이에요."],
    iosNote: "아이폰에서는 홈 화면 아이콘이 사파리와 기록을 따로 써요. 앞으로는 아이콘으로 열어 주세요.",
    iosMove: function (n) { return "지금까지 모은 카드 " + n + "장은 먼저 ‘내 카드 책’ 맨 아래 ‘기록 보관’에서 파일로 저장해 두고, 홈 화면 아이콘으로 연 뒤 같은 곳에서 불러오면 그대로 옮겨져요."; },
    andSteps: ["오른쪽 위 ⋮ (점 세 개) 메뉴를 누르세요.", "'홈 화면에 추가' 또는 '앱 설치'를 누르세요."],
    andNote: "안드로이드에서는 홈 화면 아이콘이 이 브라우저의 기록을 그대로 써요. 지금까지 모은 카드도 그대로 보여요.",
    samSteps: ["아래쪽 ≡ 메뉴를 누르세요.", "'현재 페이지 추가' → '홈 화면'을 누르세요."],
    pcSteps: ["휴대폰으로 이 사이트(christculture.net)를 열어 주세요.", "아이폰은 사파리의 공유 단추 → '홈 화면에 추가', 안드로이드는 크롬의 ⋮ 메뉴 → '홈 화면에 추가'를 누르면 돼요."],
    pcNote: "컴퓨터에서는 따로 할 일이 없어요. 가끔 ‘기록 보관’에서 파일로 저장해 두면 안전해요.",
    appSteps: ["먼저 이 창을 크롬이나 사파리로 열어 주세요(앱 안의 창에서는 홈 화면에 올릴 수 없어요).", "그다음 다시 ‘홈 화면에 올리는 방법 보기’를 눌러 주세요."],
    install: "홈 화면에 추가하기",
    ok: "알겠어요",
    later: "다음에 할게요"
  };

  /* 카드 책의 색 이름(--lapis·--leaf·--ink 등)을 그대로 써서, 밝은 화면·어두운 화면 모두에 맞춰요 */
  var CSS =
    ".cce-bar{position:relative;z-index:60;display:flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:6px 12px;padding:10px 46px 10px 16px;background:var(--lapis,#233A7C);color:#F4EEDF;font:500 14.5px/1.55 var(--sans,system-ui,sans-serif);text-align:center}" +
    ".cce-bar .cce-go{min-height:38px;padding:6px 14px;border:1px solid rgba(244,238,223,.55);border-radius:999px;background:transparent;color:inherit;font:inherit;font-weight:700;cursor:pointer}" +
    ".cce-bar .cce-x{position:absolute;right:6px;top:50%;transform:translateY(-50%);width:40px;height:40px;border:0;border-radius:999px;background:transparent;color:inherit;font-size:20px;line-height:1;cursor:pointer}" +
    ".cce-sheet{position:fixed;inset:0;z-index:2147482500;display:flex;align-items:flex-end;justify-content:center;background:rgba(17,22,44,.5);font:16px/1.65 var(--sans,system-ui,sans-serif);color:var(--ink,#2A231C)}" +
    ".cce-sheet[hidden]{display:none}" +
    ".cce-in{width:100%;max-width:520px;max-height:90%;overflow:auto;box-sizing:border-box;padding:22px 20px calc(20px + env(safe-area-inset-bottom,0px));border-radius:22px 22px 0 0;background:var(--leaf,#F7F4EE);box-shadow:0 -10px 36px rgba(0,0,0,.25);-webkit-overflow-scrolling:touch}" +
    "@media (min-width:700px){.cce-sheet{align-items:center}.cce-in{border-radius:20px}}" +
    ".cce-in h2{margin:0 0 8px;font:700 20px/1.4 var(--serif,serif);color:var(--ink,#2A231C)}" +
    ".cce-in p{margin:0 0 12px;color:var(--ink2,#62584B);font-size:15.5px}" +
    ".cce-in ol{margin:4px 0 12px;padding-left:1.4em;color:var(--ink,#2A231C)}" +
    ".cce-in li{margin:6px 0;font-size:16px}" +
    ".cce-in .cce-note{font-size:13.5px;color:var(--ink2,#62584B);background:var(--ground,#EAE5DB);border-radius:10px;padding:8px 10px}" +
    ".cce-share{display:inline-block;vertical-align:-4px;width:22px;height:22px;margin:0 2px;color:#0a6cff}" +
    ".cce-btns{display:flex;flex-direction:column;gap:8px;margin-top:14px}" +
    ".cce-btns button{min-height:50px;border-radius:999px;font:inherit;font-weight:700;font-size:16px;cursor:pointer}" +
    ".cce-main{border:0;background:var(--lapis2,var(--lapis,#233A7C));color:#F4EEDF}" +
    ".cce-sub{border:1px solid var(--rule,#D8CFC0);background:transparent;color:var(--ink,#2A231C)}" +
    ".cce-tip{margin:10px 0 0;max-width:320px;font:13.5px/1.6 var(--sans,system-ui,sans-serif);color:rgba(244,236,221,.9)}" +
    /* '카드 책에 꽂았어요' 창의 글·단추가 떠오른 다음에 같은 움직임(fadeUp)으로 나타나요 */
    ".gfx.on .cce-tip{animation:fadeUp .5s ease 1.4s both}@media (prefers-reduced-motion:reduce){.gfx.on .cce-tip{animation:none}}" +
    ".cce-link{border:0;background:none;padding:6px 2px;min-height:36px;font:inherit;font-weight:700;color:inherit;text-decoration:underline;text-underline-offset:3px;cursor:pointer}" +
    ".cce-toast{position:fixed;left:50%;bottom:calc(84px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:2147482400;max-width:min(92vw,420px);padding:10px 16px;border-radius:12px;background:#1F1913;color:#F4ECDD;font:600 14px/1.5 var(--sans,system-ui,sans-serif);box-shadow:0 10px 24px -12px rgba(0,0,0,.5);text-align:center}" +
    "@media print{.cce-bar,.cce-sheet,.cce-toast{display:none!important}}";
  var SHARE = '<svg class="cce-share" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-label="공유"><path d="M12 3v12"/><path d="M8 7l4-4 4 4"/><path d="M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1"/></svg>';

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function ready(fn) { if (d.readyState === "loading") d.addEventListener("DOMContentLoaded", fn); else setTimeout(fn, 0); }
  function standalone() { try { return (w.matchMedia && matchMedia("(display-mode: standalone)").matches) || navigator.standalone === true; } catch (e) { return false; } }
  function canGuide() { return (IOS || ANDROID) && !standalone() && !KAKAO && !INAPP; }
  function style() { if (d.getElementById("cceCss")) return; var s = d.createElement("style"); s.id = "cceCss"; s.textContent = CSS; (d.head || d.documentElement).appendChild(s); }

  /* 안드로이드 크롬의 '설치할 수 있어요' 신호를 받아 두었다가, 안내 창의 '홈 화면에 추가하기' 단추로 써요.
     크롬이 저절로 띄우는 띠는 index.html 이 이미 막고 있어요(그 뜻을 그대로 따라요). */
  var bip = null;
  w.addEventListener("beforeinstallprompt", function (e) {
    e.preventDefault(); bip = e;
    var b = d.getElementById("cceInstall");
    if (b) { b.hidden = false; var ok = d.querySelector(".cce-sheet [data-ok]"); if (ok) ok.className = "cce-sub"; }   /* 파란 단추는 하나만 */
  });

  /* ---------- 맨 위 한 줄 ---------- */
  function bar(html, onClose) {
    style();
    var el = d.createElement("div"); el.className = "cce-bar"; el.setAttribute("role", "note");
    el.innerHTML = html + '<button type="button" class="cce-x" aria-label="' + esc(T.close) + '">×</button>';
    el.querySelector(".cce-x").addEventListener("click", function () { el.remove(); if (onClose) onClose(); });
    d.body.insertBefore(el, d.body.firstChild);
    return el;
  }

  /* ---------- 홈 화면 안내 ---------- */
  function steps(list) {
    return "<ol>" + list.map(function (t) { return "<li>" + esc(t).replace("&lt;SHARE&gt;", SHARE) + "</li>"; }).join("") + "</ol>";
  }
  function openGuide() {
    style();
    var old = d.querySelector(".cce-sheet"); if (old) old.remove();
    var n = gotN(readBook()), how;
    if (KAKAO || INAPP) how = steps(T.appSteps);
    else if (IOS) how = steps(T.iosSteps) + '<p class="cce-note">' + esc(T.iosNote) + (n && !standalone() ? " " + esc(T.iosMove(n)) : "") + "</p>";
    else if (ANDROID) how = steps(SAMSUNG ? T.samSteps : T.andSteps) + '<p class="cce-note">' + esc(T.andNote) + "</p>";
    else how = steps(T.pcSteps) + '<p class="cce-note">' + esc(T.pcNote) + "</p>";
    var el = d.createElement("div"); el.className = "cce-sheet";
    el.innerHTML = '<div class="cce-in" role="dialog" aria-modal="true" aria-labelledby="cceT">' +
      '<h2 id="cceT">' + esc(T.gTitle) + "</h2><p>" + esc(T.gBody) + "</p>" + how +
      '<div class="cce-btns">' +
        (KAKAO ? '<button type="button" class="cce-main" data-out>' + esc(T.kakaoBtn) + "</button>" : "") +
        (ANDROID && !KAKAO && !INAPP ? '<button type="button" class="cce-main" id="cceInstall"' + (bip ? "" : " hidden") + ">" + esc(T.install) + "</button>" : "") +
        '<button type="button" class="' + (KAKAO || (ANDROID && bip) ? "cce-sub" : "cce-main") + '" data-ok>' + esc(T.ok) + "</button>" +
        '<button type="button" class="cce-sub" data-later>' + esc(T.later) + "</button>" +
      "</div></div>";
    function onKey(e) { if (e.key === "Escape") close(); }
    function close() { el.remove(); d.removeEventListener("keydown", onKey); }
    el.addEventListener("click", function (e) {
      if (e.target === el || e.target.closest("[data-ok]") || e.target.closest("[data-later]")) return close();
      if (e.target.closest("[data-out]")) { close(); return kakaoOut(); }
      if (e.target.closest("#cceInstall") && bip) {
        var p = bip; bip = null;
        try { p.prompt(); p.userChoice.then(close, function () {}); } catch (x) {}
      }
    });
    d.addEventListener("keydown", onKey);
    d.body.appendChild(el);
    var first = el.querySelector("[data-ok]"); if (first) setTimeout(function () { try { first.focus({ preventScroll: true }); } catch (x) {} }, 30);
  }

  /* ---------- 3) 카드를 꽂을 때: '카드 책에 꽂았어요' 창 아래에 한 줄 (기기마다 한 번) ---------- */
  function afterCollect() {
    if (!canGuide() || ls("cc-home-tip")) return;
    var box = d.querySelector("#gfx .gfx-in"); if (!box) return;
    ls("cc-home-tip", String(Date.now()));
    style();
    var p = d.createElement("p"); p.className = "cce-tip";
    p.innerHTML = esc(T.tip) + ' <button type="button" class="cce-link" data-home-guide>' + esc(T.tipBtn) + "</button>";
    box.appendChild(p);
  }

  /* '홈 화면에 올리는 방법 보기'(data-home-guide)는 어디에 있든 이 안내 창을 열어요 */
  d.addEventListener("click", function (e) {
    var t = e.target && e.target.closest && e.target.closest("[data-home-guide]");
    if (t) { e.preventDefault(); openGuide(); }
  });

  /* ---------- 화면이 준비되면 ---------- */
  ready(function () {
    if (!d.body) return;
    style();   /* 기록 보관의 '홈 화면에 올리는 방법 보기' 단추 모양도 여기서 나와요 */
    if (KAKAO) {
      if (ss("cc-inapp-bar") !== "x") {
        var kb = bar(esc(T.kakaoBar + T.kakaoMore(gotN(readBook()))) + ' <button type="button" class="cce-go">' + esc(T.kakaoBtn) + "</button>", function () { ss("cc-inapp-bar", "x"); });
        kb.querySelector(".cce-go").addEventListener("click", kakaoOut);
      }
      return;
    }
    if (INAPP) {
      if (ss("cc-inapp-bar") !== "x") bar(esc(T.inappBar), function () { ss("cc-inapp-bar", "x"); });
      return;
    }
    var n = +(ss("cc-carried") || 0);
    if (n) {
      ss("cc-carried", null); style();
      var t = d.createElement("div"); t.className = "cce-toast"; t.setAttribute("role", "status"); t.textContent = T.carried(n);
      d.body.appendChild(t); setTimeout(function () { t.remove(); }, 6000);
    }
  });

  w.CCEntry = { homeGuide: function () { ready(openGuide); }, afterCollect: afterCollect, canGuide: canGuide, inApp: KAKAO || INAPP, kakao: KAKAO };
})();
