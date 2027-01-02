/* 새 카드 책과 그 책에서 별도 문서로 열리는 이야기·카드의 공통 설정.
   첫 안내창을 닫은 뒤에도, 또는 읽기용 프레임에서도 색상은 맞춰야 한다. */
(function () {
  'use strict';
  if (window.CCBookTheme) return;
  const html = document.documentElement;
  const page = location.pathname;
  // 같은 주소라도 PC는 저장된 모바일 테마를 읽거나 변경 이벤트를 받지 않는다.
  // 카드 프레임의 폭은 PC에서도 좁을 수 있으므로 상위 책의 선택을 따른다.
  const frame = window.frameElement?.hasAttribute('data-cc-edition');
  const mobile = frame ? !!parent.CCBookTheme :
    matchMedia('(pointer: coarse) and (max-width: 760px), (pointer: coarse) and (max-width: 980px) and (max-height: 540px)').matches ||
    navigator.userAgentData?.mobile === true;
  if (!mobile || new URLSearchParams(location.search).get('view') === 'pc') return;
  const story = /^\/stories(?:\/|$)/.test(page);
  const book = /^\/mobile(?:\/|$)/.test(page);
  const reader = html.classList.contains('cc-mobile') ||
    /^\/deep\//.test(page) && document.querySelector('script[src*="deep3.js"]') &&
    (window.frameElement?.hasAttribute('data-cc-edition') ||
     matchMedia('(max-width: 760px), (max-width: 980px) and (pointer: coarse) and (max-height: 540px)').matches);
  if (!book && !reader && !story && !/^\/bible\/scenes\//.test(page)) return;
  const key = 'cc-book-theme';
  function saved() {
    try { return localStorage.getItem(key); } catch (_) { return null; }
  }
  function apply(value) {
    const theme = value === 'dark' ? 'dark' : 'light';
    if (reader) html.dataset.theme = theme;
    if (html.dataset.bookTheme === theme) return;
    html.dataset.bookTheme = theme;
    const meta = book && document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = theme === 'dark' ? '#101d30' : '#fffcf6';
    document.dispatchEvent(new Event('bookthemechange'));
  }
  window.CCBookTheme = {
    choose(value) {
      apply(value);
      try { localStorage.setItem(key, html.dataset.bookTheme); } catch (_) {}
    }
  };
  apply(saved());
  window.addEventListener('storage', e => { if (e.key === key || e.key === null) apply(saved()); });
  window.addEventListener('pageshow', e => { if (e.persisted) apply(saved()); });

  // 본문 그림과 영상의 밤·낮 연출은 보존하고, 글이 담긴 설명창만 맞춘다.
  if (story) {
    const style = document.createElement('style');
    style.textContent = `
      html[data-book-theme=dark] #dr #sh {
        color-scheme:dark;--door:#f1cb88;background:#17283e;color:#faf5e9
      }
      html[data-book-theme=dark] #sh #dt {background:#17283e}
      html[data-book-theme=dark] #sh :is(.wn,.cr,#dk) {color:#c6cfde}
      html[data-book-theme=dark] #sh #dt button {color:#122139;background:#f1d19a}
      html[data-book-theme=dark] #sh details {border-color:#43536a}
      html[data-book-theme=dark] #sh details a {color:#f1d19a}
      html[data-book-theme=dark] #sh :focus-visible {outline-color:#f1d19a}
    `;
    document.head.appendChild(style);
  }
})();

/*
 * 검수 전 안내 창 · review-notice.js (2026-11-30)
 *
 * 사이트에 들어오면 먼저 한 번 떠서 두 가지를 알려 드려요.
 *   1) 아직 전문가 검수를 받지 않았다는 것
 *   2) AI 때문에 틀린 정보가 섞여 있을 수 있다는 것
 *
 * 닫는 법
 *   - [확인했어요] 또는 Esc 키: 지금 열어 둔 창(탭)에서는 다시 뜨지 않아요. 다음에 새로 들어오면 다시 떠요.
 *   - [3일 동안 이 창 열지 않기]: 이 브라우저에서는 3일 동안 뜨지 않아요.
 *   - 주소 끝에 ?notice=1 을 붙이면 언제든 다시 띄워 볼 수 있어요 (확인용).
 *
 * 고칠 때
 *   - 안내 글은 아래 '안내 글' 부분에서 고쳐요. 오른쪽 위 붉은 '검수 전' 도장은 SEAL 이에요.
 *   - 글을 크게 바꿔서 '3일 동안 열지 않기'를 누른 분들께도 다시 보여 드리려면 VERSION 을 하나 올려요 (1 → 2).
 *   - 새 쪽(html)을 만들면 </head> 바로 앞에 아래 한 줄을 넣어요. 쪽이 하위 폴더에 있으면 앞에 ../ 를 붙여요.
 *       <script src="review-notice.js?v=1" defer data-review-notice></script>
 *     deep3.js · explain.js · exhibit.js · night-study.js · a4-motion-video-guard.js 를 쓰는 쪽은
 *     그 파일이 이 파일을 대신 불러 주니 따로 넣지 않아도 돼요.
 *   - 다른 쪽 안에 끼워 넣은 화면(iframe)에서는 뜨지 않아요.
 */
(function () {
  'use strict';
  if (window.__cbReviewNotice) return;
  window.__cbReviewNotice = true;

  // 다른 쪽 안에 끼워 넣은 화면이면 띄우지 않아요
  try { if (window.self !== window.top) return; } catch (e) { return; }

  var VERSION = 1;
  var DAYS = 3;
  var HIDE_KEY = 'cb-review-notice-hide-until-v' + VERSION; // 3일 동안 열지 않기 (브라우저에 남아요)
  var SEEN_KEY = 'cb-review-notice-seen-v' + VERSION;       // 이번 창에서 확인함 (창을 닫으면 사라져요)

  function hideUntil() { try { return Number(localStorage.getItem(HIDE_KEY)) || 0; } catch (e) { return 0; } }
  function seenHere() { try { return sessionStorage.getItem(SEEN_KEY) === '1'; } catch (e) { return false; } }
  function markSeen() { try { sessionStorage.setItem(SEEN_KEY, '1'); } catch (e) {} }
  function hideForDays() { try { localStorage.setItem(HIDE_KEY, String(Date.now() + DAYS * 864e5)); } catch (e) {} }

  // '만든 이의 노트' 주소: 이 파일은 사이트 맨 위 폴더에 있어요
  var me = document.currentScript || document.querySelector('script[data-review-notice]');
  var notesHref = 'index.html#notes';
  try {
    if (me && me.src) {
      var root = new URL('./', me.src);
      var here = location.pathname.replace(/index\.html$/, '');
      notesHref = (location.origin === root.origin && here === root.pathname) ? '#notes' : new URL('index.html#notes', root).href;
    }
  } catch (e) {}

  /* ---------- 안내 글 ---------- */
  var KICKER = '들어가기 전에';
  var TITLE = '아직 전문가 검수 전이에요';
  var BODY =
    '<p class="crn-p">이 사이트의 글은 AI의 도움을 받아 초안을 썼어요. 만든 이가 직접 검토하고 있지만, 아직 전문가의 검수는 받지 않았어요. ' +
    '그래서 <b>AI가 잘못 쓴 내용이나 사실과 다른 정보가 섞여 있을 수 있어요.</b></p>' +
    '<p class="crn-p">이름·연도·장소·인용처럼 중요한 내용은 함께 적힌 출처나 믿을 만한 다른 자료에서 한 번 더 확인해 주세요. ' +
    '‘AI 상상도’라고 적힌 그림과 영상은 실제 모습과 다를 수 있어요.</p>' +
    '<p class="crn-s">틀린 곳은 찾는 대로 고쳐 갈게요. <a class="crn-more" href="' + notesHref + '">만든 이의 노트 보기</a></p>';
  var LATER = DAYS + '일 동안 이 창 열지 않기';
  var OK = '확인했어요';

  // 창 오른쪽 위에 찍히는 붉은 도장 (깊은 카드의 도장과 같은 모양이에요)
  var SEAL =
    '<svg viewBox="0 0 200 200" focusable="false" aria-hidden="true">' +
      '<defs><filter id="crnInk" x="-5%" y="-5%" width="110%" height="110%">' +
        '<feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" seed="7" result="n"/>' +
        '<feDisplacementMap in="SourceGraphic" in2="n" scale="2.4"/></filter></defs>' +
      '<g filter="url(#crnInk)">' +
        '<circle cx="100" cy="100" r="88" fill="none" stroke="currentColor" stroke-width="6"/>' +
        '<circle cx="100" cy="100" r="76" fill="none" stroke="currentColor" stroke-width="1.8"/>' +
        '<text x="100" y="114" text-anchor="middle" font-size="42" font-weight="700" letter-spacing="1" fill="currentColor" ' +
          'font-family="Gowun Batang, Noto Serif KR, Nanum Myeongjo, serif">검수 전</text>' +
      '</g></svg>';

  /* ---------- 모양 ---------- */
  var DARK = '--crn-leaf:#181E38;--crn-ink:#EAE3D3;--crn-ink2:#B9B09E;--crn-rule:rgba(234,227,211,.18);--crn-main:#EBCB7E;--crn-main-ink:#11162C;--crn-gold:#D6B676;--crn-gold-ink:#D6B676;--crn-link:#EBCB7E;--crn-dim:rgba(4,6,14,.66);--crn-seal:#E26C5F;--crn-seal-blend:normal';
  // 2026-12-24 지훈 님 요청 · 깊이 읽기의 어두운 화면은 갈색인데 이 창만 남색이었어요(산책 막대의 색을 맞춘 것과 같은 까닭). 깊이 읽기(/deep/카드, /deep/카드.html)에서만 갈색이에요
  if (/\/deep\/(?!index(?:\.html)?$)[^/]+$/i.test(location.pathname)) DARK = '--crn-leaf:#241d15;--crn-ink:#ede5d6;--crn-ink2:#b9ab94;--crn-rule:rgba(237,229,214,.17);--crn-main:#EBCB7E;--crn-main-ink:#1d1307;--crn-gold:#D6B676;--crn-gold-ink:#D6B676;--crn-link:#EBCB7E;--crn-dim:rgba(8,6,4,.66);--crn-seal:#e46e5c;--crn-seal-blend:normal';
  var CSS = [
    '.crn{--crn-leaf:#F7F4EE;--crn-ink:#2A231C;--crn-ink2:#5C5245;--crn-rule:#D8CFC0;--crn-main:#233A7C;--crn-main-ink:#FFFFFF;--crn-gold:#B38B3D;--crn-gold-ink:#7E5D1C;--crn-link:#233A7C;--crn-dim:rgba(20,16,12,.56);--crn-seal:#AE3328;--crn-seal-blend:multiply}',
    '@media (prefers-color-scheme: dark){:root:not([data-theme="light"]) .crn{' + DARK + '}}',
    ':root[data-theme="dark"] .crn{' + DARK + '}',
    '.crn{position:fixed;inset:0;z-index:2147483000;box-sizing:border-box;width:min(440px,calc(100vw - 28px));height:fit-content;max-width:none;max-height:calc(100vh - 28px);max-height:calc(100dvh - 28px);overflow:auto;margin:auto;padding:0;border:1px solid var(--crn-rule);border-radius:16px;background:var(--crn-leaf);color:var(--crn-ink);box-shadow:0 22px 70px rgba(0,0,0,.38);font-family:"IBM Plex Sans KR","Apple SD Gothic Neo","Malgun Gothic","Noto Sans KR",sans-serif;font-size:15.5px;font-weight:400;font-style:normal;line-height:1.75;letter-spacing:0;text-align:left;text-transform:none;word-break:keep-all;overflow-wrap:break-word;-webkit-text-size-adjust:100%;opacity:1;transform:none;filter:none}',
    '.crn:not([open]){display:none}',
    '.crn[open]{display:block}',
    '.crn::backdrop{background:var(--crn-dim,rgba(20,16,12,.56));-webkit-backdrop-filter:blur(2px);backdrop-filter:blur(2px)}',
    '.crn *,.crn *::before,.crn *::after{box-sizing:border-box}',
    '.crn .crn-in{position:relative;margin:0;padding:28px 24px 8px}',
    '.crn .crn-in::before{content:"";position:absolute;left:24px;right:24px;top:0;height:3px;border-radius:0 0 3px 3px;background:var(--crn-gold)}',
    '.crn .crn-seal{position:absolute;top:20px;right:20px;width:66px;height:66px;margin:0;padding:0;line-height:0;color:var(--crn-seal);opacity:.9;mix-blend-mode:var(--crn-seal-blend);transform:rotate(-12deg);pointer-events:none}',
    '.crn .crn-seal svg{display:block;width:100%;height:100%;overflow:visible}',
    '.crn .crn-k,.crn .crn-t{padding-right:78px}',
    '.crn .crn-k{margin:0 0 4px;padding:0;font-size:12.5px;font-weight:600;line-height:1.5;letter-spacing:.06em;color:var(--crn-gold-ink)}',
    '.crn .crn-t{margin:0 0 12px;padding:0;border:0;background:none;font-family:"Gowun Batang","Noto Serif KR","Nanum Myeongjo",serif;font-size:21px;font-weight:700;line-height:1.4;color:var(--crn-ink);outline:none;text-wrap:balance}',
    '.crn .crn-t::before,.crn .crn-t::after{content:none}',
    '.crn .crn-p{margin:0 0 10px;padding:0;color:var(--crn-ink)}',
    '.crn .crn-p b{font-weight:600}',
    '.crn .crn-s{margin:0 0 14px;padding:0;font-size:14px;line-height:1.7;color:var(--crn-ink2)}',
    '.crn .crn-more{color:var(--crn-link);text-decoration:underline;text-underline-offset:3px;white-space:nowrap}',
    '.crn .crn-b{display:flex;flex-wrap:wrap;justify-content:flex-end;gap:8px;margin:0;padding:14px 24px 20px;border-top:1px solid var(--crn-rule)}',
    '.crn .crn-btn{-webkit-appearance:none;appearance:none;display:inline-flex;align-items:center;justify-content:center;min-height:46px;margin:0;padding:11px 18px;border-radius:999px;border:1px solid transparent;font-family:inherit;font-size:15px;font-weight:600;line-height:1.25;letter-spacing:0;cursor:pointer;text-align:center;box-shadow:none;transition:none}',
    '.crn .crn-btn.is-ok{background:var(--crn-main);color:var(--crn-main-ink);border-color:var(--crn-main)}',
    '.crn .crn-btn.is-later{background:transparent;color:var(--crn-ink2);border-color:var(--crn-rule)}',
    '.crn .crn-btn:hover{filter:brightness(1.06)}',
    '.crn .crn-btn:focus-visible,.crn .crn-more:focus-visible{outline:3px solid var(--crn-gold);outline-offset:2px}',
    '@media (max-width:440px){.crn .crn-in{padding:26px 20px 6px}.crn .crn-in::before{left:20px;right:20px}.crn .crn-seal{top:18px;right:16px;width:56px;height:56px}.crn .crn-k,.crn .crn-t{padding-right:62px}.crn .crn-b{flex-direction:column-reverse;padding:12px 20px 18px}.crn .crn-btn{width:100%}}',
    '@media (prefers-reduced-motion: no-preference){.crn[open]{animation:crn-in .26s ease-out}.crn[open] .crn-seal{animation:crn-thump .5s cubic-bezier(.3,1.6,.5,1) .24s both}}',
    '@keyframes crn-in{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}',
    '@keyframes crn-thump{from{opacity:0;transform:rotate(-12deg) scale(1.6)}to{opacity:.9;transform:rotate(-12deg) scale(1)}}',
    '.crn.crn-fb{z-index:2147483001}',
    '.crn-fbk{position:fixed;inset:0;z-index:2147483000;background:rgba(20,16,12,.56)}',
    '@media print{.crn,.crn-fbk{display:none!important}}'
  ].join('\n');

  // PC는 예전 안내창 모양을 유지한다. 일반 모드 색은 카드 책과 같은 변수를 쓰고
  // :root[data-theme]와 OS의 어두운 모드 규칙이 위에서처럼 우선한다.
  if (/^\/(?:index\.html)?$/.test(location.pathname)) CSS += `
    :root .crn {
      --crn-leaf:var(--leaf);--crn-ink:var(--ink);--crn-ink2:var(--ink2);--crn-rule:var(--rule);
      --crn-main:var(--lapis2);--crn-gold:var(--gold);--crn-gold-ink:var(--gold-lo);
      --crn-link:var(--lapis);--crn-seal:var(--verm);--crn-dim:var(--dim)
    }
  `;
  // PC 성경 이야기와 장면 카드는 원래 그림마다 글자색이 달라 안내창의 밝은 색만 지정한다.
  if (!window.CCBookTheme && /^\/(stories|bible\/scenes)(?:\/|$)/.test(location.pathname)) CSS += `
    :root .crn {
      --crn-leaf:#fcfaf5;--crn-ink:#1c2d47;--crn-ink2:#505c6d;--crn-rule:#dfdbd1;
      --crn-main:#1c355d;--crn-gold:#b78d4c;--crn-gold-ink:#805922;
      --crn-link:#1c355d;--crn-seal:#975536;--crn-dim:rgba(14,27,49,.48)
    }
  `;

  // /mobile/은 PC에서 직접 열 때에도 원래의 밝은 안내창을 사용한다.
  if (window.CCBookTheme || /^\/mobile\//.test(location.pathname)) CSS += `
    #cbReviewNotice {
      color-scheme:light;
      --crn-leaf:#fcfaf5;--crn-ink:#1c2d47;--crn-ink2:#505c6d;--crn-rule:#dfdbd1;
      --crn-main:#1c355d;--crn-main-ink:#fff;--crn-gold:#b78d4c;--crn-gold-ink:#805922;
      --crn-link:#1c355d;--crn-seal:#975536;--crn-seal-blend:normal;--crn-dim:rgba(14,27,49,.48);
      --crn-title:#1c355d;--crn-border:#c8c7c1;
      font-family:-apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo",Pretendard,"IBM Plex Sans KR","Malgun Gothic",sans-serif;
      font-size:1rem;line-height:1.7;letter-spacing:-.025em;border-radius:18px;
      box-shadow:0 14px 48px rgba(11,29,52,.18);overscroll-behavior:contain
    }
    [data-book-theme=dark] #cbReviewNotice {
      color-scheme:dark;--crn-leaf:#17283e;--crn-ink:#f2eee6;--crn-ink2:#c6cfde;--crn-rule:#384a61;
      --crn-main:#f1d19a;--crn-main-ink:#122139;--crn-gold:#c59f62;--crn-gold-ink:#f1cb88;
      --crn-link:#f1d19a;--crn-seal:#ff9782;--crn-dim:rgba(4,11,23,.7);
      --crn-title:#fff8ea;--crn-border:#60728b
    }
    #cbReviewNotice::backdrop,.crn-fbk {background:rgba(14,27,49,.48)}
    [data-book-theme=dark] #cbReviewNotice::backdrop,[data-book-theme=dark] .crn-fbk {background:rgba(4,11,23,.7)}
    #cbReviewNotice .crn-k {font-size:.84rem;letter-spacing:.02em}
    #cbReviewNotice .crn-k,#cbReviewNotice .crn-t {padding-right:54px}
    #cbReviewNotice .crn-t {font-family:Gowun,"Gowun Batang",Hahmlet,"Noto Serif KR",Batang,serif;color:var(--crn-title);font-size:1.32rem;letter-spacing:-.04em;word-break:keep-all}
    #cbReviewNotice .crn-seal {width:48px;height:48px;top:23px}
    #cbReviewNotice .crn-p b {color:var(--crn-title);font-weight:700}
    #cbReviewNotice .crn-s {font-size:.9rem}
    #cbReviewNotice .crn-btn {border-radius:12px;min-height:48px;letter-spacing:-.025em}
    #cbReviewNotice .crn-btn.is-later {color:var(--crn-title);border-color:var(--crn-border)}
    @media screen and (min-height:480px) {
      #cbReviewNotice[open]{display:flex;flex-direction:column}
      #cbReviewNotice .crn-in{min-height:0;overflow-y:auto;overscroll-behavior:contain}
      #cbReviewNotice .crn-b{flex:none}
    }
    @media(max-width:465px) {
      #cbReviewNotice .crn-b{flex-direction:column-reverse;padding:12px 20px 18px}
      #cbReviewNotice .crn-btn{width:100%}
    }
    @media(max-width:355px) {
      #cbReviewNotice .crn-in{padding-inline:16px}
      #cbReviewNotice .crn-t{font-size:1.22rem}
    }
  `;

  var dlg = null, fbk = null, prevOverflow = '', onFbKey = null;

  function build() {
    if (!document.getElementById('cbReviewNoticeStyle')) {
      var st = document.createElement('style');
      st.id = 'cbReviewNoticeStyle';
      st.textContent = CSS;
      (document.head || document.documentElement).appendChild(st);
    }
    var d = document.createElement('dialog');
    d.id = 'cbReviewNotice';
    d.className = 'crn';
    d.setAttribute('aria-labelledby', 'crnTitle');
    d.setAttribute('aria-describedby', 'crnBody');
    d.innerHTML =
      '<div class="crn-in">' +
        '<span class="crn-seal" aria-hidden="true">' + SEAL + '</span>' +
        '<p class="crn-k">' + KICKER + '</p>' +
        '<h2 class="crn-t" id="crnTitle" tabindex="-1">' + TITLE + '</h2>' +
        '<div id="crnBody">' + BODY + '</div>' +
      '</div>' +
      '<div class="crn-b">' +
        '<button type="button" class="crn-btn is-later" data-crn="later">' + LATER + '</button>' +
        '<button type="button" class="crn-btn is-ok" data-crn="ok">' + OK + '</button>' +
      '</div>';

    d.addEventListener('click', function (e) {
      var t = e.target;
      var b = t && t.closest ? t.closest('[data-crn]') : null;
      if (b) { e.preventDefault(); close(b.getAttribute('data-crn')); return; }
      var a = t && t.closest ? t.closest('a.crn-more') : null;
      if (a) close('ok'); // 노트로 가면서 창은 닫아요 (이동은 그대로 해요)
    });
    // Esc 키는 '확인했어요'와 같아요
    d.addEventListener('cancel', function (e) { e.preventDefault(); close('ok'); });
    // 브라우저가 스스로 창을 닫은 경우에도 뒷정리를 해요
    d.addEventListener('close', function () { if (dlg === d) close('ok'); });
    // 창이 떠 있는 동안 누른 키가 뒤쪽 화면의 단축키로 새지 않게 해요
    ['keydown', 'keyup', 'keypress'].forEach(function (type) {
      d.addEventListener(type, function (e) { e.stopPropagation(); });
    });
    document.body.appendChild(d);
    return d;
  }

  function close(mode) {
    if (!dlg) return;
    var d = dlg;
    dlg = null;
    if (mode === 'later') hideForDays();
    markSeen();
    try { if (typeof d.close === 'function' && d.open) d.close(); } catch (e) {}
    d.removeAttribute('open');
    if (fbk) { if (fbk.parentNode) fbk.parentNode.removeChild(fbk); fbk = null; }
    if (onFbKey) { document.removeEventListener('keydown', onFbKey, true); onFbKey = null; }
    document.documentElement.style.overflow = prevOverflow;
    setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, 0);
  }

  function show() {
    if (dlg || !document.body || document.getElementById('cbReviewNotice')) return;
    var d = build();
    dlg = d;
    prevOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    var modal = false;
    if (typeof d.showModal === 'function') {
      try { d.showModal(); modal = true; } catch (e) {}
    }
    if (!modal) {
      // 아주 오래된 브라우저: 덮개를 따로 깔아요
      d.setAttribute('open', '');
      d.classList.add('crn-fb');
      d.setAttribute('role', 'dialog');
      d.setAttribute('aria-modal', 'true');
      fbk = document.createElement('div');
      fbk.className = 'crn-fbk';
      document.body.insertBefore(fbk, d);
      onFbKey = function (e) { if (e.key === 'Escape' || e.key === 'Esc') { e.preventDefault(); close('ok'); } };
      document.addEventListener('keydown', onFbKey, true);
    }
    var t = d.querySelector('#crnTitle');
    try { t.focus({ preventScroll: true }); } catch (e) { try { t.focus(); } catch (x) {} }
  }

  // 확인용: 브라우저 개발자 도구에서 cbReviewNotice.show() 로 다시 띄워 볼 수 있어요
  window.cbReviewNotice = { show: show, version: VERSION };

  var force = false;
  try { force = /(?:^|[?&])notice=1(?:&|$)/.test(location.search.replace(/^\?/, '')); } catch (e) {}
  if (!force && (hideUntil() > Date.now() || seenHere())) return;

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', show);
  else show();
})();

/* 페이지와 팝업에서 공통으로 쓰는 미디어 열람 안내 */
;(function () {
  var here = document.currentScript;
  if (!here || !here.src || document.querySelector('script[data-view-media-loader]')) return;
  var script = document.createElement('script');
  script.dataset.viewMediaLoader = '1';
  script.src = new URL('view-media.js?v=1', here.src).href;
  (document.head || document.documentElement).appendChild(script);
})();

/* 모바일 이야기관에서 들어온 경우에만 원본의 메뉴에 돌아가기를 연결합니다. */
;(function () {
  if (self !== top || !/^\/stories\/[a-z0-9][\w-]*\/(?:index\.html)?$/.test(location.pathname)) return;
  var mobile = document.referrer.indexOf(location.origin + '/mobile/') === 0;
  try { mobile = mobile || !!(history.state && history.state.mobileStory) || !!sessionStorage.getItem('cc-story-origin'); } catch (e) {}
  if (!mobile) return;
  var script = document.createElement('script');
  script.src = '/mobile/story-return.js';
  document.head.appendChild(script);
})();
