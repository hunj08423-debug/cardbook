/* -*- coding: utf-8 -*-
 * 첫 방문자 6대 테마 추천 순례 코스 · 12장 순례자 도장 여권 · ?kid=1 눈높이 자동 스위치 & 자매 공간 연동
 * (비침투 확장 모듈: curated-passport.js — 기존 cards/*.py, kit/build.py, kit/check.py 무수정)
 */
(function () {
  'use strict';
  if (window.CuratedPassport) return;

  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));

  const IS_DEEP = !!(window.DATA && window.DATA.id && document.querySelector('.top')) || /\/deep\/[^/]+\.html$/i.test(location.pathname);
  const IS_BEYOND = /\/beyond\.html$/i.test(location.pathname);
  const BASE = IS_DEEP ? '../' : '';
  const PASSPORT_KEY = 'pilgrim-passport-v1';
  const ACTIVE_COURSE_SS = 'pilgrim-active-course-v1';

  let DATA_CACHE = null;
  let DATA_LOADING = null;
  let activeTab = 'stamps';

  function todayStr() {
    const d = new Date();
    return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;
  }

  /* =========================================================================
   * 1. URL 파라미터 정규화 & ?kid=1 눈높이 자동 스위치
   * ========================================================================= */
  function normalizeHashQueryIfNeeded() {
    // 자매 사이트 등에서 index.html#c-adv-stollen?kid=1 형태로 진입했을 때
    // index.html 기본 라우터(^c-([a-z0-9-]+)$)가 깨지지 않도록 search 영역으로 안전 이관
    if (IS_DEEP || IS_BEYOND) return;
    const rawHash = location.hash || '';
    const m = /^#(c|i|s|ch)-([a-z0-9-]+)\?(.+)$/i.exec(rawHash);
    if (!m) return;
    try {
      const merged = new URLSearchParams(location.search);
      const fromHash = new URLSearchParams(m[3]);
      fromHash.forEach((v, k) => merged.set(k, v));
      const nextUrl = `${location.pathname}?${merged.toString()}#${m[1]}-${m[2]}`;
      history.replaceState(null, '', nextUrl);
    } catch (e) {}
  }

  function getUrlParams() {
    const sp = new URLSearchParams(location.search);
    const h = location.hash || '';
    const qIdx = h.indexOf('?');
    if (qIdx >= 0) {
      try {
        const hp = new URLSearchParams(h.slice(qIdx + 1));
        hp.forEach((v, k) => { if (!sp.has(k)) sp.set(k, v); });
      } catch (e) {}
    }
    return sp;
  }

  function wantsKidFromUrl() {
    const sp = getUrlParams();
    const kv = (sp.get('kid') || '').toLowerCase();
    return kv === '1' || kv === 'true' || kv === 'yes';
  }

  function isKidActive() {
    if (IS_DEEP) return document.body.classList.contains('kid');
    const kb = document.getElementById('kid') || document.getElementById('kidBtn');
    if (kb) return kb.getAttribute('aria-pressed') === 'true';
    try {
      const b = JSON.parse(localStorage.getItem('book-v1') || 'null');
      return !!(b && b.kid);
    } catch (e) { return false; }
  }

  function activateKidModeSilently() {
    if (IS_DEEP) {
      const kb = document.getElementById('kid');
      if (kb && !document.body.classList.contains('kid')) {
        kb.click();
      } else if (!kb) {
        document.body.classList.add('kid');
      }
      return;
    }
    if (IS_BEYOND) {
      const kb = document.getElementById('kidBtn');
      if (kb && kb.getAttribute('aria-pressed') !== 'true') kb.click();
      return;
    }
    // 메인 사이트 (index.html): book-v1 저장소에도 먼저 반영하고, 뷰가 준비되면 #kid 토글 동기화
    try {
      const raw = JSON.parse(localStorage.getItem('book-v1') || '{}') || {};
      if (!raw.kid) {
        raw.kid = true;
        localStorage.setItem('book-v1', JSON.stringify(raw));
      }
    } catch (e) {}

    const syncMainKidBtn = () => {
      const kb = document.getElementById('kid');
      if (!kb) return false;
      if (kb.getAttribute('aria-pressed') === 'true') return true;
      const viewReady = !!(document.getElementById('front') || document.querySelector('#view > *') || !document.getElementById('sheet')?.hidden);
      if (!viewReady) return false;
      kb.click();
      const tst = document.getElementById('toast');
      if (tst) tst.classList.remove('on');
      return true;
    };

    if (!syncMainKidBtn()) {
      let tries = 0;
      const iv = setInterval(() => {
        tries++;
        if (syncMainKidBtn() || tries > 30) clearInterval(iv);
      }, 120);
    }
  }

  /* =========================================================================
   * 2. 데이터 로더 & 100% localStorage 여권 저장소 동기화
   * ========================================================================= */
  async function ensureData() {
    if (DATA_CACHE) return DATA_CACHE;
    if (!DATA_LOADING) {
      DATA_LOADING = fetch(`${BASE}data/curated-courses.json`)
        .then(r => {
          if (!r.ok) throw new Error('curated-courses ' + r.status);
          return r.json();
        })
        .then(d => {
          DATA_CACHE = d;
          return d;
        });
    }
    return DATA_LOADING;
  }

  function loadPassport() {
    const base = { v: 1, visited: {}, courseSteps: {}, completedCourses: {}, quotes: [] };
    try {
      const raw = JSON.parse(localStorage.getItem(PASSPORT_KEY) || 'null');
      if (raw && typeof raw === 'object') {
        if (raw.visited && typeof raw.visited === 'object') base.visited = raw.visited;
        if (raw.courseSteps && typeof raw.courseSteps === 'object') base.courseSteps = raw.courseSteps;
        if (raw.completedCourses && typeof raw.completedCourses === 'object') base.completedCourses = raw.completedCourses;
        if (Array.isArray(raw.quotes)) base.quotes = raw.quotes;
      }
    } catch (e) {}
    return base;
  }

  function savePassport(st) {
    try {
      localStorage.setItem(PASSPORT_KEY, JSON.stringify(st));
    } catch (e) {}
  }

  function collectAllLocalRecords() {
    const pas = loadPassport();
    const gotCards = {};
    // 1) 메인 사이트 book-v1
    try {
      const bk = JSON.parse(localStorage.getItem('book-v1') || 'null');
      if (bk && bk.got && typeof bk.got === 'object') {
        for (const [cid, dt] of Object.entries(bk.got)) {
          if (dt) gotCards[cid] = typeof dt === 'string' ? dt : todayStr();
        }
      }
    } catch (e) {}

    // 2) 순례 여권 방문 기록
    for (const [cid, dt] of Object.entries(pas.visited || {})) {
      if (dt && !gotCards[cid]) gotCards[cid] = typeof dt === 'string' ? dt : todayStr();
    }

    // 3) 깊은 카드 deep2-* / deep3-* 방문·성취·한줄 기록 스캔
    const deepQuotes = [];
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        const m = /^deep[23]-([a-z0-9-]+)$/.exec(k || '');
        if (!m) continue;
        const cid = m[1];
        const v = JSON.parse(localStorage.getItem(k) || 'null');
        if (!v || typeof v !== 'object') continue;
        const hasVisit = (Array.isArray(v.visits) && v.visits.length > 0) ||
                         (v.ach && Object.values(v.ach).some(Boolean)) ||
                         !!v.line;
        if (hasVisit && !gotCards[cid]) {
          const d0 = (v.ach && (v.ach.s3 || v.ach.s1)) || (Array.isArray(v.visits) && v.visits[v.visits.length - 1]) || todayStr();
          gotCards[cid] = d0;
        }
        if (v.line && String(v.line).trim()) {
          deepQuotes.push({
            id: `deep-${cid}`,
            source: 'deep',
            cardId: cid,
            text: String(v.line).trim(),
            date: (v.ach && v.ach.s3) || (Array.isArray(v.visits) && v.visits[v.visits.length - 1]) || todayStr()
          });
        }
      }
    } catch (e) {}

    return { pas, gotCards, deepQuotes };
  }

  function getCardTitle(cid) {
    if (window.IX && window.IX.cards && window.IX.cards[cid]) return window.IX.cards[cid].t;
    if (IS_DEEP && window.DATA && window.DATA.id === cid) {
      const h1 = document.querySelector('h1');
      if (h1) return h1.textContent.trim();
    }
    if (DATA_CACHE) {
      for (const cs of DATA_CACHE.courses || []) {
        const hit = (cs.steps || []).find(s => s.id === cid);
        if (hit) return hit.title;
      }
    }
    return cid;
  }

  function getMergedQuotes() {
    const { pas, deepQuotes } = collectAllLocalRecords();
    const out = [];
    const seen = new Set();
    for (const dq of deepQuotes) {
      const key = `${dq.cardId}::${dq.text}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({
        id: dq.id,
        source: 'deep',
        cardId: dq.cardId,
        cardTitle: getCardTitle(dq.cardId),
        text: dq.text,
        date: dq.date,
        href: IS_DEEP ? `../deep/${dq.cardId}.html` : `deep/${dq.cardId}.html`
      });
    }
    for (const q of (pas.quotes || [])) {
      if (!q || !q.text) continue;
      const key = `${q.cardId || 'note'}::${q.text}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({
        id: q.id || ('q-' + Math.random().toString(36).slice(2, 8)),
        source: q.source || 'custom',
        cardId: q.cardId || '',
        cardTitle: q.cardTitle || (q.cardId ? getCardTitle(q.cardId) : '순례 중 직접 적은 메모'),
        text: q.text,
        date: q.date || todayStr(),
        href: q.cardId ? (IS_DEEP ? `../#c-${q.cardId}` : `#c-${q.cardId}`) : ''
      });
    }
    return out.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  }

  function computeChapterSummary(data) {
    const { pas, gotCards } = collectAllLocalRecords();
    const chapters = (data && data.chapters) || [];
    let stampedCount = 0;
    const chStates = chapters.map(ch => {
      let count = 0;
      let latestDate = '';
      for (const cid of (ch.cardIds || [])) {
        const dt = gotCards[cid];
        if (dt) {
          count++;
          if (!latestDate || dt > latestDate) latestDate = dt;
        }
      }
      if (count > 0) stampedCount++;
      return Object.assign({}, ch, {
        stamped: count > 0,
        readCount: count,
        stampDate: latestDate
      });
    });

    const courses = ((data && data.courses) || []).map(cs => {
      let doneSteps = 0;
      for (const st of (cs.steps || [])) {
        if (gotCards[st.id] || (pas.courseSteps[cs.id] && pas.courseSteps[cs.id][st.id])) {
          doneSteps++;
        }
      }
      const isDone = doneSteps >= cs.steps.length || !!pas.completedCourses[cs.id];
      if (doneSteps >= cs.steps.length && !pas.completedCourses[cs.id]) {
        pas.completedCourses[cs.id] = todayStr();
        savePassport(pas);
      }
      return Object.assign({}, cs, {
        doneSteps,
        isDone,
        doneDate: pas.completedCourses[cs.id] || ''
      });
    });

    return {
      stampedCount,
      totalRead: Object.keys(gotCards).length,
      completedCourseCount: courses.filter(c => c.isDone).length,
      quoteCount: getMergedQuotes().length,
      chStates,
      courses,
      gotCards
    };
  }

  function recordCardFootprint(cid, courseId) {
    if (!cid) return;
    const pas = loadPassport();
    const td = todayStr();
    if (!pas.visited[cid]) pas.visited[cid] = td;
    if (courseId) {
      if (!pas.courseSteps[courseId]) pas.courseSteps[courseId] = {};
      pas.courseSteps[courseId][cid] = td;
      if (DATA_CACHE) {
        const cs = (DATA_CACHE.courses || []).find(c => c.id === courseId);
        if (cs && cs.steps.every(s => pas.courseSteps[courseId][s.id] || pas.visited[s.id])) {
          if (!pas.completedCourses[courseId]) pas.completedCourses[courseId] = td;
        }
      }
    }
    savePassport(pas);
    refreshPassportButtons();
  }

  /* =========================================================================
   * 3. 12장 전통 인장(도장) 수제 벡터 SVG 생성기
   * ========================================================================= */
  function motifInnerSVG(motif) {
    switch (motif) {
      case 'candle': // 1장: 촛불
        return `<path d="M50 25c4 6 5 11 0 14-5-3-4-8 0-14z" fill="currentColor"/>
                <circle cx="50" cy="33" r="9.5" fill="none" stroke="currentColor" stroke-width="1.2" stroke-dasharray="2 2"/>
                <rect x="45.5" y="41" width="9" height="20" rx="1.5" fill="none" stroke="currentColor" stroke-width="2"/>
                <path d="M36 61h28M41 61c1 4 17 4 18 0" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>`;
      case 'palm': // 2장: 종려가지
        return `<path d="M38 64c4-16 12-28 24-36" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>
                <path d="M44 53l-9-4M47 47l-9-5M51 41l-8-6M56 35l-7-6M46 55l10-1M50 49l10-1M54 43l10-2M58 37l9-2" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>
                <path d="M38 30v10M33 35h10" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>`;
      case 'stained_glass': // 3장: 색유리 창
        return `<path d="M37 63V43c0-9 13-17 13-17s13 8 13 17v20z" fill="none" stroke="currentColor" stroke-width="2.1"/>
                <circle cx="50" cy="43" r="7" fill="none" stroke="currentColor" stroke-width="1.6"/>
                <path d="M50 36v14M43 43h14M37 53h26M50 50v13" fill="none" stroke="currentColor" stroke-width="1.3"/>`;
      case 'scroll': // 4장: 두루마리
        return `<rect x="34" y="30" width="5" height="32" rx="2.2" fill="none" stroke="currentColor" stroke-width="2"/>
                <rect x="61" y="30" width="5" height="32" rx="2.2" fill="none" stroke="currentColor" stroke-width="2"/>
                <path d="M39 34h22M39 58h22" fill="none" stroke="currentColor" stroke-width="1.9"/>
                <path d="M43 41h14M43 46h14M43 51h10" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>`;
      case 'arch': // 5장: 아치 회랑
        return `<path d="M32 62V43a9 9 0 0 1 18 0v19M50 62V43a9 9 0 0 1 18 0v19M29 62h42" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
                <path d="M50 27l1.8 3.6 4 .6-2.9 2.8.7 4-3.6-1.9-3.6 1.9.7-4-2.9-2.8 4-.6z" fill="currentColor"/>`;
      case 'dome': // 6장: 동방 돔
        return `<path d="M50 24v8M46.5 27h7M47.5 30l5 1.5" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>
                <path d="M50 32c-9 6-12 11-9 16h18c3-5 0-10-9-16z" fill="none" stroke="currentColor" stroke-width="2"/>
                <path d="M37 48v14h26V48M44 53v9M50 53v9M56 53v9" fill="none" stroke="currentColor" stroke-width="1.7"/>`;
      case 'type_block': // 7장: 인쇄 활자
        return `<rect x="36" y="30" width="28" height="26" rx="2.5" fill="none" stroke="currentColor" stroke-width="2.1"/>
                <path d="M36 56l5 6h18l5-6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>
                <path d="M44 49l6-14 6 14M46.2 44.5h7.6" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>`;
      case 'organ': // 8장: 파이프오르간
        return `<path d="M35 60V42M41 60V35M47 60V28M53 60V28M59 60V35M65 60V42" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>
                <rect x="32" y="57" width="36" height="6" rx="1.2" fill="none" stroke="currentColor" stroke-width="1.8"/>`;
      case 'storybook': // 9장: 이야기책
        return `<path d="M32 35c6-2 13-1 18 3 5-4 12-5 18-3v24c-6-2-13-1-18 3-5-4-12-5-18-3z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>
                <path d="M50 38v24M55 37v12l3-2.2 3 2.2V36" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>`;
      case 'projector': // 10장: 활동사진기
        return `<circle cx="40" cy="35" r="6" fill="none" stroke="currentColor" stroke-width="2"/>
                <circle cx="53" cy="35" r="6" fill="none" stroke="currentColor" stroke-width="2"/>
                <rect x="36" y="42" width="20" height="13" rx="2" fill="none" stroke="currentColor" stroke-width="2"/>
                <path d="M56 46l11-5v15l-11-5M42 55l-5 8M50 55l5 8" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>`;
      case 'lantern': // 11장: 밤길 등불
        return `<path d="M44 31a6 6 0 0 1 12 0" fill="none" stroke="currentColor" stroke-width="1.8"/>
                <path d="M40 35h20l-2.5 22h-15zM38 35h24M39 57h22M41 61h18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                <path d="M50 41c2.8 3.6 3.2 7 0 9.4-3.2-2.4-2.8-5.8 0-9.4z" fill="currentColor"/>`;
      case 'hanok_tile': // 12장: 한옥 기와
      default:
        return `<path d="M28 45c10-2 17-8 22-15 5 7 12 13 22 15" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
                <path d="M32 49c8-1 14-4 18-8 4 4 10 7 18 8" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
                <circle cx="50" cy="54" r="6.2" fill="none" stroke="currentColor" stroke-width="1.8"/>
                <circle cx="50" cy="54" r="2" fill="currentColor"/>`;
    }
  }

  function renderStampSVG(ch) {
    return `<svg class="pas-seal-svg" viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="50" cy="50" r="45" fill="none" stroke="currentColor" stroke-width="3" stroke-dasharray="18 1.6 32 1.4"/>
      <circle cx="50" cy="50" r="40" fill="none" stroke="currentColor" stroke-width="1.1"/>
      <text x="50" y="21" text-anchor="middle" font-size="8.6" font-weight="700" fill="currentColor" font-family="Gowun Batang, serif" letter-spacing="1.2">제 ${ch.no} 장</text>
      ${motifInnerSVG(ch.motif)}
      <text x="50" y="77.5" text-anchor="middle" font-size="9.2" font-weight="700" fill="currentColor" font-family="Gowun Batang, serif">${esc(ch.motifKo)}</text>
    </svg>`;
  }

  /* =========================================================================
   * 4. 코스 스텝 이동 URL 빌더 & 하단 이어 걷기 바 (?course=<id>&step=<n>)
   * ========================================================================= */
  function buildStepHref(course, stepObj, forceKid) {
    const useKid = forceKid != null ? forceKid : (course.kidAuto || isKidActive());
    const qs = new URLSearchParams();
    qs.set('course', course.id);
    qs.set('step', String(stepObj.step));
    if (useKid) qs.set('kid', '1');
    const qStr = qs.toString();

    if (stepObj.hasDeep && stepObj.deepHref) {
      return `${BASE}${stepObj.deepHref}?${qStr}`;
    }
    return IS_DEEP ? `../index.html?${qStr}#c-${stepObj.id}` : `?${qStr}#c-${stepObj.id}`;
  }

  function navigateCourseStepInPlaceIfMain(ev, course, stepObj) {
    if (IS_DEEP || IS_BEYOND || stepObj.hasDeep) return; // deep 이동은 일반 링크 전환
    ev.preventDefault();
    const useKid = course.kidAuto || isKidActive();
    const qs = new URLSearchParams(location.search);
    qs.set('course', course.id);
    qs.set('step', String(stepObj.step));
    if (useKid) qs.set('kid', '1');
    try {
      sessionStorage.setItem(ACTIVE_COURSE_SS, JSON.stringify({ course: course.id, step: stepObj.step }));
    } catch (e) {}
    history.replaceState(null, '', `${location.pathname}?${qs.toString()}#c-${stepObj.id}`);
    if (useKid) activateKidModeSilently();
    if (location.hash === `#c-${stepObj.id}` && typeof window.route === 'function') window.route();
    else location.hash = `#c-${stepObj.id}`;
    setTimeout(() => mountCourseStepperBar(), 60);
  }

  function resolveActiveCourseContext(data) {
    if (!data || !data.courses) return null;
    const sp = getUrlParams();
    let cid = sp.get('course') || '';
    let stepNo = parseInt(sp.get('step') || '0', 10);

    if (!cid && !IS_DEEP) {
      try {
        const ss = JSON.parse(sessionStorage.getItem(ACTIVE_COURSE_SS) || 'null');
        if (ss && ss.course) { cid = ss.course; stepNo = ss.step || 1; }
      } catch (e) {}
    }
    if (!cid) return null;
    const course = data.courses.find(c => c.id === cid);
    if (!course) return null;

    // 현재 열려 있는 카드 ID와 대조
    let currentCardId = '';
    if (IS_DEEP && window.DATA && window.DATA.id) currentCardId = window.DATA.id;
    else {
      const m = /^#c-([a-z0-9-]+)$/i.exec(decodeURIComponent(location.hash || ''));
      if (m) currentCardId = m[1];
    }

    if (currentCardId) {
      const matched = course.steps.find(s => s.id === currentCardId);
      if (matched) stepNo = matched.step;
      else if (!IS_DEEP && !sp.get('course')) return null;
    }

    if (!stepNo || stepNo < 1 || stepNo > course.steps.length) stepNo = 1;
    const stepObj = course.steps[stepNo - 1];
    return { course, stepNo, stepObj };
  }

  function clearActiveCourse() {
    try { sessionStorage.removeItem(ACTIVE_COURSE_SS); } catch (e) {}
    const sp = new URLSearchParams(location.search);
    sp.delete('course');
    sp.delete('step');
    const q = sp.toString();
    history.replaceState(null, '', `${location.pathname}${q ? '?' + q : ''}${location.hash || ''}`);
    const bar = document.getElementById('courseStepperBar');
    if (bar) bar.remove();
    document.body.classList.remove('has-course-stepper');
  }

  async function mountCourseStepperBar() {
    let data;
    try { data = await ensureData(); } catch (e) { return; }
    const ctx = resolveActiveCourseContext(data);
    const existing = document.getElementById('courseStepperBar');

    if (!ctx) {
      if (existing) existing.remove();
      document.body.classList.remove('has-course-stepper');
      return;
    }

    const { course, stepNo, stepObj } = ctx;
    if (course.kidAuto) activateKidModeSilently();

    try {
      sessionStorage.setItem(ACTIVE_COURSE_SS, JSON.stringify({ course: course.id, step: stepNo }));
    } catch (e) {}

    // 현재 정거장 발자취 자동 기록
    if ((IS_DEEP && window.DATA && window.DATA.id === stepObj.id) || (!IS_DEEP && location.hash === `#c-${stepObj.id}`)) {
      recordCardFootprint(stepObj.id, course.id);
    }

    const prevStep = stepNo > 1 ? course.steps[stepNo - 2] : null;
    const nextStep = stepNo < course.steps.length ? course.steps[stepNo] : null;
    const { gotCards } = collectAllLocalRecords();

    const bar = existing || document.createElement('aside');
    bar.id = 'courseStepperBar';
    bar.className = 'course-stepper';
    bar.setAttribute('aria-label', '추천 순례 코스 이어 걷기');

    // 2분 영화 재생 중에는 자막을 가리지 않도록 숨김
    const filmEl = document.getElementById('film');
    if (filmEl && !filmEl.hidden) bar.hidden = true;
    else bar.hidden = false;

    bar.innerHTML = `
      <div class="cs-top">
        <div class="cs-kicker">
          <span>${course.icon}</span>
          <b>${esc(course.shortTitle)} · 현재 ${stepNo}/${course.steps.length}</b>
          <span class="cs-dots" aria-hidden="true">
            ${course.steps.map(s => `<i class="${s.step === stepNo ? 'cur' : (gotCards[s.id] ? 'done' : '')}"></i>`).join('')}
          </span>
        </div>
        <button type="button" class="cs-close" id="csCloseBtn" aria-label="코스 안내 닫기">✕ 코스 닫기</button>
      </div>
      <p class="cs-why">${esc(stepObj.why)}</p>
      <div class="cs-acts">
        ${prevStep
          ? `<a class="cs-btn" href="${esc(buildStepHref(course, prevStep))}" data-cs-step="${prevStep.step}">← 이전</a>`
          : `<button type="button" class="cs-btn" id="csOpenPasMini">📖 여권 도장첩</button>`}
        ${nextStep
          ? `<a class="cs-btn primary" href="${esc(buildStepHref(course, nextStep))}" data-cs-step="${nextStep.step}"><span class="trunc">다음 이야기: 「${esc(nextStep.title)}」</span> →</a>`
          : `<button type="button" class="cs-btn gold" id="csFinishBtn">🎉 마지막 정거장 완주 · 순례 여권 도장 확인</button>`}
      </div>`;

    if (!existing) document.body.appendChild(bar);
    document.body.classList.add('has-course-stepper');

    const closeBtn = bar.querySelector('#csCloseBtn');
    if (closeBtn) closeBtn.onclick = clearActiveCourse;

    const pasMini = bar.querySelector('#csOpenPasMini');
    if (pasMini) pasMini.onclick = () => openPassportModal('stamps');

    const finBtn = bar.querySelector('#csFinishBtn');
    if (finBtn) {
      finBtn.onclick = () => {
        recordCardFootprint(stepObj.id, course.id);
        const pas = loadPassport();
        pas.completedCourses[course.id] = todayStr();
        savePassport(pas);
        refreshPassportButtons();
        openPassportModal('stamps');
      };
    }

    bar.querySelectorAll('[data-cs-step]').forEach(a => {
      const targetStep = course.steps[parseInt(a.dataset.csStep, 10) - 1];
      if (targetStep) {
        a.addEventListener('click', ev => navigateCourseStepInPlaceIfMain(ev, course, targetStep));
      }
    });
  }

  /* =========================================================================
   * 5. 홈(#home) & 탐색 허브(#hub) '6대 테마 추천 순례 코스' 선반 + 자매 공간 배너
   * ========================================================================= */
  function resolveSisterHref(rawHref) {
    const custom = (window.CARDBOOK_SISTER_SPACES || window.SISTER_SITES || {});
    let u = rawHref;
    for (const [k, val] of Object.entries(custom)) {
      if (rawHref.includes(k) && typeof val === 'string') u = val;
    }
    if (IS_DEEP && u.startsWith('../')) u = '../' + u;
    if (isKidActive() && !/[?&]kid=/.test(u)) {
      u += (u.includes('?') ? '&' : '?') + 'kid=1';
    }
    return u;
  }

  function renderSisterBannerHTML(data) {
    const spaces = (data && data.sisterSpaces) || [];
    if (!spaces.length) return '';
    return `
      <div class="sister-sec" aria-label="함께 거니는 자매 공간">
        <div class="sister-hd">
          <span>✦ 함께 거니는 이웃 공간 ${isKidActive() ? '· 어린이 눈높이(?kid=1) 연동' : ''}</span>
          <h3>이야기가 더 궁금할 때, 옆방의 문도 열어 보세요</h3>
        </div>
        <div class="sister-grid">
          ${spaces.map(sp => `
            <a class="sister-card" href="${esc(resolveSisterHref(sp.href))}">
              <span class="sister-ic" aria-hidden="true">${sp.icon}</span>
              <span class="sister-tx">
                <b>${esc(sp.title)}</b>
                <span>${esc(sp.sub)}</span>
              </span>
            </a>`).join('')}
        </div>
      </div>`;
  }

  function renderCourseCardsGridHTML(summary) {
    const { courses, gotCards } = summary;
    return `
      <div class="cur-grid">
        ${courses.map(cs => {
          const nextIdx = cs.steps.findIndex(s => !gotCards[s.id]);
          const entryStep = nextIdx >= 0 ? cs.steps[nextIdx] : cs.steps[0];
          const ctaLabel = cs.doneSteps === 0
            ? '첫 이야기 시작 →'
            : (cs.isDone ? '다시 걸어 보기 ↺' : `이어 걷기 (${cs.doneSteps + 1}/${cs.stepCount}) →`);
          const progText = cs.isDone
            ? '✦ 완주 도장 찍힘'
            : (cs.doneSteps > 0 ? `${cs.stepCount}편 가운데 ${cs.doneSteps}편 읽음` : `엄선 ${cs.stepCount}편 · 약 ${cs.minutes}분`);
          return `
            <article class="cur-card" style="--cur-acc:${esc(cs.accent)}">
              <a class="cur-cover" href="${esc(buildStepHref(cs, entryStep))}" data-course-go="${esc(cs.id)}" data-step-go="${entryStep.step}">
                <img src="${esc(BASE + cs.coverImg)}" alt="" loading="lazy" decoding="async" style="object-position:${cs.coverCv[0]}% ${cs.coverCv[1]}%">
                <span class="cur-cover-shade"></span>
                <span class="cur-cover-top">
                  <span class="cur-badge">${esc(cs.badge)}</span>
                  <span class="cur-meta-pill">${cs.stepCount}선 · ${cs.minutes}분</span>
                </span>
                <span class="cur-cover-bot">${esc(cs.audience)}</span>
              </a>
              <div class="cur-body">
                <h3 class="cur-card-t">
                  <a href="${esc(buildStepHref(cs, entryStep))}" data-course-go="${esc(cs.id)}" data-step-go="${entryStep.step}">
                    ${cs.icon} ${esc(cs.title)}
                  </a>
                </h3>
                <p class="cur-desc">${esc(cs.desc)}</p>
                <ol class="cur-stops">
                  ${cs.steps.map(st => {
                    const done = !!gotCards[st.id];
                    return `<li>
                      <a class="cur-stop-link${done ? ' done' : ''}" href="${esc(buildStepHref(cs, st))}" data-course-go="${esc(cs.id)}" data-step-go="${st.step}">
                        <span class="cur-stop-no">${done ? '✓' : st.step}</span>
                        <b>${esc(st.title)}</b>
                        <span class="cur-stop-mode">${st.hasDeep ? '깊이·영화' : '카드 이야기'}</span>
                      </a>
                    </li>`;
                  }).join('')}
                </ol>
                <div class="cur-foot">
                  <span class="cur-prog-txt${cs.isDone ? ' done' : ''}">${esc(progText)}</span>
                  <a class="cur-start-btn" href="${esc(buildStepHref(cs, entryStep))}" data-course-go="${esc(cs.id)}" data-step-go="${entryStep.step}">${esc(ctaLabel)}</a>
                </div>
              </div>
            </article>`;
        }).join('')}
      </div>`;
  }

  function wireCourseLinks(container, data) {
    if (!container || !data) return;
    container.querySelectorAll('[data-course-go]').forEach(a => {
      const cid = a.dataset.courseGo;
      const sno = parseInt(a.dataset.stepGo || '1', 10);
      const cs = (data.courses || []).find(c => c.id === cid);
      const st = cs && cs.steps[sno - 1];
      if (cs && st) {
        a.addEventListener('click', ev => navigateCourseStepInPlaceIfMain(ev, cs, st));
      }
    });
    container.querySelectorAll('[data-open-passport]').forEach(b => {
      b.addEventListener('click', () => openPassportModal(b.dataset.openPassport || 'stamps'));
    });
  }

  async function injectHomeSections() {
    if (IS_DEEP || IS_BEYOND) return;
    const front = document.getElementById('front');
    if (!front) return;
    let data;
    try { data = await ensureData(); } catch (e) { return; }
    if (!document.getElementById('front')) return;

    const summary = computeChapterSummary(data);

    // 1) 홈 상단(표지·오늘의 카드 바로 아래) 6대 테마 순례 코스 선반
    let curSec = document.getElementById('curatedHomeSec');
    if (!curSec) {
      curSec = document.createElement('section');
      curSec.id = 'curatedHomeSec';
      curSec.className = 'wrap cur-sec';
      front.insertAdjacentElement('afterend', curSec);
    }
    curSec.innerHTML = `
      <div class="cur-shell">
        <div class="cur-head">
          <div>
            <p class="cur-eyebrow">🧭 처음 오신 분을 위한 테마 길잡이 · 빈 페이지 없는 엄선 코스</p>
            <h2 class="cur-title">어디서부터 읽을지 망설여진다면, 여섯 갈래 순례길</h2>
            <p class="cur-sub">신앙이 없어도, 초등학생 아이나 어르신과 함께여도 바로 첫 이야기를 시작할 수 있어요. 코스를 따라 걸으면 순례 여권에 열두 장 먹빛 도장이 조용히 남습니다.</p>
          </div>
          <div class="cur-head-acts">
            <button type="button" class="cur-pas-cta" data-open-passport="stamps">📖 순례자의 작은 여권 · 도장 ${summary.stampedCount}/12</button>
          </div>
        </div>
        ${renderCourseCardsGridHTML(summary)}
      </div>`;
    wireCourseLinks(curSec, data);

    // 2) 홈 하단 자매 공간 배너
    const footNav = document.querySelector('#view .foot-links');
    if (footNav && !document.getElementById('sisterHomeSec')) {
      const sisWrap = document.createElement('section');
      sisWrap.id = 'sisterHomeSec';
      sisWrap.className = 'wrap';
      sisWrap.innerHTML = renderSisterBannerHTML(data);
      footNav.insertAdjacentElement('beforebegin', sisWrap);
    }
  }

  async function injectHubSections() {
    if (IS_DEEP || IS_BEYOND) return;
    const hubWrap = document.querySelector('#view .hub-wrap');
    if (!hubWrap) return;
    let data;
    try { data = await ensureData(); } catch (e) { return; }
    if (!document.querySelector('#view .hub-wrap')) return;

    const summary = computeChapterSummary(data);

    // 허브 상단 영웅 배너에 순례 여권 버튼 추가
    const heroActs = hubWrap.querySelector('.hub-hero-top > div:last-child');
    if (heroActs && !heroActs.querySelector('[data-open-passport]')) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'hub-btn';
      btn.dataset.openPassport = 'stamps';
      btn.innerHTML = `📖 순례 여권 (${summary.stampedCount}/12)`;
      btn.onclick = () => openPassportModal('stamps');
      heroActs.insertBefore(btn, heroActs.firstChild);
    }

    // 허브 툴바 위에 접이식 6대 추천 순례 코스 선반 장착
    const toolbar = hubWrap.querySelector('.hub-toolbar');
    if (toolbar && !document.getElementById('curatedHubFold')) {
      const fold = document.createElement('details');
      fold.id = 'curatedHubFold';
      fold.className = 'cur-hub-fold';
      fold.open = true;
      fold.innerHTML = `
        <summary>
          <span>🧭 첫 방문자를 위한 6대 테마 추천 순례 코스 (즉시 감상 가능한 엄선 31선)</span>
          <small>펼치기 / 접기 · 내 도장 ${summary.stampedCount}/12장</small>
        </summary>
        <div class="cur-hub-fold-body">
          ${renderCourseCardsGridHTML(summary)}
        </div>`;
      toolbar.insertAdjacentElement('beforebegin', fold);
      wireCourseLinks(fold, data);
    }

    // 허브 맨 아래에 자매 공간 배너 장착
    if (!document.getElementById('sisterHubSec')) {
      const sis = document.createElement('div');
      sis.id = 'sisterHubSec';
      sis.innerHTML = renderSisterBannerHTML(data);
      hubWrap.appendChild(sis);
    }
  }

  /* =========================================================================
   * 6. 앞면 카드 시트(#panel) '한 줄 갈무리' 버튼 연동
   * ========================================================================= */
  function enhanceFrontSheetQuote() {
    if (IS_DEEP || IS_BEYOND) return;
    const panel = document.getElementById('panel');
    const sheet = document.getElementById('sheet');
    if (!panel || !sheet || sheet.hidden) return;
    const m = /^#c-([a-z0-9-]+)$/i.exec(decodeURIComponent(location.hash || ''));
    if (!m) return;
    const cid = m[1];
    const lineEl = panel.querySelector('.sh-body > p.line');
    if (!lineEl || panel.querySelector(`[data-pas-qbar="${cid}"]`)) return;

    const cleanQuote = lineEl.textContent.replace(/^[“"'\s]+|[”"'\s]+$/g, '').trim();
    if (!cleanQuote) return;

    const bar = document.createElement('div');
    bar.className = 'pas-quote-bar';
    bar.dataset.pasQbar = cid;

    const paintBtn = () => {
      const pas = loadPassport();
      const saved = (pas.quotes || []).some(q => q.cardId === cid && q.text === cleanQuote);
      bar.innerHTML = `
        <button type="button" class="pas-line-btn${saved ? ' saved' : ''}" id="pasSaveLineBtn">
          ${saved ? '✓ 순례 여권에 갈무리한 문장이에요' : '🔖 이 한 줄 순례 여권에 갈무리'}
        </button>
        ${saved ? `<button type="button" class="pas-line-btn" id="pasViewQuotesBtn">📖 여권에서 보기</button>` : ''}`;
      const sb = bar.querySelector('#pasSaveLineBtn');
      if (sb) {
        sb.onclick = () => {
          const p2 = loadPassport();
          const idx = (p2.quotes || []).findIndex(q => q.cardId === cid && q.text === cleanQuote);
          if (idx >= 0) p2.quotes.splice(idx, 1);
          else {
            p2.quotes.unshift({
              id: `front-${cid}`,
              source: 'front',
              cardId: cid,
              cardTitle: getCardTitle(cid),
              text: cleanQuote,
              date: todayStr()
            });
            if (!p2.visited[cid]) p2.visited[cid] = todayStr();
          }
          savePassport(p2);
          refreshPassportButtons();
          paintBtn();
        };
      }
      const vb = bar.querySelector('#pasViewQuotesBtn');
      if (vb) vb.onclick = () => openPassportModal('quotes');
    };

    paintBtn();
    lineEl.insertAdjacentElement('afterend', bar);
  }

  /* =========================================================================
   * 7. 상단 바 '📖 순례 여권' 버튼 & 산티아고 도장첩 모달 렌더링
   * ========================================================================= */
  async function refreshPassportButtons() {
    let data;
    try { data = await ensureData(); } catch (e) { return; }
    const summary = computeChapterSummary(data);

    // 1) 메인 사이트 .bar .wrap 또는 깊은 카드 .top .wrap
    if (IS_DEEP) {
      const topWrap = document.querySelector('.top .wrap');
      const kidBtn = document.getElementById('kid');
      if (topWrap && kidBtn && !document.getElementById('pasTopBtn')) {
        const b = document.createElement('button');
        b.type = 'button';
        b.id = 'pasTopBtn';
        b.className = 'pill pas-open-btn';
        b.onclick = () => openPassportModal('stamps');
        topWrap.insertBefore(b, kidBtn);
      }
    } else if (IS_BEYOND) {
      const topWrap = document.querySelector('.topbar .wrap');
      const kidBtn = document.getElementById('kidBtn');
      if (topWrap && kidBtn && !document.getElementById('pasTopBtn')) {
        const b = document.createElement('button');
        b.type = 'button';
        b.id = 'pasTopBtn';
        b.className = 'pas-open-btn';
        b.onclick = () => openPassportModal('stamps');
        topWrap.insertBefore(b, kidBtn);
      }
    } else {
      const barWrap = document.querySelector('#bar .wrap');
      const kidBtn = document.getElementById('kid');
      if (barWrap && kidBtn && !document.getElementById('pasTopBtn')) {
        const b = document.createElement('button');
        b.type = 'button';
        b.id = 'pasTopBtn';
        b.className = 'pas-open-btn';
        b.onclick = () => openPassportModal('stamps');
        barWrap.insertBefore(b, kidBtn);
      }
    }

    const btn = document.getElementById('pasTopBtn');
    if (btn) {
      btn.setAttribute('aria-label', `순례자의 작은 여권 열기, 12장 가운데 ${summary.stampedCount}장 도장 찍힘`);
      btn.innerHTML = `📖 <span class="pas-lbl-full">순례 여권</span><span class="pas-lbl-short">여권</span><span class="pas-cnt">${summary.stampedCount}/12</span>`;
    }
  }

  function buildPortableBackupObject() {
    const pas = loadPassport();
    let book = {};
    try { book = JSON.parse(localStorage.getItem('book-v1') || '{}') || {}; } catch (e) {}
    const deep = {};
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (/^deep[23]-[a-z0-9-]+$/.test(k || '')) {
          deep[k] = JSON.parse(localStorage.getItem(k) || 'null');
        }
      }
    } catch (e) {}
    return {
      kind: 'pilgrim-passport-backup',
      v: 1,
      savedAt: new Date().toISOString(),
      passport: pas,
      book: { got: book.got || {}, ord: book.ord || [], seen: book.seen || {}, kid: !!book.kid },
      deep
    };
  }

  function encodeBackupCode(obj) {
    const json = JSON.stringify(obj);
    const bytes = new TextEncoder().encode(json);
    let bin = '';
    bytes.forEach(b => { bin += String.fromCharCode(b); });
    return 'PAS1:' + btoa(bin);
  }

  function decodeBackupInput(raw) {
    const trimmed = String(raw || '').trim();
    if (!trimmed) throw new Error('비어 있는 코드예요.');
    if (trimmed.startsWith('PAS1:')) {
      const bin = atob(trimmed.slice(5).trim());
      const bytes = Uint8Array.from(bin, c => c.charCodeAt(0));
      return JSON.parse(new TextDecoder().decode(bytes));
    }
    return JSON.parse(trimmed);
  }

  function mergePortableBackup(payload) {
    if (!payload || typeof payload !== 'object') throw new Error('올바른 여권 백업 형식이 아니에요.');
    // 1) passport 병합
    const curPas = loadPassport();
    const inPas = payload.passport || {};
    Object.assign(curPas.visited, inPas.visited || {});
    for (const [cid, steps] of Object.entries(inPas.courseSteps || {})) {
      curPas.courseSteps[cid] = Object.assign({}, curPas.courseSteps[cid] || {}, steps || {});
    }
    Object.assign(curPas.completedCourses, inPas.completedCourses || {});
    const existingKeys = new Set((curPas.quotes || []).map(q => `${q.cardId || ''}::${q.text}`));
    for (const q of (inPas.quotes || [])) {
      if (q && q.text && !existingKeys.has(`${q.cardId || ''}::${q.text}`)) {
        curPas.quotes.push(q);
      }
    }
    savePassport(curPas);

    // 2) book-v1 병합 (내 카드 책 백업 파일과도 상호 호환)
    if (payload.book && typeof payload.book === 'object') {
      try {
        const curBook = JSON.parse(localStorage.getItem('book-v1') || '{}') || {};
        curBook.got = Object.assign({}, payload.book.got || {}, curBook.got || {});
        curBook.ord = [...new Set([...(curBook.ord || []), ...(payload.book.ord || [])])];
        curBook.seen = Object.assign({}, payload.book.seen || {}, curBook.seen || {});
        localStorage.setItem('book-v1', JSON.stringify(curBook));
      } catch (e) {}
    }

    // 3) deep2/3 병합
    if (payload.deep && typeof payload.deep === 'object') {
      for (const [k, v] of Object.entries(payload.deep)) {
        if (!/^deep[23]-[a-z0-9-]+$/.test(k) || !v) continue;
        try {
          const curD = JSON.parse(localStorage.getItem(k) || 'null');
          if (!curD) localStorage.setItem(k, JSON.stringify(v));
          else {
            if (!curD.line && v.line) curD.line = v.line;
            curD.ach = Object.assign({}, v.ach || {}, curD.ach || {});
            curD.visits = [...new Set([...(curD.visits || []), ...(v.visits || [])])];
            localStorage.setItem(k, JSON.stringify(curD));
          }
        } catch (e) {}
      }
    }
  }

  function buildPlainTextDiary(summary) {
    const quotes = getMergedQuotes();
    const stampedNames = summary.chStates.filter(c => c.stamped).map(c => `${c.no}장 ${c.motifKo}(${c.stampDate.slice(5)})`);
    const doneCourses = summary.courses.filter(c => c.isDone).map(c => `${c.icon} ${c.shortTitle}`);
    const lines = [
      `📖 [순례자의 작은 여권 · ${todayStr()}]`,
      `• 열두 장 도장첩: 12장 가운데 ${summary.stampedCount}장 찍힘${stampedNames.length ? ' — ' + stampedNames.join(', ') : ''}`,
      `• 걸어 본 이야기: ${summary.totalRead}편${doneCourses.length ? ` · 완주 코스: ${doneCourses.join(', ')}` : ''}`
    ];
    if (quotes.length) {
      lines.push('• 내 마음에 남은 한 줄:');
      quotes.slice(0, 5).forEach(q => {
        lines.push(`  “${q.text}” — 「${q.cardTitle}」 (${q.date})`);
      });
    }
    return lines.join('\n');
  }

  async function openPassportModal(initialTab) {
    if (initialTab) activeTab = initialTab;
    let data;
    try { data = await ensureData(); } catch (e) { return; }

    let bd = document.getElementById('pasBackdrop');
    if (!bd) {
      bd = document.createElement('div');
      bd.id = 'pasBackdrop';
      bd.className = 'pas-backdrop';
      bd.addEventListener('click', ev => { if (ev.target === bd) closePassportModal(); });
      document.body.appendChild(bd);
    }
    bd.hidden = false;

    const renderModalInner = () => {
      const summary = computeChapterSummary(data);
      const quotes = getMergedQuotes();
      const angles = [-3.2, 2.4, -1.8, 3.1, -2.6, 1.9, 2.8, -2.1, 1.6, -3.0, 2.2, -1.5];

      let bodyHTML = '';
      if (activeTab === 'stamps') {
        bodyHTML = `
          <div class="pas-stamps-grid">
            ${summary.chStates.map((ch, idx) => {
              const chHref = IS_DEEP ? `../#ch-${ch.id}` : `#ch-${ch.id}`;
              return `
                <a class="pas-cell ${ch.stamped ? 'stamped' : 'empty'}" href="${esc(chHref)}" data-pas-ch="${esc(ch.id)}" style="--stamp-ink:${esc(ch.ink)};--stamp-rot:${angles[idx % angles.length]}deg">
                  <span class="pas-cell-ch">${ch.no}장 · ${esc(ch.place)}</span>
                  <span class="pas-seal-wrap">${renderStampSVG(ch)}</span>
                  <span class="pas-cell-title">${esc(ch.title)}</span>
                  <span class="pas-cell-motif">${esc(ch.motifKo)} 도장</span>
                  <span class="pas-cell-date">${ch.stamped ? `${esc(ch.stampDate)} · ${ch.readCount}편` : '첫 이야기를 만나면 찍혀요'}</span>
                </a>`;
            }).join('')}
          </div>
          <div class="pas-course-box">
            <h3 class="pas-sub-h">🧭 여섯 갈래 추천 순례길 발자취</h3>
            <div class="pas-course-list">
              ${summary.courses.map(cs => {
                const st0 = cs.steps.find(s => !summary.gotCards[s.id]) || cs.steps[0];
                return `
                  <a class="pas-course-row${cs.isDone ? ' done' : ''}" href="${esc(buildStepHref(cs, st0))}" data-course-go="${esc(cs.id)}" data-step-go="${st0.step}">
                    <b>${cs.icon} ${esc(cs.title)}</b>
                    <small>${cs.isDone ? '✦ 완주 인장' : `${cs.doneSteps}/${cs.stepCount} 걸음 →`}</small>
                  </a>`;
              }).join('')}
            </div>
          </div>
          ${renderSisterBannerHTML(data)}`;
      } else if (activeTab === 'quotes') {
        bodyHTML = `
          <form class="pas-note-form" id="pasNoteForm">
            <input type="text" class="pas-note-in" id="pasNoteIn" maxlength="220" placeholder="오늘 읽으며 마음에 남은 문장이나 생각을 한 줄로 남겨 보세요…">
            <button type="submit" class="cs-btn primary" style="flex:0 0 auto">한 줄 남기기</button>
          </form>
          ${quotes.length ? `
            <ul class="pas-quotes-list">
              ${quotes.map(q => `
                <li class="pas-quote-item">
                  <p class="pas-quote-q">“${esc(q.text)}”</p>
                  <div class="pas-quote-meta">
                    <span>${q.href ? `<a href="${esc(q.href)}" data-pas-qjump="1"><b>${esc(q.cardTitle)}</b></a>` : `<b>${esc(q.cardTitle)}</b>`} · ${esc(q.date)}</span>
                    ${q.source !== 'deep' ? `<button type="button" class="pas-quote-del" data-del-q="${esc(q.id)}">지우기</button>` : '<span>깊이 읽기 도장 문장</span>'}
                  </div>
                </li>`).join('')}
            </ul>
          ` : `<p style="margin:18px 0;color:var(--pas-ink2);font:14.5px/1.7 var(--serif)">아직 갈무리한 문장이 없어요. 깊이 읽기의 ‘나의 자리’에서 도장을 찍거나, 카드 시트의 문장 아래 ‘여권에 갈무리’를 누르면 이곳에 차곡차곡 모입니다.</p>`}`;
      } else {
        const diaryText = buildPlainTextDiary(summary);
        bodyHTML = `
          <div class="pas-port-grid">
            <div class="pas-port-card">
              <h3>📋 오늘까지의 순례 갈무리 복사하기</h3>
              <p>찍힌 도장과 마음에 남은 문장을 깔끔한 글상자로 복사해 메모장이나 대화방에 간직할 수 있어요.</p>
              <textarea class="pas-port-ta" id="pasDiaryTa" readonly>${esc(diaryText)}</textarea>
              <div class="pas-port-acts">
                <button type="button" class="cs-btn primary" id="pasCopyDiaryBtn" style="flex:0 0 auto">요약 글 복사하기</button>
              </div>
              <p class="pas-msg" id="pasDiaryMsg" hidden></p>
            </div>
            <div class="pas-port-card">
              <h3>📦 다른 휴대폰·컴퓨터로 여권 옮기기 (100% 기기 내 보관)</h3>
              <p>서버에 회원가입하지 않아도 아래 이동용 여권 코드나 백업 파일(.json)로 다른 기기에서 그대로 이어 걸을 수 있어요.</p>
              <div class="pas-port-acts" style="margin-bottom:10px">
                <button type="button" class="cs-btn" id="pasCopyCodeBtn">이동용 여권 코드 복사</button>
                <button type="button" class="cs-btn" id="pasSaveJsonBtn">여권 파일(.json) 내려받기</button>
                <label class="cs-btn" for="pasLoadJsonIn" style="cursor:pointer">여권 파일 불러오기</label>
                <input type="file" id="pasLoadJsonIn" accept=".json,application/json" hidden>
              </div>
              <textarea class="pas-port-ta" id="pasImportTa" placeholder="다른 기기에서 복사한 'PAS1:...' 여권 코드를 여기에 붙여넣고 아래 합치기 단추를 눌러 주세요."></textarea>
              <div class="pas-port-acts">
                <button type="button" class="cs-btn" id="pasMergeCodeBtn">붙여넣은 코드와 지금 기록 합치기</button>
              </div>
              <p class="pas-msg" id="pasPortMsg" hidden></p>
            </div>
          </div>`;
      }

      bd.innerHTML = `
        <div class="pas-modal" role="dialog" aria-modal="true" aria-labelledby="pasModalTitle">
          <header class="pas-hd">
            <div class="pas-hd-top">
              <div>
                <p class="pas-kicker">CREDENCIAL · 순례자의 작은 여권</p>
                <h2 id="pasModalTitle">열두 장 도장첩과 마음의 갈피</h2>
                <p class="pas-hd-sub">경쟁도 숙제도 없어요. 발길이 닿은 장마다 먹빛 인장과 날짜가 조용히 남습니다.</p>
              </div>
              <button type="button" class="pas-x" id="pasCloseBtn">닫기</button>
            </div>
            <div class="pas-stats">
              <span class="pas-stat">열두 장 도장 <b>${summary.stampedCount} / 12</b></span>
              <span class="pas-stat">만난 이야기 <b>${summary.totalRead}편</b></span>
              <span class="pas-stat">완주 순례길 <b>${summary.completedCourseCount} / ${summary.courses.length}</b></span>
              <span class="pas-stat">남긴 한 줄 <b>${summary.quoteCount}구절</b></span>
            </div>
            <div class="pas-tabs" role="tablist">
              <button type="button" class="pas-tab" role="tab" data-ptab="stamps" aria-selected="${activeTab === 'stamps'}">💮 열두 장 도장첩</button>
              <button type="button" class="pas-tab" role="tab" data-ptab="quotes" aria-selected="${activeTab === 'quotes'}">🔖 마음에 남은 한 줄 (${summary.quoteCount})</button>
              <button type="button" class="pas-tab" role="tab" data-ptab="port" aria-selected="${activeTab === 'port'}">📦 갈무리 · 기기 이동</button>
            </div>
          </header>
          <div class="pas-body">${bodyHTML}</div>
        </div>`;

      bd.querySelector('#pasCloseBtn').onclick = closePassportModal;
      bd.querySelectorAll('[data-ptab]').forEach(tb => {
        tb.onclick = () => { activeTab = tb.dataset.ptab; renderModalInner(); };
      });
      bd.querySelectorAll('[data-pas-ch], [data-pas-qjump]').forEach(a => {
        a.addEventListener('click', () => closePassportModal());
      });
      wireCourseLinks(bd, data);
      bd.querySelectorAll('[data-course-go]').forEach(a => {
        a.addEventListener('click', () => closePassportModal());
      });

      const nf = bd.querySelector('#pasNoteForm');
      if (nf) {
        nf.onsubmit = ev => {
          ev.preventDefault();
          const inp = bd.querySelector('#pasNoteIn');
          const txt = (inp && inp.value || '').trim();
          if (!txt) return;
          const p = loadPassport();
          p.quotes.unshift({
            id: 'note-' + Date.now(),
            source: 'custom',
            cardId: IS_DEEP && window.DATA ? window.DATA.id : '',
            cardTitle: IS_DEEP && window.DATA ? getCardTitle(window.DATA.id) : '오늘의 순례 메모',
            text: txt,
            date: todayStr()
          });
          savePassport(p);
          refreshPassportButtons();
          renderModalInner();
        };
      }

      bd.querySelectorAll('[data-del-q]').forEach(btn => {
        btn.onclick = () => {
          const qid = btn.dataset.delQ;
          const p = loadPassport();
          p.quotes = (p.quotes || []).filter(q => q.id !== qid);
          savePassport(p);
          refreshPassportButtons();
          renderModalInner();
        };
      });

      const copyDiary = bd.querySelector('#pasCopyDiaryBtn');
      if (copyDiary) {
        copyDiary.onclick = async () => {
          const ta = bd.querySelector('#pasDiaryTa');
          const msg = bd.querySelector('#pasDiaryMsg');
          try {
            await navigator.clipboard.writeText(ta.value);
          } catch (e) {
            ta.select();
            document.execCommand('copy');
          }
          msg.hidden = false;
          msg.textContent = '순례 요약 글을 복사했어요. 원하는 곳에 붙여넣어 간직하세요.';
        };
      }

      const showPortMsg = t => {
        const m = bd.querySelector('#pasPortMsg');
        if (m) { m.hidden = false; m.textContent = t; }
      };

      const copyCode = bd.querySelector('#pasCopyCodeBtn');
      if (copyCode) {
        copyCode.onclick = async () => {
          const code = encodeBackupCode(buildPortableBackupObject());
          const ta = bd.querySelector('#pasImportTa');
          if (ta) ta.value = code;
          try {
            await navigator.clipboard.writeText(code);
            showPortMsg('이동용 여권 코드를 클립보드에 복사했어요.');
          } catch (e) {
            if (ta) { ta.select(); document.execCommand('copy'); }
            showPortMsg('아래 칸에 생성된 이동용 여권 코드를 복사해 주세요.');
          }
        };
      }

      const saveJson = bd.querySelector('#pasSaveJsonBtn');
      if (saveJson) {
        saveJson.onclick = () => {
          const text = JSON.stringify(buildPortableBackupObject(), null, 2);
          const name = `순례여권-${todayStr().replace(/\./g, '-')}.json`;
          const a = document.createElement('a');
          a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
          a.download = name;
          document.body.appendChild(a);
          a.click();
          setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1200);
          showPortMsg(`여권 백업 파일(${name})을 저장했어요.`);
        };
      }

      const mergeBtn = bd.querySelector('#pasMergeCodeBtn');
      if (mergeBtn) {
        mergeBtn.onclick = () => {
          const raw = (bd.querySelector('#pasImportTa') || {}).value || '';
          try {
            const parsed = decodeBackupInput(raw);
            mergePortableBackup(parsed);
            refreshPassportButtons();
            renderModalInner();
            showPortMsg('여권 기록을 안전하게 합쳤어요!');
          } catch (e) {
            showPortMsg('코드를 읽지 못했어요. PAS1:... 코드 전체가 맞는지 확인해 주세요.');
          }
        };
      }

      const fileIn = bd.querySelector('#pasLoadJsonIn');
      if (fileIn) {
        fileIn.onchange = async () => {
          const f = fileIn.files && fileIn.files[0];
          if (!f) return;
          try {
            const txt = await f.text();
            mergePortableBackup(JSON.parse(txt));
            refreshPassportButtons();
            renderModalInner();
            showPortMsg('여권 파일 기록을 안전하게 합쳤어요!');
          } catch (e) {
            showPortMsg('올바른 여권 백업(.json) 파일이 아니에요.');
          }
        };
      }
    };

    renderModalInner();
  }

  function closePassportModal() {
    const bd = document.getElementById('pasBackdrop');
    if (bd) bd.hidden = true;
  }

  /* =========================================================================
   * 8. 초기화 및 비침투 DOM 감시 연결
   * ========================================================================= */
  function boot() {
    document.body.classList.toggle('is-main-site', !IS_DEEP && !IS_BEYOND);
    normalizeHashQueryIfNeeded();

    if (wantsKidFromUrl()) {
      activateKidModeSilently();
    }

    // 깊은 카드 진입 시 자동으로 여권 발자취에 추가
    if (IS_DEEP && window.DATA && window.DATA.id) {
      recordCardFootprint(window.DATA.id, getUrlParams().get('course') || '');
      const stampBtn = document.getElementById('stampBtn');
      if (stampBtn) {
        stampBtn.addEventListener('click', () => setTimeout(refreshPassportButtons, 80));
      }
      const filmEl = document.getElementById('film');
      if (filmEl && window.MutationObserver) {
        new MutationObserver(() => {
          const bar = document.getElementById('courseStepperBar');
          if (bar) bar.hidden = !filmEl.hidden;
          refreshPassportButtons();
        }).observe(filmEl, { attributes: true, attributeFilter: ['hidden'] });
      }
    }

    refreshPassportButtons();
    mountCourseStepperBar();

    if (!IS_DEEP && !IS_BEYOND) {
      injectHomeSections();
      injectHubSections();
      enhanceFrontSheetQuote();

      const viewEl = document.getElementById('view');
      if (viewEl && window.MutationObserver) {
        new MutationObserver(() => {
          if (wantsKidFromUrl()) activateKidModeSilently();
          if (location.hash.startsWith('#hub')) injectHubSections();
          else injectHomeSections();
          refreshPassportButtons();
        }).observe(viewEl, { childList: true });
      }

      const panelEl = document.getElementById('panel');
      if (panelEl && window.MutationObserver) {
        new MutationObserver(() => {
          enhanceFrontSheetQuote();
          mountCourseStepperBar();
        }).observe(panelEl, { childList: true });
      }

      window.addEventListener('hashchange', () => {
        normalizeHashQueryIfNeeded();
        if (wantsKidFromUrl()) activateKidModeSilently();
        setTimeout(() => {
          mountCourseStepperBar();
          enhanceFrontSheetQuote();
          refreshPassportButtons();
        }, 40);
      });
    }

    document.addEventListener('keydown', ev => {
      if (ev.key === 'Escape') {
        const bd = document.getElementById('pasBackdrop');
        if (bd && !bd.hidden) closePassportModal();
      }
    });
  }

  window.CuratedPassport = {
    open: openPassportModal,
    close: closePassportModal,
    refresh: refreshPassportButtons,
    ensureData
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
