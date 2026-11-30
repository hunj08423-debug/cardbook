/* 고고과학관 '그림으로 먼저 보기' 단계 넘기기 (2026-11-29)
   - 단추: .steps button[data-s="1"] … 와 '다음' 단추(#next)
   - 그림: data-on="1 2" 가 붙은 요소는 그 단계에서만 보여요 (아니면 .off)
   - 설명: .cap 안의 <p data-cap="1"> … 가운데 지금 단계 것만 보여요
   - 그림 상자(#fig)에 data-step="n" 이 붙어서, 쪽마다 CSS 로 단계별 움직임을 줄 수 있어요
   - 쪽마다 더 할 일이 있으면 window.onExplainStep = function (n) { … } 을 적어 두면 돼요 */
/* 검수 전 안내 창(review-notice.js)도 함께 불러와요 · 2026-11-30 */
(function () { try {
  if (window.__cbReviewNotice || document.querySelector('script[data-review-notice]')) return;
  var me = document.currentScript; if (!me || !me.src) return;
  var s = document.createElement('script');
  s.src = new URL('../review-notice.js?v=1', me.src).href;
  s.setAttribute('data-review-notice', '');
  (document.head || document.documentElement).appendChild(s);
} catch (e) {} })();
(function () {
  'use strict';
  var fig = document.getElementById('fig');
  if (!fig) return;
  var btns = Array.prototype.slice.call(fig.querySelectorAll('.steps button[data-s]'));
  var caps = Array.prototype.slice.call(fig.querySelectorAll('.cap [data-cap]'));
  var parts = Array.prototype.slice.call(document.querySelectorAll('[data-on]'));
  var SVGNS = 'http://www.w3.org/2000/svg';
  var total = btns.length || 1;
  var cur = 1;
  function setStep(n) {
    cur = n;
    fig.setAttribute('data-step', String(n));
    parts.forEach(function (el) {
      var on = (' ' + el.getAttribute('data-on') + ' ').indexOf(' ' + n + ' ') >= 0;
      el.classList.toggle('off', !on);
      if (el.namespaceURI === SVGNS) {
        if (on) el.removeAttribute('aria-hidden'); else el.setAttribute('aria-hidden', 'true');
      }
    });
    caps.forEach(function (c) { c.hidden = c.getAttribute('data-cap') !== String(n); });
    btns.forEach(function (b) { b.setAttribute('aria-pressed', String(+b.getAttribute('data-s') === n)); });
    if (typeof window.onExplainStep === 'function') { try { window.onExplainStep(n); } catch (e) {} }
  }
  btns.forEach(function (b) { b.addEventListener('click', function () { setStep(+b.getAttribute('data-s')); }); });
  var next = document.getElementById('next');
  if (next) next.addEventListener('click', function () { setStep(cur % total + 1); });
  window.explainStep = setStep;
  setStep(1);
})();
