/* 특집 전시 공용 동작: 처음 제목 → 장면, 가만히 있으면 글 숨김, 함께 읽기 서랍, 소리, 전체 화면 */
/* 검수 전 안내 창(review-notice.js)도 함께 불러와요 · 2026-11-30 */
(function () { try {
  if (window.__cbReviewNotice || document.querySelector('script[data-review-notice]')) return;
  var me = document.currentScript; if (!me || !me.src) return;
  var s = document.createElement('script');
  s.src = new URL('../review-notice.js?v=1', me.src).href;
  s.setAttribute('data-review-notice', '');
  (document.head || document.documentElement).appendChild(s);
} catch (e) {} })();
window.Exhibit = (function () {
  'use strict';
  const body = document.body;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let idleT = 0;

  function poke() {
    body.classList.remove('idle');
    clearTimeout(idleT);
    idleT = setTimeout(() => {
      if (!document.querySelector('.drawer.on') && !body.classList.contains('pre')) body.classList.add('idle');
    }, 4200);
  }

  function intro(onDone) {
    const el = document.getElementById('intro');
    if (!el) { body.classList.remove('pre'); onDone && onDone(); return; }
    if (reduce) { el.remove(); body.classList.remove('pre'); onDone && onDone(); poke(); return; }
    requestAnimationFrame(() => el.classList.add('show'));
    setTimeout(() => el.classList.add('open'), 1800);          // 검은 막이 걷히며 장면이 드러남
    setTimeout(() => { el.classList.add('gone'); body.classList.remove('pre'); poke(); onDone && onDone(); }, 4300);
    setTimeout(() => el.remove(), 6000);
  }

  function drawer() {
    const d = document.getElementById('drawer'), btn = document.getElementById('readBtn');
    if (!d || !btn) return;
    const set = on => {
      d.classList.toggle('on', on);
      btn.setAttribute('aria-expanded', String(on));
      d.setAttribute('aria-hidden', String(!on));
      if (on) { body.classList.remove('idle'); d.querySelector('.x').focus(); } else { btn.focus(); poke(); }
    };
    btn.onclick = () => set(!d.classList.contains('on'));
    d.querySelector('.x').onclick = () => set(false);
    addEventListener('keydown', e => { if (e.key === 'Escape' && d.classList.contains('on')) set(false); });
  }

  // 소리: 누를 때만 켜짐, 천천히 커지고 천천히 작아짐
  function sound(tracks) {
    const btn = document.getElementById('soundBtn');
    if (!btn) return;
    if (!tracks.length) { btn.style.display = 'none'; return; }
    const auds = tracks.map(t => { const a = new Audio(t.src); a.loop = true; a.volume = 0; a.preload = 'none'; a._max = t.vol; return a; });
    let on = false, raf = 0;
    const fade = (to, ms) => {
      cancelAnimationFrame(raf);
      const t0 = performance.now(), from = auds.map(a => a.volume);
      const step = now => {
        const k = Math.min(1, (now - t0) / ms);
        auds.forEach((a, i) => { a.volume = Math.max(0, Math.min(1, from[i] + ((to ? a._max : 0) - from[i]) * k)); });
        if (k < 1) raf = requestAnimationFrame(step); else if (!to) auds.forEach(a => a.pause());
      };
      raf = requestAnimationFrame(step);
    };
    btn.onclick = () => {
      on = !on;
      btn.setAttribute('aria-pressed', String(on));
      if (on) { auds.forEach(a => a.play().catch(() => {})); fade(true, 3500); } else fade(false, 1500);
    };
  }

  function fullscreen() {
    const btn = document.getElementById('fullBtn');
    if (!btn) return;
    if (!document.documentElement.requestFullscreen) { btn.hidden = true; return; }
    btn.onclick = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
  }

  function start(opts) {
    body.classList.add('pre');
    const bk = document.getElementById('backLink');
    if (bk) {
      bk.addEventListener('click', e => {
        if (document.referrer && document.referrer.startsWith(location.origin) && history.length > 1) {
          e.preventDefault();
          history.back();
        }
      });
    }
    ['mousemove', 'pointerdown', 'keydown', 'touchstart', 'wheel'].forEach(ev => addEventListener(ev, poke, { passive: true }));
    drawer(); fullscreen();
    sound(opts && opts.sound || []);
    intro(opts && opts.onShown);
  }
  return { start, poke };
})();
