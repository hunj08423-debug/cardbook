/* -*- coding: utf-8 -*-
 * 『밤의 서재 — 질문하는 지성들』 인터랙션 & 전체 화면 몰입 극장 엔진 (night-study.js)
 * - ?kid=1 눈높이 자동 연동 및 '쉽게 읽기' 실시간 층위 전환
 * - Fullscreen API (100vw × 100dvh) + ?fullscreen=1 자동 진입
 * - 진품 사료 디테일 클로즈업 패닝(Ken Burns) + 선택형 Web Audio 어쿠스틱 빗소리·장작불 환경음
 */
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

  const DATA = window.STUDY_DATA || null;

  /* 1. ?kid=1 파라미터 및 카드북 로컬 상태 연동 */
  function detectInitialKid() {
    try {
      const sp = new URLSearchParams(location.search);
      if (sp.get('kid') === '1' || sp.get('kid') === 'true') return true;
      if (sp.get('kid') === '0' || sp.get('kid') === 'false') return false;
      const raw = localStorage.getItem('cb_p');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed.kid === 'boolean') return parsed.kid;
      }
    } catch (e) {}
    return false;
  }

  let isKid = detectInitialKid();

  function syncLinksForKid() {
    document.querySelectorAll('a[data-keep-kid]').forEach(a => {
      const baseHref = a.getAttribute('data-base-href') || a.getAttribute('href') || '';
      if (!a.getAttribute('data-base-href')) a.setAttribute('data-base-href', baseHref);
      const hashIdx = baseHref.indexOf('#');
      const pathPart = hashIdx >= 0 ? baseHref.slice(0, hashIdx) : baseHref;
      const hashPart = hashIdx >= 0 ? baseHref.slice(hashIdx) : '';
      const cleanPath = pathPart.replace(/([?&])kid=[01]&?/, '$1').replace(/[?&]$/, '');
      if (isKid) {
        const sep = cleanPath.includes('?') ? '&' : '?';
        a.setAttribute('href', `${cleanPath}${sep}kid=1${hashPart}`);
      } else {
        a.setAttribute('href', `${cleanPath}${hashPart}`);
      }
    });
  }

  function applyKidMode(val, persist) {
    isKid = !!val;
    document.documentElement.setAttribute('data-kid', isKid ? '1' : '0');
    const btn = document.getElementById('nsKidBtn');
    if (btn) {
      btn.setAttribute('aria-pressed', String(isKid));
      btn.textContent = isKid ? '쉽게 읽기 켜짐' : '쉽게 읽기';
    }
    if (persist) {
      try {
        const raw = localStorage.getItem('cb_p');
        const obj = raw ? JSON.parse(raw) : {};
        obj.kid = isKid;
        localStorage.setItem('cb_p', JSON.stringify(obj));
      } catch (e) {}
      try {
        const u = new URL(location.href);
        if (isKid) u.searchParams.set('kid', '1');
        else u.searchParams.delete('kid');
        history.replaceState(null, '', u.pathname + u.search + u.hash);
      } catch (e) {}
    }
    syncLinksForKid();
    if (cinemaOpen) renderCinemaCaption();
  }

  /* 2. 상단 진품 도판 탭 전환 */
  function wirePlateShowcase() {
    const tabs = Array.from(document.querySelectorAll('[data-plate-tab]'));
    const figs = Array.from(document.querySelectorAll('[data-plate-fig]'));
    if (!tabs.length || !figs.length) return;
    tabs.forEach(btn => {
      btn.addEventListener('click', () => {
        const target = btn.getAttribute('data-plate-tab');
        tabs.forEach(t => t.setAttribute('aria-pressed', String(t === btn)));
        tabs.forEach(t => t.setAttribute('aria-selected', String(t === btn)));
        figs.forEach(f => { f.hidden = f.getAttribute('data-plate-fig') !== target; });
      });
    });
  }

  /* 3. 선택형 Web Audio 어쿠스틱 환경음 (창가 빗소리 / 서재 장작불) */
  let audioCtx = null;
  let ambNodes = [];
  let ambTimer = 0;
  let ambMode = 'off'; // 'off' | 'rain' | 'fire'

  function ensureAudio() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!audioCtx) audioCtx = new AC();
    if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
    return audioCtx;
  }

  function stopAmbience() {
    clearInterval(ambTimer);
    ambTimer = 0;
    ambNodes.forEach(n => {
      try { if (n.stop) n.stop(); } catch (e) {}
      try { if (n.disconnect) n.disconnect(); } catch (e) {}
    });
    ambNodes = [];
  }

  function createNoiseBuffer(ctx, seconds, brown) {
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const out = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      if (brown) {
        last = (last + 0.02 * white) / 1.02;
        out[i] = last * 3.2;
      } else {
        last = 0.97 * last + 0.03 * white;
        out[i] = (white * 0.28 + last * 2.1);
      }
    }
    return buf;
  }

  function setAmbience(nextMode) {
    ambMode = ambMode === nextMode ? 'off' : nextMode;
    document.querySelectorAll('[data-amb]').forEach(b => {
      b.setAttribute('aria-pressed', String(b.getAttribute('data-amb') === ambMode));
    });
    stopAmbience();
    if (ambMode === 'off') return;
    const ctx = ensureAudio();
    if (!ctx) return;

    const src = ctx.createBufferSource();
    src.buffer = createNoiseBuffer(ctx, 4.0, ambMode === 'fire');
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    const master = ctx.createGain();
    const now = ctx.currentTime;
    master.gain.setValueAtTime(0.0001, now);

    if (ambMode === 'rain') {
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(860, now);
      filter.Q.setValueAtTime(0.65, now);
      master.gain.exponentialRampToValueAtTime(0.042, now + 0.5);
      src.connect(filter);
      filter.connect(master);
      master.connect(ctx.destination);
      src.start();
      ambNodes.push(src, filter, master);

      // 유리창을 두드리는 잔잔한 빗방울 입자음
      ambTimer = setInterval(() => {
        if (!audioCtx || ambMode !== 'rain') return;
        if (Math.random() > 0.55) return;
        const t = audioCtx.currentTime;
        const osc = audioCtx.createOscillator();
        const g = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(950 + Math.random() * 900, t);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.006, t + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.055);
        osc.connect(g);
        g.connect(audioCtx.destination);
        osc.start(t);
        osc.stop(t + 0.06);
      }, 210);
    } else if (ambMode === 'fire') {
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(195, now);
      master.gain.exponentialRampToValueAtTime(0.065, now + 0.5);
      src.connect(filter);
      filter.connect(master);
      master.connect(ctx.destination);
      src.start();
      ambNodes.push(src, filter, master);

      // 마른 장작이 타들어가는 미세한 탁탁 소리
      ambTimer = setInterval(() => {
        if (!audioCtx || ambMode !== 'fire') return;
        if (Math.random() > 0.48) return;
        const t = audioCtx.currentTime;
        const bSrc = audioCtx.createBufferSource();
        const bBuf = audioCtx.createBuffer(1, Math.floor(audioCtx.sampleRate * 0.025), audioCtx.sampleRate);
        const ch = bBuf.getChannelData(0);
        for (let i = 0; i < ch.length; i++) ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ch.length * 0.3));
        bSrc.buffer = bBuf;
        const bp = audioCtx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(1350 + Math.random() * 950, t);
        bp.Q.setValueAtTime(1.8, t);
        const g = audioCtx.createGain();
        g.gain.setValueAtTime(0.018 + Math.random() * 0.018, t);
        bSrc.connect(bp);
        bp.connect(g);
        g.connect(audioCtx.destination);
        bSrc.start(t);
      }, 280);
    }
  }

  /* 4. 전체 화면 몰입 극장 (100vw × 100dvh · Ken Burns 디테일 패닝) */
  let cinemaOpen = false;
  let sceneIdx = 0;
  let playing = true;
  let sceneTimer = 0;
  let activeAnim = null;

  const cinemaEl = document.getElementById('nsCinema');
  const canvasEl = document.getElementById('nsCinCanvas');
  const subKickerEl = document.getElementById('nsCinSubK');
  const subTextEl = document.getElementById('nsCinSub');
  const stepsEl = document.getElementById('nsCinSteps');
  const playBtnEl = document.getElementById('nsCinPlay');

  function renderCinemaCaption() {
    if (!DATA || !DATA.cinema || !DATA.cinema[sceneIdx]) return;
    const sc = DATA.cinema[sceneIdx];
    if (subKickerEl) subKickerEl.textContent = `${sceneIdx + 1} / ${DATA.cinema.length} · ${sc.kicker || ''}`;
    if (subTextEl) subTextEl.textContent = (isKid && sc.kid) ? sc.kid : sc.text;
  }

  function renderCinemaStepDots() {
    if (!stepsEl || !DATA || !DATA.cinema) return;
    stepsEl.innerHTML = DATA.cinema.map((_, i) => {
      const cls = i < sceneIdx ? 'done' : (i === sceneIdx ? 'active' : '');
      return `<button type="button" class="ns-cin-step ${cls}" data-cin-idx="${i}" aria-label="${i + 1}번째 장면으로 이동"></button>`;
    }).join('');
    stepsEl.querySelectorAll('[data-cin-idx]').forEach(b => {
      b.onclick = () => showScene( parseInt(b.getAttribute('data-cin-idx'), 10) );
    });
  }

  function scheduleNextScene() {
    clearTimeout(sceneTimer);
    if (!cinemaOpen || !playing || !DATA || !DATA.cinema) return;
    const sc = DATA.cinema[sceneIdx];
    const dur = (sc && sc.durMs) ? sc.durMs : 7400;
    sceneTimer = setTimeout(() => {
      if (sceneIdx < DATA.cinema.length - 1) {
        showScene(sceneIdx + 1);
      } else {
        playing = false;
        if (playBtnEl) playBtnEl.textContent = '다시 재생';
      }
    }, dur);
  }

  function showScene(idx) {
    if (!DATA || !DATA.cinema || !DATA.cinema.length || !canvasEl) return;
    sceneIdx = Math.max(0, Math.min(DATA.cinema.length - 1, idx));
    const sc = DATA.cinema[sceneIdx];

    if (activeAnim) {
      try { activeAnim.cancel(); } catch (e) {}
      activeAnim = null;
    }

    canvasEl.innerHTML = '';
    if (sc.svgId) {
      const tpl = document.getElementById(sc.svgId);
      const wrap = document.createElement('div');
      wrap.className = 'ns-cin-svg-box';
      wrap.innerHTML = tpl ? tpl.innerHTML : '';
      canvasEl.appendChild(wrap);
    } else if (sc.img) {
      const im = document.createElement('img');
      im.src = sc.img;
      im.alt = sc.alt || DATA.name || '';
      canvasEl.appendChild(im);
    }

    const cam = sc.cam || { ox: 50, oy: 45, s0: 1.02, s1: 1.18, tx0: 0, ty0: 0, tx1: 0, ty1: 0 };
    canvasEl.style.transformOrigin = `${cam.ox ?? 50}% ${cam.oy ?? 45}%`;
    const kf0 = `translate(${cam.tx0 || 0}%, ${cam.ty0 || 0}%) scale(${cam.s0 || 1.0})`;
    const kf1 = `translate(${cam.tx1 || 0}%, ${cam.ty1 || 0}%) scale(${cam.s1 || 1.16})`;
    const dur = sc.durMs || 7400;

    if (typeof canvasEl.animate === 'function') {
      activeAnim = canvasEl.animate(
        [
          { transform: kf0, opacity: 0.78 },
          { transform: kf0, opacity: 1.0, offset: 0.08 },
          { transform: kf1, opacity: 1.0 }
        ],
        { duration: dur, easing: 'cubic-bezier(0.22, 0.44, 0.36, 1)', fill: 'forwards' }
      );
      if (!playing) activeAnim.pause();
    } else {
      canvasEl.style.transform = kf1;
    }

    renderCinemaCaption();
    renderCinemaStepDots();
    if (playBtnEl) playBtnEl.textContent = playing ? '일시정지' : '재생';
    scheduleNextScene();
  }

  function openCinema(fromGesture) {
    if (!cinemaEl || !DATA || !DATA.cinema) return;
    cinemaOpen = true;
    playing = true;
    cinemaEl.hidden = false;
    document.body.classList.add('ns-cinema-open');

    if (fromGesture) {
      const root = document.documentElement;
      const req = root.requestFullscreen || root.webkitRequestFullscreen;
      if (req && !document.fullscreenElement) {
        try { req.call(root).catch(() => {}); } catch (e) {}
      }
    }
    showScene(0);
  }

  function closeCinema() {
    if (!cinemaEl) return;
    cinemaOpen = false;
    clearTimeout(sceneTimer);
    stopAmbience();
    ambMode = 'off';
    document.querySelectorAll('[data-amb]').forEach(b => b.setAttribute('aria-pressed', 'false'));
    cinemaEl.hidden = true;
    document.body.classList.remove('ns-cinema-open');

    if (document.fullscreenElement && document.exitFullscreen) {
      try { document.exitFullscreen().catch(() => {}); } catch (e) {}
    }
    try {
      const u = new URL(location.href);
      if (u.searchParams.has('fullscreen')) {
        u.searchParams.delete('fullscreen');
        history.replaceState(null, '', u.pathname + u.search + u.hash);
      }
    } catch (e) {}
  }

  function togglePlay() {
    if (!DATA || !DATA.cinema) return;
    if (!playing && sceneIdx >= DATA.cinema.length - 1) {
      playing = true;
      showScene(0);
      return;
    }
    playing = !playing;
    if (playBtnEl) playBtnEl.textContent = playing ? '일시정지' : '재생';
    if (activeAnim) {
      try { if (playing) activeAnim.play(); else activeAnim.pause(); } catch (e) {}
    }
    if (playing) scheduleNextScene();
    else clearTimeout(sceneTimer);
  }

  function boot() {
    applyKidMode(isKid, false);

    const kidBtn = document.getElementById('nsKidBtn');
    if (kidBtn) {
      kidBtn.addEventListener('click', () => applyKidMode(!isKid, true));
    }

    wirePlateShowcase();

    document.querySelectorAll('[data-open-cinema]').forEach(b => {
      b.addEventListener('click', () => openCinema(true));
    });

    const closeBtn = document.getElementById('nsCinClose');
    if (closeBtn) closeBtn.addEventListener('click', closeCinema);

    const prevBtn = document.getElementById('nsCinPrev');
    const nextBtn = document.getElementById('nsCinNext');
    if (prevBtn) prevBtn.addEventListener('click', () => showScene((sceneIdx - 1 + DATA.cinema.length) % DATA.cinema.length));
    if (nextBtn) nextBtn.addEventListener('click', () => showScene((sceneIdx + 1) % DATA.cinema.length));
    if (playBtnEl) playBtnEl.addEventListener('click', togglePlay);

    document.querySelectorAll('[data-amb]').forEach(b => {
      b.addEventListener('click', () => setAmbience(b.getAttribute('data-amb')));
    });

    document.addEventListener('keydown', ev => {
      if (!cinemaOpen || !DATA || !DATA.cinema) return;
      if (ev.key === 'Escape') {
        ev.preventDefault();
        closeCinema();
      } else if (ev.key === 'ArrowRight') {
        ev.preventDefault();
        showScene((sceneIdx + 1) % DATA.cinema.length);
      } else if (ev.key === 'ArrowLeft') {
        ev.preventDefault();
        showScene((sceneIdx - 1 + DATA.cinema.length) % DATA.cinema.length);
      } else if (ev.key === ' ') {
        ev.preventDefault();
        togglePlay();
      }
    });

    // ?fullscreen=1 파라미터로 진입 시 즉시 100vw × 100dvh 암실 몰입 모드 자동 개방
    try {
      const sp = new URLSearchParams(location.search);
      if ((sp.get('fullscreen') === '1' || sp.get('fullscreen') === 'true') && DATA && DATA.cinema) {
        openCinema(false);
        const root = document.documentElement;
        const req = root.requestFullscreen || root.webkitRequestFullscreen;
        if (req && !document.fullscreenElement) {
          try { req.call(root).catch(() => {}); } catch (e) {}
        }
      }
    } catch (e) {}
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
