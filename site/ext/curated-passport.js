/* -*- coding: utf-8 -*-
 * 여섯 갈래 산책 · 산티아고 크레덴시알 4×3 판화지 인장첩 · 최하단 서재 링크 줄
 * (비침투 확장 모듈: curated-passport.js — 컬러 이모지 0건, 모달 이중 스크롤 0건)
 */
(function () {
  'use strict';
  if (window.CuratedPassport) return;

  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));

  const IS_DEEP = !!(window.DATA && window.DATA.id && document.querySelector('.top')) || /\/deep\/(?!index(?:\.html)?$)[^/]+$/i.test(location.pathname); // 2026-12-24 지훈 님 요청 · 산책 막대가 다시 뜨게. 실제 주소에는 .html이 없어서 /deep/카드 와 /deep/카드.html 을 모두 깊이 읽기로 봐요(목록 /deep/ 은 아니에요)
  const IS_BEYOND = /\/beyond\.html$/i.test(location.pathname);
  const DEEP_PASSPORT_TOPBTN = false; // 2026-12-24 총괄 확인 · 주소 판별을 고치면 깊이 읽기 윗줄에 '순례 여권' 단추가 새로 생기고 휴대폰에서 두 줄이 돼서 꺼 둬요. 되살리려면 true
  const BASE = IS_DEEP ? '../' : '';
  const PASSPORT_KEY = 'pilgrim-passport-v1';
  const ACTIVE_COURSE_SS = 'pilgrim-active-course-v1';

  const CH_ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
  const COUNT_WORD_KO = ['영', '한', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉', '열', '열한', '열두'];
  // 실제 나무 전각 인주(#9E3426)와 깊은 먹빛(#23201C), 원형/방형 낙관 배정
  const SEAL_STYLE_BY_CH = {
    1:  { ink: '#9E3426', kind: 'verm', shape: 'round'  },
    2:  { ink: '#23201C', kind: 'sumi', shape: 'square' },
    3:  { ink: '#9E3426', kind: 'verm', shape: 'round'  },
    4:  { ink: '#9E3426', kind: 'verm', shape: 'square' },
    5:  { ink: '#23201C', kind: 'sumi', shape: 'round'  },
    6:  { ink: '#9E3426', kind: 'verm', shape: 'square' },
    7:  { ink: '#23201C', kind: 'sumi', shape: 'square' },
    8:  { ink: '#9E3426', kind: 'verm', shape: 'round'  },
    9:  { ink: '#23201C', kind: 'sumi', shape: 'square' },
    10: { ink: '#9E3426', kind: 'verm', shape: 'round'  },
    11: { ink: '#9E3426', kind: 'verm', shape: 'square' }
  };

  let DATA_CACHE = null;
  let DATA_LOADING = null;
  let activeTab = 'stamps';

  function todayStr() {
    const d = new Date();
    return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;
  }

  function formatStampDate(raw) {
    const m = /^(\d{4})[.\-/](\d{1,2})[.\-/](\d{1,2})/.exec(String(raw || '').trim());
    if (!m) return raw ? String(raw) : '';
    return `${m[1]}. ${m[2].padStart(2, '0')}. ${m[3].padStart(2, '0')}.`;
  }

  function buildVisitedProse(stampedCount) {
    if (!stampedCount || stampedCount <= 0) {
      return '열한 장의 빈 종이가 고요히 펼쳐져 있습니다.';
    }
    if (stampedCount >= 11) {
      return '열한 장 모든 곳에 발길이 머물렀습니다.';
    }
    const w = COUNT_WORD_KO[stampedCount] || String(stampedCount);
    return `열한 장 가운데 ${w} 곳에 발길이 머물렀습니다.`;
  }

  /* =========================================================================
   * 0. 단색 미세 펜선 SVG 엠블럼 (코스 아이브로우 · 내비게이션용, 컬러 이모지 0건)
   * ========================================================================= */
  function penEmblemSVG(kind, cls) {
    const c = cls || 'pas-ico';
    switch (kind) {
      case 'candle':
        return `<svg class="${c}" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 3.2c1.6 2 1.8 3.6 0 4.6-1.8-1-1.6-2.6 0-4.6z"/><rect x="7.8" y="9.2" width="4.4" height="7.3" rx="0.8"/><path d="M5.2 16.5h9.6"/></svg>`;
      case 'wheat':
        return `<svg class="${c}" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 17V4.5"/><path d="M10 7c-2.2-.3-3.2-1.6-3-3.2 2 .2 3 1.4 3 3.2zm0 0c2.2-.3 3.2-1.6 3-3.2-2 .2-3 1.4-3 3.2zm0 3.6c-2.2-.3-3.2-1.6-3-3.2 2 .2 3 1.4 3 3.2zm0 0c2.2-.3 3.2-1.6 3-3.2-2 .2-3 1.4-3 3.2zm0 3.6c-2.2-.3-3.2-1.6-3-3.2 2 .2 3 1.4 3 3.2zm0 0c2.2-.3 3.2-1.6 3-3.2-2 .2-3 1.4-3 3.2z"/></svg>`;
      case 'rose_window':
        return `<svg class="${c}" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="10" cy="10" r="6.8"/><circle cx="10" cy="10" r="2.4"/><path d="M10 3.2v4.4M10 12.4v4.4M3.2 10h4.4M12.4 10h4.4M5.2 5.2l3.1 3.1M11.7 11.7l3.1 3.1M14.8 5.2l-3.1 3.1M8.3 11.7l-3.1 3.1"/></svg>`;
      case 'astrolabe':
        return `<svg class="${c}" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="10" cy="10.5" r="6.2"/><path d="M10 2.5v1.8M5.2 10.5h9.6M6.8 6.8l6.4 7.4M13.2 6.8l-6.4 7.4"/></svg>`;
      case 'hanok':
        return `<svg class="${c}" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.6 9.6c3.4-.6 5.6-2.4 7.4-4.8 1.8 2.4 4 4.2 7.4 4.8"/><path d="M4.8 9.8v5.7M15.2 9.8v5.7M3.6 15.5h12.8M8.2 15.5v-3.5h3.6v3.5"/></svg>`;
      case 'lantern':
        return `<svg class="${c}" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7.8 5.2a2.2 2.2 0 0 1 4.4 0"/><path d="M6.2 6.5h7.6l-1 9H7.2zM5.4 6.5h9.2M6.2 15.5h7.6"/><path d="M10 9.4c.9 1.1 1 2.1 0 2.8-1-.7-.9-1.7 0-2.8z"/></svg>`;
      case 'bookmark':
        return `<svg class="${c}" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 3.5h8a1 1 0 0 1 1 1v12l-5-3.2-5 3.2v-12a1 1 0 0 1 1-1z"/></svg>`;
      case 'seal':
      default:
        return `<svg class="${c}" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="10" cy="10" r="7"/><circle cx="10" cy="10" r="4.6" stroke-dasharray="2.2 1.4"/><path d="M10 7.4v5.2M7.4 10h5.2"/></svg>`;
    }
  }

  /* =========================================================================
   * 1. URL 파라미터 정규화 & 조용한 눈높이 자동 스위치
   * ========================================================================= */
  function normalizeHashQueryIfNeeded() {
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

  /* 2026-12-12 지훈 님 요청 — 그림과 질문 노트(note.christculture.net)의 [쉽게 읽기]로 카드를 열면(주소 끝 ?kid=1)
     '아이와 함께'가 켜진 채로, 눌러도 꺼지지 않았어요.
     까닭: 주소에 kid=1이 계속 남아 있어서, 화면이 새로 그려질 때마다(단추를 눌러 끌 때도) 아래 감시 코드가 아이 모드를 다시 켰어요.
     이제 kid=1은 들어올 때 처음 한 번만 따르고 주소에서 지워요. 그다음부터는 '아이와 함께' 단추로 켜고 끌 수 있어요.
     (데이터가 늦게 와서 첫 화면이 늦게 뜨면, 아이 모드가 실제로 켜질 때까지만 기다려요 — urlKidPending) */
  let urlKidPending = false;

  function stripKidFromUrl() {
    try {
      const sp = new URLSearchParams(location.search);
      let hash = location.hash || '';
      let hashHadKid = false;
      const qIdx = hash.indexOf('?');
      if (qIdx >= 0) {
        const hp = new URLSearchParams(hash.slice(qIdx + 1));
        if (hp.has('kid')) {
          hp.delete('kid');
          const hq = hp.toString();
          hash = hash.slice(0, qIdx) + (hq ? '?' + hq : '');
          hashHadKid = true;
        }
      }
      if (!sp.has('kid') && !hashHadKid) return;
      sp.delete('kid');
      const q = sp.toString();
      history.replaceState(history.state, '', `${location.pathname}${q ? '?' + q : ''}${hash}`);
    } catch (e) {}
  }

  function consumeKidFromUrl() {
    if (wantsKidFromUrl()) {
      urlKidPending = true;
      stripKidFromUrl();
    }
    if (urlKidPending) activateKidModeSilently();
  }

  /* 2026-12-12 지훈 님 요청 — 같은 까닭으로 아이용 산책 코스(kidAuto: '아이와 함께 떠나는 겨울 식탁과 선물')에서도
     코스 막대가 다시 붙을 때마다 아이 모드를 다시 켜서 끌 수 없었어요. 아이용 코스는 이 탭에서 그 코스를 처음 열 때 한 번만 켜요. */
  const KIDAUTO_DONE_SS = 'pilgrim-kidauto-done-v1';
  let kidAutoDoneMem = '';

  function kidAutoPending(course) {
    if (!course || !course.kidAuto) return false;
    let done = kidAutoDoneMem;
    try { done = sessionStorage.getItem(KIDAUTO_DONE_SS) || done; } catch (e) {}
    return done !== course.id;
  }

  function markKidAutoDone(course) {
    kidAutoDoneMem = course.id;
    try { sessionStorage.setItem(KIDAUTO_DONE_SS, course.id); } catch (e) {}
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
      if (kb && !document.body.classList.contains('kid')) kb.click();
      else if (!kb) document.body.classList.add('kid');
      // 2026-12-24 총괄 확인 · 주소 끝 ?kid=1로 들어온 사람은 '← 카드 책으로'를 눌러도 아이판이 이어지게 카드 책 설정(book-v1.kid)도 켜요(지금 실제 사이트와 같게). kid=1 없이 아이용 코스가 저절로 켜는 때는 저장하지 않아요
      if (urlKidPending) {
        try {
          const raw = JSON.parse(localStorage.getItem('book-v1') || '{}') || {};
          if (!raw.kid) {
            raw.kid = true;
            localStorage.setItem('book-v1', JSON.stringify(raw));
          }
        } catch (e) {}
      }
      urlKidPending = false; // 2026-12-12 지훈 님 요청 — 한 번 켰으면 다시 켜지 않아요(위 consumeKidFromUrl 설명)
      return;
    }
    if (IS_BEYOND) {
      const kb = document.getElementById('kidBtn');
      if (kb && kb.getAttribute('aria-pressed') !== 'true') kb.click();
      urlKidPending = false; // 2026-12-12 지훈 님 요청 — 같은 까닭
      return;
    }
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
      if (kb.getAttribute('aria-pressed') === 'true') { urlKidPending = false; return true; } // 2026-12-12 지훈 님 요청 — 이미 켜져 있으면 기다리기 끝
      const viewReady = !!(document.getElementById('front') || document.querySelector('#view > *') || !document.getElementById('sheet')?.hidden);
      if (!viewReady) return false;
      kb.click();
      urlKidPending = false; // 2026-12-12 지훈 님 요청 — 한 번 켰으면 끝. 그 뒤 단추로 끄면 꺼진 채로 둬요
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
   * 2. 데이터 로더 & localStorage 여권 저장소 동기화
   * ========================================================================= */
  async function ensureData() {
    if (DATA_CACHE) return DATA_CACHE;
    if (!DATA_LOADING) {
      DATA_LOADING = fetch(`${BASE}data/curated-courses.json?v=4`)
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
    try {
      const bk = JSON.parse(localStorage.getItem('book-v1') || 'null');
      if (bk && bk.got && typeof bk.got === 'object') {
        for (const [cid, dt] of Object.entries(bk.got)) {
          if (dt) gotCards[cid] = typeof dt === 'string' ? dt : todayStr();
        }
      }
    } catch (e) {}

    for (const [cid, dt] of Object.entries(pas.visited || {})) {
      if (dt && !gotCards[cid]) gotCards[cid] = typeof dt === 'string' ? dt : todayStr();
    }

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
            cardTitle: cid,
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
        cardTitle: q.cardTitle || (q.cardId ? getCardTitle(q.cardId) : '산책 중 적은 메모'),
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
      const sealSpec = SEAL_STYLE_BY_CH[ch.no] || { ink: '#9E3426', kind: 'verm', shape: 'round' };
      return Object.assign({}, ch, {
        roman: ch.roman || CH_ROMAN[ch.no] || String(ch.no),
        sealInk: sealSpec.ink,
        sealKind: sealSpec.kind,
        sealShape: ch.shape || sealSpec.shape,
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
   * 3. 12장 전각 인장(찍힌 칸 2.3px 목판 인주/먹선 vs 빈칸 또렷한 음각선) SVG
   * ========================================================================= */
  function motifInnerSVG(motif, sw) {
    const w = sw || 2.25;
    const wSub = (w * 0.85).toFixed(2);
    switch (motif) {
      case 'candle': // I. 기다림과 성탄
        return `<path d="M50 22c4.4 6.2 5.2 11.4 0 14.6-5.2-3.2-4.4-8.4 0-14.6z" fill="currentColor"/>
                <circle cx="50" cy="31" r="10.5" fill="none" stroke="currentColor" stroke-width="${wSub}" stroke-dasharray="2.4 2.4"/>
                <rect x="45" y="40" width="10" height="21" rx="1.4" fill="none" stroke="currentColor" stroke-width="${w}"/>
                <path d="M35 61.5h30M40 61.5c1.5 4.2 18.5 4.2 20 0" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round"/>`;
      case 'palm': // II. 고난과 부활
        return `<path d="M37 65c4.5-17 13-29.5 25.5-38" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round"/>
                <path d="M43 54l-9.5-4.2M46.5 47.5l-9.5-5M51 41l-8.5-6M56 35l-7.5-6M45.5 55.5l10.5-1M50 49.5l10.5-1.2M54.5 43l10-2M59 36.5l9-2" fill="none" stroke="currentColor" stroke-width="${wSub}" stroke-linecap="round"/>
                <path d="M37 27v11M31.5 32.5h11" fill="none" stroke="currentColor" stroke-width="${wSub}" stroke-linecap="round"/>`;
      case 'stained_glass': // III. 그림과 유리
        return `<path d="M35.5 64V42.5c0-10 14.5-18.5 14.5-18.5s14.5 8.5 14.5 18.5V64z" fill="none" stroke="currentColor" stroke-width="${w}"/>
                <circle cx="50" cy="42.5" r="7.6" fill="none" stroke="currentColor" stroke-width="${wSub}"/>
                <path d="M50 34.9v15.2M42.4 42.5h15.2M35.5 53.5h29M50 50.1V64" fill="none" stroke="currentColor" stroke-width="${wSub}"/>`;
      case 'scroll': // IV. 책이 된 말씀
        return `<rect x="32.5" y="28" width="5.8" height="35" rx="2.4" fill="none" stroke="currentColor" stroke-width="${w}"/>
                <rect x="61.7" y="28" width="5.8" height="35" rx="2.4" fill="none" stroke="currentColor" stroke-width="${w}"/>
                <path d="M38.3 32.5h23.4M38.3 58.5h23.4" fill="none" stroke="currentColor" stroke-width="${w}"/>
                <path d="M42.5 40h15M42.5 45.5h15M42.5 51h10.5" fill="none" stroke="currentColor" stroke-width="${wSub}" stroke-linecap="round"/>`;
      case 'arch': // V. 성당과 수도원, 순례길
        return `<path d="M31 63V42.5a9.5 9.5 0 0 1 19 0V63M50 63V42.5a9.5 9.5 0 0 1 19 0V63M27.5 63h45" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round"/>
                <path d="M50 24.5v7M46.5 28h7" fill="none" stroke="currentColor" stroke-width="${wSub}" stroke-linecap="round"/>`;
      case 'dome': // VI. 동방의 교회
        return `<path d="M50 22.5v8.5M46.2 25.8h7.6" fill="none" stroke="currentColor" stroke-width="${wSub}" stroke-linecap="round"/>
                <path d="M50 31c-10 6.5-13 12-9.8 17.5h19.6C63 43 60 37.5 50 31z" fill="none" stroke="currentColor" stroke-width="${w}"/>
                <path d="M36 48.5V63h28V48.5M43.5 53.5V63M50 53.5V63M56.5 53.5V63" fill="none" stroke="currentColor" stroke-width="${wSub}"/>`;
      case 'type_block': // VII. 종교개혁과 그 뒤
        return `<rect x="34.5" y="28" width="31" height="28" rx="2.5" fill="none" stroke="currentColor" stroke-width="${w}"/>
                <path d="M34.5 56l5.5 6.5h20l5.5-6.5" fill="none" stroke="currentColor" stroke-width="${wSub}" stroke-linejoin="round"/>
                <path d="M43.5 49l6.5-14.5L56.5 49M45.8 44.5h8.4" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
      case 'organ': // VIII. 노래가 된 믿음
        return `<path d="M34 60V41M40.4 60V34M46.8 60V26.5M53.2 60V26.5M59.6 60V34M66 60V41" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>
                <rect x="31" y="57.5" width="38" height="6.5" rx="1.2" fill="none" stroke="currentColor" stroke-width="${w}"/>`;
      case 'storybook': // IX. 책 속 이야기
        return `<path d="M30 33c6.8-2.4 14-1.2 20 3.4 6-4.6 13.2-5.8 20-3.4v26.5c-6.8-2.2-14-1-20 3.4-6-4.4-13.2-5.6-20-3.4z" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linejoin="round"/>
                <path d="M50 36.4v26.5M56 35.2v13.5l3.3-2.4 3.3 2.4V34.2" fill="none" stroke="currentColor" stroke-width="${wSub}" stroke-linejoin="round"/>`;
      case 'projector': // X. 화면과 놀이
        return `<circle cx="39.5" cy="33.5" r="6.5" fill="none" stroke="currentColor" stroke-width="${w}"/>
                <circle cx="53.5" cy="33.5" r="6.5" fill="none" stroke="currentColor" stroke-width="${w}"/>
                <rect x="34.5" y="41.5" width="22" height="14" rx="2" fill="none" stroke="currentColor" stroke-width="${w}"/>
                <path d="M56.5 45.5L68 40v17l-11.5-5.5M41.5 55.5l-5.5 8.5M50.5 55.5l5.5 8.5" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
      case 'lantern': // XI. 곁을 지킨 사람들
        return `<path d="M43.5 29.5a6.5 6.5 0 0 1 13 0" fill="none" stroke="currentColor" stroke-width="${wSub}"/>
                <path d="M39 34h22l-2.8 23.5H41.8zM36.5 34h27M38 57.5h24M40.5 62h19" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>
                <path d="M50 40.5c3 3.8 3.4 7.4 0 10-3.4-2.6-3-6.2 0-10z" fill="currentColor"/>`;
      case 'hanok_tile': // XI. 이 땅의 이야기
      default:
        return `<path d="M26 44.5c10.8-2.2 18.4-8.6 24-16.2 5.6 7.6 13.2 14 24 16.2" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
                <path d="M31 49.5c8.4-1.2 14.8-4.4 19-8.8 4.2 4.4 10.6 7.6 19 8.8" fill="none" stroke="currentColor" stroke-width="${wSub}" stroke-linecap="round"/>
                <circle cx="50" cy="55.5" r="6.8" fill="none" stroke="currentColor" stroke-width="${w}"/>
                <circle cx="50" cy="55.5" r="2.2" fill="currentColor"/>`;
    }
  }

  /* 빈칸용 음각 문양: 군더더기 글자 없이 상징 문양과 얇은 음각 테만 선명하게 표현 */
  function renderEmptyEmbossSVG(ch) {
    const frame = ch.sealShape === 'square'
      ? `<rect x="13" y="13" width="74" height="74" rx="5" fill="none" stroke="currentColor" stroke-width="1.45"/>`
      : `<circle cx="50" cy="50" r="40" fill="none" stroke="currentColor" stroke-width="1.45"/>`;
    return `<svg class="pas-emboss-svg" viewBox="0 0 100 100" aria-hidden="true">
      ${frame}
      <g transform="translate(0, 4)">${motifInnerSVG(ch.motif, 2.05)}</g>
    </svg>`;
  }

  /* 찍힌 칸용 전각 인장: 목판/돌도장 테두리(2.8~3.2px) + 2.35px 문양 + 하단 전각 명칭 */
  function renderStampedSealSVG(ch) {
    const isSq = ch.sealShape === 'square';
    const frame = isSq
      ? `<rect x="8" y="8" width="84" height="84" rx="5.5" fill="none" stroke="currentColor" stroke-width="3.1" stroke-dasharray="34 1.8 48 1.5"/>
         <rect x="12.5" y="12.5" width="75" height="75" rx="3" fill="none" stroke="currentColor" stroke-width="1.15"/>`
      : `<circle cx="50" cy="50" r="43.5" fill="none" stroke="currentColor" stroke-width="3.1" stroke-dasharray="28 1.8 44 1.5"/>
         <circle cx="50" cy="50" r="39" fill="none" stroke="currentColor" stroke-width="1.15"/>`;
    return `<svg class="pas-seal-svg" viewBox="0 0 100 100" aria-hidden="true">
      ${frame}
      <g transform="translate(0, -3)">${motifInnerSVG(ch.motif, 2.35)}</g>
      <text x="50" y="79" text-anchor="middle" font-size="9.4" font-weight="700" fill="currentColor" font-family="Gowun Batang, serif" letter-spacing="0.8">${esc(ch.motifKo)}</text>
    </svg>`;
  }

  function renderMiniSlotSealSVG(ch) {
    return `<svg viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="50" cy="50" r="45" fill="none" stroke="currentColor" stroke-width="5" stroke-dasharray="24 3 30 3"/>
      <g transform="translate(0, 4)">${motifInnerSVG(ch.motif, 3.0)}</g>
    </svg>`;
  }

  /* =========================================================================
   * 4. 산책 스텝 이동 URL 빌더 & 하단 이어 걷기 바
   * ========================================================================= */
  function buildStepHref(course, stepObj, forceKid) {
    // 2026-12-12 지훈 님 요청 — 아이용 코스도 처음 한 번만 아이 모드로. 그 뒤로는 지금 켜져 있는지만 따라가요(위 kidAutoPending 설명)
    const useKid = forceKid != null ? forceKid : (kidAutoPending(course) || isKidActive());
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
    if (IS_DEEP || IS_BEYOND || stepObj.hasDeep) return;
    ev.preventDefault();
    const useKid = kidAutoPending(course) || isKidActive(); // 2026-12-12 지훈 님 요청 — 같은 까닭
    const qs = new URLSearchParams(location.search);
    qs.set('course', course.id);
    qs.set('step', String(stepObj.step));
    // 2026-12-25 총괄 확인 · 여기서 주소에 kid=1을 남기면 해시가 이미 같을 때 지워지지 않아, '아이와 함께'를 한 번 눌러서는 꺼지지 않았어요(화면이 새로 그려지며 다시 켬). 아래에서 바로 켜니 주소에는 적지 않고, 남아 있으면 지워요
    qs.delete('kid');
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
    document.getElementById('csEnd')?.remove(); walk = null;
    document.body.classList.remove('has-course-stepper');
  }

  /* 2026-12-24 지훈 님 요청 · 카드 창·첫 화면·깊이 읽기의 끝이 막대에 가렸어요. 정해진 숫자 대신 막대의 실제 높이를 --cs-h에 적고 CSS가 그만큼 아래를 비워요.
     막대가 숨어 있을 때(영화가 열렸을 때)는 높이가 0이라 값을 바꾸지 않아요(화면이 튀지 않게) */
  const measuredBars = new WeakSet();
  function watchStepperHeight(bar) {
    const write = () => {
      const h = bar.offsetHeight;
      if (h > 0) document.documentElement.style.setProperty('--cs-h', h + 'px');
    };
    write();
    if (measuredBars.has(bar) || !window.ResizeObserver) return;
    measuredBars.add(bar);
    new ResizeObserver(write).observe(bar);
  }

  /* 2026-12-24 지훈 님 요청 · 아이판에서 막대의 설명이 어른 말투였어요. '아이와 함께'가 켜져 있으면 kwhy를 보여 주고, 막대가 떠 있는 동안 켜고 끄면 설명 글만 바로 바꿔요 */
  let barStep = null, walk = null;
  /* 2026-12-25 지훈 님 요청(08:46) · 승인(08:57) · 깊이 읽기는 긴 글이라, 글이 끝나고 '근거 보기'가 시작되기 전에 다음 이야기 단추를 하나 둬요 */
  function placeDeepEnd() {
    if (!IS_DEEP) return;
    const src = document.querySelector('main .srcbox');
    let end = document.getElementById('csEnd');
    if (!src) return;
    if (!end) { end = document.createElement('div'); end.id = 'csEnd'; end.className = 'cs-end col'; src.before(end); }
    const wn = walkNext(true);
    end.innerHTML = `<button type="button">${esc(wn.label)} →</button>`;
    end.firstChild.onclick = wn.go;
  }
  /* 카드 화면이 다 읽은 뒤의 주황 단추를 그릴 때 물어봐요. 산책 중이 아니면 null · 2026-12-25 지훈 님 요청(08:46) · 승인(08:57) */
  function walkNext(mounting) {
    const bar = document.getElementById('courseStepperBar');
    if ((!bar && !mounting) || !walk) return null;
    const n = walk.nextStep;
    return n ? { label: `다음 이야기 · ${n.title}`, go: () => document.querySelector(`#courseStepperBar [data-cs-step="${n.step}"]`).click() }
             : { label: '산책 마침 · 여권 인장 확인', go: () => walk.finish() };
  }
  function stepperWhy() {
    return (isKidActive() && barStep.kwhy) || barStep.why;
  }
  function syncStepperWhy() {
    const p = document.querySelector('#courseStepperBar .cs-why');
    if (p && barStep && p.textContent !== stepperWhy()) p.textContent = stepperWhy();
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
    // 2026-12-12 지훈 님 요청 — 예전엔 막대가 붙을 때마다 아이 모드를 다시 켰어요. 이제 이 탭에서 이 코스를 처음 열 때 한 번만 켜요
    if (kidAutoPending(course)) { markKidAutoDone(course); activateKidModeSilently(); }

    try {
      sessionStorage.setItem(ACTIVE_COURSE_SS, JSON.stringify({ course: course.id, step: stepNo }));
    } catch (e) {}

    if ((IS_DEEP && window.DATA && window.DATA.id === stepObj.id) || (!IS_DEEP && location.hash === `#c-${stepObj.id}`)) {
      recordCardFootprint(stepObj.id, course.id);
    }

    const prevStep = stepNo > 1 ? course.steps[stepNo - 2] : null;
    const nextStep = stepNo < course.steps.length ? course.steps[stepNo] : null;
    const { gotCards } = collectAllLocalRecords();

    const bar = existing || document.createElement('aside');
    bar.id = 'courseStepperBar';
    bar.className = IS_DEEP ? 'course-stepper is-deep' : 'course-stepper'; // 2026-12-24 총괄 확인 · 깊이 읽기 막대만 CSS에서 따로 맞추려고 이름을 붙여요
    bar.setAttribute('aria-label', '산책 코스 이어 걷기');

    const filmEl = document.getElementById('film');
    if (filmEl && !filmEl.hidden) bar.hidden = true;
    else bar.hidden = false;

    barStep = stepObj; // 2026-12-24 지훈 님 요청 · 아이판 설명(위 syncStepperWhy)
    /* 2026-12-25 지훈 님 요청(08:46) · 승인(08:57)
       이야기의 '이전·다음'과 산책의 '이전·다음'이 한 화면에 두 벌이라 헷갈리고, 막대가 본문을 가렸어요.
       읽는 동안은 한 줄만 두고, 누르면 소개와 이야기 목록이 위로 펼쳐져요. 다음 이야기로 가는 큰 단추는 다 읽은 뒤에만 나와요(walkNext). */
    walk = { course, nextStep };
    bar.innerHTML = `
      <div class="cs-panel" id="csPanel" hidden>
        <p class="cs-why">${esc(stepperWhy())}</p>
        <ol class="cs-list">
          ${course.steps.map(s => {
            const cur = s.step === stepNo, nx = nextStep && s.step === nextStep.step;
            const cls = cur ? 'cur' : (gotCards[s.id] ? 'done' : '');
            const inner = `<i aria-hidden="true">${s.step}</i><span>${esc(s.title)}</span>${cur ? '<em>지금 여기</em>' : nx ? '<em>다음 이야기</em>' : gotCards[s.id] ? '<em>다녀옴</em>' : ''}`;
            return `<li>${cur ? `<span class="cs-row cur" aria-current="step">${inner}</span>` : `<a class="cs-row ${cls}" href="${esc(buildStepHref(course, s))}" data-cs-step="${s.step}">${inner}</a>`}</li>`;
          }).join('')}
        </ol>
        <div class="cs-foot">
          <button type="button" id="csOpenPasMini">인장첩 보기</button>
          <button type="button" id="csCloseBtn">산책 그만하기</button>
        </div>
      </div>
      <button type="button" class="cs-line" id="csLine" aria-expanded="false" aria-controls="csPanel">
        ${penEmblemSVG(course.emblem)}
        <b>산책 ${esc(course.roman || course.no)} · ${esc(course.shortTitle)}</b>
        <span class="cs-no" aria-label="${course.steps.length}편 가운데 ${stepNo}번째">${stepNo}/${course.steps.length}</span>
        <svg class="cs-caret" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l5-5 5 5"/></svg>
      </button>`;
    placeDeepEnd();
    const line = bar.querySelector('#csLine'), csPanel = bar.querySelector('#csPanel');
    const unfold = on => { csPanel.hidden = !on; line.setAttribute('aria-expanded', String(on)); bar.classList.toggle('open', on); };
    line.onclick = () => unfold(csPanel.hidden);
    if (!existing) {
      document.addEventListener('click', ev => { const b = document.getElementById('courseStepperBar'); if (b && b.classList.contains('open') && !b.contains(ev.target)) { ev.preventDefault(); ev.stopPropagation(); b.querySelector('#csLine').click(); } }, true);
      document.addEventListener('keydown', ev => { const b = document.getElementById('courseStepperBar'); if (ev.key === 'Escape' && b && b.classList.contains('open')) { ev.stopImmediatePropagation(); b.querySelector('#csLine').click(); b.querySelector('#csLine').focus(); } }, true);
    }

    if (!existing) document.body.appendChild(bar);
    document.body.classList.add('has-course-stepper');
    watchStepperHeight(bar); // 2026-12-24 지훈 님 요청 · 막대에 마지막 글이 가리지 않게 실제 높이를 --cs-h로 적어요

    const closeBtn = bar.querySelector('#csCloseBtn');
    if (closeBtn) closeBtn.onclick = clearActiveCourse;

    const pasMini = bar.querySelector('#csOpenPasMini');
    if (pasMini) pasMini.onclick = () => openPassportModal('stamps');

    walk.finish = () => {
      recordCardFootprint(stepObj.id, course.id);
      const pas = loadPassport();
      pas.completedCourses[course.id] = todayStr();
      savePassport(pas);
      refreshPassportButtons();
      openPassportModal('stamps');
    };

    bar.querySelectorAll('[data-cs-step]').forEach(a => {
      const targetStep = course.steps[parseInt(a.dataset.csStep, 10) - 1];
      if (targetStep) {
        a.addEventListener('click', ev => {
          // 2026-12-12 지훈 님 요청 — 누르는 순간의 '아이와 함께' 상태로 주소를 다시 만들어요(코스 중에 끄면 다음 이야기도 꺼진 채로 가요)
          a.setAttribute('href', buildStepHref(course, targetStep));
          // 2026-12-24 총괄 확인 · 깊이 읽기에서 '아이와 함께'를 끄고 기본 카드 단계(카드 책)로 갈 때, 카드 책 설정이 켜져 있으면 다시 아이판이 돼서 함께 꺼요
          if (IS_DEEP && !targetStep.hasDeep && !isKidActive()) {
            try {
              const raw = JSON.parse(localStorage.getItem('book-v1') || '{}') || {};
              if (raw.kid) {
                raw.kid = false;
                localStorage.setItem('book-v1', JSON.stringify(raw));
              }
            } catch (e) {}
          }
          // 2026-12-25 총괄 확인 · 반대쪽도 맞춰요. 카드 책에서 끄고 깊이 읽기 단계로 갈 때, 깊이 읽기가 따로 기억한 값(deep-kid)이 켜져 있으면 다시 아이판이 돼서 함께 꺼요
          if (!IS_DEEP && !IS_BEYOND && targetStep.hasDeep && !isKidActive()) {
            try {
              if (JSON.parse(localStorage.getItem('deep-kid') || 'false')) localStorage.setItem('deep-kid', JSON.stringify(false));
            } catch (e) {}
          }
          navigateCourseStepInPlaceIfMain(ev, course, targetStep);
        });
      }
    });
  }

  /* =========================================================================
   * 5. 홈(#home) & 탐색 허브(#hub) 큐레이션 + 최하단 푸터 서재 링크 줄
   * ========================================================================= */
  function resolveSisterHref(rawHref) {
    const custom = (window.CARDBOOK_SISTER_SPACES || window.SISTER_SITES || {});
    let u = rawHref;
    for (const [k, val] of Object.entries(custom)) {
      if (rawHref.includes(k) && typeof val === 'string') u = val;
    }
    if (IS_DEEP && u.startsWith('../')) u = '../' + u;
    else if (IS_DEEP && !/^(https?:|\.\.\/|\/|#)/.test(u)) u = '../' + u;
    if (isKidActive() && !/[?&]kid=/.test(u)) {
      u += (u.includes('?') ? '&' : '?') + 'kid=1';
    }
    return u;
  }

  /* 자매 서재 3곳: 구 명칭을 '그림과 질문 노트'로 확정 교체하고 푸터에만 정갈한 타이포그래피 한 줄로 배치 */
  function getCanonicalSisterSpaces(data) {
    const fallback = [
      { id: 'hun',           title: '그림과 질문 노트', href: '../hun/' },
      { id: 'vcs-ko',        title: '성경 미술 주석',   href: '../vcs-ko/' },
      { id: 'bible-journey', title: '별과 모닥불 사이', href: 'bible/index.html' }
    ];
    const raw = (data && Array.isArray(data.sisterSpaces) && data.sisterSpaces.length) ? data.sisterSpaces : fallback;
    return raw.map(sp => {
      let t = sp.title || '';
      let h = sp.href || '';
      if (sp.id === 'hun' || t.includes('질문')) t = '그림과 질문 노트';
      else if (sp.id === 'vcs-ko' || t.includes('미술 주석')) t = '성경 미술 주석';
      else if (sp.id === 'bible-journey' || t.includes('별밤') || t.includes('모닥불')) {
        t = '별과 모닥불 사이';
        h = 'bible/index.html';
      }
      return { id: sp.id, title: t, href: h };
    });
  }

  function resolveStudyHref(relPath) {
    let u = BASE + relPath;
    if (isKidActive() && !/[?&]kid=/.test(u)) {
      u += (u.includes('?') ? '&' : '?') + 'kid=1';
    }
    return u;
  }

  function renderFooterSisterLinksHTML(data) {
    const spaces = getCanonicalSisterSpaces(data);
    return `
      <footer class="sister-foot-line" aria-label="특별 서재 및 이웃 서재">
        <span class="sister-foot-k">특별 서재</span>
        <a class="sister-foot-a is-study" href="${esc(resolveStudyHref('study/index.html'))}">밤의 서재</a>
        <span class="sister-foot-dot" aria-hidden="true">·</span>
        <a class="sister-foot-a" href="${esc(resolveStudyHref('beyond.html'))}">기준 너머 체험관</a>
        <span class="sister-foot-dot" aria-hidden="true">·</span>
        <a class="sister-foot-a" href="${esc(resolveStudyHref('science-labs/index.html'))}">물리 실험실 20선</a>
        <span class="sister-foot-dot" aria-hidden="true">·</span>
        <a class="sister-foot-a" href="${esc(resolveStudyHref('diagrams/index.html'))}">3초 직관 도해</a>
        <span class="sister-foot-dot" aria-hidden="true">·</span>
        <a class="sister-foot-a" href="${esc(resolveStudyHref('exhibit/sinai.html'))}">시나이 광야의 밤</a>
        <span class="sister-foot-dot" aria-hidden="true">|</span>
        <span class="sister-foot-k">이웃 서재</span>
        ${spaces.map((sp, i) => `${i > 0 ? '<span class="sister-foot-dot" aria-hidden="true">·</span>' : ''}<a class="sister-foot-a" href="${esc(resolveSisterHref(sp.href))}">${esc(sp.title)}</a>`).join('')}
      </footer>`;
  }

  function renderPassportStripBarHTML(summary) {
    const angles = [-2.8, 2.2, -1.8, 2.5, -2.4, 1.9, 2.3, -2.0, 1.6, -2.7, 2.1, -1.5];
    const subCopy = buildVisitedProse(summary.stampedCount);
    return `
      <button type="button" class="cur-pas-strip" data-open-passport="stamps" aria-label="순례자의 작은 여권 인장첩 열기">
        <div class="cur-pas-meta">
          <span class="cur-pas-emblem" aria-hidden="true">${penEmblemSVG('seal')}</span>
          <span class="cur-pas-meta-tx">
            <b>순례자의 작은 여권</b>
            <span>${esc(subCopy)}</span>
          </span>
        </div>
        <div class="cur-pas-slots" aria-hidden="true">
          ${summary.chStates.map((ch, idx) => ch.stamped
            ? `<span class="cur-slot stamped" title="${ch.roman} · ${esc(ch.title)}" style="--slot-ink:${esc(ch.sealInk)};--slot-rot:${angles[idx % angles.length]}deg">${renderMiniSlotSealSVG(ch)}</span>`
            : `<span class="cur-slot empty" title="${ch.roman} · ${esc(ch.title)}">${esc(ch.roman)}</span>`
          ).join('')}
        </div>
        <span class="cur-pas-open-lbl">인장첩 펼치기 →</span>
      </button>`;
  }

  function renderCourseTopRowHTML(cs, gotCards) {
    const countLabel = cs.countKo || `${cs.stepCount}편`;
    const cls = cs.isDone ? 'done' : (cs.doneSteps > 0 ? 'active' : '');
    const progTxt = cs.isDone ? '완주' : `${cs.doneSteps}/${cs.stepCount}`;
    return `
      <div class="cur-top-row">
        <p class="cur-card-eyebrow">
          ${penEmblemSVG(cs.emblem)}
          <span class="cur-roman">산책 ${esc(cs.roman || cs.no)}</span>
          <span aria-hidden="true">·</span>
          <span>${esc(countLabel)}</span>
          <span aria-hidden="true">·</span>
          <span>${cs.minutes}분</span>
          ${cs.readingHint ? `<span aria-hidden="true">·</span><span class="cur-hint">${esc(cs.readingHint)}</span>` : ''}
        </p>
        <span class="cur-quiet-prog ${cls}" title="산책 진도 ${cs.doneSteps}/${cs.stepCount}">
          <span class="cur-quiet-dots" aria-hidden="true">
            ${cs.steps.map(st => `<i class="${gotCards[st.id] ? 'on' : ''}"></i>`).join('')}
          </span>
          <span>${esc(progTxt)}</span>
        </span>
      </div>`;
  }

  function renderFilmstripHTML(cs, entryStep, gotCards) {
    const defaultNo = String(entryStep.step).padStart(2, '0');
    const defaultSub = entryStep.tag || entryStep.place || '';
    return `
      <div class="cur-filmstrip-wrap" data-strip-box>
        <div class="cur-strip" style="--strip-n:${cs.steps.length}" role="list" aria-label="${esc(cs.title)} 수록 도판 미리보기">
          ${cs.steps.map(st => {
            const done = !!gotCards[st.id];
            const isDefault = st.step === entryStep.step;
            const noPad = String(st.step).padStart(2, '0');
            return `
              <a class="cur-thumb${done ? ' done' : ''}${isDefault ? ' is-active' : ''}"
                 role="listitem"
                 href="${esc(buildStepHref(cs, st))}"
                 data-course-go="${esc(cs.id)}"
                 data-step-go="${st.step}"
                 data-cap-no="${noPad}"
                 data-cap-title="${esc(st.title)}"
                 data-cap-sub="${esc(st.tag || st.place || '')}"
                 aria-label="${st.step}번째 이야기 ${esc(st.title)} 열기">
                <img src="${esc(BASE + st.img)}" alt="" loading="lazy" decoding="async" style="object-position:${st.cv[0]}% ${st.cv[1]}%">
              </a>`;
          }).join('')}
        </div>
        <p class="cur-strip-cap" data-strip-cap aria-live="polite">
          <span class="cur-cap-no">${defaultNo}</span><b>${esc(entryStep.title)}</b>${defaultSub ? ` — ${esc(defaultSub)}` : ''}
        </p>
      </div>`;
  }

  function renderCourseFootHTML(cs, entryStep) {
    const ctaLabel = cs.doneSteps === 0
      ? '첫 이야기 열기'
      : (cs.isDone ? '다시 거닐기' : `이어 읽기 (${cs.doneSteps + 1}/${cs.stepCount})`);
    let studyCompanion = '';
    if (cs.id === 'stars-science-books') {
      studyCompanion = `<a class="cur-study-link" href="${esc(resolveStudyHref('study/index.html'))}">밤의 서재 →</a>`;
    } else if (cs.id === 'night-neighbors-care') {
      studyCompanion = '';
    }
    return `
      <div class="cur-foot">
        <a class="cur-start-btn" href="${esc(buildStepHref(cs, entryStep))}" data-course-go="${esc(cs.id)}" data-step-go="${entryStep.step}">
          <span>${esc(ctaLabel)}</span><span class="arr" aria-hidden="true">→</span>
        </a>
        ${studyCompanion}
      </div>`;
  }

  function renderEditorialCoursesHTML(summary) {
    const { courses, gotCards } = summary;
    if (!courses.length) return '';

    const featured = courses.find(c => c.featured) || courses[0];
    const rest = courses.filter(c => c.id !== featured.id);

    const featNextIdx = featured.steps.findIndex(s => !gotCards[s.id]);
    const featEntry = featNextIdx >= 0 ? featured.steps[featNextIdx] : featured.steps[0];

    const featuredHTML = `
      <article class="cur-featured">
        <a class="cur-feat-plate" href="${esc(buildStepHref(featured, featEntry))}" data-course-go="${esc(featured.id)}" data-step-go="${featEntry.step}" aria-label="${esc(featured.title)} 첫 이야기 열기">
          <img src="${esc(BASE + featured.coverImg)}" alt="${esc(featured.coverTitle || featured.title)}" loading="eager" decoding="async" style="object-position:${featured.coverCv[0]}% ${featured.coverCv[1]}%">
        </a>
        <div class="cur-feat-body">
          ${featured.seasonalNote ? `<p class="cur-season-kicker">${esc(featured.seasonalNote)}</p>` : ''}
          ${renderCourseTopRowHTML(featured, gotCards)}
          <h3 class="cur-feat-t">
            <a href="${esc(buildStepHref(featured, featEntry))}" data-course-go="${esc(featured.id)}" data-step-go="${featEntry.step}">${esc(featured.title)}</a>
          </h3>
          <p class="cur-atmo">${esc(featured.atmosphere)}</p>
          <p class="cur-desc">${esc(featured.desc)}</p>
          ${renderFilmstripHTML(featured, featEntry, gotCards)}
          ${renderCourseFootHTML(featured, featEntry)}
        </div>
      </article>`;

    const gridHTML = `
      <div class="cur-grid">
        ${rest.map(cs => {
          const nextIdx = cs.steps.findIndex(s => !gotCards[s.id]);
          const entryStep = nextIdx >= 0 ? cs.steps[nextIdx] : cs.steps[0];
          return `
            <article class="cur-card">
              <a class="cur-cover" href="${esc(buildStepHref(cs, entryStep))}" data-course-go="${esc(cs.id)}" data-step-go="${entryStep.step}" aria-label="${esc(cs.title)} 첫 이야기 열기">
                <img src="${esc(BASE + cs.coverImg)}" alt="${esc(cs.coverTitle || cs.title)}" loading="lazy" decoding="async" style="object-position:${cs.coverCv[0]}% ${cs.coverCv[1]}%">
              </a>
              <div class="cur-body">
                ${renderCourseTopRowHTML(cs, gotCards)}
                <h3 class="cur-card-t">
                  <a href="${esc(buildStepHref(cs, entryStep))}" data-course-go="${esc(cs.id)}" data-step-go="${entryStep.step}">${esc(cs.title)}</a>
                </h3>
                <p class="cur-atmo">${esc(cs.atmosphere)}</p>
                <p class="cur-desc">${esc(cs.desc)}</p>
                ${renderFilmstripHTML(cs, entryStep, gotCards)}
                ${renderCourseFootHTML(cs, entryStep)}
              </div>
            </article>`;
        }).join('')}
      </div>`;

    return featuredHTML + gridHTML;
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

    container.querySelectorAll('[data-strip-box]').forEach(box => {
      const cap = box.querySelector('[data-strip-cap]');
      const thumbs = Array.from(box.querySelectorAll('.cur-thumb'));
      if (!cap || !thumbs.length) return;

      const updateCap = th => {
        thumbs.forEach(t => t.classList.toggle('is-active', t === th));
        const no = th.dataset.capNo || '01';
        const title = th.dataset.capTitle || '';
        const sub = th.dataset.capSub || '';
        cap.innerHTML = `<span class="cur-cap-no">${esc(no)}</span><b>${esc(title)}</b>${sub ? ` — ${esc(sub)}` : ''}`;
      };

      thumbs.forEach(th => {
        th.addEventListener('pointerenter', () => updateCap(th));
        th.addEventListener('focus', () => updateCap(th));
      });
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
          <div class="cur-head-copy">
            <p class="cur-eyebrow">CURATED WALKS · 여섯 갈래 테마 산책</p>
            <h2 class="cur-title">어느 쪽부터 펼칠지 망설여질 때, 여섯 갈래 산책</h2>
            <p class="cur-sub">일백예순세 편의 깊은 카드와 앞면 이야기 가운데 계절의 빛과 풍경이 또렷한 서른한 편을 여섯 갈래로 엮었습니다. 산책길에서 만난 장마다 아래 도장첩에 인주가 남습니다.</p>
          </div>
          ${renderPassportStripBarHTML(summary)}
        </div>
        ${renderEditorialCoursesHTML(summary)}
      </div>`;
    wireCourseLinks(curSec, data);

    // 맨 아래 '특별 서재 · 이웃 서재' 링크 줄은 뺐어요(2026-11-29, 지저분해 보인다는 의견).
    const oldSis = document.getElementById('sisterHomeSec');
    if (oldSis) oldSis.remove();
  }

  async function injectHubSections() {
    if (IS_DEEP || IS_BEYOND) return;
    const hubWrap = document.querySelector('#view .hub-page') || document.querySelector('#view .hub-wrap');
    if (!hubWrap) return;
    let data;
    try { data = await ensureData(); } catch (e) { return; }
    if (!(document.querySelector('#view .hub-page') || document.querySelector('#view .hub-wrap'))) return;

    // 상단 중복 여권 버튼 및 테마 산책 접힘 바는 제거
    const oldFold = document.getElementById('curatedHubFold');
    if (oldFold) oldFold.remove();

    // 맨 아래 '특별 서재 · 이웃 서재' 링크 줄도 뺐어요(2026-11-29).
    const oldSis = document.getElementById('sisterHubSec');
    if (oldSis) oldSis.remove();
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
          ${penEmblemSVG('bookmark')}
          <span>${saved ? '순례 여권에 갈무리됨' : '이 한 줄 여권에 갈무리'}</span>
        </button>
        ${saved ? `<button type="button" class="pas-line-btn" id="pasViewQuotesBtn">여권에서 보기 →</button>` : ''}`;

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
   * 7. 상단 내비게이션 버튼 & 산티아고 크레덴시알 4×3 판화지 모달
   *    - 모달 안에는 오직 종이 도장첩 하나만 표시 (진도표·배너·성적표 숫자 바 0개)
   * ========================================================================= */
  async function refreshPassportButtons() {
    let data;
    try { data = await ensureData(); } catch (e) { return; }
    const summary = computeChapterSummary(data);

    if (IS_DEEP) {
      const topWrap = DEEP_PASSPORT_TOPBTN && document.querySelector('.top .wrap'); // 2026-12-24 총괄 확인 · 위 DEEP_PASSPORT_TOPBTN 설명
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
      btn.setAttribute('aria-label', `순례자의 작은 여권 열기, 열한 장 중 ${summary.stampedCount}곳 방문`);
      btn.innerHTML = `${penEmblemSVG('seal')}<span class="pas-lbl-full">순례 여권</span><span class="pas-lbl-short">여권</span><span class="pas-cnt">${summary.stampedCount}/11</span>`;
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

    if (payload.book && typeof payload.book === 'object') {
      try {
        const curBook = JSON.parse(localStorage.getItem('book-v1') || '{}') || {};
        curBook.got = Object.assign({}, payload.book.got || {}, curBook.got || {});
        curBook.ord = [...new Set([...(curBook.ord || []), ...(payload.book.ord || [])])];
        curBook.seen = Object.assign({}, payload.book.seen || {}, curBook.seen || {});
        localStorage.setItem('book-v1', JSON.stringify(curBook));
      } catch (e) {}
    }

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
    const stampedNames = summary.chStates
      .filter(c => c.stamped)
      .map(c => `${c.roman} · ${c.title} (${formatStampDate(c.stampDate)})`);
    const lines = [
      `[순례자의 작은 여권 · ${formatStampDate(todayStr())}]`,
      buildVisitedProse(summary.stampedCount)
    ];
    if (stampedNames.length) {
      lines.push(`- 찍힌 인장: ${stampedNames.join(', ')}`);
    }
    if (quotes.length) {
      lines.push('- 남긴 문장:');
      quotes.slice(0, 5).forEach(q => {
        lines.push(`  “${q.text}” — 「${q.cardTitle}」 (${formatStampDate(q.date)})`);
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
    document.body.classList.add('pas-modal-lock');

    const renderModalInner = () => {
      const summary = computeChapterSummary(data);
      const quotes = getMergedQuotes();
      // 칸마다 -3deg ~ +2.5deg 사이의 자연스러운 수제 인장 각도
      const angles = [-2.7, 2.1, -1.6, 2.4, -2.5, 1.8, 2.2, -2.0, 1.5, -2.9, 2.0, -1.4];

      let bodyHTML = '';
      if (activeTab === 'stamps') {
        bodyHTML = `
          <div class="pas-credencial" role="list" aria-label="열한 장 크레덴시알 인장첩">
            ${summary.chStates.map((ch, idx) => {
              const chHref = IS_DEEP ? `../#ch-${ch.id}` : `#ch-${ch.id}`;
              return `
                <a class="pas-cell ${ch.stamped ? 'stamped' : 'empty'}"
                   role="listitem"
                   href="${esc(chHref)}"
                   data-pas-ch="${esc(ch.id)}"
                   data-ink-kind="${esc(ch.sealKind)}"
                   style="--stamp-ink:${esc(ch.sealInk)};--stamp-rot:${angles[idx % angles.length]}deg">
                  <span class="pas-cell-head">${esc(ch.roman)} · ${esc(ch.title)}</span>
                  <span class="pas-seal-wrap">${ch.stamped ? renderStampedSealSVG(ch) : renderEmptyEmbossSVG(ch)}</span>
                  <span class="pas-cell-foot">${ch.stamped ? `<time class="pas-stamp-date">${esc(formatStampDate(ch.stampDate))}</time>` : ''}</span>
                </a>`;
            }).join('')}
          </div>`;
      } else if (activeTab === 'quotes') {
        bodyHTML = `
          <form class="pas-note-form" id="pasNoteForm">
            <input type="text" class="pas-note-in" id="pasNoteIn" maxlength="220" placeholder="오늘 읽으며 마음에 남은 문장이나 생각을 한 줄로 적어 두세요…">
            <button type="submit" class="cs-btn primary" style="flex:0 0 auto">문장 적기</button>
          </form>
          ${quotes.length ? `
            <ul class="pas-quotes-list">
              ${quotes.map(q => `
                <li class="pas-quote-item">
                  <p class="pas-quote-q">“${esc(q.text)}”</p>
                  <div class="pas-quote-meta">
                    <span>${q.href ? `<a href="${esc(q.href)}" data-pas-qjump="1"><b>${esc(q.cardTitle)}</b></a>` : `<b>${esc(q.cardTitle)}</b>`} · ${esc(formatStampDate(q.date))}</span>
                    ${q.source !== 'deep' ? `<button type="button" class="pas-quote-del" data-del-q="${esc(q.id)}">지우기</button>` : '<span>깊이 읽기 문장</span>'}
                  </div>
                </li>`).join('')}
            </ul>
          ` : `<p style="margin:18px 0;color:var(--pas-body);font:14.5px/1.75 var(--serif)">아직 적어 둔 문장이 없습니다. 깊이 읽기의 ‘나의 자리’에서 인장을 찍거나, 카드 시트의 문장 아래 ‘이 한 줄 여권에 갈무리’를 누르면 이곳에 조용히 모입니다.</p>`}`;
      } else {
        const diaryText = buildPlainTextDiary(summary);
        bodyHTML = `
          <div class="pas-port-grid">
            <div class="pas-port-card">
              <h3>여권 기록 글로 복사하기</h3>
              <p>찍힌 인장과 남긴 문장을 담백한 텍스트로 복사해 개인 노트나 편지에 간직할 수 있습니다.</p>
              <textarea class="pas-port-ta" id="pasDiaryTa" readonly>${esc(diaryText)}</textarea>
              <div class="pas-port-acts">
                <button type="button" class="cs-btn primary" id="pasCopyDiaryBtn" style="flex:0 0 auto">기록 복사하기</button>
              </div>
              <p class="pas-msg" id="pasDiaryMsg" hidden></p>
            </div>
            <div class="pas-port-card">
              <h3>다른 기기로 여권 옮기기</h3>
              <p>별도 가입 없이 아래 여권 코드나 백업 파일(.json)로 다른 휴대폰·컴퓨터에서 기록을 그대로 이어 볼 수 있습니다.</p>
              <div class="pas-port-acts" style="margin-bottom:10px">
                <button type="button" class="cs-btn" id="pasCopyCodeBtn">여권 코드 복사</button>
                <button type="button" class="cs-btn" id="pasSaveJsonBtn">백업 파일(.json) 저장</button>
                <label class="cs-btn" for="pasLoadJsonIn" style="cursor:pointer">백업 파일 불러오기</label>
                <input type="file" id="pasLoadJsonIn" accept=".json,application/json" hidden>
              </div>
              <textarea class="pas-port-ta" id="pasImportTa" placeholder="다른 기기에서 복사한 'PAS1:...' 여권 코드를 붙여넣고 아래 합치기 단추를 눌러 주세요."></textarea>
              <div class="pas-port-acts">
                <button type="button" class="cs-btn" id="pasMergeCodeBtn">붙여넣은 코드 합치기</button>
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
                <h2 id="pasModalTitle">열한 장 인장첩</h2>
                <p class="pas-hd-prose">${esc(buildVisitedProse(summary.stampedCount))}</p>
              </div>
              <button type="button" class="pas-x" id="pasCloseBtn">닫기</button>
            </div>
            <div class="pas-tabs" role="tablist" aria-label="여권 색인">
              <button type="button" class="pas-tab" role="tab" data-ptab="stamps" aria-selected="${activeTab === 'stamps'}">열한 장 인장</button>
              <span class="pas-tab-sep" aria-hidden="true">|</span>
              <button type="button" class="pas-tab" role="tab" data-ptab="quotes" aria-selected="${activeTab === 'quotes'}">남긴 문장</button>
              <span class="pas-tab-sep" aria-hidden="true">|</span>
              <button type="button" class="pas-tab" role="tab" data-ptab="port" aria-selected="${activeTab === 'port'}">여권 옮기기</button>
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
            cardTitle: IS_DEEP && window.DATA ? getCardTitle(window.DATA.id) : '산책 중 적은 메모',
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
          msg.textContent = '여권 기록을 복사했습니다.';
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
            showPortMsg('여권 코드를 클립보드에 복사했습니다.');
          } catch (e) {
            if (ta) { ta.select(); document.execCommand('copy'); }
            showPortMsg('아래 칸에 생성된 여권 코드를 복사해 주세요.');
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
          showPortMsg(`백업 파일(${name})을 저장했습니다.`);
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
            injectHomeSections();
            showPortMsg('여권 기록을 합쳤습니다.');
          } catch (e) {
            showPortMsg('코드를 읽지 못했습니다. PAS1:... 코드 전체가 맞는지 확인해 주세요.');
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
            injectHomeSections();
            showPortMsg('백업 파일 기록을 합쳤습니다.');
          } catch (e) {
            showPortMsg('올바른 여권 백업(.json) 파일이 아닙니다.');
          }
        };
      }
    };

    renderModalInner();
  }

  function closePassportModal() {
    const bd = document.getElementById('pasBackdrop');
    if (bd) bd.hidden = true;
    document.body.classList.remove('pas-modal-lock');
  }

  /* =========================================================================
   * 8. 초기화 및 비침투 DOM 감시 연결
   * ========================================================================= */
  function boot() {
    document.body.classList.toggle('is-main-site', !IS_DEEP && !IS_BEYOND);
    document.body.classList.toggle('pas-on-deep', IS_DEEP); // 2026-12-24 지훈 님 요청 · 어두운 화면의 깊이 읽기에서 막대와 인장첩만 남색이라, CSS에서 갈색으로 맞추려고 이름을 붙여요
    normalizeHashQueryIfNeeded();

    // 2026-12-12 지훈 님 요청 — 주소의 kid=1은 처음 한 번만 따르고 주소에서 지워요(위 consumeKidFromUrl 설명)
    consumeKidFromUrl();

    if (IS_DEEP && window.DATA && window.DATA.id) {
      recordCardFootprint(window.DATA.id, getUrlParams().get('course') || '');
      const stampBtn = document.getElementById('stampBtn');
      if (stampBtn) {
        stampBtn.addEventListener('click', () => setTimeout(refreshPassportButtons, 80));
      }
    }
    // 2026-12-24 총괄 확인 · 깊이 읽기는 window.DATA가 안 읽혀서(const DATA) 위 조건 안에 있으면 돌지 않았어요. 영화를 열면 막대를 숨기고 닫으면 되살려요
    if (IS_DEEP) {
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

    // 2026-12-24 지훈 님 요청 · 아이판에서 막대의 설명이 어른 말투였어요. 깊이 읽기는 body.kid, 카드 책은 '아이와 함께' 단추의 aria-pressed를 지켜보다가 설명을 바꿔요
    const kidSrc = IS_DEEP ? document.body : (document.getElementById('kid') || document.getElementById('kidBtn'));
    if (kidSrc && window.MutationObserver) {
      new MutationObserver(syncStepperWhy).observe(kidSrc, { attributes: true, attributeFilter: [IS_DEEP ? 'class' : 'aria-pressed'] });
    }

    if (!IS_DEEP && !IS_BEYOND) {
      injectHomeSections();
      injectHubSections();
      enhanceFrontSheetQuote();

      const viewEl = document.getElementById('view');
      if (viewEl && window.MutationObserver) {
        new MutationObserver(() => {
          // 2026-12-12 지훈 님 요청 — 예전엔 화면이 그려질 때마다 아이 모드를 다시 켜서 '아이와 함께'를 끌 수 없었어요
          consumeKidFromUrl();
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
        consumeKidFromUrl(); // 2026-12-12 지훈 님 요청 — 새로 들어온 kid=1만 한 번 따르고 지워요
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
    walkNext,
    ensureData
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
