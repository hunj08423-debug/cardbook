/* -*- coding: utf-8 -*-
 * 전권 탐색 허브 — 단일 무대 집중형 아틀라스 · 열 갈래 전파 길 · 이야기 연결망 (explore-hub.js)
 */
(function () {
  'use strict';
  if (window.ExploreHub) return;

  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));

  let G = null, ATLAS = null, byId = {}, chById = {}, sphColorById = {}, routeById = {}, adj = {};
  let loadingGraph = null, loadingAtlas = null;

  /* 지도 좌상단 반투명 권역 렌즈 프리셋 */
  const LENS_PRESETS = [
    { id: 'world',    t: '세계 전체',       lon: 8.0,   lat: 18.0, zoom: 1.0 },
    { id: 'west_eu',  t: '서유럽·중유럽',   lon: 10.5,  lat: 49.2, zoom: 5.0 },
    { id: 'med_east', t: '지중해·성지',     lon: 24.5,  lat: 37.5, zoom: 3.9 },
    { id: 'korea_ea', t: '한반도·동아시아', lon: 126.9, lat: 36.9, zoom: 8.2 },
    { id: 'am_af',    t: '아메리카·아프리카', lon: -32.0, lat: 8.0, zoom: 1.65 }
  ];

  /* 열 갈래 전파 길 선택 라벨 */
  const SHORT_ROUTE_LABELS = {
    'route-nativity-creche':      '① 성탄 구유 전파',
    'route-braille-touch':        '② 점자·훈맹정음',
    'route-hangeul-bible':        '③ 한문→한글 성경',
    'route-monastic-scriptorium': '④ 사막→수도원 규칙',
    'route-codex-reformation':    '⑤ 인쇄→자국어 성경',
    'route-byzantine-slav':       '⑥ 비잔틴→슬라브 정교',
    'route-east-syriac-silkroad': '⑦ 동방교회 실크로드',
    'route-sacred-music':         '⑧ 4선악보→마태수난곡',
    'route-moravian-atlantic':    '⑨ 보헤미아→모라비안',
    'route-pilgrim-progress':     '⑩ 천로역정 세계번역'
  };

  /* 기본 진입 시 723장 나열 대신 보여주는 3줄 엄선 큐레이션 선반 (각 6장) */
  const CURATED_HUB_SHELVES = [
    {
      title: '빛과 돌, 손끝으로 빚은 성소',
      desc: '색유리 예배당부터 바위를 깎은 교회와 나무로 지은 교회까지',
      ids: ['house-chapelle', 'house-sophia', 'house-lalibela', 'cat-notredame', 'orth-kizhi']
    },
    {
      title: '사막에서 인쇄소까지, 천 년을 건넌 책',
      desc: '양피지 사본과 금속활자, 전쟁 속에서도 지켜 낸 도서관 이야기',
      ids: ['book-sinaiticus', 'book-lindisfarne', 'pr-gutenberg', 'il-kells', 'lib-admont', 'keep-najeeb']
    },
    {
      title: '어둠을 건넌 노래와 이 땅의 이웃들',
      desc: '작은 마을에서 시작된 선율과 곁을 지킨 사람들의 발자취',
      ids: ['sil-chapel', 'hymn-grace', 'res-chambon', 'kor-sorokdo', 'kor-kwon', 'kor-leetaeseok']
    }
  ];

  const PAGE_STEP = 24;

  const STATE = {
    view: 'map',          // 기본 첫 무대: 세계 지도 (Above the fold)
    scope: 'all',
    ch: '',
    era: '',
    region: '',
    sphere: '',
    q: '',
    filtersOpen: false,
    showAllCards: false,
    pageLimit: PAGE_STEP,
    focus: 'sci-meridian',
    lens: 'world',
    routeId: '',
    routeStepIdx: 0,
    mapCam: { lon: 8.0, lat: 18.0, zoom: 1.0 },
    clusterCards: null,
    clusterLabel: '',
    bTier: 'all',
    bCat: '',
    bPlaceSub: '',
    bAud: '',
    inFind: false,      // '찾기' 화면 안에서 그리는 중인지
    findPicked: false,  // 지도에서 점을 눌렀는지 (눌렀을 때만 아래 작은 카드)
    findScroll: false,
    pickLimit: 8,       // 한 곳에 이야기가 많을 때 처음 보여 줄 개수
    bLimit: 24,         // 분야 목록 한 번에 보여 줄 개수
    netTrail: [],       // 연결망에서 지나온 이야기 ('← 앞 이야기'로 돌아가기)
    netLimit: 12        // 연결망 아래 목록을 한 번에 보여 줄 개수
  };
  let PENDING_HP = null; // 예전 '#hub?...' 주소에서 넘어온 지도·분야 상태

  // 찾기 새 화면 (2026-11-29 시안 → 같은 날 기본으로 켬): 넓은 화면 · 그림책 지도 · 엽서 · 영화처럼 보기 · 꼬리잡기.
  // 예전 찾기 화면은 주소에 ?find=old 를 붙이면 볼 수 있어요(이 탭에서만 기억해요). ?find=new 로 다시 새 화면.
  const FIND_NEW = (() => {
    try {
      const m = /(?:^|[?&])find=(new|old)(?:&|$)/.exec(location.search);
      if (m) sessionStorage.setItem('find-new', m[1] === 'new' ? '1' : '0');
      return sessionStorage.getItem('find-new') !== '0';
    } catch (e) { return !/(?:^|[?&])find=old(?:&|$)/.test(location.search); }
  })();
  if (FIND_NEW) document.documentElement.classList.add('find-new');
  // 특집 전시: 새 둘러보기(성경 이야기관·사람관·고고과학관·쉼관, ext/exhibit-halls.js)가 기본이에요.
  // 예전 화면은 주소에 ?hall=old 를 붙이면 볼 수 있고, ?hall=new 로 다시 새 화면이 돼요.
  const HALL_NEW = (() => {
    try {
      const m = /(?:^|[?&])hall=(new|old)(?:&|$)/.exec(location.search);
      if (m) sessionStorage.setItem('hall-new', m[1] === 'new' ? '1' : '0');
      return sessionStorage.getItem('hall-new') !== '0';
    } catch (e) { return !/(?:^|[?&])hall=old(?:&|$)/.test(location.search); }
  })();
  const defaultScope = () => (FIND_NEW ? 'site' : 'all'); // 시안: 읽을 수 있는 이야기만 먼저 (준비 중은 조건에서 켜기)
  if (FIND_NEW) STATE.scope = 'site';
  let FILM = null; // 영화처럼 보기 중일 때의 상태

  const BROWSE_TIERS = [
    { k: 'all', l: '전체' },
    { k: 'best', l: '가장 추천', h: '역사·문화적 의미도 깊고, 처음 만나도 매력 있는 것들이에요.' },
    { k: 'charm', l: '매력적인 입문', h: '가볍게 시작하기 좋은 것들이에요.' },
    { k: 'deep', l: '의미가 깊은', h: '조금 무겁거나 낯설 수 있지만, 알아 두면 오래 남는 것들이에요.' },
    { k: 'must', l: '꼭 만나 보세요', h: '처음 만나는 사람에게 먼저 권하고 싶은 것들이에요.' },
    { k: 'sep', l: '따로 모으기', h: '종교색이 치우쳤거나 전도·변증 느낌이 강해 처음 만나는 분께는 먼저 권하지 않는 것들이에요.' },
    { k: 'caution', l: '주의 표시', h: '이단 연관 논란, 나이 주의, 신학적 논란 안내가 붙은 것들이에요.' }
  ];
  const BROWSE_CATS = [
    { k: '', l: '전체 분야', match: null },
    { k: 'place', l: '가 볼 곳', match: ['가 볼 곳(해외)', '가 볼 곳(국내)'] },
    { k: 'art', l: '그림과 물건', match: ['미술', '물건·골동품', '볼거리'] },
    { k: 'book', l: '책', match: ['서적', '문학', '그림책·동화', '만화·웹툰'] },
    { k: 'craft', l: '절기와 만들기', match: ['절기 음식·풍습', '공예·손으로'] },
    { k: 'music', l: '음악', match: ['음악·뮤지컬'] },
    { k: 'know', l: '알고 보면', match: ['알고 보면'] }
  ];
  const BROWSE_EXCLUDED_GENRES = new Set(['영화', '드라마·다큐']);
  const BROWSE_AUD = { '아이': '아이', '청소년': '청소년', '어른': '관심 적은 어른' };
  const BROWSE_CT = { '이단': ['h', '이단 연관 주의'], '나이': ['w', '나이 주의'], '신학': ['w', '신학 논란'] };
  // 찾기 새 시안: '분야'를 여섯 전시실로 (방마다 대표 작품 하나, 장별로 나눈 작은 방, 맨 아래에 전체 목록)
  const HALLS = {
    place: { no: 1, atmo: '바위를 파서 지은 교회에서 한강 가 선교사 묘원까지', desc: '세계 곳곳과 우리 땅에서 직접 찾아가 볼 수 있는 성당, 수도원, 순례길, 도서관이에요.' },
    art: { no: 2, atmo: '명화 한 점, 이콘 한 장, 장터의 구유 인형까지', desc: '그림과 색유리 창, 채색 필사본, 이콘, 성탄 장터의 볼거리처럼 눈으로 만나는 것들이에요. 이콘이나 필사본 낱장을 살 때 알아 둘 것도 담았어요.' },
    book: { no: 3, atmo: '양피지 사본에서 「강아지똥」까지', desc: '옛 성경 사본과 우리말 성경, 고전 소설과 동화를 모았어요.' },
    craft: { no: 4, atmo: '절기마다 굽는 빵, 손으로 접는 별', desc: '성탄과 부활절을 맞으며 먹고, 꾸미고, 손으로 만들어 온 것들이에요.' },
    music: { no: 5, atmo: '노래 한 곡 뒤에 숨은 사연', desc: '찬송가와 흑인 영가, 수난곡과 오라토리오, 정교회 성가와 우리 노래까지 모았어요.' },
    know: { no: 6, atmo: '알고 나면 다르게 보이는 것들', desc: '달력과 일상 말 속의 성경, 이코노스타시스, 수도원 표어처럼 알아 두면 그림과 장소가 새로 보이는 이야기예요.' }
  };
  const HALL_ROOM_LIM = 6; // 작은 방마다 처음에 보여 줄 카드 수

  let IX_DATA = null;
  async function ensureIndexData() {
    if (IX_DATA) return IX_DATA;
    if (window.IX && window.IX.items) { IX_DATA = window.IX; return IX_DATA; }
    const r = await fetch('data/index.json?v=20261227.1');
    if (!r.ok) throw new Error('index.json failed');
    IX_DATA = await r.json();
    return IX_DATA;
  }

  /* 찾기 새 시안: 여섯 전시실 — 대표 작품은 지금 계절(대림절이면 오늘 열린 창)부터, 없으면 '꼭 만나 보세요'에서 골라요 */
  function hallRank(x) { return x.must ? 0 : x.tier === 'best' ? 1 : x.tier === 'charm' ? 2 : 3; }
  function hallSorted(list) {
    return list.map((e, i) => [e, i]).sort((a, b) => hallRank(a[0][1]) - hallRank(b[0][1]) || a[1] - b[1]).map(p => p[0]);
  }
  function hallSeason() { return SEASON && SEASON.ch ? SEASON : null; }
  function hallCardOf(ix, x) { return (ix.cards && ix.cards[x.card]) || null; }
  function hallEntries(allEntries, cat) { return allEntries.filter(([, x]) => x.tier !== 'sep' && cat.match && cat.match.includes(x.g)); }
  function hallHero(ix, entries) {
    const S = hallSeason();
    if (S && S.todayId) {
      const t = entries.find(([, x]) => x.card === S.todayId);
      if (t) return { e: t, why: 'today' };
    }
    if (S) {
      const sea = hallSorted(entries.filter(([, x]) => (hallCardOf(ix, x) || {}).ch === S.ch && hallRank(x) <= 1));
      if (sea.length) return { e: sea[0], why: 'season' };
    }
    for (const id of (ix.must || [])) {
      const e = entries.find(([i]) => i === id);
      if (e) return { e, why: '' };
    }
    const s = hallSorted(entries);
    return s.length ? { e: s[0], why: '' } : null;
  }
  function hallRooms(ix, entries) {
    const S = hallSeason();
    const chs = {};
    (ix.chapters || []).forEach(c => { chs[c.id] = c; });
    const by = new Map();
    entries.forEach(e => {
      const c = (hallCardOf(ix, e[1]) || {}).ch || '';
      if (!by.has(c)) by.set(c, []);
      by.get(c).push(e);
    });
    const all = [...by.entries()].map(([c, list]) => ({ key: c, ch: chs[c] || null, items: hallSorted(list) }));
    const big = all.filter(r => r.ch && r.items.length >= 3);
    const small = all.filter(r => !(r.ch && r.items.length >= 3));
    const isSea = r => (S && r.ch && r.ch.id === S.ch ? 1 : 0);
    big.sort((a, b) => isSea(b) - isSea(a) || b.items.length - a.items.length || (a.ch.no || 0) - (b.ch.no || 0));
    if (small.length) big.push({ key: 'etc', ch: null, items: hallSorted([].concat(...small.map(r => r.items))) });
    return big;
  }
  function hallStrip(rooms, hero) {
    const out = [];
    const seen = new Set(hero ? [hero[0]] : []);
    const add = e => { if (e && !seen.has(e[0]) && out.length < 5) { out.push(e); seen.add(e[0]); } };
    rooms.forEach(r => add(r.items.find(e => !seen.has(e[0]))));
    rooms.forEach(r => r.items.forEach(add));
    return out;
  }
  function hallImgHTML(ix, x, eager) {
    const c = hallCardOf(ix, x);
    const src = window.MY && window.MY[x.card] ? window.MY[x.card].f : `img/c/${x.card}.webp`;
    return `<img src="${esc(src)}" alt="" loading="${eager ? 'eager' : 'lazy'}" decoding="async" style="object-position:${cvPos(c && c.cv)}">`;
  }
  function hallCautionHTML(x) {
    return (x.ct || []).filter(k => BROWSE_CT[k]).map(k => `<span class="bd ${BROWSE_CT[k][0]}">${BROWSE_CT[k][1]}</span>`).join('');
  }
  function hallKick(hh) {
    const S = hallSeason();
    if (!hh || !S) return '';
    if (hh.why === 'today') {
      const w = windowOf(hh.e[1].card);
      return w && w.date ? `오늘 열린 창 · ${w.date.getMonth() + 1}월 ${w.date.getDate()}일` : `지금은 ${S.k}`;
    }
    return hh.why === 'season' ? `지금은 ${S.k}` : '';
  }
  function renderHallsFrontHTML(ix, allEntries) {
    const S = hallSeason();
    const halls = BROWSE_CATS.filter(c => c.k && HALLS[c.k]).map(c => {
      const entries = hallEntries(allEntries, c);
      const rooms = hallRooms(ix, entries);
      const hero = hallHero(ix, entries);
      return { c, meta: HALLS[c.k], entries, rooms, hero, strip: hallStrip(rooms, hero && hero.e) };
    }).filter(h => h.entries.length && h.hero);
    if (!halls.length) return '<p class="empty">전시실을 불러오지 못했어요.</p>';
    const feat = halls.find(h => h.c.k === (S ? 'craft' : 'place')) || halls[0];
    const kidBtn = document.getElementById('kid');
    const kid = !!(kidBtn && kidBtn.getAttribute('aria-pressed') === 'true');
    const card = (h, big) => {
      const hx = h.hero.e[1];
      const kick = big ? hallKick(h.hero) : '';
      const cap0 = h.strip[0] ? h.strip[0][1].t : '';
      const hc = hallCardOf(ix, hx) || {};
      const q = big ? (kid ? (hc.kq || hc.q) : hc.q) : '';
      return `<article class="fh-hall${big ? ' is-feat' : ''}">
          <button type="button" class="fh-cover" data-hb-cat="${h.c.k}" aria-label="${esc(h.c.l)} 전시실 들어가기">${hallImgHTML(ix, hx, big)}<span class="fh-cover-cap" aria-hidden="true"><small>대표 작품</small>${esc(hx.t)}</span></button>
          <div class="fh-body">
            ${kick ? `<p class="fh-kick">${esc(kick)}</p>` : ''}
            <p class="fh-eye"><b>제${h.meta.no}전시실</b> · ${h.entries.length}가지 · 작은 방 ${h.rooms.length}개</p>
            <h4 class="fh-t"><button type="button" data-hb-cat="${h.c.k}">${esc(h.c.l)}</button></h4>
            <p class="fh-atmo">${esc(h.meta.atmo)}</p>
            <p class="fh-desc">${esc(h.meta.desc)}</p>
            ${q ? `<blockquote class="fh-q">${esc(q)}</blockquote>` : ''}
            <div class="fh-strip" data-fh-strip>${h.strip.map(([id, x]) => `<a class="fh-th" href="#i-${esc(id)}" data-cap="${esc(x.t)}" aria-label="${esc(x.t)}">${hallImgHTML(ix, x, false)}</a>`).join('')}</div>
            <p class="fh-cap" data-fh-cap>${esc(cap0)}</p>
            <button type="button" class="fh-go" data-hb-cat="${h.c.k}">전시실 들어가기 <span aria-hidden="true">→</span></button>
          </div>
        </article>`;
    };
    return `<section class="fh-front" aria-label="여섯 전시실">
        <div class="fw-head">
          <p class="fw-k">여섯 전시실</p>
          <h3>카드 뒤의 작품과 장소를 여섯 방에 걸었어요</h3>
          <p class="fw-sub">방마다 대표 작품 하나와 장별로 나눈 작은 방이 있어요. 전체 목록은 방 맨 아래에 접어 두었어요.</p>
        </div>
        ${card(feat, true)}
        <div class="fh-grid">${halls.filter(h => h !== feat).map(h => card(h, false)).join('')}</div>
      </section>`;
  }
  function renderHallHTML(ix, cat, allEntries, listInner) {
    const meta = HALLS[cat.k];
    const S = hallSeason();
    const entries = hallEntries(allEntries, cat);
    const rooms = hallRooms(ix, entries);
    const hh = hallHero(ix, entries);
    const kidBtn = document.getElementById('kid');
    const kid = !!(kidBtn && kidBtn.getAttribute('aria-pressed') === 'true');
    const open = STATE.bRoomsOpen || {};
    let heroHTML = '';
    if (hh) {
      const [hid, x] = hh.e;
      const c = hallCardOf(ix, x) || {};
      const q = kid ? (c.kq || c.q) : c.q;
      const kick = hallKick(hh) || '이 방의 대표 작품';
      const bd = (x.must ? '<span class="bd m">꼭 만나 보세요</span>' : '')
        + (x.a || []).map(a => `<span class="bd">${BROWSE_AUD[a] || esc(a)}</span>`).join('') + hallCautionHTML(x);
      heroHTML = `<article class="fh-hero">
          <a class="fh-hero-ph" href="#i-${esc(hid)}" aria-label="${esc(x.t)} 자세히 보기">${hallImgHTML(ix, x, true)}</a>
          <div class="fh-hero-tx">
            <p class="fh-kick">${esc(kick)}</p>
            <h4><a href="#i-${esc(hid)}">${esc(x.t)}</a></h4>
            ${x.o && x.o !== x.t ? `<p class="fh-o">${esc(x.o)}</p>` : ''}
            ${x.h ? `<p class="fh-hook">${esc(x.h)}</p>` : ''}
            ${q ? `<blockquote class="fh-q">${esc(q)}</blockquote>` : ''}
            <p class="fh-meta">${esc([x.m, x.p, x.y].filter(Boolean).join(' · '))}</p>
            ${bd ? `<div class="bds">${bd}</div>` : ''}
            <a class="fh-go" href="#i-${esc(hid)}">자세히 보기 <span aria-hidden="true">→</span></a>
          </div>
        </article>`;
    }
    const cardHTML = ([id, x], hide) => `<a class="fh-card" href="#i-${esc(id)}"${hide ? ' hidden' : ''}>
            <span class="fh-ph">${hallImgHTML(ix, x, false)}${x.must ? '<em class="fh-must">꼭 만나 보세요</em>' : ''}</span>
            <span class="fh-tx"><b>${esc(x.t)}</b>${x.h ? `<span>${esc(x.h)}</span>` : ''}<small>${esc([x.p, x.y].filter(Boolean).join(' · '))}</small>${(x.ct || []).some(k => BROWSE_CT[k]) ? `<span class="bds">${hallCautionHTML(x)}</span>` : ''}</span>
          </a>`;
    const roomsHTML = rooms.map(r => {
      const key = `${cat.k}-${r.key}`;
      const isOpen = !!open[key];
      const title = r.ch ? r.ch.t : '그 밖의 것들';
      const m1 = r.ch ? /^[^.?!]*[.?!]/.exec(String(r.ch.intro || '')) : null;
      const sub = r.ch ? (m1 ? m1[0] : String(r.ch.intro || '')) : '여러 장에서 하나둘씩 모았어요.';
      const sea = !!(S && r.ch && r.ch.id === S.ch);
      const extra = r.items.length - HALL_ROOM_LIM;
      return `<section class="fh-room${isOpen ? ' is-open' : ''}" data-fh-room="${esc(key)}"${r.ch && r.ch.color ? ` style="--room:${esc(r.ch.color)}"` : ''}>
          <div class="fh-room-hd">
            <div>
              <h4>${esc(title)}<small>${r.items.length}가지</small>${sea ? `<em class="fh-room-tag">지금은 ${esc(S.k)}</em>` : ''}</h4>
              ${sub ? `<p>${esc(sub)}</p>` : ''}
            </div>
            ${extra > 0 ? `<button type="button" class="fh-more" data-fh-more="${esc(key)}" data-extra="${extra}" aria-expanded="${isOpen}">${isOpen ? '접기' : `＋ ${extra}가지 더 보기`}</button>` : ''}
          </div>
          <div class="fh-row">
            ${r.items.map((e, i) => cardHTML(e, !isOpen && i >= HALL_ROOM_LIM)).join('')}
          </div>
        </section>`;
    }).join('');
    const others = BROWSE_CATS.filter(c => c.k && HALLS[c.k] && c.k !== cat.k);
    return `<section class="fh-hallview" aria-label="${esc(cat.l)} 전시실">
        <div class="fh-hd">
          <button type="button" class="find-cat-back" data-hb-cat="">← 여섯 전시실</button>
          <p class="fh-eye"><b>제${meta.no}전시실</b> · ${entries.length}가지 · 작은 방 ${rooms.length}개</p>
          <h3>${esc(cat.l)}</h3>
          <p class="fh-atmo">${esc(meta.atmo)}</p>
        </div>
        ${heroHTML}
        <div class="fh-rooms">${roomsHTML}</div>
        <details class="fh-all" data-fh-all${STATE.bListOpen ? ' open' : ''}>
          <summary><b>목록으로 모두 보기</b><span>고르는 기준·${cat.k === 'place' ? '지역·' : ''}누구와로 좁혀 볼 수 있어요</span></summary>
          ${listInner}
        </details>
        <nav class="fh-others" aria-label="다른 전시실">
          <span>다른 전시실</span>
          ${others.map(c => `<button type="button" data-hb-cat="${c.k}">제${HALLS[c.k].no}전시실 · ${esc(c.l)}</button>`).join('')}
        </nav>
      </section>`;
  }
  function wireHalls(viewEl) {
    viewEl.querySelectorAll('[data-fh-strip]').forEach(strip => {
      const cap = strip.parentNode.querySelector('[data-fh-cap]');
      if (!cap) return;
      const first = cap.textContent;
      strip.querySelectorAll('.fh-th').forEach(a => {
        const show = () => { cap.textContent = a.dataset.cap || first; };
        a.addEventListener('mouseenter', show);
        a.addEventListener('focus', show);
      });
      strip.addEventListener('mouseleave', () => { cap.textContent = first; });
    });
    viewEl.querySelectorAll('[data-fh-more]').forEach(b => b.onclick = () => {
      const room = b.closest('[data-fh-room]');
      if (!room) return;
      const open = !room.classList.contains('is-open');
      room.classList.toggle('is-open', open);
      room.querySelectorAll('.fh-card').forEach((a, i) => { a.hidden = !open && i >= HALL_ROOM_LIM; });
      b.setAttribute('aria-expanded', String(open));
      b.textContent = open ? '접기' : `＋ ${b.dataset.extra}가지 더 보기`;
      (STATE.bRoomsOpen = STATE.bRoomsOpen || {})[b.dataset.fhMore] = open;
      if (!open) {
        const r = room.getBoundingClientRect();
        if (r.top < 60) window.scrollTo({ top: Math.max(0, r.top + window.scrollY - 84) });
      }
    });
    const all = viewEl.querySelector('[data-fh-all]');
    if (all) all.addEventListener('toggle', () => { STATE.bListOpen = all.open; });
  }
  function scrollToHall(viewEl) {
    const el = viewEl.querySelector('.fh-hallview, .fh-front');
    if (!el) return;
    const r = el.getBoundingClientRect();
    if (r.top < 64 || r.top > window.innerHeight * 0.45) window.scrollTo({ top: Math.max(0, r.top + window.scrollY - 84) });
  }

  function renderHubBrowseHTML() {
    const ix = IX_DATA || window.IX;
    if (!ix || !ix.items) {
      return `<section class="hub-era-box"><p class="hub-loading">둘러보기 목록을 불러오는 중입니다…</p></section>`;
    }
    const qNorm = STATE.q.trim().toLowerCase();
    const allEntries = Object.entries(ix.items).filter(([, x]) => !BROWSE_EXCLUDED_GENRES.has(x.g));
    const catObj = BROWSE_CATS.find(c => c.k === STATE.bCat) || BROWSE_CATS[0];
    const hasCaution = x => (x.ct || []).some(c => BROWSE_CT[c]);

    const rows = allEntries.filter(([, x]) => {
      if (STATE.bTier === 'all' && x.tier === 'sep') return false;
      if (['best', 'deep', 'charm', 'sep'].includes(STATE.bTier) && x.tier !== STATE.bTier) return false;
      if (STATE.bTier === 'must' && !x.must) return false;
      if (STATE.bTier === 'caution' && !hasCaution(x)) return false;
      if (catObj.match && !catObj.match.includes(x.g)) return false;
      if (STATE.bCat === 'place' && STATE.bPlaceSub === 'abroad' && x.g !== '가 볼 곳(해외)') return false;
      if (STATE.bCat === 'place' && STATE.bPlaceSub === 'kr' && x.g !== '가 볼 곳(국내)') return false;
      if (STATE.bAud && !(x.a || []).includes(STATE.bAud)) return false;
      if (qNorm) {
        const hay = [x.t, x.o, x.g, x.m, x.p, x.h].filter(Boolean).join(' ').toLowerCase();
        if (!hay.includes(qNorm)) return false;
      }
      return true;
    });

    const tierMeta = BROWSE_TIERS.find(t => t.k === STATE.bTier) || BROWSE_TIERS[0];
    const sepN = allEntries.filter(([, x]) => x.tier === 'sep').length;
    const imgOf = cid => (window.MY && window.MY[cid] ? window.MY[cid].f : `img/c/${cid}.webp`);

    if (STATE.inFind) {
      const rowHTML = ([id, x]) => {
        const c = ix.cards && ix.cards[x.card];
        const cv = c && c.cv ? c.cv : [50, 50];
        const bd = (x.must ? '<span class="bd m">꼭 만나 보세요</span>' : '')
          + (x.a || []).map(a => `<span class="bd">${BROWSE_AUD[a] || esc(a)}</span>`).join('')
          + (x.ct || []).filter(k => BROWSE_CT[k]).map(k => `<span class="bd ${BROWSE_CT[k][0]}">${BROWSE_CT[k][1]}</span>`).join('');
        return `<li><a class="it" href="#i-${esc(id)}"><span class="it-ic">${c ? `<img loading="lazy" decoding="async" src="${esc(imgOf(x.card))}" alt="" style="object-position:${cv[0]}% ${cv[1]}%">` : ''}</span><span><b>${esc(x.t)}${x.o && x.o !== x.t ? `<span class="it-o">${esc(x.o)}</span>` : ''}</b><span class="it-m">${esc([x.g, x.m, x.y, x.p].filter(Boolean).join(' · '))}</span>${x.h ? `<span class="it-h">${esc(x.h)}</span>` : ''}<span class="bds">${bd}</span></span></a></li>`;
      };
      if (!STATE.bCat) {
        if (FIND_NEW) return renderHallsFrontHTML(ix, allEntries);
        const tiles = BROWSE_CATS.filter(c => c.k).map(c => {
          const n = allEntries.filter(([, x]) => x.tier !== 'sep' && c.match.includes(x.g)).length;
          return `<button type="button" class="find-cat" data-hb-cat="${c.k}"><b>${esc(c.l)}</b><span>${n}가지</span></button>`;
        }).join('');
        return `<section class="find-cats" aria-label="분야 고르기">
          <p class="find-pick-hint find-cats-hint">보고 싶은 분야를 고르면 그 분야만 펼쳐져요.</p>
          <div class="find-cat-grid">${tiles}</div>
        </section>`;
      }
      const lim = STATE.bLimit || 24;
      const opt = (v, l, cur) => `<option value="${v}"${cur === v ? ' selected' : ''}>${esc(l)}</option>`;
      const listInner = `
          <div class="find-cat-opts">
            <label>고르는 기준<select id="hbTierSel">${BROWSE_TIERS.map(t => opt(t.k, t.l, STATE.bTier)).join('')}</select></label>
            ${STATE.bCat === 'place' ? `<label>지역<select id="hbPsubSel">${opt('', '해외·국내 모두', STATE.bPlaceSub)}${opt('kr', '국내', STATE.bPlaceSub)}${opt('abroad', '해외', STATE.bPlaceSub)}</select></label>` : ''}
            <label>누구와<select id="hbAudSel">${opt('', '모두', STATE.bAud)}${Object.keys(BROWSE_AUD).map(a => opt(a, BROWSE_AUD[a], STATE.bAud)).join('')}</select></label>
          </div>
          ${tierMeta.h ? `<p class="af-h">${esc(tierMeta.h)}</p>` : ''}
          <ul class="it-list">${rows.length ? rows.slice(0, lim).map(rowHTML).join('') : '<li><p class="empty">고른 조건에 맞는 항목이 없어요. 기준이나 누구와를 넓혀 보세요.</p></li>'}</ul>
          ${rows.length > lim ? `<button type="button" class="hub-more-btn find-more" id="hbMore">더 보기 (남은 ${rows.length - lim}가지)</button>` : ''}`;
      if (FIND_NEW && HALLS[catObj.k]) return renderHallHTML(ix, catObj, allEntries, listInner);
      return `
        <section class="find-cat-view" aria-label="${esc(catObj.l)}">
          <div class="find-cat-hd">
            <button type="button" class="find-cat-back" data-hb-cat="">← 분야 고르기</button>
            <h3>${esc(catObj.l)}</h3><span>${rows.length}가지</span>
          </div>${listInner}
        </section>`;
    }

    return `
      <section class="leaf" style="border-radius:18px;margin-bottom:22px"><div class="leaf-in">
        <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:baseline;gap:8px;margin-bottom:6px">
          <h2 class="h2" style="margin:0">분야별로 모아 둘러보기</h2>
          <span style="font-size:13px;color:var(--ink3)">책 · 음악 · 그림 · 절기 · 가 볼 곳</span>
        </div>
        <p class="lede" style="margin-top:4px">카드 뒤에 있는 문화유산과 작품·장소를 여섯 분야와 대상별로 추려 볼 수 있어요.</p>

        <div class="af" role="group" aria-label="고르는 기준">
          ${BROWSE_TIERS.map(t => `<button type="button" data-hb-tier="${t.k}" aria-pressed="${STATE.bTier === t.k}">${esc(t.l)}</button>`).join('')}
        </div>
        ${tierMeta.h ? `<p class="af-h">${esc(tierMeta.h)}</p>` : ''}

        <div class="af2" role="group" aria-label="분야">
          <span>분야</span>
          ${BROWSE_CATS.map(c => `<button type="button" data-hb-cat="${c.k}" aria-pressed="${STATE.bCat === c.k}">${esc(c.l)}</button>`).join('')}
        </div>

        ${STATE.bCat === 'place' ? `
        <div class="af2" role="group" aria-label="가 볼 곳 지역 구분">
          <span>지역</span>
          <button type="button" data-hb-psub="" aria-pressed="${!STATE.bPlaceSub}">해외·국내 모두</button>
          <button type="button" data-hb-psub="kr" aria-pressed="${STATE.bPlaceSub === 'kr'}">국내</button>
          <button type="button" data-hb-psub="abroad" aria-pressed="${STATE.bPlaceSub === 'abroad'}">해외</button>
        </div>` : ''}

        <div class="af2" role="group" aria-label="누구와">
          <span>누구와</span>
          <button type="button" data-hb-aud="" aria-pressed="${!STATE.bAud}">모두</button>
          ${Object.keys(BROWSE_AUD).map(a => `<button type="button" data-hb-aud="${a}" aria-pressed="${STATE.bAud === a}">${BROWSE_AUD[a]}</button>`).join('')}
        </div>

        <p class="af-n">${rows.length}가지예요.${STATE.bTier === 'all' && sepN ? ` 따로 모은 ${sepN}가지는 ‘따로 모으기’에 있어요.` : ''}</p>
        <ul class="it-list">
          ${rows.length ? rows.map(([id, x]) => {
            const c = ix.cards && ix.cards[x.card];
            const cv = c && c.cv ? c.cv : [50, 50];
            const bd = (x.must ? '<span class="bd m">꼭 만나 보세요</span>' : '')
              + (x.a || []).map(a => `<span class="bd">${BROWSE_AUD[a] || esc(a)}</span>`).join('')
              + (x.ct || []).filter(k => BROWSE_CT[k]).map(k => `<span class="bd ${BROWSE_CT[k][0]}">${BROWSE_CT[k][1]}</span>`).join('');
            return `<li><a class="it" href="#i-${esc(id)}"><span class="it-ic">${c ? `<img loading="lazy" decoding="async" src="${esc(imgOf(x.card))}" alt="" style="object-position:${cv[0]}% ${cv[1]}%">` : ''}</span><span><b>${esc(x.t)}${x.o && x.o !== x.t ? `<span class="it-o">${esc(x.o)}</span>` : ''}</b><span class="it-m">${esc([x.g, x.m, x.y, x.p].filter(Boolean).join(' · '))}</span>${x.h ? `<span class="it-h">${esc(x.h)}</span>` : ''}<span class="bds">${bd}</span></span></a></li>`;
          }).join('') : '<li><p class="empty">고른 조건에 맞는 항목이 없어요. 분야나 누구와 조건을 넓혀 보세요.</p></li>'}
        </ul>
      </div></section>`;
  }

  /* 고지도풍 짧은 도시명 추출 (최대 6자 이내) */
  const SHORT_PLACE_BY_SITE = {
    jerusalem: '예루살렘', ketef_hinnom: '예루살렘', bethphage: '올리브산', bethlehem: '베들레헴',
    marsaba: '마르사바', qumran: '쿰란', nazareth: '나사렛', tiberias: '갈릴리', madaba: '마다바',
    sinai: '시나이', alexandria: '알렉산드리아', cairo_coptic: '카이로', wadi_natrun: '와디나트룬',
    st_anthony: '안토니우스', oxyrhynchus: '옥시링쿠스', fayum_egypt: '파윰', maaloula: '마알룰라',
    qalat_siman: '칼라트시만', dura_europos: '두라', qadisha: '카디샤', mor_gabriel: '미디야트',
    qaraqosh: '카라코시', jolfa_stephanos: '졸파', lalibela: '랄리벨라', aksum: '악숨',
    garima: '가리마', gondar: '곤다르', lake_tana: '타나호', addis_ababa: '아디스아바바',
    tibhirine: '티비린', ouarzazate: '와르자자트', lambarene: '람바레네', tonj: '톤즈',
    makonde: '탄자니아', zambezi: '잠베지', capetown: '케이프타운',
    istanbul: '이스탄불', istanbul_chora: '이스탄불', goreme: '괴레메', myra: '미라',
    caesarea_cap: '카이세리', nicosia: '키프로스', athos: '아토스산', meteora: '메테오라',
    patmos: '파트모스', chios: '키오스섬', corfu: '코르푸섬', hosios_loukas: '보이오티아',
    athens: '아테네', thessaloniki: '테살로니키', rila: '릴라', boyana: '소피아',
    studenica: '스투데니차', belgrade: '베오그라드', decani: '데차니', gracanica: '그라차니차',
    ohrid: '오흐리드', dubrovnik: '두브로브니크', voronet: '보로네츠', maramures: '마라무레슈',
    mtskheta: '므츠헤타', tbilisi: '트빌리시', gergeti: '카즈베기', gelati: '쿠타이시',
    vardzia: '바르지아', guria: '구리아', yerevan: '예레반', khor_virap: '코르비랍',
    geghard: '게가르드', tatev: '타테브', noratus: '노라투스', haghpat: '하그파트',
    kyiv: '키이우', kolomyia: '콜로미야', poltava: '폴타바', moscow: '모스크바',
    sergiev_posad: '세르기예프', st_petersburg: '페테르부르크', novgorod: '노브고로드',
    ferapontov: '페라폰토프', kizhi: '키지섬', valaam: '발라암', solovki: '솔로베츠키',
    kem_white_sea: '백해', sarov: '사로프', kazan: '카잔', yasnaya_polyana: '툴라',
    ekibastuz: '카자흐스탄', tallinn: '탈린', krakow: '크라쿠프', wieliczka: '비엘리치카',
    czestochowa: '쳉스토호바', warsaw: '바르샤바', oswiecim: '아우슈비츠',
    rome: '로마', vatican: '바티칸', genzano: '젠차노', subiaco: '수비아코',
    montecassino: '몬테카시노', naples: '나폴리', nola: '놀라', matera: '마테라',
    bari: '바리', monreale: '몬레알레', orvieto: '오르비에토', assisi: '아시시',
    greccio: '그레초', siena: '시에나', arezzo: '아레초', la_verna: '라베르나',
    vallombrosa: '발롬브로사', florence: '피렌체', bologna: '볼로냐', reggio_emilia: '레조',
    ravenna: '라벤나', padua: '파도바', venice: '베네치아', solferino: '솔페리노',
    milan: '밀라노', sacra_san_michele: '피에몬테', val_pellice: '펠리체', varallo: '바랄로',
    madrid: '마드리드', escorial: '에스코리알', alcala: '알칼라', avila: '아빌라',
    silos: '실로스', liebana: '리에바나', santiago: '산티아고', barcelona: '바르셀로나',
    montserrat: '몬세라트', manresa: '만레사', elche: '엘체', seville: '세비야',
    cadiz: '카디스', fatima: '파티마',
    paris: '파리', paris_chapelle: '생트샤펠', coupvray: '쿠브레', chantilly: '샹티이',
    amiens: '아미앵', reims: '랭스', arras_artois: '아르투아', lisieux: '리지외',
    mont_saint_michel: '몽생미셸', chartres: '샤르트르', orleans: '오를레앙', tours: '투르',
    angers: '앙제', saint_emilion: '생테밀리옹', rocamadour: '로카마두르', conques: '콩크',
    albi: '알비', carcassonne: '카르카손', lourdes: '루르드', le_puy: '르퓌',
    chambon: '르샹봉', mialet: '세벤', nimes: '님', aigues_mortes: '에그모르트',
    marseille: '마르세유', vence: '방스', nice: '니스', grande_chartreuse: '샤르트뢰즈',
    cluny: '클뤼니', taize: '테제', beaune: '본', vezelay: '베즐레', fontenay: '퐁트네',
    ronchamp: '롱샹', colmar: '콜마르', waldersbach: '보주', mont_ste_odile: '생트오딜',
    strasbourg: '스트라스부르', rennes: '렌', guernsey: '건지섬', ypres: '이프르',
    mons_borinage: '보리나주', ghent: '헨트', antwerp: '안트베르펜', mechelen: '메헬렌',
    brussels: '브뤼셀', leuven: '루뱅', amsterdam: '암스테르담', haarlem: '하를럼',
    rotterdam_leiden: '레이던', deventer: '데벤터', geneva: '제네바', basel: '바젤',
    zurich: '취리히', einsiedeln: '아인지델른', st_gallen: '장크트갈렌', maienfeld: '마이엔펠트',
    mogno: '모뇨', konstanz: '콘스탄츠', ottobeuren: '오토보이렌', wies: '비스',
    oberammergau: '오버아머가우', munich: '뮌헨', augsburg: '아우크스부르크', ulm: '울름',
    maulbronn: '마울브론', rossdorf: '로스도르프', nuremberg: '뉘른베르크', mainz: '마인츠',
    bingen: '빙겐', marburg: '마르부르크', aachen: '아헨', cologne: '쾰른',
    kaiserswerth: '카이저스베르트', barmen: '바르멘', munster: '뮌스터', hildesheim: '힐데스하임',
    lauscha: '라우샤', eisenach: '아이제나흐', erfurt: '에르푸르트', leipzig: '라이프치히',
    wittenberg: '비텐베르크', dresden: '드레스덴', seiffen: '자이펜', herrnhut: '헤른후트',
    potsdam_berlin: '베를린', hamburg: '함부르크', lubeck: '뤼베크', greifswald: '그라이프스발트',
    salzburg: '잘츠부르크', st_radegund: '라데군트', admont: '아드몬트', melk: '멜크',
    vienna: '빈', prague: '프라하', brno: '브르노', london: '런던', brighton: '브라이턴',
    canterbury: '캔터베리', salisbury: '솔즈베리', wells: '웰스', brixham: '브릭섬',
    bristol: '브리스틀', tintern: '틴턴', gloucester: '글로스터', hereford: '헤리퍼드',
    oxford: '옥스퍼드', olney: '올니', bedford: '베드퍼드', cambridge: '케임브리지',
    ely: '엘리', little_gidding: '리틀기딩', norwich: '노리치', epworth: '엡워스',
    eyam: '이암', manchester: '맨체스터', fountains: '파운틴스', lindisfarne: '린디스판',
    edinburgh: '에든버러', iona: '아이오나섬', huntly: '스코틀랜드', dublin: '더블린',
    christiansfeld: '유틀란트', jutland: '유틀란트', copenhagen: '코펜하겐', borgund: '보르군',
    lillehammer: '릴레함메르', stockholm: '스톡홀름', uppsala: '웁살라', monsteras: '칼마르',
    varmland: '베름란드', helsinki: '헬싱키',
    cavendish_pei: '캐번디시', plymouth_ma: '플리머스', cambridge_ma: '보스턴',
    concord_ma: '콩코드', hancock_ma: '핸콕', new_york: '뉴욕', mount_holly: '뉴저지',
    philadelphia: '필라델피아', bethlehem_pa: '베들레헴', lancaster_pa: '랭커스터',
    maryland_shore: '메릴랜드', cleveland: '클리블랜드', chicago: '시카고', boscobel_wi: '위스콘신',
    collegeville_mn: '미네소타', iowa: '아이오와', nashville: '내슈빌', savannah_ga: '서배너',
    americus_ga: '조지아', selma_al: '셀마', jacksonville_fl: '잭슨빌', tarpon_springs: '플로리다',
    new_orleans: '뉴올리언스', eureka_springs: '오자크', oklahoma: '오클라호마',
    san_antonio: '샌안토니오', goshen_ut: '유타', los_angeles: '로스앤젤레스',
    san_francisco: '샌프란시스코', sitka: '싯카', molokai: '몰로카이섬',
    mexico_city: '멕시코시티', san_miguel_mx: '산미겔', taxco: '탁스코', tabasco: '타바스코',
    antigua_gt: '안티구아', san_salvador: '산살바도르', las_lajas: '이피알레스', cusco: '쿠스코',
    amazon_br: '아마존', san_ignacio: '산이그나시오', christchurch: '크라이스트처치',
    seoul_jeongdong: '정동', seoul_myeongdong: '명동', seoul_yakhyeon: '약현·서소문',
    seoul_jongno: '종로', seoul_jangchung: '장충동', seoul_yanghwajin: '양화진',
    seoul_sinchon: '신촌', seoul_sangdo: '상도동', seoul_seocho: '서초', seoul_jingwan: '진관동',
    incheon: '인천', bucheon: '부천', ganghwa_eup: '강화도', ganghwa_onsuri: '강화 온수리',
    chonjinam: '천진암', jeamri: '제암리', hongcheon: '홍천', pungsuwon: '풍수원',
    wonju: '원주', taebaek: '태백', baeron: '제천 배론', okcheon: '옥천',
    gongseri: '아산 공세리', solmoe: '당진 솔뫼', haemi: '서산 해미', hongseong: '홍성',
    iksan_nabawi: '익산 나바위', iksan_dudong: '익산 두동', gunsan: '군산', jeonju: '전주',
    gimje: '김제', gwangju: '광주 양림동', mokpo: '목포', sinan: '신안', sorokdo: '소록도',
    yeosu: '여수', andong: '안동', waegwan: '왜관', daegu: '대구', geochang: '거창',
    miryang: '밀양', busan: '부산', geoje: '거제', jeju_seongan: '제주', jeju_yongsu: '제주 용수',
    haeju: '해주', pyongyang: '평양', jeongju: '정주', tumen_border: '두만강',
    yongjeong: '북간도 용정', shenyang: '선양', beijing: '베이징', weihsien: '산둥',
    xian: '시안', dunhuang: '둔황', macau: '마카오', puli_tw: '푸리',
    san_fernando_ph: '산페르난도', kolkata: '콜카타', kerala: '케랄라', isfahan: '이스파한',
    nagasaki: '나가사키', okinawa: '오키나와', osaka_ibaraki: '오사카', kobe: '고베',
    yokohama: '요코하마', tokyo: '도쿄', asahikawa: '아사히카와'
  };

  function shortPlaceName(n) {
    if (!n) return '';
    if (n.site_key && SHORT_PLACE_BY_SITE[n.site_key]) {
      const s = SHORT_PLACE_BY_SITE[n.site_key];
      return s.length > 6 ? s.slice(0, 6) : s;
    }
    let raw = (n.place_label || n.place || '').split('·').pop().replace(/\([^)]*\)/g, '').trim();
    raw = raw.replace(/^(전북|전남|경북|경남|충북|충남|강원|경기|제주)\s+/, '');
    const tok = raw.split(/\s+/)[0] || raw;
    return tok.length > 6 ? tok.slice(0, 6) : tok;
  }

  /* 개별 카드용 깔끔한 회갈색 단 한 줄 장소 표기 (예: '독일 자이펜', '이탈리아 볼로냐', '전남 소록도') */
  function cleanPlaceLine(n) {
    if (!n) return '';
    if (n.lat == null) return '보편 전통';
    const raw = String(n.place_label || n.place || '').replace(/\([^)]*\)/g, '').trim();
    if (!raw) return '보편 전통';
    const parts = raw.split('·').map(s => s.trim()).filter(Boolean);
    const country = parts[0] || '';
    const city = (n.site_key && SHORT_PLACE_BY_SITE[n.site_key]) ? SHORT_PLACE_BY_SITE[n.site_key] : shortPlaceName(n);
    if (!country) return city || raw;
    if (country === '한국' && parts[1]) {
      const provMatch = /^(서울|인천|부산|대구|광주|대전|제주|경기|강원|충북|충남|전북|전남|경북|경남|평양|황해|평북|함북|북간도)/.exec(parts[1]);
      if (provMatch) {
        const prov = provMatch[1];
        if (city && !city.startsWith(prov)) return `${prov} ${city}`;
        return city || parts[1];
      }
    }
    if (!city || city === country || country.includes(city)) return country;
    if (city.includes(country)) return city;
    return `${country} ${city}`;
  }

  /* 개별 카드용 호기심을 끄는 짧은 한 줄 부제 (예: '1726년 · 촛불로 도는 나무 탑') */
  function cleanShortYear(n) {
    if (!n || !n.yearLabel) return '';
    let y = String(n.yearLabel).replace(/\([^)]*\)/g, '').split('·')[0].trim();
    y = y.replace(/\s*(착공|초연지|첫 기록|필사|설립|부임|내한|활동|찬송 작시|영어 신약|시나이 반출|루터 수도원|소록도 봉사|모곡학교|남수단.*|현 성당)$/g, '').trim();
    if (y === '전통 절기') return '';
    return y;
  }

  function cleanCardSub(n) {
    const yr = cleanShortYear(n);
    const hook = String(n.sub || n.q || n.setName || '').trim();
    if (yr && hook) return `${yr} · ${hook}`;
    return hook || yr;
  }

  async function ensureGraph() {
    if (G) return G;
    if (!loadingGraph) {
      loadingGraph = fetch('data/hub-graph.json?v=20261227.1').then(r => {
        if (!r.ok) throw new Error('hub-graph ' + r.status);
        return r.json();
      }).then(data => {
        G = data;
        byId = {}; chById = {}; sphColorById = {}; routeById = {}; adj = {};
        (G.chapters || []).forEach(c => { chById[c.id] = c; });
        (G.cultureSpheres || []).forEach(s => { sphColorById[s.id] = s.color; });
        G.historicalRoutes = []; /* 열 갈래 전파 길: 고증 위험으로 공개본에서 내림 (2026-11-30) */
        (G.nodes || []).forEach(n => { byId[n.id] = n; adj[n.id] = []; });
        (G.edges || []).forEach(e => {
          const h = e.hist || null;
          if (adj[e.a] && byId[e.b]) {
            const isHist = !!h;
            const histDir = h ? (h.from === e.a ? 'out' : 'in') : 'none';
            const fromN = h ? byId[h.from] : null;
            const toN = h ? byId[h.to] : null;
            adj[e.a].push({
              id: e.b, node: byId[e.b], bi: !!e.bi,
              isHist, histDir,
              histWhy: h ? h.why : '',
              histSpan: (fromN && toN) ? `${fromN.yearLabel || fromN.year} → ${toN.yearLabel || toN.year}` : '',
              dir: isHist ? (histDir === 'out' ? '역사 계승 →' : '전래 뿌리 ←') : '함께 읽기',
              label: e.la
            });
          }
          if (adj[e.b] && byId[e.a]) {
            const isHist = !!h;
            const histDir = h ? (h.from === e.b ? 'out' : 'in') : 'none';
            const fromN = h ? byId[h.from] : null;
            const toN = h ? byId[h.to] : null;
            adj[e.b].push({
              id: e.a, node: byId[e.a], bi: !!e.bi,
              isHist, histDir,
              histWhy: h ? h.why : '',
              histSpan: (fromN && toN) ? `${fromN.yearLabel || fromN.year} → ${toN.yearLabel || toN.year}` : '',
              dir: isHist ? (histDir === 'out' ? '역사 계승 →' : '전래 뿌리 ←') : '함께 읽기',
              label: e.lb
            });
          }
        });
        Object.keys(adj).forEach(k => {
          adj[k].sort((x, y) => (Number(y.isHist) - Number(x.isHist)) || ((y.node.deep ? 1 : 0) - (x.node.deep ? 1 : 0)));
        });
        if (!byId[STATE.focus]) STATE.focus = 'adv-calendar';
        return G;
      });
    }
    return loadingGraph;
  }

  function decodeDeltaRing(arr, invScale) {
    const pts = [];
    let x = 0, y = 0;
    for (let i = 0; i < arr.length; i += 2) {
      x += arr[i];
      y += arr[i + 1];
      pts.push([x * invScale, y * invScale]);
    }
    return pts;
  }

  async function ensureAtlas() {
    if (ATLAS) return ATLAS;
    if (!loadingAtlas) {
      loadingAtlas = fetch('data/world-atlas.json').then(r => {
        if (!r.ok) throw new Error('world-atlas ' + r.status);
        return r.json();
      }).then(raw => {
        const inv = 1 / (raw.scale || 100);
        raw._countries = (raw.countries || []).map(c => ({
          id: c.id,
          ko: c.ko || '',
          c: c.c || 0,
          lp: c.lp || [0, 0],
          bb: c.bb || [-180, -90, 180, 90],
          polys: (c.p || []).map(poly => poly.map(ring => decodeDeltaRing(ring, inv)))
        }));
        raw._lakes = (raw.lakes || []).map(ring => decodeDeltaRing(ring, inv));
        raw._hiKorea = ((raw.hiCoasts && raw.hiCoasts.korea) || []).map(line => decodeDeltaRing(line, inv));
        raw._hiLevant = ((raw.hiCoasts && raw.hiCoasts.levant_aegean) || []).map(line => decodeDeltaRing(line, inv));
        ATLAS = raw;
        return ATLAS;
      });
    }
    return loadingAtlas;
  }

  function parseHubHash() {
    const raw = decodeURIComponent(location.hash.slice(1));
    if (!raw.startsWith('hub')) return null;
    const qIdx = raw.indexOf('?');
    const params = new URLSearchParams(qIdx >= 0 ? raw.slice(qIdx + 1) : '');
    return {
      focus: params.get('focus') || '',
      view: params.get('view') || '',
      ch: params.get('ch') || '',
      era: params.get('era') || '',
      region: params.get('region') || '',
      sphere: params.get('sphere') || '',
      zoom: params.get('zoom') || '',
      lens: params.get('lens') || '',
      route: params.get('route') || ''
    };
  }

  function cityZoomFor(n) {
    if (!n || n.lat == null) return 1.0;
    if (n.region === 'korea_asia' && n.lon >= 124 && n.lon <= 132) return 8.6;
    if (n.region === 'west_eu' || n.region === 'cent_east_eu' || n.region === 'south_med') return 6.8;
    if (n.region === 'east_ortho' || n.region === 'mena_af') return 5.6;
    return 4.8;
  }

  function routeStopZoomFor(rt, n) {
    const base = (rt && rt.cam && rt.cam.zoom) ? rt.cam.zoom * 1.45 : 3.2;
    if (n && n.region === 'korea_asia') return Math.max(base, 5.2);
    return Math.min(6.2, Math.max(2.9, base));
  }

  function sameSiteNodesFor(node, pool) {
    if (!node || node.lat == null) return [];
    const sk = node.site_key;
    return (pool || G.nodes).filter(x => x.lat != null && (sk ? x.site_key === sk : x.place_label === node.place_label));
  }

  function focusCityOnAtlas(cid, viewEl) {
    const n = byId[cid];
    if (!n) return;
    STATE.focus = cid;
    STATE.view = 'map';
    STATE.routeId = '';
    STATE.pageLimit = PAGE_STEP;
    if (n.lat != null && n.lon != null) {
      STATE.lens = '';
      STATE.mapCam = { lon: n.lon, lat: n.lat, zoom: cityZoomFor(n) };
      const siblings = sameSiteNodesFor(n, filterNodes());
      STATE.clusterCards = siblings.length > 1 ? siblings : null;
      STATE.clusterLabel = siblings.length > 1 ? cleanPlaceLine(n) : '';
    } else {
      STATE.lens = 'world';
      STATE.mapCam = { lon: 8.0, lat: 18.0, zoom: 1.0 };
      STATE.clusterCards = null;
      STATE.clusterLabel = '';
    }
    if (viewEl) {
      drawHubDOM(viewEl).then(() => {
        if (n.lat == null) {
          const shelf = document.getElementById('hubGlobalShelf');
          if (shelf) shelf.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        } else {
          const sec = document.getElementById('hubAtlasSection');
          if (sec) sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      });
    }
  }

  function filterNodes() {
    if (!G) return [];
    const toks = STATE.q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return G.nodes.filter(n => {
      if (STATE.scope === 'site' && !n.inSite) return false;
      if (STATE.scope === 'deep' && !n.deep) return false;
      if (STATE.scope === 'beyond' && !n.beyond) return false;
      if (STATE.scope === 'new4v' && n.inSite) return false;
      if (STATE.ch && n.ch !== STATE.ch) return false;
      if (STATE.era && n.era !== STATE.era) return false;
      if (STATE.region && n.region !== STATE.region) return false;
      if (STATE.sphere && n.sphere_id !== STATE.sphere) return false;
      if (toks.length) {
        // 2026-12-27 지훈 님 요청. 본관 색인의 같은 카드 ID에서 분류 태그를 읽는다.
        const tags = (typeof IX !== 'undefined' ? IX : IX_DATA)?.cards?.[n.id]?.tags || [];
        const hay = `${tags.join(' ')} ${n.id} ${n.t} ${n.sub} ${n.setName} ${n.place_label || n.place} ${n.culture_sphere || ''} ${n.geo_context || ''} ${n.yearLabel}`.toLowerCase();
        if (!toks.every(t => hay.includes(t))) return false;
      }
      return true;
    });
  }

  function cardHref(n) {
    if (n.deep) return n.deep;
    if (n.beyond && !n.inSite) return `beyond.html#${n.id}`;
    if (n.inSite) return `#c-${n.id}`;
    return `#hub?focus=${n.id}`;
  }

  /* =========================================================================
   * 1. 이야기 연결망 (Force-Directed Network Canvas)
   * ========================================================================= */
  let netCleanup = null;
  function mountNetworkCanvas(box, filtered, onSelectNode) {
    if (netCleanup) { netCleanup(); netCleanup = null; }
    const canvas = box && box.querySelector('canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    const fSet = new Set(filtered.map(n => n.id));
    if (byId[STATE.focus]) {
      fSet.add(STATE.focus);
      (adj[STATE.focus] || []).forEach(nb => fSet.add(nb.id));
    }
    let simNodes = [...fSet].map(id => byId[id]).filter(Boolean);
    simNodes.sort((a, b) => (a.id === STATE.focus ? -1 : b.id === STATE.focus ? 1 : (b.deg - a.deg)));
    if (simNodes.length > 230) simNodes = simNodes.slice(0, 230);
    const simSet = new Set(simNodes.map(n => n.id));

    const pos = {};
    simNodes.forEach((n, idx) => {
      const ang = ((n.chNo - 1) / (G.chapters.length || 12)) * Math.PI * 2 + ((idx % 11) - 5) * 0.045;
      const r = 75 + ((idx * 37) % 165);
      pos[n.id] = { x: Math.cos(ang) * r, y: Math.sin(ang) * r, vx: 0, vy: 0, node: n };
    });
    if (pos[STATE.focus]) { pos[STATE.focus].x = 0; pos[STATE.focus].y = 0; }
    const simEdges = G.edges.filter(e => simSet.has(e.a) && simSet.has(e.b));

    let cam = { x: 0, y: 0, k: 1.0 }, dragging = false, dragMoved = false, lastPt = { x: 0, y: 0 }, hoverId = '', ticks = 0, raf = 0;

    function resize() {
      const r = canvas.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.max(1, Math.round(r.width * dpr));
      canvas.height = Math.max(1, Math.round(r.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resize();
    const ro = new ResizeObserver(() => { resize(); draw(); });
    ro.observe(canvas);

    function stepPhysics() {
      if (ticks > 130) return;
      ticks++;
      const arr = Object.values(pos);
      for (let i = 0; i < arr.length; i++) {
        const a = arr[i];
        const targetAng = ((a.node.chNo - 1) / (G.chapters.length || 12)) * Math.PI * 2;
        const tx = a.node.id === STATE.focus ? 0 : Math.cos(targetAng) * 155;
        const ty = a.node.id === STATE.focus ? 0 : Math.sin(targetAng) * 155;
        a.vx += (tx - a.x) * 0.012; a.vy += (ty - a.y) * 0.012;
        for (let j = i + 1; j < arr.length; j++) {
          const b = arr[j], dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy + 1;
          if (d2 < 2600) { const f = 52 / d2; a.vx -= dx * f; a.vy -= dy * f; b.vx += dx * f; b.vy += dy * f; }
        }
      }
      simEdges.forEach(e => {
        const a = pos[e.a], b = pos[e.b]; if (!a || !b) return;
        const dx = b.x - a.x, dy = b.y - a.y, dist = Math.hypot(dx, dy) || 1;
        const want = (e.a === STATE.focus || e.b === STATE.focus) ? 92 : 125;
        const f = (dist - want) * 0.018, fx = (dx / dist) * f, fy = (dy / dist) * f;
        a.vx += fx; a.vy += fy; b.vx -= fx; b.vy -= fy;
      });
      arr.forEach(p => { if (p.node.id === STATE.focus) { p.x = 0; p.y = 0; return; } p.vx *= 0.78; p.vy *= 0.78; p.x += p.vx; p.y += p.vy; });
    }

    function hitNode(sx, sy) {
      const r = canvas.getBoundingClientRect();
      const wx = (sx - r.width / 2 - cam.x) / cam.k, wy = (sy - r.height / 2 - cam.y) / cam.k;
      let best = null, bestD = 16 / cam.k;
      for (const p of Object.values(pos)) { const d = Math.hypot(p.x - wx, p.y - wy); if (d < bestD) { bestD = d; best = p.node; } }
      return best;
    }

    function draw() {
      const r = canvas.getBoundingClientRect(), W = r.width, H = r.height;
      ctx.clearRect(0, 0, W, H);
      ctx.save();
      ctx.translate(W / 2 + cam.x, H / 2 + cam.y);
      ctx.scale(cam.k, cam.k);
      const egoSet = new Set([STATE.focus, ...(adj[STATE.focus] || []).map(x => x.id)]);
      simEdges.forEach(e => {
        const a = pos[e.a], b = pos[e.b]; if (!a || !b) return;
        const isEgo = e.a === STATE.focus || e.b === STATE.focus;
        const isHist = !!e.hist;
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
        if (isEgo) {
          ctx.strokeStyle = isHist ? '#ff8b6a' : 'rgba(229, 214, 180, 0.65)';
          ctx.lineWidth = (isHist ? 2.3 : 1.4) / cam.k;
          if (!isHist) ctx.setLineDash([4 / cam.k, 3 / cam.k]); else ctx.setLineDash([]);
        } else {
          ctx.strokeStyle = isHist ? 'rgba(255, 148, 114, 0.28)' : 'rgba(210,198,174,0.14)';
          ctx.lineWidth = 0.9 / cam.k;
          ctx.setLineDash([]);
        }
        ctx.stroke();
        ctx.setLineDash([]);
      });
      Object.values(pos).forEach(p => {
        const n = p.node, ch = chById[n.ch] || { color: '#5b6c8f' };
        const isFocus = n.id === STATE.focus, isNb = egoSet.has(n.id), isHov = n.id === hoverId;
        const rad = isFocus ? 10.5 : (n.beyond ? 7.2 : (n.deep ? 5.8 : 4.2));
        ctx.beginPath(); ctx.arc(p.x, p.y, rad, 0, Math.PI * 2);
        ctx.fillStyle = ch.color;
        ctx.globalAlpha = (isFocus || isNb || isHov) ? 1.0 : 0.58;
        ctx.fill();
        if (isFocus || n.beyond || n.deep) {
          ctx.lineWidth = isFocus ? 2.8 : 1.4;
          ctx.strokeStyle = isFocus ? '#fff8dc' : (n.beyond ? '#ff7b66' : '#e7c574');
          ctx.stroke();
        }
        if (isFocus || isNb || isHov) {
          ctx.globalAlpha = 1;
          ctx.font = `${isFocus ? '700 12px' : '500 11px'} "IBM Plex Sans KR", sans-serif`;
          ctx.fillStyle = isFocus ? '#fff8dc' : '#eae1cf';
          ctx.textAlign = 'center';
          ctx.fillText(n.t.length > 14 ? n.t.slice(0, 13) + '…' : n.t, p.x, p.y - rad - 5);
        }
      });
      ctx.globalAlpha = 1;
      ctx.restore();
    }

    function loop() { stepPhysics(); draw(); if (ticks <= 130) raf = requestAnimationFrame(loop); }
    raf = requestAnimationFrame(loop);

    canvas.addEventListener('pointerdown', ev => { dragging = true; dragMoved = false; lastPt = { x: ev.clientX, y: ev.clientY }; try { canvas.setPointerCapture(ev.pointerId); } catch (e) {} });
    canvas.addEventListener('pointermove', ev => {
      const rect = canvas.getBoundingClientRect();
      if (dragging) {
        const dx = ev.clientX - lastPt.x, dy = ev.clientY - lastPt.y;
        if (Math.hypot(dx, dy) > 3) dragMoved = true;
        cam.x += dx; cam.y += dy; lastPt = { x: ev.clientX, y: ev.clientY }; draw();
      } else {
        const hit = hitNode(ev.clientX - rect.left, ev.clientY - rect.top), nid = hit ? hit.id : '';
        if (nid !== hoverId) { hoverId = nid; canvas.style.cursor = nid ? 'pointer' : 'grab'; draw(); }
      }
    });
    canvas.addEventListener('pointerup', ev => {
      if (!dragging) return; dragging = false;
      if (!dragMoved) { const rect = canvas.getBoundingClientRect(), hit = hitNode(ev.clientX - rect.left, ev.clientY - rect.top); if (hit) onSelectNode(hit.id); }
    });
    canvas.addEventListener('wheel', ev => { ev.preventDefault(); cam.k = Math.max(0.45, Math.min(3.0, cam.k * (ev.deltaY < 0 ? 1.12 : 0.89))); draw(); }, { passive: false });
    box.querySelector('[data-z-in]').onclick = () => { cam.k = Math.min(3, cam.k * 1.22); draw(); };
    box.querySelector('[data-z-out]').onclick = () => { cam.k = Math.max(0.45, cam.k / 1.22); draw(); };
    box.querySelector('[data-z-reset]').onclick = () => { cam = { x: 0, y: 0, k: 1 }; ticks = 80; loop(); };
    netCleanup = () => { cancelAnimationFrame(raf); ro.disconnect(); };
  }


  /* =========================================================================
   * 찾기 새 시안 (?find=new): 여섯 갈래 산책을 지도 위에서 '영화처럼 보기' + 지도 '크게 보기'
   * ========================================================================= */
  let COURSES = null, loadingCourses = null;
  function ensureCourses() {
    if (COURSES) return Promise.resolve(COURSES);
    if (!loadingCourses) {
      loadingCourses = fetch('data/curated-courses.json?v=5')
        .then(r => (r.ok ? r.json() : null))
        .then(d => {
          COURSES = ((d && d.courses) || []).filter(c => (c.steps || []).some(st => byId[st.id] && byId[st.id].lat != null));
          return COURSES;
        })
        .catch(() => { COURSES = []; return COURSES; });
    }
    return loadingCourses;
  }
  function cvPos(cv) { return Array.isArray(cv) ? `${cv[0]}% ${cv[1]}%` : '50% 50%'; }

  function renderFindWalksHTML(list) {
    if (!list.length) return '';
    return `<div class="fw-head">
        <p class="fw-k">영화처럼 보기</p>
        <h3>여섯 갈래 산책을 지도 위에서</h3>
        <p class="fw-sub">하나를 고르면 지도가 이야기에서 이야기로 날아가요. 한 갈래에 1분쯤 걸려요.</p>
      </div>
      <div class="fw-grid">${list.map(c => `<button type="button" class="fw-card${c.featured ? ' is-feat' : ''}" data-film-course="${esc(c.id)}">
          <span class="fw-img"><img src="${esc(c.coverImg)}" alt="" loading="lazy" style="object-position:${cvPos(c.coverCv)}"><span class="fw-play" aria-hidden="true">▶</span></span>
          <span class="fw-tx">
            ${c.featured && c.seasonalNote ? `<em>${esc(c.seasonalNote)}</em>` : ''}
            <small>산책 ${esc(c.roman)} · ${esc(c.countKo)}</small>
            <b>${esc(c.title)}</b>
            <span>${esc(c.atmosphere)}</span>
          </span>
        </button>`).join('')}</div>`;
  }
  function renderFilmPickHTML(list) {
    return `<div class="ffp-hd"><b>어느 산책을 볼까요?</b><button type="button" class="ffp-x" data-ffp-close aria-label="닫기">✕</button></div>
      <div class="ffp-list">${list.map(c => `<button type="button" data-film-course="${esc(c.id)}"><span class="ffp-th"><img src="${esc(c.coverImg)}" alt="" loading="lazy" style="object-position:${cvPos(c.coverCv)}"></span><span><small>산책 ${esc(c.roman)} · ${esc(c.countKo)}</small><b>${esc(c.title)}</b></span></button>`).join('')}</div>`;
  }

  // 크게 보기: 지도를 화면 가득 (되면 브라우저 전체 화면까지). 휴대폰처럼 전체 화면이 안 되는 곳은 화면 가득 채우기만.
  function isMapFull(sec) { return !!(sec && sec.classList.contains('is-full')); }
  function setMapFull(sec, on, real) {
    if (!sec) return;
    sec.classList.toggle('is-full', !!on);
    document.body.classList.toggle('find-map-lock', !!on);
    const b = sec.querySelector('[data-map-full]');
    if (b) { b.setAttribute('aria-pressed', String(!!on)); b.textContent = on ? '✕ 작게 보기' : '⤢ 크게 보기'; }
    if (on && real && document.fullscreenEnabled && !document.fullscreenElement && sec.requestFullscreen) {
      try { const pr = sec.requestFullscreen(); if (pr && pr.catch) pr.catch(() => {}); } catch (e) {}
    }
    if (!on && document.fullscreenElement === sec && document.exitFullscreen) {
      try { const pr = document.exitFullscreen(); if (pr && pr.catch) pr.catch(() => {}); } catch (e) {}
    }
    const host = sec.querySelector('#hubInspectorHost');
    if (host && on) host.scrollTop = 0;
  }
  function leaveMapFull() {
    document.body.classList.remove('find-map-lock');
    const fe = document.fullscreenElement;
    if (fe && fe.id === 'hubAtlasSection' && document.exitFullscreen) {
      try { const pr = document.exitFullscreen(); if (pr && pr.catch) pr.catch(() => {}); } catch (e) {}
    }
  }
  document.addEventListener('fullscreenchange', () => {
    // 브라우저 전체 화면을 Esc로 끄면 크게 보기도 함께 꺼요 (영화처럼 보기 중이면 영화는 이어져요)
    const sec = document.getElementById('hubAtlasSection');
    if (!document.fullscreenElement && sec && isMapFull(sec) && !FILM) setMapFull(sec, false);
    const fs = document.querySelector('.find-film [data-ff-fs]');
    if (fs) { const on = !!document.fullscreenElement; fs.setAttribute('aria-pressed', String(on)); fs.textContent = on ? '전체 화면 끄기' : '전체 화면'; }
  });
  document.addEventListener('keydown', ev => {
    if (ev.key !== 'Escape' || FILM) return;
    const sec = document.getElementById('hubAtlasSection');
    if (sec && isMapFull(sec) && !document.fullscreenElement) setMapFull(sec, false);
  });

  function seasonBannerHTML() {
    const S = SEASON;
    if (!S || !S.ch) return '';
    const isAdv = S.k === '대림절';
    if (S.collapsed) {
      return `<button type="button" class="fs-pill${isAdv || S.k === '사순절' ? ' is-violet' : ''}" data-season-expand aria-expanded="false">지금은 ${esc(S.k)}${S.todayId ? ' · 오늘 열린 창' : ''} <span aria-hidden="true">▾</span></button>`;
    }
    const today = S.todayId ? byId[S.todayId] : null;
    const opened = S.todayIdx >= 0 ? S.days.slice(0, S.todayIdx + 1).filter(d => d.id) : [];
    const md = d => `${d.getMonth() + 1}월 ${d.getDate()}일`;
    const chName = (chById[S.ch] && chById[S.ch].t) || '';
    return `<p class="fs-k${isAdv || S.k === '사순절' ? ' is-violet' : ''}">지금은 ${esc(S.k)}${isAdv && S.todayIdx >= 0 ? ` · ${S.todayIdx + 1}일째` : ''}</p>
      <p class="fs-sub">${S.on ? `‘${esc(chName)}’ 이야기 ${S.count}편이 빛나고 있어요.` : `‘${esc(chName)}’ 이야기 ${S.count}편이 기다리고 있어요.`}</p>
      ${today ? `<button type="button" class="fs-today" data-season-today="${esc(today.id)}">
        <span class="fs-th">${today.img && !today.typ ? `<img src="${esc(today.img)}" alt="" style="object-position:${cvPos(today.cv)}">` : ''}</span>
        <span class="fs-tx"><small>오늘 열린 창 · ${md(S.days[S.todayIdx].date)}</small><b>${esc(today.t)}</b></span>
      </button>` : ''}
      <div class="fs-row">
        ${opened.length > 1 ? `<button type="button" class="fs-link" data-season-past aria-expanded="false">지난 창 ${opened.length - 1}개</button>` : ''}
        <button type="button" class="fs-link" data-season-toggle aria-pressed="${S.on}">${S.on ? '빛 끄기' : '다시 빛내기'}</button>
        <button type="button" class="fs-link" data-season-collapse aria-expanded="true">접기</button>
      </div>
      ${opened.length > 1 ? `<div class="fs-past" hidden>${opened.slice(0, -1).reverse().map(d => `<button type="button" data-season-go="${esc(d.id)}"><small>${md(d.date)}</small><span>${esc(byId[d.id].t)}</span></button>`).join('')}</div>` : ''}
      ${today ? '<p class="fs-hint">내일은 어떤 창이 열릴까요?</p>' : ''}`;
  }

  function wireSeasonBanner(sec, ctrl, refresh) {
    const box = sec.querySelector('#findSeason');
    if (!box) return;
    ensureSeason().then(S => {
      if (!document.body.contains(box)) return;
      if (!S || !S.ch) { box.hidden = true; return; }
      if (S.collapsed === undefined) S.collapsed = (sec.clientWidth || window.innerWidth) < 1100;
      const paint = () => {
        box.innerHTML = seasonBannerHTML();
        box.hidden = false;
        box.classList.toggle('is-collapsed', !!S.collapsed);
        const ex = box.querySelector('[data-season-expand]');
        if (ex) ex.onclick = () => { S.collapsed = false; paint(); };
        const cl = box.querySelector('[data-season-collapse]');
        if (cl) cl.onclick = () => { S.collapsed = true; paint(); };
        const go = id => {
          const n = byId[id];
          if (!n) return;
          STATE.focus = id;
          STATE.findPicked = true;
          STATE.clusterCards = null;
          STATE.clusterLabel = '';
          STATE.pickLimit = 8;
          if (refresh) refresh();
          if (n.lat != null && ctrl && ctrl.flyTo) {
            const W = sec.clientWidth || window.innerWidth;
            ctrl.flyTo(n.lon, n.lat, Math.max(STATE.mapCam.zoom, 4.6), { dur: 900, dx: W >= 720 ? -Math.min(220, W * 0.14) : 0 });
          } else if (ctrl) ctrl.redraw();
        };
        box.querySelectorAll('[data-season-today], [data-season-go]').forEach(b => b.onclick = () => go(b.dataset.seasonToday || b.dataset.seasonGo));
        const tg = box.querySelector('[data-season-toggle]');
        if (tg) tg.onclick = () => { S.on = !S.on; paint(); if (ctrl) ctrl.redraw(); };
        const past = box.querySelector('[data-season-past]'), list = box.querySelector('.fs-past');
        if (past && list) past.onclick = () => { list.hidden = !list.hidden; past.setAttribute('aria-expanded', String(!list.hidden)); };
      };
      paint();
      if (ctrl) ctrl.redraw();
    });
  }

  function wireFindNewMap(viewEl, sec, ctrl, refresh) {
    if (!sec) return;
    wireSeasonBanner(sec, ctrl, refresh);
    const fullBtn = sec.querySelector('[data-map-full]');
    if (fullBtn) fullBtn.onclick = () => setMapFull(sec, !isMapFull(sec), true);
    const pick = sec.querySelector('#findFilmPick');
    const filmBtn = sec.querySelector('[data-film-open]');
    const closePick = () => { if (pick) pick.hidden = true; if (filmBtn) filmBtn.setAttribute('aria-expanded', 'false'); };
    const startCourse = id => {
      const c = (COURSES || []).find(x => x.id === id);
      if (c) openFilm(c, sec, ctrl);
    };
    if (filmBtn && pick) filmBtn.onclick = () => {
      if (!pick.hidden) { closePick(); return; }
      ensureCourses().then(list => {
        if (!document.body.contains(pick)) return;
        pick.innerHTML = renderFilmPickHTML(list);
        pick.hidden = false;
        filmBtn.setAttribute('aria-expanded', 'true');
        pick.querySelectorAll('[data-film-course]').forEach(b => b.onclick = () => { closePick(); startCourse(b.dataset.filmCourse); });
        const x = pick.querySelector('[data-ffp-close]');
        if (x) x.onclick = closePick;
      });
    };
    const walks = viewEl.querySelector('#findWalks');
    if (walks) ensureCourses().then(list => {
      if (!document.body.contains(walks)) return;
      walks.innerHTML = renderFindWalksHTML(list);
      walks.querySelectorAll('[data-film-course]').forEach(b => b.onclick = () => startCourse(b.dataset.filmCourse));
    });
  }

  function closeFilm() {
    if (!FILM) return;
    const f = FILM;
    FILM = null;
    clearTimeout(f.timer);
    document.removeEventListener('keydown', f.onKey, true);
    if (f.el && f.el.parentNode) f.el.remove();
    if (f.sec) {
      f.sec.classList.remove('is-film');
      if (!f.wasFull) setMapFull(f.sec, false);
    }
    if (f.ctrl && f.ctrl.redraw) f.ctrl.redraw();
  }

  // 영화처럼 보기: 깊이 읽기의 '영화처럼 보기'처럼, 지도가 산책의 장소에서 장소로 날아가고 사진·자막이 바뀌어요.
  function openFilm(course, sec, ctrl) {
    closeFilm();
    const steps = (course.steps || []).filter(st => byId[st.id] && byId[st.id].lat != null);
    if (!steps.length || !ctrl || !sec) return;
    const reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    const kidBtn = document.getElementById('kid');
    const kid = !!(kidBtn && kidBtn.getAttribute('aria-pressed') === 'true');
    const wasFull = isMapFull(sec);
    setMapFull(sec, true);
    sec.classList.add('is-film');
    const host = sec.querySelector('.hub-atlas-grid') || sec;
    const el = document.createElement('div');
    el.className = 'find-film';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('aria-label', `영화처럼 보기 · ${course.title}`);
    el.innerHTML = `
      <div class="ff-top">
        <span class="ff-title">산책 ${esc(course.roman)} · ${esc(course.title)}</span>
        <div class="ff-prog" aria-hidden="true">${steps.map(() => '<i><b></b></i>').join('')}</div>
        ${document.fullscreenEnabled ? '<button type="button" class="ff-btn" data-ff-fs aria-pressed="false">전체 화면</button>' : ''}
        <button type="button" class="ff-btn" data-ff-x>닫기 ✕</button>
      </div>
      <figure class="ff-photo"><img alt=""></figure>
      <div class="ff-cap" aria-live="polite"></div>
      <div class="ff-ctrl">
        <button type="button" class="ff-btn" data-ff-prev aria-label="앞 이야기">◀</button>
        <button type="button" class="ff-btn" data-ff-play aria-pressed="true">멈춤</button>
        <button type="button" class="ff-btn" data-ff-next aria-label="다음 이야기">▶</button>
        <a class="ff-btn ff-open" data-ff-open href="#" hidden>이 이야기 펼치기</a>
      </div>`;
    host.appendChild(el);
    const f = { course, steps, stops: steps.map(st => st.id), idx: -1, playing: true, timer: 0, el, sec, ctrl, wasFull, remain: 0, startAt: 0, hold: 0 };
    FILM = f;
    const $ = q => el.querySelector(q);
    const img = $('.ff-photo img'), cap = $('.ff-cap'), open = $('[data-ff-open]'), playBtn = $('[data-ff-play]');
    const prog = [...el.querySelectorAll('.ff-prog i')];
    const narrow = () => (sec.clientWidth || window.innerWidth) < 760;
    const offs = () => {
      const W = sec.clientWidth || window.innerWidth, H = sec.clientHeight || window.innerHeight;
      return narrow() ? { dx: 0, dy: -H * 0.02 } : { dx: -W * 0.19, dy: -H * 0.13 };
    };
    const fitAll = () => ctrl.fitTo(steps.map(st => byId[st.id]), Object.assign({ fw: narrow() ? 0.72 : 0.48, fh: narrow() ? 0.26 : 0.42, dur: reduce ? 300 : 1700 }, offs()));
    const syncPlay = () => {
      playBtn.setAttribute('aria-pressed', String(f.playing));
      playBtn.textContent = f.playing ? '멈춤' : '이어 보기';
      el.classList.toggle('is-paused', !f.playing);
    };
    const setProg = () => prog.forEach((pEl, i) => {
      pEl.className = i < f.idx ? 'done' : (i === f.idx ? 'cur' : '');
      const bar = pEl.firstElementChild;
      if (bar) { bar.style.animation = 'none'; void bar.offsetWidth; bar.style.animation = ''; bar.style.animationDuration = `${f.hold}ms`; }
    });
    const schedule = ms => {
      clearTimeout(f.timer);
      f.startAt = performance.now();
      f.remain = ms;
      if (f.playing) f.timer = setTimeout(() => go(f.idx + 1), ms);
    };
    const showPhoto = (src, cv) => {
      img.classList.remove('on');
      if (!src) return;
      const pre = new Image();
      pre.onload = pre.onerror = () => {
        if (FILM !== f) return;
        img.src = src;
        img.style.objectPosition = cvPos(cv);
        img.style.animationDuration = `${f.hold + 2500}ms`;
        void img.offsetWidth;
        img.classList.add('on');
      };
      pre.src = src;
    };
    const intro = () => {
      f.idx = -1;
      f.hold = 5200;
      setProg();
      el.classList.add('is-intro');
      el.classList.remove('is-end');
      showPhoto(course.coverImg, course.coverCv);
      cap.innerHTML = `<p class="ff-k">${esc(course.seasonalNote || `여섯 갈래 산책 · 산책 ${course.roman}`)}</p>
        <h3>${esc(course.title)}</h3>
        <p class="ff-why">${esc(course.desc || course.atmosphere || '')}</p>
        <p class="ff-meta">${esc(course.countKo || `${steps.length}편`)} · 지도 위에서 1분쯤</p>`;
      open.hidden = true;
      fitAll();
      ctrl.redraw();
      schedule(f.hold);
    };
    const end = () => {
      f.idx = steps.length;
      f.playing = false;
      syncPlay();
      clearTimeout(f.timer);
      setProg();
      el.classList.add('is-end');
      el.classList.remove('is-intro');
      showPhoto(course.coverImg, course.coverCv);
      cap.innerHTML = `<p class="ff-k">산책을 마쳤어요</p>
        <h3>${esc(course.title)}</h3>
        <div class="ff-end">${steps.map((st, k) => `<button type="button" data-ff-goto="${k}"><span class="ff-th"><img src="${esc(st.img || byId[st.id].img || '')}" alt="" loading="lazy" style="object-position:${cvPos(st.cv)}"></span><span>${esc(st.title || byId[st.id].t)}</span></button>`).join('')}</div>
        <p class="ff-meta">보고 싶은 이야기를 누르면 그 자리로 돌아가요. <button type="button" class="ff-link" data-ff-again>처음부터 다시 보기</button></p>`;
      cap.querySelectorAll('[data-ff-goto]').forEach(b => b.onclick = () => go(Number(b.dataset.ffGoto)));
      const again = cap.querySelector('[data-ff-again]');
      if (again) again.onclick = () => { f.playing = true; syncPlay(); go(0); };
      open.hidden = true;
      fitAll();
    };
    const go = i => {
      if (FILM !== f) return;
      clearTimeout(f.timer);
      if (i < 0) { intro(); return; }
      if (i >= steps.length) { end(); return; }
      f.idx = i;
      el.classList.remove('is-intro', 'is-end');
      const st = steps[i], n = byId[st.id];
      const q = kid ? (st.kq || st.q) : st.q;
      const why = (kid && st.kwhy) || st.why; // 2026-12-24 지훈 님 요청 · 아이판에서 막대의 설명이 어른 말투였어요. 물음(q)처럼 아이판에서는 아이용 설명을 보여 주고, 머무는 시간도 보이는 글을 따라요
      f.hold = Math.max(9000, Math.min(15000, 6500 + ((why || '').length + (q || '').length) * 55));
      setProg();
      cap.innerHTML = `<p class="ff-k">${i + 1} / ${steps.length} · ${esc(st.place || cleanPlaceLine(n))}</p>
        <h3>${esc(st.title || n.t)}</h3>
        ${why ? `<p class="ff-why">${esc(why)}</p>` : ''}
        ${q ? `<p class="ff-q">“${esc(q)}”</p>` : ''}`;
      showPhoto(st.img || n.img, st.cv || n.cv);
      open.hidden = false;
      open.href = st.hasDeep && st.deepHref ? st.deepHref : (st.frontHref || cardHref(n));
      const near = [steps[i - 1], steps[i + 1]].filter(Boolean).map(s2 => byId[s2.id])
        .some(m => m && Math.hypot(m.lon - n.lon, m.lat - n.lat) < 4);
      ctrl.flyTo(n.lon, n.lat, near ? 6.2 : 4.6, Object.assign({ dur: reduce ? 300 : 2300, arc: !reduce }, offs()));
      schedule(f.hold);
    };
    f.go = k => go(k);
    playBtn.onclick = () => {
      if (f.idx >= steps.length) { f.playing = true; syncPlay(); go(0); return; }
      f.playing = !f.playing;
      syncPlay();
      if (f.playing) {
        f.startAt = performance.now();
        f.timer = setTimeout(() => go(f.idx + 1), Math.max(900, f.remain));
      } else {
        clearTimeout(f.timer);
        f.remain = Math.max(0, f.remain - (performance.now() - f.startAt));
      }
    };
    $('[data-ff-prev]').onclick = () => go(f.idx - 1);
    $('[data-ff-next]').onclick = () => go(f.idx + 1);
    $('[data-ff-x]').onclick = closeFilm;
    const fsBtn = $('[data-ff-fs]');
    if (fsBtn) fsBtn.onclick = () => {
      try {
        if (document.fullscreenElement) { const pr = document.exitFullscreen(); if (pr && pr.catch) pr.catch(() => {}); }
        else if (sec.requestFullscreen) { const pr = sec.requestFullscreen(); if (pr && pr.catch) pr.catch(() => {}); }
      } catch (e) {}
    };
    open.addEventListener('click', () => closeFilm()); // 링크는 그대로 따라가요
    f.onKey = ev => {
      if (FILM !== f) return;
      const tag = (ev.target && ev.target.tagName) || '';
      if (/INPUT|TEXTAREA|SELECT/.test(tag)) return;
      if (ev.key === 'Escape') { ev.preventDefault(); closeFilm(); }
      else if (ev.key === 'ArrowRight') { ev.preventDefault(); go(f.idx + 1); }
      else if (ev.key === 'ArrowLeft') { ev.preventDefault(); go(f.idx - 1); }
      else if (ev.key === ' ' && !(ev.target && ev.target.closest && ev.target.closest('button, a'))) { ev.preventDefault(); playBtn.click(); }
    };
    document.addEventListener('keydown', f.onKey, true);
    syncPlay();
    intro();
    setTimeout(() => { try { playBtn.focus({ preventScroll: true }); } catch (e) {} }, 60);
  }

  /* 찾기 > 연결망 (2026-11-29): 이야기 하나를 가운데 두고, 이어진 이야기만 둥글게 보여 줘요.
   * 안쪽 고리 = 바로 이어진 이야기(이름 표시), 바깥 고리 = 그 이야기들과 또 이어진 이야기(작은 점).
   * 점이나 아래 목록을 누르면 그 이야기가 가운데로 옮겨 와요. 끌기·확대는 쓰지 않아요. */
  function mountFindNet(viewEl, startId) {
    if (netCleanup) { netCleanup(); netCleanup = null; }
    const box = viewEl.querySelector('#hubCanvasBox');
    const host = viewEl.querySelector('#findNetHost');
    const canvas = box && box.querySelector('canvas');
    if (!canvas || !host || !byId[startId]) return;
    const ctx = canvas.getContext('2d');
    const tip = box.querySelector('.find-net-tip');
    const backBtn = box.querySelector('[data-net-back]');
    const FF = (getComputedStyle(document.documentElement).getPropertyValue('--sans') || '').trim() || 'sans-serif';
    const reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    const DUR = 480;
    let W = 1, H = 1, small = false, shown = null, from = null, t0 = 0, raf = 0, hoverId = '', downPt = null;

    const offY = () => (small ? -8 : -6);
    const fontOf = bold => bold ? `700 ${small ? 13 : 15}px ${FF}` : `500 ${small ? 11.5 : 12.5}px ${FF}`;
    function mix(hex, k) {
      const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
      if (!m) return hex || '#8a9bc4';
      const v = parseInt(m[1], 16), c = [v >> 16 & 255, v >> 8 & 255, v & 255], to = [255, 248, 220];
      return `rgb(${c.map((x, i) => Math.round(x + (to[i] - x) * k)).join(',')})`;
    }
    function cut(t, max) { const a = [...String(t || '')]; return a.length > max ? a.slice(0, max - 1).join('') + '…' : a.join(''); }

    function resize() {
      const r = canvas.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
      W = Math.max(1, r.width); H = Math.max(1, r.height); small = W < 560;
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function layoutFor(cid) {
      const nodes = {}, edges = [];
      nodes[cid] = { x: 0, y: 0, ring: 0, ang: Math.PI / 2 };
      const nb1 = netNbs(cid).slice(0, small ? 14 : 22);
      const n1 = nb1.length;
      const rx1 = W * (small ? 0.30 : 0.28), ry1 = H * 0.30;
      const rx2 = W * (small ? 0.43 : 0.42), ry2 = H * 0.43;
      const per2 = small || n1 > 14 ? 2 : 4;
      nb1.forEach((nb, i) => {
        const ang = -Math.PI / 2 + (i / Math.max(1, n1)) * Math.PI * 2;
        nodes[nb.id] = { x: Math.cos(ang) * rx1, y: Math.sin(ang) * ry1, ring: 1, ang };
        edges.push({ a: cid, b: nb.id, kind: nb.isHist ? 'hist' : 'calm' });
      });
      nb1.forEach(nb => {
        const base = nodes[nb.id].ang;
        const kids = netNbs(nb.id).filter(x => !nodes[x.id]).slice(0, per2);
        const spread = Math.min(0.11, (Math.PI * 2 / Math.max(1, n1)) / (kids.length + 1));
        kids.forEach((k, j) => {
          const ang = base + (j - (kids.length - 1) / 2) * spread;
          const jig = j % 2 ? 1.05 : 0.97;
          nodes[k.id] = { x: Math.cos(ang) * rx2 * jig, y: Math.sin(ang) * ry2 * jig, ring: 2, ang };
          edges.push({ a: nb.id, b: k.id, kind: 'far' });
        });
      });
      const labels = placeLabels(cid, nodes, nb1);
      // 바깥 고리의 작은 점이 이름표를 가리지 않게, 이름표 자리에 걸친 점은 빼요.
      Object.keys(nodes).forEach(id => {
        const p = nodes[id];
        if (p.ring === 2 && labels.some(l => p.x > l.box.x0 - 6 && p.x < l.box.x1 + 6 && p.y > l.box.y0 - 6 && p.y < l.box.y1 + 6)) delete nodes[id];
      });
      return { cid, nodes, edges: edges.filter(ed => nodes[ed.a] && nodes[ed.b]), labels };
    }

    // 이름표 자리 잡기: 겹치는 이름은 숨기고(가리키면 보여요) 아래 목록에서 모두 보여 줘요.
    function placeLabels(cid, nodes, nb1) {
      const out = [], boxes = [];
      const clash = (b, self) => boxes.some(o => o.id !== self && !(b.x1 < o.x0 || b.x0 > o.x1 || b.y1 < o.y0 || b.y0 > o.y1));
      const minX = -W / 2 + 6, maxX = W / 2 - 6;
      ctx.font = fontOf(true);
      const ct = cut(byId[cid].t, small ? 14 : 22), cw = ctx.measureText(ct).width;
      const cy = (small ? 11 : 13) + 19;
      const cbx = { x0: -cw / 2 - 4, x1: cw / 2 + 4, y0: cy - 15, y1: cy + 4 };
      boxes.push(cbx, { x0: -17, x1: 17, y0: -17, y1: 17 });
      out.push({ id: cid, text: ct, x: 0, y: cy, align: 'center', bold: true, box: cbx });
      nb1.forEach(nb => { const p = nodes[nb.id]; if (p) boxes.push({ id: nb.id, x0: p.x - 8, x1: p.x + 8, y0: p.y - 8, y1: p.y + 8 }); });
      ctx.font = fontOf(false);
      const h = small ? 13 : 14;
      nb1.forEach(nb => {
        const p = nodes[nb.id], n = byId[nb.id];
        if (!p || !n) return;
        const text = cut(n.t, small ? 9 : 13), w = ctx.measureText(text).width;
        const c = Math.cos(p.ang), sn = Math.sin(p.ang);
        const align = c > 0.3 ? 'left' : (c < -0.3 ? 'right' : 'center');
        let lx = p.x + c * 11;
        const ly = p.y + sn * 11 + (sn > 0.3 ? h * 0.85 : (sn < -0.3 ? -h * 0.1 : h * 0.35));
        let x0 = align === 'left' ? lx : (align === 'right' ? lx - w : lx - w / 2);
        if (x0 < minX) { lx += minX - x0; x0 = minX; }
        if (x0 + w > maxX) { lx -= x0 + w - maxX; x0 = maxX - w; }
        const b = { x0: x0 - 3, x1: x0 + w + 3, y0: ly - h, y1: ly + 4 };
        if (clash(b, nb.id)) return;
        boxes.push(b);
        out.push({ id: nb.id, text, x: lx, y: ly, align, box: b });
      });
      return out;
    }

    function edgeLine(ed, a, b, al) {
      if (al <= 0.02) return;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
      if (ed.kind === 'hist') { ctx.strokeStyle = `rgba(255,139,106,${0.95 * al})`; ctx.lineWidth = 2.2; }
      else if (ed.kind === 'calm') { ctx.strokeStyle = `rgba(229,214,180,${0.55 * al})`; ctx.lineWidth = 1.3; ctx.setLineDash([4, 4]); }
      else { ctx.strokeStyle = `rgba(210,198,174,${0.2 * al})`; ctx.lineWidth = 0.9; }
      ctx.stroke(); ctx.setLineDash([]);
    }
    function dot(id, p, ring, al, hov) {
      const n = byId[id];
      if (!n || !p || al <= 0.02) return;
      const col = (chById[n.ch] || {}).color || '#5b6c8f';
      const r = ring === 0 ? (small ? 11 : 13) : (ring === 1 ? (hov ? 8.5 : 6.5) : (hov ? 5.5 : 3.6));
      ctx.globalAlpha = al * (ring === 2 && !hov ? 0.75 : 1) * (FIND_NEW && ring > 0 && !hasStoryPage(n) ? 0.5 : 1);
      ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fillStyle = mix(col, ring === 0 ? 0.12 : (ring === 1 ? 0.3 : 0.5));
      ctx.fill();
      if (ring === 0) { ctx.lineWidth = 3; ctx.strokeStyle = '#fff8dc'; ctx.stroke(); }
      else if (ring === 1) { ctx.lineWidth = 1.5; ctx.strokeStyle = hov ? '#fff8dc' : 'rgba(255,248,220,0.55)'; ctx.stroke(); }
      ctx.globalAlpha = 1;
    }
    function nameTag(lb, dx, dy, al) {
      ctx.globalAlpha = al;
      ctx.font = fontOf(!!lb.bold);
      ctx.textAlign = lb.align; ctx.textBaseline = 'alphabetic';
      ctx.lineJoin = 'round'; ctx.lineWidth = 3.5; ctx.strokeStyle = 'rgba(12,15,28,0.88)';
      ctx.strokeText(lb.text, lb.x + dx, lb.y + dy);
      ctx.fillStyle = (lb.bold || lb.id === hoverId) ? '#fff8dc' : '#e6dcc6';
      ctx.fillText(lb.text, lb.x + dx, lb.y + dy);
      ctx.globalAlpha = 1;
    }

    function draw(now) {
      const t = from ? Math.min(1, ((now || performance.now()) - t0) / DUR) : 1;
      const e = 1 - Math.pow(1 - t, 3);
      const L = shown;
      ctx.clearRect(0, 0, W, H);
      ctx.save();
      ctx.translate(W / 2, H / 2 + offY());
      const P = {};
      const fc = from && (from.nodes[L.cid] || { x: 0, y: 0 });
      Object.keys(L.nodes).forEach(id => {
        const b = L.nodes[id];
        if (!from) { P[id] = { x: b.x, y: b.y, al: 1 }; return; }
        const a = from.nodes[id];
        const s0 = a || fc;
        P[id] = { x: s0.x + (b.x - s0.x) * e, y: s0.y + (b.y - s0.y) * e, al: a ? 1 : e };
      });
      if (from && t < 1) {
        const fa = 1 - e;
        from.edges.forEach(ed => { if (L.nodes[ed.a] && L.nodes[ed.b]) return; edgeLine(ed, from.nodes[ed.a], from.nodes[ed.b], fa); });
        Object.keys(from.nodes).forEach(id => { if (!L.nodes[id]) dot(id, from.nodes[id], from.nodes[id].ring, fa, false); });
      }
      L.edges.forEach(ed => { const a = P[ed.a], b = P[ed.b]; if (a && b) edgeLine(ed, a, b, Math.min(a.al, b.al)); });
      [2, 1, 0].forEach(ring => Object.keys(L.nodes).forEach(id => { if (L.nodes[id].ring === ring) dot(id, P[id], ring, P[id].al, id === hoverId); }));
      const la = from ? Math.max(0, (e - 0.55) / 0.45) : 1;
      if (la > 0) L.labels.forEach(lb => { const p = P[lb.id], b0 = L.nodes[lb.id]; if (p && b0) nameTag(lb, p.x - b0.x, p.y - b0.y, la); });
      ctx.restore();
      if (t >= 1) { from = null; raf = 0; } else raf = requestAnimationFrame(draw);
    }
    function start(fromLayout) {
      cancelAnimationFrame(raf);
      from = reduce ? null : fromLayout;
      t0 = performance.now();
      raf = requestAnimationFrame(draw);
    }

    function hitAt(sx, sy) {
      if (!shown) return '';
      const x = sx - W / 2, y = sy - (H / 2 + offY());
      let best = '', bestD = 1e9;
      Object.keys(shown.nodes).forEach(id => {
        const p = shown.nodes[id], tol = p.ring === 0 ? 18 : (p.ring === 1 ? 14 : 10);
        const d = Math.hypot(p.x - x, p.y - y);
        if (d < tol && d < bestD) { bestD = d; best = id; }
      });
      if (best) return best;
      const lb = shown.labels.find(l => x >= l.box.x0 && x <= l.box.x1 && y >= l.box.y0 && y <= l.box.y1);
      return lb ? lb.id : '';
    }
    function hideTip() { if (tip) tip.hidden = true; }
    function showTip(id, sx, sy) {
      if (!tip || !id || shown.labels.some(l => l.id === id)) { hideTip(); return; }
      const n = byId[id];
      const meta = [cleanPlaceLine(n), cleanShortYear(n)].filter(Boolean).join(' · ');
      tip.innerHTML = `<b>${esc(n.t)}</b>${meta ? `<small>${esc(meta)}</small>` : ''}`;
      tip.hidden = false;
      const tw = tip.offsetWidth || 180, th = tip.offsetHeight || 44;
      tip.style.left = `${Math.round(Math.min(W - tw - 8, Math.max(8, sx + 14)))}px`;
      tip.style.top = `${Math.round(sy - th - 12 < 8 ? sy + 16 : sy - th - 12)}px`;
    }

    function go(id, push) {
      if (!byId[id] || !shown || id === shown.cid) return;
      if (push) { STATE.netTrail.push(shown.cid); if (STATE.netTrail.length > 40) STATE.netTrail.shift(); }
      STATE.focus = id;
      STATE.findPicked = true;
      STATE.clusterCards = null;
      STATE.clusterLabel = '';
      STATE.netLimit = 12;
      host.innerHTML = renderFindNetHTML(byId[id]);
      wireHost();
      if (backBtn) backBtn.hidden = !STATE.netTrail.length;
      canvas.setAttribute('aria-label', `이어진 이야기 그림 · 가운데: ${byId[id].t}`);
      hoverId = ''; hideTip(); canvas.style.cursor = 'default';
      const prev = shown;
      shown = layoutFor(id);
      start(prev);
    }
    function wireHost() {
      host.querySelectorAll('[data-net-go]').forEach(b => b.onclick = () => {
        go(b.dataset.netGo, true);
        const r = box.getBoundingClientRect();
        if (r.top < 56) window.scrollTo({ top: Math.max(0, r.top + window.scrollY - 84), behavior: reduce ? 'auto' : 'smooth' });
      });
      const more = host.querySelector('[data-net-more]');
      if (more) more.onclick = () => {
        STATE.netLimit = (STATE.netLimit || 12) + 12;
        host.innerHTML = renderFindNetHTML(byId[shown.cid]);
        wireHost();
      };
    }

    canvas.addEventListener('pointerdown', ev => { downPt = { x: ev.clientX, y: ev.clientY }; });
    canvas.addEventListener('pointercancel', () => { downPt = null; });
    canvas.addEventListener('pointerup', ev => {
      if (!downPt) return;
      const moved = Math.hypot(ev.clientX - downPt.x, ev.clientY - downPt.y) > 8;
      downPt = null;
      if (moved) return;
      const r = canvas.getBoundingClientRect();
      const id = hitAt(ev.clientX - r.left, ev.clientY - r.top);
      if (id && id !== shown.cid) go(id, true);
    });
    canvas.addEventListener('pointermove', ev => {
      if (ev.pointerType === 'touch') return;
      const r = canvas.getBoundingClientRect(), sx = ev.clientX - r.left, sy = ev.clientY - r.top;
      const id = hitAt(sx, sy);
      if (id !== hoverId) {
        hoverId = id;
        canvas.style.cursor = id && id !== shown.cid ? 'pointer' : 'default';
        if (!from) draw();
      }
      showTip(id, sx, sy);
    });
    canvas.addEventListener('pointerleave', () => { hoverId = ''; hideTip(); if (!from) draw(); });
    if (backBtn) backBtn.onclick = () => {
      const prevId = STATE.netTrail.pop();
      if (prevId && byId[prevId]) go(prevId, false);
      backBtn.hidden = !STATE.netTrail.length;
    };

    resize();
    shown = layoutFor(startId);
    start({ cid: startId, nodes: { [startId]: { x: 0, y: 0, ring: 0 } }, edges: [], labels: [] }); // 처음엔 가운데에서 펼쳐져요
    wireHost();
    const ro = new ResizeObserver(() => {
      const pw = W, ph = H;
      resize();
      if (Math.abs(pw - W) < 1 && Math.abs(ph - H) < 1) { if (!from) draw(); return; }
      if (shown) shown = layoutFor(shown.cid);
      from = null;
      draw();
    });
    ro.observe(canvas);
    netCleanup = () => { cancelAnimationFrame(raf); ro.disconnect(); };
  }

  /* =========================================================================
   * 2. 양피지 역사 아틀라스 (세계 지도 + 열 갈래 전파 길 정거장 투어 공용)
   * ========================================================================= */
  /* 찾기 새 시안: 지도의 사진 핀 — 이야기 사진을 동그랗게 잘라 작은 타일로 기억해 둬요 */
  const PIN_TILES = new Map();
  let pinRedraw = null, pinRedrawQueued = false;
  function pinTile(n) {
    if (!n || !n.img || n.typ) return null;
    let e = PIN_TILES.get(n.img);
    if (!e) {
      e = { ok: false, tile: null };
      PIN_TILES.set(n.img, e);
      const im = new Image();
      im.decoding = 'async';
      const makeTile = () => {
        try {
          const S = 120, c = document.createElement('canvas');
          c.width = S; c.height = S;
          const w = im.naturalWidth, h = im.naturalHeight, side = Math.min(w, h);
          const cv = Array.isArray(n.cv) ? n.cv : [50, 50];
          const sx = Math.max(0, Math.min(w - side, w * cv[0] / 100 - side / 2));
          const sy = Math.max(0, Math.min(h - side, h * cv[1] / 100 - side / 2));
          c.getContext('2d').drawImage(im, sx, sy, side, side, 0, 0, S, S);
          e.tile = c; e.ok = true;
        } catch (err) { /* 사진을 못 읽으면 점으로 남겨요 */ }
        if (pinRedraw && !pinRedrawQueued) {
          pinRedrawQueued = true;
          setTimeout(() => requestAnimationFrame(() => { pinRedrawQueued = false; if (pinRedraw) pinRedraw(); }), 120);
        }
      };
      im.src = n.img;
      if (im.decode) im.decode().then(makeTile, () => { e.bad = true; });
      else im.onload = makeTile;
    }
    return e.ok ? e.tile : null;
  }
  // 여러 이야기가 모인 자리의 대표 사진: 고른 이야기 → 사진 있는 이야기 → 깊이 읽기 → 많이 이어진 이야기
  function repNode(nodes) {
    let best = nodes[0], bestS = -1;
    nodes.forEach(n => {
      const s = (STATE.findPicked && n.id === STATE.focus ? 1e5 : 0) + (n.img && !n.typ ? 1000 : 0) + (n.deep ? 80 : 0) + (n.beyond ? 20 : 0) + Math.min(60, n.deg || 0)
        + (seasonOn() && SEASON.todayId === n.id ? 5000 : 0) + (seasonOn() && n.ch === SEASON.ch ? 300 : 0);
      if (s > bestS) { bestS = s; best = n; }
    });
    return best;
  }
  const photoPins = () => FIND_NEW && STATE.inFind && STATE.view === 'map';

  /* 찾기 새 시안: 그림책 지도 — 멀리서 볼 때는 사진 대신 펜으로 그린 작은 그림 (img/map-ink/*.svg),
   * 가까이 가거나 고르면 사진으로 바뀌어요. 그림은 선을 살짝 흔들고 둘레에 종이색 테를 둘러 그려요. */
  const INK_NAMES = ['cathedral', 'chapel', 'onion-dome', 'dome', 'rock-church', 'monastery', 'hanok-church', 'open-book', 'scroll', 'press', 'note', 'organ', 'bell', 'ikon', 'stained-glass', 'palette', 'star', 'wreath', 'manger', 'bread', 'egg', 'person', 'hands', 'shell', 'film', 'waves', 'ship', 'whale', 'fish', 'mountains'];
  const INK_DECO = new Set(['waves', 'ship', 'whale', 'fish', 'mountains']);
  const INK = { svg: new Map(), img: new Map(), done: 0, started: false, decoVer: 0 };
  function queuePinRedraw() {
    if (pinRedraw && !pinRedrawQueued) {
      pinRedrawQueued = true;
      setTimeout(() => requestAnimationFrame(() => { pinRedrawQueued = false; if (pinRedraw) pinRedraw(); }), 120);
    }
  }
  function ensureInk() {
    if (INK.started) return;
    INK.started = true;
    INK_NAMES.forEach(name => {
      fetch(`img/map-ink/${name}.svg?v=3`)
        .then(r => (r.ok ? r.text() : ''))
        .catch(() => '')
        .then(t => {
          INK.done++;
          if (t && /<svg[\s>]/.test(t)) INK.svg.set(name, t);
          if (INK.done >= INK_NAMES.length) queuePinRedraw();
        });
    });
  }
  const inkReady = () => INK.done >= INK_NAMES.length && INK.svg.size > 0;
  function inkImage(name, h, dark) {
    const txt = INK.svg.get(name);
    if (!txt) return null;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const hq = Math.max(10, Math.round(h / 2) * 2);
    const key = `${name}|${hq}|${dark ? 1 : 0}|${dpr}`;
    let e = INK.img.get(key);
    if (e) return e.ok ? e : null;
    e = { ok: false, cv: null, w: 0, h: 0 };
    INK.img.set(key, e);
    const vb = (/viewBox="([^"]+)"/.exec(txt) || [0, '0 0 48 48'])[1];
    const pv = vb.trim().split(/[\s,]+/).map(Number);
    const vw = pv[2] || 48, vh = pv[3] || 48;
    const body = txt.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '').replace(/<script[\s\S]*?<\/script>/gi, '');
    const ph = Math.round(hq * dpr), pw = Math.round(ph * vw / vh);
    const sw = Math.max(1.7, Math.min(2.6, 72 / hq * (vh / 48)));
    const ink = dark ? '#ecd08a' : '#4b3724';
    const halo = dark ? 'rgba(16, 22, 42, 0.88)' : 'rgba(248, 243, 230, 0.94)';
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${pw}" height="${ph}" viewBox="${vb}"><defs><filter id="pen" x="-15%" y="-15%" width="130%" height="130%"><feTurbulence type="fractalNoise" baseFrequency="0.05" numOctaves="2" seed="4" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="2.4" xChannelSelector="R" yChannelSelector="G"/></filter></defs><g fill="none" stroke-linecap="round" stroke-linejoin="round"><g stroke="${halo}" stroke-width="${(sw + 3.4).toFixed(2)}">${body}</g><g stroke="${ink}" stroke-width="${sw.toFixed(2)}" filter="url(#pen)">${body}</g></g></svg>`;
    const im = new Image();
    im.onload = () => {
      try {
        const c = document.createElement('canvas');
        c.width = pw; c.height = ph;
        c.getContext('2d').drawImage(im, 0, 0, pw, ph);
        e.cv = c; e.w = pw / dpr; e.h = ph / dpr; e.ok = true;
        if (INK_DECO.has(name)) INK.decoVer++;
        queuePinRedraw();
      } catch (err) { /* 그림을 못 그리면 사진으로 남겨요 */ }
    };
    im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    return null;
  }
  // 이야기 → 그림 (제목 → 한 줄 소개 → 묶음 이름 → 장 차례로 찾아요)
  const INK_RULES = [
    [/구유|쇼프카|프레세페|상통|파스토리/, 'manger'],
    [/화환/, 'wreath'],
    [/파롤|별등|별 노래|헤른후트 별|은빛 별|유리 장식|봄브키|트리/, 'star'],
    [/달걀|피산카/, 'egg'],
    [/빵|케이크|슈톨렌|프레첼|쿨리치|파스하|바실로피타|루세카트|생강빵|민스파이|팬케이크|만찬|오플라테크|갈레트|로스카|생선|맥주|음식|과자/, 'bread'],
    [/종소리|즈본|종을|종 울리기/, 'bell'],
    [/오르간/, 'organ'],
    [/노래|찬송|성가|캐럴|영가|오라토리오|메시아|수난곡|합창|레퀴엠|글로리아|고요한 밤|뮤지컬|틴티나불리|저녁 기도|찬미가|천지창조|악보|음반|셰드리크/, 'note'],
    [/이콘|판토크라토르/, 'ikon'],
    [/스테인드글라스|색유리|유리창|빛으로 지은|장미창/, 'stained-glass'],
    [/인쇄|구텐베르크|활자/, 'press'],
    [/사본|두루마리|파피루스|코덱스|낱장/, 'scroll'],
    [/영화|드라마|애니메이션|다큐|게임|보드게임|만화/, 'film'],
    [/순례|산티아고|가리비|카미노/, 'shell'],
    [/강화|나바위|금산교회|두동교회|ㄱ자|한옥/, 'hanok-church'],
    [/바위|동굴|랄리벨라|카파도키아|괴레메|바르지아|카타콤/, 'rock-church'],
    [/아야 소피아|하기아|비잔틴|모자이크|돔/, 'dome'],
    [/수도원|수녀원|아토스|메테오라|베네딕도|트라피스트|수도사/, 'monastery'],
    [/성경|복음서|필사본|기도서|도서관|글자|문자|번역|소설|동화|그림책|문학|시집|책|천로역정|신곡|실낙원|나니아/, 'open-book'],
    [/그림|화가|벽화|제단화|판화|명화|조각|피에타|천장화|초상/, 'palette'],
    [/대성당|주교좌|대성전|바실리카/, 'cathedral'],
    [/성당|교회|예배당|채플|기념관/, n => (/러시아|우크라이나|루마니아|벨라루스/.test(n.place_label || n.place || '') ? 'onion-dome' : (n.ch === 'east' ? 'dome' : 'chapel'))],
    [/목사|신부|수녀|선교사|성인|성녀|대주교|원장|화백|시인|작가/, 'person']
  ];
  const INK_CH = { christmas: 'star', easter: 'egg', art: 'palette', word: 'open-book', abbey: 'monastery', east: 'onion-dome', reform: 'press', song: 'note', story: 'open-book', screen: 'film', care: 'hands', korea: 'person' };
  function inkOf(n) {
    if (!n) return 'chapel';
    if (n._ink) return n._ink;
    const pick = txt => { for (const [re, k] of INK_RULES) if (re.test(txt)) return typeof k === 'function' ? k(n) : k; return ''; };
    const hit = pick(n.t || '') || pick(n.sub || '') || pick(n.setName || '');
    n._inkRule = !!hit;
    n._ink = hit || INK_CH[n.ch] || 'chapel';
    return n._ink;
  }
  // 여러 이야기가 모인 자리의 그림: 제목·소개로 정해진 그림 가운데 가장 많은 것 (없으면 대표 이야기의 그림)
  function clusterInk(nodes) {
    const cnt = new Map();
    let best = '', bn = 0;
    nodes.forEach(m => {
      const k = inkOf(m);
      if (!m._inkRule) return;
      const v = (cnt.get(k) || 0) + 1;
      cnt.set(k, v);
      if (v > bn) { bn = v; best = k; }
    });
    return best || inkOf(repNode(nodes));
  }
  // 바다의 그림 (옛 지도처럼): 바다 이름과 이야기 자리를 피해서 놓았어요
  const INK_SEA = [
    { k: 'ship', lon: -42, lat: 44, h: 30 },
    { k: 'waves', lon: -28, lat: 6, h: 22 },
    { k: 'whale', lon: -28, lat: -30, h: 28 },
    { k: 'waves', lon: -150, lat: 32, h: 22 },
    { k: 'whale', lon: -140, lat: 5, h: 30 },
    { k: 'ship', lon: 170, lat: 42, h: 26 },
    { k: 'fish', lon: 66, lat: -28, h: 24 },
    { k: 'waves', lon: 92, lat: -24, h: 20 },
    { k: 'mountains', lon: 84, lat: 31, h: 22 }
  ];

  // 찾기 새 시안: 지도 이름표를 땅 이름 대신 '연도 · 이야기'로 (예: 1818 · 「고요한 밤」 악보 원고)
  function shortYearOf(n) {
    const y = cleanShortYear(n) || '';
    const m = /(기원전\s*)?(\d{1,4})(?:\s*[~–-]\s*\d{1,4})?\s*(세기|년)?/.exec(y);
    if (!m) return '';
    return (m[1] ? '기원전 ' : '') + m[2] + (m[3] === '세기' ? '세기' : '');
  }
  function storyLabel(n) {
    if (!n) return '';
    const yr = shortYearOf(n);
    let raw = String(n.t || '');
    if (yr) { // 제목 속 "(1977)"이 앞의 해와 겹치면 한 번만 보여요 (시안)
      const num = (/\d{1,4}/.exec(yr) || [''])[0];
      raw = raw.replace(/\s*\((?:기원전\s*)?(\d{1,4})(?:\s*[~–-]\s*\d{1,4})?\s*(?:년|세기)?\)/g, (m, d) => (d === num ? '' : m)).trim() || raw;
    }
    const t = [...raw];
    const tt = t.length > 13 ? t.slice(0, 12).join('') + '…' : t.join('');
    return yr ? `${yr} · ${tt}` : tt;
  }

  /* 찾기 새 시안: 교회력에 맞춘 지도 — 지금은 대림절이면 1장 '기다림과 성탄' 이야기가 빛나고,
   * 대림절 첫날부터 주현절(1월 6일)까지 날마다 한 곳씩 '오늘 열리는 창'이 열려요 (날짜표: data/advent-windows.json) */
  let SEASON = null, seasonLoading = null;
  function seasonNow() { try { return typeof season === 'function' ? season(new Date()) : null; } catch (e) { return null; } }
  function seasonChapter(k) {
    if (k === '대림절' || k === '성탄 시기') return 'christmas';
    if (k === '사순절' || k === '종려주일' || k === '성금요일' || k === '부활 시기') return 'easter';
    return '';
  }
  function mmdd(d) { return `${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
  function adventStartFor(day) {
    try {
      if (typeof adventStart !== 'function') return null;
      let a = adventStart(day.getFullYear());
      if (day < a && day.getMonth() === 0) a = adventStart(day.getFullYear() - 1);
      return a;
    } catch (e) { return null; }
  }
  function buildWindows(cfg) {
    const now = new Date(), today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const adv = adventStartFor(today);
    if (!adv) return {};
    const start = new Date(adv.getFullYear(), adv.getMonth(), adv.getDate());
    const end = new Date(start.getFullYear() + 1, 0, 6);
    const ok = id => !!(id && byId[id] && byId[id].lat != null && byId[id].inSite);
    const fixed = new Map();
    (cfg.fixed || []).forEach(f => { if (f && ok(f.id)) fixed.set(f.date, f); });
    const first = cfg.first && ok(cfg.first.id) ? cfg.first : null;
    const reserved = new Set([...(first ? [first.id] : []), ...[...fixed.values()].map(f => f.id)]);
    const free = (cfg.free || []).filter(id => ok(id) && !reserved.has(id));
    const days = [], winById = new Map();
    for (let d = new Date(start), i = 0; d <= end; d.setDate(d.getDate() + 1), i++) {
      const key = mmdd(d);
      let ent = null;
      if (i === 0 && first) { ent = first; if (fixed.has(key)) free.unshift(fixed.get(key).id); }
      else if (fixed.has(key)) ent = fixed.get(key);
      else if (free.length) ent = { id: free.shift(), note: '' };
      const day = { date: new Date(d), id: ent ? ent.id : '', note: ent && ent.note ? ent.note : '' };
      days.push(day);
      if (day.id && !winById.has(day.id)) winById.set(day.id, { idx: days.length - 1, date: day.date, note: day.note });
    }
    const todayIdx = days.findIndex(x => +x.date === +today);
    return { days, winById, todayIdx, todayId: todayIdx >= 0 ? days[todayIdx].id : '' };
  }
  function ensureSeason() {
    if (SEASON) return Promise.resolve(SEASON);
    if (seasonLoading) return seasonLoading;
    const sn = seasonNow();
    const ch = sn ? seasonChapter(sn.k) : '';
    const base = { k: sn ? sn.k : '', ch, on: !!ch, count: 0, days: [], winById: new Map(), todayIdx: -1, todayId: '' };
    if (!ch || !G) { SEASON = base; return Promise.resolve(SEASON); }
    base.count = G.nodes.filter(n => n.ch === ch && n.inSite && n.lat != null).length;
    if (ch !== 'christmas') { SEASON = base; return Promise.resolve(SEASON); }
    seasonLoading = fetch('data/advent-windows.json?v=2')
      .then(r => (r.ok ? r.json() : null))
      .catch(() => null)
      .then(cfg => { if (cfg) Object.assign(base, buildWindows(cfg)); SEASON = base; seasonLoading = null; return SEASON; });
    return seasonLoading;
  }
  const seasonOn = () => !!(SEASON && SEASON.on && SEASON.ch);
  function windowOf(id) {
    if (!SEASON || !SEASON.winById) return null;
    const w = SEASON.winById.get(id);
    return w && SEASON.todayIdx >= 0 && w.idx <= SEASON.todayIdx ? w : null;
  }

  let atlasCleanup = null;
  function mountAtlasCanvas(sectionEl, mappedNodes, onSelectPin, onSelectCluster) {
    if (atlasCleanup) { atlasCleanup(); atlasCleanup = null; }
    const box = sectionEl && sectionEl.querySelector('#hubAtlasBox');
    const canvas = box && box.querySelector('canvas');
    const tipEl = box && box.querySelector('#hubAtlasTip');
    if (!canvas || !ATLAS) return null;
    const ctx = canvas.getContext('2d');

    const ASPECT_X = 0.84;
    let cam = {
      lon: STATE.mapCam.lon,
      lat: STATE.mapCam.lat,
      zoom: STATE.mapCam.zoom
    };
    let animRaf = 0, hoverTarget = null, hitTargets = [];
    let PIN_K = 1, PH_ON = false, itemsKey = '', itemsCache = null;
    let PB_ON = false, regionCache = null;

    function isDarkMode() {
      const dt = document.documentElement.getAttribute('data-theme');
      if (dt === 'dark') return true;
      if (dt === 'light') return false;
      return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    }

    function baseScale(W, H) {
      const padX = 48, padY = 58;
      const availW = Math.max(120, W - padX);
      const availH = Math.max(100, H - padY);
      return Math.min(availW / (336 * ASPECT_X), availH / 122);
    }

    function project(lon, lat, W, H, bs) {
      const x = W * 0.5 + (lon - cam.lon) * bs * cam.zoom * ASPECT_X;
      const y = H * 0.52 - (lat - cam.lat) * bs * cam.zoom;
      return [x, y];
    }

    function unproject(sx, sy, W, H, bs) {
      const lon = cam.lon + (sx - W * 0.5) / (bs * cam.zoom * ASPECT_X);
      const lat = cam.lat - (sy - H * 0.52) / (bs * cam.zoom);
      return [lon, lat];
    }

    function clampCam() {
      cam.zoom = Math.max(0.95, Math.min(24.0, cam.zoom));
      cam.lon = Math.max(-172, Math.min(176, cam.lon));
      cam.lat = Math.max(-54, Math.min(72, cam.lat));
      STATE.mapCam = { lon: cam.lon, lat: cam.lat, zoom: cam.zoom };
    }

    function hideTip() {
      if (tipEl) tipEl.hidden = true;
    }

    function showTip(hit, W, H) {
      if (!tipEl || !hit) { hideTip(); return; }
      if (hit.kind === 'routeStop') {
        const n = hit.node, st = hit.stop;
        tipEl.innerHTML = `
          <span class="hub-atlas-tip-loc">${st.step}번째 정거장 · ${esc(st.role)}${n.yearLabel ? ' · ' + esc(cleanShortYear(n) || n.yearLabel) : ''}</span>
          <b class="hub-atlas-tip-t">${esc(n.t)} (${esc(cleanPlaceLine(n))})</b>
          <span class="hub-atlas-tip-ctx">${esc(st.note || n.geo_context || '')}</span>`;
      } else if (hit.kind === 'cluster') {
        const nodes = hit.nodes;
        const cities = [];
        nodes.forEach(n => {
          const sn = shortPlaceName(n);
          if (sn && !cities.includes(sn)) cities.push(sn);
        });
        const cityPreview = cities.slice(0, 4).join(' · ') + (cities.length > 4 ? ` 외 ${cities.length - 4}곳` : '');
        const singleSite = cities.length <= 1;
        tipEl.innerHTML = `
          <span class="hub-atlas-tip-loc">${esc(singleSite ? cleanPlaceLine(nodes[0]) : cityPreview)}</span>
          <b class="hub-atlas-tip-t">${singleSite ? `이 도시의 이야기 ${nodes.length}장` : `이 권역의 이야기 ${nodes.length}장`}</b>
          <span class="hub-atlas-tip-ctx">${singleSite ? '누르면 우측 패널에 이 도시의 이야기를 펼쳐요.' : '누르면 지도를 확대하고 목록을 펼쳐요.'}</span>`;
      } else {
        const n = hit.node;
        const sibCount = hit.nodes ? hit.nodes.length : 1;
        tipEl.innerHTML = `
          <span class="hub-atlas-tip-loc">${esc(cleanPlaceLine(n))}${n.yearLabel ? ' · ' + esc(cleanShortYear(n) || n.yearLabel) : ''}</span>
          <b class="hub-atlas-tip-t">${esc(n.t)}${sibCount > 1 ? ` (외 ${sibCount - 1}장)` : ''}</b>
          ${n.geo_context ? `<span class="hub-atlas-tip-ctx">${esc(n.geo_context)}</span>` : ''}`;
      }
      tipEl.hidden = false;
      const tr = tipEl.getBoundingClientRect();
      const tw = tr.width || 240, th = tr.height || 84;
      let left = hit.sx + 14;
      let top = hit.sy - th - 12;
      if (left + tw > W - 12) left = Math.max(10, hit.sx - tw - 14);
      if (top < 46) top = Math.min(H - th - 10, hit.sy + 14);
      tipEl.style.left = `${Math.round(left)}px`;
      tipEl.style.top = `${Math.round(top)}px`;
    }

    function flyTo(lon, lat, zoom, opts) {
      cancelAnimationFrame(animRaf);
      hideTip();
      const o = opts || {};
      if (o.dx || o.dy) {
        // 화면 가운데가 아니라 (dx, dy)만큼 비켜난 자리에 그 장소가 오도록 카메라를 옮겨요.
        const r0 = canvas.getBoundingClientRect(), bs0 = baseScale(r0.width, r0.height), zz = Math.max(0.95, Math.min(24, zoom));
        lon = lon - (o.dx || 0) / (bs0 * zz * ASPECT_X);
        lat = lat + (o.dy || 0) / (bs0 * zz);
      }
      const sLon = cam.lon, sLat = cam.lat, sZ = cam.zoom;
      const t0 = performance.now(), dur = o.dur || 400;
      const dip = o.arc ? Math.min(0.55, Math.hypot(lon - sLon, lat - sLat) / 70) : 0;
      function tick(now) {
        const p = Math.min(1, (now - t0) / dur);
        const e = o.dur ? (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2) : 1 - Math.pow(1 - p, 3);
        cam.lon = sLon + (lon - sLon) * e;
        cam.lat = sLat + (lat - sLat) * e;
        cam.zoom = (sZ + (zoom - sZ) * e) * (1 - dip * Math.sin(Math.PI * p));
        clampCam();
        draw();
        if (p < 1) animRaf = requestAnimationFrame(tick);
      }
      animRaf = requestAnimationFrame(tick);
    }

    // 여러 장소가 한 화면에 들어오게 (영화처럼 보기의 처음·끝 장면)
    function fitTo(pts, opts) {
      const list = (pts || []).filter(p => p && p.lat != null && p.lon != null);
      if (!list.length) return;
      const r0 = canvas.getBoundingClientRect(), bs0 = baseScale(r0.width, r0.height);
      let lo1 = Infinity, lo2 = -Infinity, la1 = Infinity, la2 = -Infinity;
      list.forEach(p => { lo1 = Math.min(lo1, p.lon); lo2 = Math.max(lo2, p.lon); la1 = Math.min(la1, p.lat); la2 = Math.max(la2, p.lat); });
      const o = Object.assign({ fw: 0.55, fh: 0.55, dur: 1400 }, opts || {});
      const z = Math.max(0.95, Math.min(7.5, Math.min(
        (r0.width * o.fw) / (Math.max(3, lo2 - lo1) * bs0 * ASPECT_X),
        (r0.height * o.fh) / (Math.max(2, la2 - la1) * bs0))));
      flyTo((lo1 + lo2) / 2, (la1 + la2) / 2, z, o);
    }

    function resize() {
      const r = canvas.getBoundingClientRect(), area = r.width * r.height;
      let dpr = Math.min(2, window.devicePixelRatio || 1);
      if (area > 2400000) dpr = Math.min(dpr, 1); else if (area > 1000000) dpr = Math.min(dpr, 1.5);
      canvas.width = Math.max(1, Math.round(r.width * dpr));
      canvas.height = Math.max(1, Math.round(r.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resize();
    const ro = new ResizeObserver(() => { resize(); draw(); });
    ro.observe(canvas);

    function drawArrowhead(x, y, ang, size, fill) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(ang);
      ctx.beginPath();
      ctx.moveTo(size, 0);
      ctx.lineTo(-size * 0.9, -size * 0.62);
      ctx.lineTo(-size * 0.45, 0);
      ctx.lineTo(-size * 0.9, size * 0.62);
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.restore();
    }

    function drawCompassRose(x, y, dark) {
      ctx.save();
      ctx.translate(x, y);
      ctx.globalAlpha = dark ? 0.36 : 0.42;
      const stroke = dark ? '#d3b067' : '#6b4f2a';
      ctx.strokeStyle = stroke;
      ctx.fillStyle = stroke;
      ctx.lineWidth = 0.9;
      ctx.beginPath(); ctx.arc(0, 0, 14, 0, Math.PI * 2); ctx.stroke();
      for (let i = 0; i < 4; i++) {
        ctx.save();
        ctx.rotate((i * Math.PI) / 2);
        ctx.beginPath();
        ctx.moveTo(0, -17); ctx.lineTo(2.6, -3.5); ctx.lineTo(0, 0); ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(0, -17); ctx.lineTo(-2.6, -3.5); ctx.lineTo(0, 0); ctx.closePath();
        ctx.stroke();
        ctx.restore();
      }
      ctx.font = '700 8.5px "Gowun Batang", serif';
      ctx.textAlign = 'center';
      ctx.fillText('N', 0, -20);
      ctx.restore();
    }

    function phRadius(item) {
      const cnt = item.nodes.length, k = PIN_K;
      if (cnt === 1) { const n0 = item.nodes[0]; return (n0.img && !n0.typ) ? (item.hasFocus ? 19 : 14) * k : 5; }
      return (cnt <= 4 ? 17 : (cnt <= 15 ? 20 : (cnt <= 45 ? 23 : 26))) * k;
    }
    // 그림책 지도: 그림의 반지름 (여러 편이 모인 자리일수록 조금 크게)
    function pbRadius(cnt) { return (cnt === 1 ? 14 : (cnt <= 4 ? 16 : (cnt <= 15 ? 18 : (cnt <= 45 ? 20 : 22)))) * PIN_K; }
    function itemRadius(item) {
      const cnt = item.nodes.length;
      if (PB_ON) return pbRadius(cnt);
      if (PH_ON) return phRadius(item);
      if (cnt === 1) {
        const n = item.nodes[0];
        if (item.hasFocus) return 7.4;
        return n.beyond ? 5.4 : (n.deep ? 4.8 : 4.2);
      }
      if (cnt <= 4) return 8.8;
      if (cnt <= 15) return 10.0;
      if (cnt <= 45) return 11.4;
      return 12.8;
    }

    function buildNonOverlappingItems(W, H, bs) {
      const focusId = (FIND_NEW && STATE.inFind && !STATE.findPicked) ? '' : STATE.focus; // 시안: 고르기 전에는 강조 없이
      const egoIds = new Set([focusId, ...(adj[focusId] || []).map(x => x.id)]);
      const bySite = new Map();
      mappedNodes.forEach(n => {
        if (n.lat == null || n.lon == null) return;
        const key = n.site_key || `${n.lat.toFixed(2)},${n.lon.toFixed(2)}`;
        let g = bySite.get(key);
        if (!g) {
          g = { nodes: [], lonSum: 0, latSum: 0, sites: new Set([key]), hasFocus: false, hasNb: false };
          bySite.set(key, g);
        }
        g.nodes.push(n);
        g.lonSum += n.lon;
        g.latSum += n.lat;
        if (n.id === focusId) g.hasFocus = true;
        if (egoIds.has(n.id)) g.hasNb = true;
      });

      const items = [];
      bySite.forEach(g => {
        const lon = g.lonSum / g.nodes.length;
        const lat = g.latSum / g.nodes.length;
        const [sx, sy] = project(lon, lat, W, H, bs);
        if (sx < -36 || sx > W + 36 || sy < -36 || sy > H + 36) return;
        g.nodes.sort((a, b) => (b.id === focusId ? 1 : 0) - (a.id === focusId ? 1 : 0) || ((b.deep ? 1 : 0) - (a.deep ? 1 : 0)));
        items.push({ sx, sy, lonSum: g.lonSum, latSum: g.latSum, nodes: g.nodes, sites: g.sites, hasFocus: g.hasFocus, hasNb: g.hasNb });
      });

      const baseMergePx = PH_ON
        ? (cam.zoom < 1.6 ? 64 : (cam.zoom < 3.0 ? 56 : (cam.zoom < 5.5 ? 48 : (cam.zoom < 9.0 ? 40 : 0))))
        : (cam.zoom < 1.6 ? 44 : (cam.zoom < 3.0 ? 36 : (cam.zoom < 5.5 ? 28 : (cam.zoom < 9.0 ? 20 : 0))));
      items.forEach(it => { it.r = itemRadius(it); });
      let merged = true;
      while (merged && items.length > 1) {
        merged = false;
        let bestI = -1, bestJ = -1, bestDist = Infinity;
        for (let i = 0; i < items.length; i++) {
          const a = items[i], rA = a.r, ax = a.sx, ay = a.sy;
          for (let j = i + 1; j < items.length; j++) {
            const b = items[j];
            const minAllowed = Math.max(rA + b.r + 7, baseMergePx);
            const dx = ax - b.sx, dy = ay - b.sy;
            if (dx > minAllowed || dx < -minAllowed || dy > minAllowed || dy < -minAllowed) continue;
            const d = Math.sqrt(dx * dx + dy * dy);
            if (d < minAllowed && d < bestDist) { bestDist = d; bestI = i; bestJ = j; }
          }
        }
        if (bestI !== -1) {
          const a = items[bestI], b = items[bestJ];
          const na = a.nodes.length, nb = b.nodes.length, tot = na + nb;
          a.sx = (a.sx * na + b.sx * nb) / tot;
          a.sy = (a.sy * na + b.sy * nb) / tot;
          a.lonSum += b.lonSum;
          a.latSum += b.latSum;
          a.nodes = a.nodes.concat(b.nodes);
          b.sites.forEach(s => a.sites.add(s));
          a.hasFocus = a.hasFocus || b.hasFocus;
          a.hasNb = a.hasNb || b.hasNb;
          a.r = itemRadius(a);
          items.splice(bestJ, 1);
          merged = true;
        }
      }
      items.forEach(it => { if (it.nodes.length > 1) it.nodes.sort((x, y) => (y.id === focusId ? 1 : 0) - (x.id === focusId ? 1 : 0) || ((y.deep ? 1 : 0) - (x.deep ? 1 : 0))); });
      return items;
    }

    // 찾기 새 시안: 동그란 사진 메달 (테두리·그림자, 여러 편이면 숫자, 영화처럼 보기에서는 차례 번호)
    function drawMedal(x, y, r, n, o) {
      const tile = pinTile(n);
      ctx.save();
      if (o.dim) ctx.globalAlpha *= 0.5;
      if (o.glow) { const gr = r + 15; ctx.drawImage(glowSprite(), x - gr, y - gr, gr * 2, gr * 2); }
      ctx.beginPath(); ctx.arc(x, y + 2, r + 3, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(38, 26, 12, 0.22)';
      ctx.fill();
      ctx.beginPath(); ctx.arc(x, y, r + (o.gold ? 3.6 : 2.4), 0, Math.PI * 2);
      ctx.fillStyle = o.focus ? '#a3301f' : (o.gold ? '#d9a441' : (o.hov ? '#d8b25a' : (o.dark ? '#ebcb7e' : '#fbf6ea')));
      ctx.fill();
      if (o.gold) { ctx.beginPath(); ctx.arc(x, y, r + 1.2, 0, Math.PI * 2); ctx.fillStyle = '#fbf6ea'; ctx.fill(); }
      ctx.save();
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.clip();
      if (tile) ctx.drawImage(tile, x - r, y - r, r * 2, r * 2);
      else {
        ctx.fillStyle = (chById[n.ch] && chById[n.ch].color) || '#4a3622';
        ctx.fillRect(x - r, y - r, r * 2, r * 2);
        ctx.fillStyle = '#fbf6ea';
        ctx.font = `700 ${Math.round(r * 0.9)}px "Gowun Batang", serif`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText([...(n.t || '')][0] || '', x, y + 1);
      }
      ctx.restore();
      const badge = (txt, bx, by, bg) => {
        ctx.font = '700 10.5px "IBM Plex Sans KR", sans-serif';
        const tw = ctx.measureText(txt).width, bw = Math.max(18, tw + 10), bh = 17;
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(bx - bw / 2, by - bh / 2, bw, bh, 8.5); else ctx.rect(bx - bw / 2, by - bh / 2, bw, bh);
        ctx.fillStyle = bg; ctx.fill();
        ctx.lineWidth = 1.2; ctx.strokeStyle = '#fbf6ea'; ctx.stroke();
        ctx.fillStyle = '#fffaf0'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(txt, bx, by + 0.5);
      };
      if (o.count > 1) badge(String(o.count), x + r * 0.78, y + r * 0.78, '#2b2016');
      if (o.num) badge(String(o.num), x - r * 0.78, y - r * 0.78, o.focus ? '#a3301f' : '#2b2016');
      ctx.restore();
    }

    // 그림책 지도의 그림 핀: 가리키거나 고른 자리는 사진 메달로 (false를 돌려주면 사진으로 그려요)
    function drawIconPin(x, y, h, n, o, ik) {
      if (o.hov || o.focus) return false;
      const e = inkImage(ik || inkOf(n), h, o.dark);
      if (!e) return false;
      ctx.save();
      if (o.dim) ctx.globalAlpha *= 0.42;
      if (o.glow) { const gr = h * 0.95; ctx.drawImage(glowSprite(), x - gr, y - gr, gr * 2, gr * 2); }
      ctx.drawImage(e.cv, x - e.w / 2, y - e.h / 2, e.w, e.h);
      if (o.count > 1) {
        const txt = String(o.count);
        ctx.font = '700 10.5px "IBM Plex Sans KR", sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.lineJoin = 'round';
        const tx = x + e.w * 0.36, ty = y + e.h * 0.4;
        ctx.lineWidth = 3;
        ctx.strokeStyle = o.dark ? 'rgba(16, 22, 42, 0.9)' : 'rgba(248, 243, 230, 0.95)';
        ctx.strokeText(txt, tx, ty);
        ctx.fillStyle = o.dark ? '#f0c987' : '#8f2a1c';
        ctx.fillText(txt, tx, ty);
      }
      ctx.restore();
      return true;
    }

    // 그림책 지도: 세계 지도 크기에서 지역마다 큰 제목 (카드에 이미 있는 한 줄 소개를 써요)
    function regionReps() {
      const key = `${mappedNodes.length}|${SEASON && SEASON.ch || ''}|${SEASON && SEASON.todayId || ''}|${STATE.findPicked ? STATE.focus : ''}`;
      if (regionCache && regionCache.key === key) return regionCache.list;
      const by = new Map();
      mappedNodes.forEach(n => {
        if (n.lat == null || n.lon == null || !n.inSite || !n.region || !n.sub) return;
        if (!by.has(n.region)) by.set(n.region, []);
        by.get(n.region).push(n);
      });
      const list = [];
      ((G && G.regions) || []).forEach(r => {
        const ns = by.get(r.id);
        if (ns && ns.length) list.push({ r, rep: repNode(ns), n: ns.length });
      });
      list.sort((a, b) => b.n - a.n);
      regionCache = { key, list };
      return list;
    }
    function drawRegionTitles(W, H, bs, dark, occupied, items) {
      const small = W < 560, zMax = small ? 2.35 : 1.9;
      const fade = Math.max(0, Math.min(1, (zMax - cam.zoom) / 0.45));
      if (fade <= 0.02) return;
      const f1 = `italic 700 ${small ? 14 : 16.5}px "Gowun Batang", serif`;
      const f2 = `600 ${small ? 10.5 : 11.5}px "IBM Plex Sans KR", sans-serif`;
      const cut = (t, m) => { const a = [...String(t || '')]; return a.length > m ? a.slice(0, m - 1).join('').replace(/[\s(\[「『〈《·,:]+$/u, '') + '…' : a.join(''); };
      const L = 14, R = W - 14, T = 46, B = H - 16, maxN = small ? 4 : 9;
      const used = new Set();
      let placed = 0;
      ctx.save();
      ctx.globalAlpha *= fade;
      ctx.lineJoin = 'round';
      // 제목 하나를 그 그림 둘레에 놓아 봐요 — 가까운 자리부터, 자리가 없으면 조금 떨어진 곳에 점선으로 이어서
      function tryPlace(it, rep) {
        const [ax, ay] = it ? [it.sx, it.sy] : project(rep.lon, rep.lat, W, H, bs);
        if (ax < 4 || ax > W - 4 || ay < T - 10 || ay > B + 10) return false;
        const ir = it ? itemRadius(it) : 6;
        const icon = { x0: ax - ir - 4, y0: ay - ir - 4, x1: ax + ir + 4, y1: ay + ir + 4 };
        const t1 = cut(rep.sub, small ? 13 : 22), t2 = `${shortPlaceName(rep)} · ${cut(rep.t, small ? 9 : 16)}`;
        ctx.font = f1; const w1 = ctx.measureText(t1).width;
        ctx.font = f2; const w2 = ctx.measureText(t2).width;
        const bw = Math.max(w1, w2) + 12, bh = small ? 36 : 40, g = ir + (small ? 8 : 10);
        if (bw > R - L) return false;
        const cands = [
          [ax + g, ay - bh / 2], [ax - g - bw, ay - bh / 2],
          [ax - bw / 2, ay - g - bh], [ax - bw / 2, ay + g],
          [ax + g - 4, ay - g - bh + 8], [ax - g - bw + 4, ay - g - bh + 8],
          [ax + g - 4, ay + g - 8], [ax - g - bw + 4, ay + g - 8],
          [ax - bw / 2, ay - g - bh - 26], [ax - bw / 2, ay + g + 26],
          [ax - bw / 2, ay - g - bh - 52], [ax - bw / 2, ay + g + 52]
        ];
        for (const [cx0, y0] of cands) {
          const x0 = Math.max(L, Math.min(R - bw, cx0)); // 가장자리에 걸리면 안쪽으로 밀어요
          if (y0 < T || y0 + bh > B) continue;
          const box = { x0, y0, x1: x0 + bw, y1: y0 + bh };
          if (rectsOverlap(box, [icon])) continue;
          if (rectsOverlap(box, occupied, it ? it._own : null)) continue;
          occupied.push(box);
          const cx = (box.x0 + box.x1) / 2;
          const nx = Math.max(box.x0, Math.min(box.x1, ax)), ny = Math.max(box.y0, Math.min(box.y1, ay));
          const d = Math.hypot(nx - ax, ny - ay);
          if (d > ir + 10) {
            const ux = (nx - ax) / d, uy = (ny - ay) / d;
            ctx.beginPath();
            ctx.moveTo(ax + ux * (ir + 3), ay + uy * (ir + 3));
            ctx.lineTo(nx - ux * 3, ny - uy * 3);
            ctx.setLineDash([2, 3]);
            ctx.lineWidth = 1;
            ctx.strokeStyle = dark ? 'rgba(236, 208, 138, 0.55)' : 'rgba(75, 55, 36, 0.5)';
            ctx.stroke();
            ctx.setLineDash([]);
          }
          ctx.textAlign = 'center';
          ctx.textBaseline = 'alphabetic';
          ctx.font = f1;
          ctx.lineWidth = 4;
          ctx.strokeStyle = dark ? 'rgba(14, 20, 40, 0.88)' : 'rgba(248, 243, 230, 0.92)';
          ctx.strokeText(t1, cx, box.y0 + (small ? 16 : 18));
          ctx.fillStyle = dark ? '#f0dca6' : '#3f2c1b';
          ctx.fillText(t1, cx, box.y0 + (small ? 16 : 18));
          ctx.font = f2;
          ctx.lineWidth = 3;
          ctx.strokeText(t2, cx, box.y1 - 6);
          ctx.fillStyle = dark ? 'rgba(240, 220, 166, 0.78)' : '#7a6650';
          ctx.fillText(t2, cx, box.y1 - 6);
          hitTargets.push({ key: 'reg-' + rep.id, kind: 'pin', sx: cx, sy: (box.y0 + box.y1) / 2, r: 0, box, node: rep, nodes: [rep] });
          return true;
        }
        return false;
      }
      regionReps().forEach(({ r, rep: rep0 }) => {
        if (placed >= maxN) return;
        // 먼저 대표 이야기가 든 그림에, 안 되면 그 지역 이야기가 많이 모인 다른 그림에 (한 그림에는 제목 하나만)
        const mine = x => x.nodes.filter(m => m.region === r.id && m.sub && m.inSite);
        const first = items.find(x => x.nodes.includes(rep0)) || null;
        const tries = [];
        if (!first || !used.has(first)) tries.push([first, rep0]);
        items.filter(x => x !== first && !used.has(x))
          .map(x => [x, mine(x)]).filter(([, ns]) => ns.length >= 2)
          .sort((p, q) => q[1].length - p[1].length).slice(0, 2)
          .forEach(([x, ns]) => tries.push([x, repNode(ns)]));
        for (const [it, rep] of tries) {
          if (tryPlace(it, rep)) { used.add(it); placed++; if (it) it._titled = true; break; }
        }
      });
      ctx.restore();
    }

    // 지도 위에 떠 있는 것들(계절 띠, 영화처럼 보기·크게 보기 단추, 엽서)의 자리
    function overlayBoxes(cr) {
      const host = sectionEl;
      if (!host || !host.querySelectorAll) return [];
      const out = [];
      host.querySelectorAll('#findSeason:not([hidden]), .find-map-acts, #hubInspectorHost .pc').forEach(el => {
        const b = el.getBoundingClientRect();
        if (b.width < 2 || b.height < 2) return;
        out.push({ x0: b.left - cr.left - 6, y0: b.top - cr.top - 6, x1: b.right - cr.left + 6, y1: b.bottom - cr.top + 6 });
      });
      return out;
    }

    // 촛불처럼 번지는 빛 (한 번 그려 두고 다시 써요)
    let glowCv = null;
    function glowSprite() {
      if (glowCv) return glowCv;
      glowCv = document.createElement('canvas');
      glowCv.width = 96; glowCv.height = 96;
      const g = glowCv.getContext('2d'), gd = g.createRadialGradient(48, 48, 6, 48, 48, 48);
      gd.addColorStop(0, 'rgba(255, 198, 92, 0.85)');
      gd.addColorStop(0.45, 'rgba(255, 176, 64, 0.38)');
      gd.addColorStop(1, 'rgba(255, 160, 40, 0)');
      g.fillStyle = gd; g.fillRect(0, 0, 96, 96);
      return glowCv;
    }

    // 오늘 열린 창: 금빛 테 메달 + '오늘 열린 창' 이름표 (묶음과 상관없이 그 자리에 따로)
    function todayBoxes(W, H, bs) {
      const n = byId[SEASON.todayId];
      if (!n || n.lat == null || n.lon == null) return [];
      const [x, y] = project(n.lon, n.lat, W, H, bs);
      if (x < -30 || x > W + 30 || y < -30 || y > H + 30) return [];
      const r = W < 560 ? 17 : 22;
      ctx.save();
      ctx.font = '700 11.5px "IBM Plex Sans KR", sans-serif';
      const bw = ctx.measureText('오늘 열린 창').width + 16;
      ctx.restore();
      return [
        { x0: x - r - 4, y0: y - r - 4, x1: x + r + 4, y1: y + r + 4 },
        { x0: x - bw / 2 - 3, y0: y - r - 33, x1: x + bw / 2 + 3, y1: y - r - 7 }
      ];
    }
    function drawTodayWindow(W, H, bs, dark) {
      const n = byId[SEASON.todayId];
      if (!n || n.lat == null || n.lon == null) return;
      const [x, y] = project(n.lon, n.lat, W, H, bs);
      if (x < -30 || x > W + 30 || y < -30 || y > H + 30) return;
      const r = W < 560 ? 17 : 22;
      drawMedal(x, y, r, n, { dark, gold: true, glow: true, focus: STATE.findPicked && STATE.focus === n.id });
      ctx.save();
      ctx.font = '700 11.5px "IBM Plex Sans KR", sans-serif';
      const txt = '오늘 열린 창', tw = ctx.measureText(txt).width, bw = tw + 16, bh = 20, bx = x - bw / 2, by = y - r - 30;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(bx, by, bw, bh, 10); else ctx.rect(bx, by, bw, bh);
      ctx.fillStyle = '#5e3e86'; ctx.fill();
      ctx.fillStyle = '#fffaf0'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(txt, x, by + bh / 2 + 0.5);
      ctx.restore();
      hitTargets.push({ key: 'today-window', kind: 'pin', sx: x, sy: y, r: r + 6, node: n, nodes: [n] });
    }

    // 영화처럼 보기: 산책 정거장을 번호 메달로, 읽는 순서를 점선으로 (역사 경로가 아니라 읽는 차례예요)
    function drawFilmStops(W, H, bs, dark) {
      const pts = FILM.stops.map(id => byId[id]).filter(n => n && n.lat != null && n.lon != null)
        .map((n, i) => ({ n, i, p: project(n.lon, n.lat, W, H, bs) }));
      if (!pts.length) return;
      ctx.save();
      ctx.setLineDash([5, 7]);
      ctx.lineWidth = 1.8;
      ctx.strokeStyle = dark ? 'rgba(240, 214, 147, 0.75)' : 'rgba(110, 66, 28, 0.62)';
      ctx.beginPath();
      pts.forEach((o, k) => { if (k) ctx.lineTo(o.p[0], o.p[1]); else ctx.moveTo(o.p[0], o.p[1]); });
      ctx.stroke();
      ctx.restore();
      const small = W < 560;
      pts.slice().sort((a, b) => (a.i === FILM.idx) - (b.i === FILM.idx)).forEach(o => {
        const cur = o.i === FILM.idx;
        const r = cur ? (small ? 22 : 30) : (small ? 13 : 17);
        drawMedal(o.p[0], o.p[1], r, o.n, { dark, focus: cur, num: o.i + 1 });
        hitTargets.push({ key: 'film-' + o.i, kind: 'filmStop', sx: o.p[0], sy: o.p[1], r: r + 5, node: o.n, stepIdx: o.i });
      });
    }

    function rectsOverlap(a, list, skip) {
      for (let i = 0; i < list.length; i++) {
        const b = list[i];
        if (b === skip) continue; // 자기 점 둘레는 빼고 (시안)
        if (!(a.x1 < b.x0 || a.x0 > b.x1 || a.y1 < b.y0 || a.y0 > b.y1)) return true;
      }
      return false;
    }

    // 바탕 지도 그리기 (바다·경위선·나라·호수·바다 이름). draw()에서 떼어 내 따로 그려 둬요.
    let baseCv = null, baseKey = '';
    function drawBaseLayer(ctx, W, H, dark, bs, lonMin, lonMax, latMin, latMax, deco) {
      const seaGrad = ctx.createRadialGradient(W * 0.5, H * 0.45, 20, W * 0.5, H * 0.5, Math.max(W, H) * 0.72);
      if (dark) {
        seaGrad.addColorStop(0, '#141e38');
        seaGrad.addColorStop(1, '#0b1020');
      } else {
        seaGrad.addColorStop(0, '#e3d9c3');
        seaGrad.addColorStop(0.7, '#d6c9ae');
        seaGrad.addColorStop(1, '#c8b899');
      }
      ctx.fillStyle = seaGrad;
      ctx.fillRect(0, 0, W, H);

      const lonStep = cam.zoom >= 7 ? 2 : (cam.zoom >= 3.2 ? 5 : (cam.zoom >= 1.8 ? 15 : 30));
      const latStep = cam.zoom >= 7 ? 2 : (cam.zoom >= 3.2 ? 5 : (cam.zoom >= 1.8 ? 15 : 20));
      ctx.save();
      ctx.strokeStyle = dark ? 'rgba(186, 202, 238, 0.08)' : 'rgba(92, 71, 43, 0.12)';
      ctx.lineWidth = 0.7;
      for (let ln = Math.ceil(Math.max(-180, lonMin) / lonStep) * lonStep; ln <= Math.min(180, lonMax); ln += lonStep) {
        const [gx] = project(ln, 0, W, H, bs);
        ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, H); ctx.stroke();
      }
      for (let lt = Math.ceil(Math.max(-60, latMin) / latStep) * latStep; lt <= Math.min(75, latMax); lt += latStep) {
        const [, gy] = project(0, lt, W, H, bs);
        ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(W, gy); ctx.stroke();
      }
      if (latMin < 0 && latMax > 0) {
        const [, eqY] = project(0, 0, W, H, bs);
        ctx.setLineDash([4, 4]);
        ctx.strokeStyle = dark ? 'rgba(211, 176, 103, 0.20)' : 'rgba(122, 88, 42, 0.24)';
        ctx.beginPath(); ctx.moveTo(0, eqY); ctx.lineTo(W, eqY); ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.restore();

      const landTintsLight = ['#f6f0e2', '#efe7d4', '#f3ebd9', '#ece2cc', '#f7f2e7'];
      const landTintsDark = ['#202a46', '#1c2540', '#232e4d', '#1e2844', '#253152'];
      const tints = dark ? landTintsDark : landTintsLight;

      ctx.save();
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ATLAS._countries.forEach(c => {
        const [bx0, by0, bx1, by1] = c.bb;
        if (bx1 < lonMin - 2 || bx0 > lonMax + 2 || by1 < latMin - 2 || by0 > latMax + 2) return;
        ctx.fillStyle = tints[c.c % tints.length];
        ctx.strokeStyle = dark ? 'rgba(211, 176, 103, 0.28)' : 'rgba(104, 79, 48, 0.42)';
        ctx.lineWidth = cam.zoom >= 4 ? 0.9 : 0.65;

        c.polys.forEach(poly => {
          ctx.beginPath();
          poly.forEach(ring => {
            for (let i = 0; i < ring.length; i++) {
              const [sx, sy] = project(ring[i][0], ring[i][1], W, H, bs);
              if (i === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
            }
            ctx.closePath();
          });
          ctx.save();
          if (!dark) {
            ctx.shadowColor = 'rgba(116, 88, 48, 0.18)';
            ctx.shadowBlur = 4;
          }
          ctx.fill('evenodd');
          ctx.restore();
          ctx.stroke();
        });
      });

      ctx.fillStyle = dark ? '#111a31' : '#d8cbb2';
      ctx.strokeStyle = dark ? 'rgba(170, 192, 235, 0.24)' : 'rgba(98, 76, 48, 0.36)';
      ctx.lineWidth = 0.6;
      ATLAS._lakes.forEach(ring => {
        if (!ring.length) return;
        const [x0, y0] = ring[0];
        if (x0 < lonMin - 15 || x0 > lonMax + 15 || y0 < latMin - 15 || y0 > latMax + 15) return;
        ctx.beginPath();
        for (let i = 0; i < ring.length; i++) {
          const [sx, sy] = project(ring[i][0], ring[i][1], W, H, bs);
          if (i === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      });

      if (cam.zoom >= 2.6) {
        ctx.strokeStyle = dark ? 'rgba(225, 195, 128, 0.50)' : 'rgba(86, 63, 35, 0.58)';
        ctx.lineWidth = cam.zoom >= 5 ? 1.1 : 0.8;
        const drawHi = lines => {
          lines.forEach(line => {
            if (!line.length) return;
            ctx.beginPath();
            for (let i = 0; i < line.length; i++) {
              const [sx, sy] = project(line[i][0], line[i][1], W, H, bs);
              if (i === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
            }
            ctx.stroke();
          });
        };
        if (lonMax > 123 && lonMin < 133 && latMax > 32 && latMin < 44) drawHi(ATLAS._hiKorea);
        if (lonMax > 21 && lonMin < 38 && latMax > 27 && latMin < 43) drawHi(ATLAS._hiLevant);
      }
      ctx.restore();

      ctx.save();
      ctx.textAlign = 'center';
      (ATLAS.waterLabels || []).forEach(wl => {
        if (cam.zoom < (wl.minZ || 0.8) || cam.zoom > (wl.maxZ || 30)) return;
        if (wl.lon < lonMin || wl.lon > lonMax || wl.lat < latMin || wl.lat > latMax) return;
        const [wx, wy] = project(wl.lon, wl.lat, W, H, bs);
        if (wx < 40 || wx > W - 40 || wy < 48 || wy > H - 24) return;
        ctx.font = `italic 600 ${Math.max(10, (wl.sz || 12) - 1)}px "Gowun Batang", serif`;
        ctx.fillStyle = dark ? 'rgba(155, 178, 224, 0.28)' : 'rgba(84, 67, 44, 0.36)';
        ctx.fillText(wl.t, wx, wy);
      });
      ctx.restore();

      // 그림책 지도: 바다의 배·고래·물고기·물결과 높은 산 (멀리서 볼 때만)
      if (deco) {
        const zs = (cam.zoom < 1.6 ? 1 : (cam.zoom < 2.6 ? 1.15 : 1.3)) * (W < 560 ? 0.8 : 1);
        ctx.save();
        ctx.globalAlpha = dark ? 0.6 : 0.72;
        INK_SEA.forEach(d => {
          if (d.lon < lonMin - 15 || d.lon > lonMax + 15 || d.lat < latMin - 10 || d.lat > latMax + 10) return;
          const [x, y] = project(d.lon, d.lat, W, H, bs);
          const e = inkImage(d.k, d.h * zs, dark);
          if (e) ctx.drawImage(e.cv, x - e.w / 2, y - e.h / 2, e.w, e.h);
        });
        ctx.restore();
      }

    }

    function draw() {
      const r = canvas.getBoundingClientRect(), W = r.width, H = r.height;
      if (W < 10 || H < 10) return;
      const dark = isDarkMode();
      const bs = baseScale(W, H);
      const PH = photoPins();
      const SON = PH && seasonOn();
      PH_ON = PH;
      PIN_K = W < 560 ? 0.78 : 1;
      if (PH) ensureInk();
      const PB = PH && !FILM && inkReady() && cam.zoom < (W < 560 ? 2.9 : 2.4);
      PB_ON = PB;
      const DECO = PH && inkReady() && cam.zoom < 4;
      const [lonMin, latMax] = unproject(0, 0, W, H, bs);
      const [lonMax, latMin] = unproject(W, H, W, H, bs);

      // 바탕 지도는 카메라가 그대로일 때 다시 그리지 않아요 (가리키기·사진 불러오기 때는 위에 핀만 새로)
      const bkey = `${W}x${H}|${canvas.width}x${canvas.height}|${dark ? 1 : 0}|${cam.lon.toFixed(4)}|${cam.lat.toFixed(4)}|${cam.zoom.toFixed(4)}|${DECO ? 'd' + INK.decoVer : ''}`;
      if (!baseCv) baseCv = document.createElement('canvas');
      if (baseKey !== bkey) {
        if (baseCv.width !== canvas.width || baseCv.height !== canvas.height) { baseCv.width = canvas.width; baseCv.height = canvas.height; }
        const bctx = baseCv.getContext('2d');
        bctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
        drawBaseLayer(bctx, W, H, dark, bs, lonMin, lonMax, latMin, latMax, DECO);
        baseKey = bkey;
      }
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(baseCv, 0, 0);
      ctx.restore();

      const activeRoute = (STATE.view === 'routes' && STATE.routeId) ? routeById[STATE.routeId] : null;
      const focusNode = byId[STATE.focus];

      function drawVerifiedArc(ux, uy, vx, vy, emph) {
        const dx = vx - ux, dy = vy - uy;
        const dist = Math.hypot(dx, dy);
        if (dist < 6) return;
        const lift = Math.min(110, Math.max(16, dist * 0.21));
        const mx = (ux + vx) * 0.5;
        const my = (uy + vy) * 0.5 - lift;
        const glowCol = dark ? 'rgba(255, 198, 102, 0.26)' : 'rgba(168, 44, 33, 0.20)';
        const mainCol = dark ? (emph ? '#ffd875' : '#f39c63') : (emph ? '#9e261b' : '#b33c2a');

        ctx.beginPath();
        ctx.moveTo(ux, uy);
        ctx.quadraticCurveTo(mx, my, vx, vy);
        ctx.strokeStyle = glowCol;
        ctx.lineWidth = emph ? 5.2 : 4.2;
        ctx.setLineDash([]);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(ux, uy);
        ctx.quadraticCurveTo(mx, my, vx, vy);
        ctx.strokeStyle = mainCol;
        ctx.lineWidth = emph ? 2.4 : 1.95;
        ctx.stroke();

        const t = 0.60;
        const qx = (1 - t) * (1 - t) * ux + 2 * (1 - t) * t * mx + t * t * vx;
        const qy = (1 - t) * (1 - t) * uy + 2 * (1 - t) * t * my + t * t * vy;
        const dtx = 2 * (1 - t) * (mx - ux) + 2 * t * (vx - mx);
        const dty = 2 * (1 - t) * (my - uy) + 2 * t * (vy - my);
        drawArrowhead(qx, qy, Math.atan2(dty, dtx), emph ? 5.8 : 5.0, mainCol);
      }

      if (activeRoute) {
        hitTargets = [];
        const routeStopIds = new Set(activeRoute.stops.map(s => s.id));

        ctx.save();
        ctx.globalAlpha = dark ? 0.18 : 0.20;
        mappedNodes.forEach(n => {
          if (n.lat == null || n.lon == null || routeStopIds.has(n.id)) return;
          const [px, py] = project(n.lon, n.lat, W, H, bs);
          if (px < -10 || px > W + 10 || py < -10 || py > H + 10) return;
          ctx.beginPath();
          ctx.arc(px, py, 2.8, 0, Math.PI * 2);
          ctx.fillStyle = sphColorById[n.sphere_id] || '#5a4632';
          ctx.fill();
        });
        ctx.restore();

        ctx.save();
        (activeRoute.links || []).forEach(lk => {
          const u = byId[lk.from], v = byId[lk.to];
          if (!u || !v || u.lat == null || v.lat == null) return;
          const [ux, uy] = project(u.lon, u.lat, W, H, bs);
          const [vx, vy] = project(v.lon, v.lat, W, H, bs);
          const isFocusEdge = (u.id === STATE.focus || v.id === STATE.focus);
          drawVerifiedArc(ux, uy, vx, vy, isFocusEdge);
        });
        ctx.restore();

        const routeOccupied = [];
        const stopProjected = [];
        activeRoute.stops.forEach((st, idx) => {
          const n = byId[st.id];
          if (!n || n.lat == null || n.lon == null) return;
          const [sx, sy] = project(n.lon, n.lat, W, H, bs);
          const isFocus = n.id === STATE.focus;
          const rad = isFocus ? 12.4 : 10.6;
          const key = `rt-${st.id}`;
          const isHov = hoverTarget && hoverTarget.key === key;
          hitTargets.push({ key, kind: 'routeStop', sx, sy, r: rad + 5, node: n, stop: st, stepIdx: idx });
          routeOccupied.push({ x0: sx - rad - 4, y0: sy - rad - 4, x1: sx + rad + 4, y1: sy + rad + 4 });
          stopProjected.push({ st, n, sx, sy, rad, isFocus, isHov });
        });

        stopProjected.forEach(({ st, sx, sy, rad, isFocus, isHov }) => {
          ctx.save();
          if (isFocus || isHov) {
            ctx.beginPath();
            ctx.arc(sx, sy, rad + 5.6, 0, Math.PI * 2);
            ctx.fillStyle = dark ? 'rgba(255, 216, 117, 0.34)' : 'rgba(158, 38, 27, 0.25)';
            ctx.fill();
          }
          ctx.beginPath();
          ctx.arc(sx, sy, rad, 0, Math.PI * 2);
          ctx.fillStyle = isFocus ? '#9e261b' : (dark ? '#2b3e74' : '#58381f');
          ctx.fill();
          ctx.lineWidth = isFocus ? 2.5 : 1.9;
          ctx.strokeStyle = isFocus ? '#fff8df' : '#f2d388';
          ctx.stroke();

          ctx.font = '700 11px "IBM Plex Sans KR", sans-serif';
          ctx.fillStyle = '#fffaf0';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(String(st.step), sx, sy + 0.5);
          ctx.restore();
        });

        ctx.save();
        ctx.lineJoin = 'round';
        ctx.miterLimit = 2;
        stopProjected.forEach(({ st, n, sx, sy, rad, isFocus }) => {
          const shortYr = cleanShortYear(n);
          const labelTxt = `${st.step}. ${shortPlaceName(n)}${shortYr ? ' (' + shortYr + ')' : ''}`;
          ctx.font = `${isFocus ? '700 12px' : '700 11px'} "Gowun Batang", serif`;
          const tw = ctx.measureText(labelTxt).width;
          const padX = 5, th = 12;
          const candidates = [
            { align: 'center', tx: sx, ty: sy - rad - 6, box: { x0: sx - tw / 2 - padX, y0: sy - rad - 6 - th, x1: sx + tw / 2 + padX, y1: sy - rad - 3 } },
            { align: 'center', tx: sx, ty: sy + rad + 13, box: { x0: sx - tw / 2 - padX, y0: sy + rad + 3, x1: sx + tw / 2 + padX, y1: sy + rad + 15 } },
            { align: 'left',   tx: sx + rad + 6, ty: sy + 4, box: { x0: sx + rad + 4, y0: sy - 7, x1: sx + rad + 8 + tw, y1: sy + 6 } },
            { align: 'right',  tx: sx - rad - 6, ty: sy + 4, box: { x0: sx - rad - 8 - tw, y0: sy - 7, x1: sx - rad - 4, y1: sy + 6 } }
          ];
          for (const cPos of candidates) {
            if (cPos.box.x0 < 12 || cPos.box.x1 > W - 12 || cPos.box.y0 < 14 || cPos.box.y1 > H - 14) continue;
            if (!rectsOverlap(cPos.box, routeOccupied)) {
              routeOccupied.push(cPos.box);
              ctx.textAlign = cPos.align;
              ctx.lineWidth = 3.4;
              ctx.strokeStyle = dark ? 'rgba(12, 17, 34, 0.94)' : 'rgba(249, 244, 232, 0.95)';
              ctx.strokeText(labelTxt, cPos.tx, cPos.ty);
              ctx.fillStyle = isFocus ? (dark ? '#ffe08a' : '#8f2419') : (dark ? '#f3ead5' : '#261b10');
              ctx.fillText(labelTxt, cPos.tx, cPos.ty);
              break;
            }
          }
        });
        ctx.restore();
      } else {
        if (!FILM && !(FIND_NEW && STATE.inFind && !STATE.findPicked) && focusNode && focusNode.lat != null && focusNode.lon != null) {
          const [fx, fy] = project(focusNode.lon, focusNode.lat, W, H, bs);
          const nbs = adj[focusNode.id] || [];
          ctx.save();
          nbs.forEach(nb => {
            if (nb.isHist) return;
            const tn = nb.node;
            if (!tn || tn.lat == null || tn.lon == null) return;
            const [tx, ty] = project(tn.lon, tn.lat, W, H, bs);
            const dist = Math.hypot(tx - fx, ty - fy);
            if (dist < 6) return;
            const lift = Math.min(95, Math.max(14, dist * 0.18));
            const mx = (fx + tx) * 0.5;
            const my = (fy + ty) * 0.5 - lift;
            ctx.beginPath();
            ctx.moveTo(fx, fy);
            ctx.quadraticCurveTo(mx, my, tx, ty);
            ctx.strokeStyle = dark ? 'rgba(198, 208, 232, 0.42)' : 'rgba(104, 82, 54, 0.48)';
            ctx.lineWidth = 1.35;
            ctx.setLineDash([4, 4]);
            ctx.stroke();
            ctx.setLineDash([]);
          });
          nbs.forEach(nb => {
            if (!nb.isHist) return;
            const tn = nb.node;
            if (!tn || tn.lat == null || tn.lon == null) return;
            const [tx, ty] = project(tn.lon, tn.lat, W, H, bs);
            if (nb.histDir === 'out') drawVerifiedArc(fx, fy, tx, ty, true);
            else drawVerifiedArc(tx, ty, fx, fy, true);
          });
          ctx.restore();
        }

        const ikey = `${W}x${H}|${cam.lon.toFixed(4)}|${cam.lat.toFixed(4)}|${cam.zoom.toFixed(4)}|${STATE.focus}|${STATE.findPicked ? 1 : 0}|${PH ? 1 : 0}|${SON ? 1 : 0}|${PB ? 1 : 0}|${mappedNodes.length}`;
        if (ikey !== itemsKey || !itemsCache) { itemsCache = buildNonOverlappingItems(W, H, bs); itemsKey = ikey; }
        const items = itemsCache;
        hitTargets = [];
        const occupied = [
          // 좌상단 플로팅 렌즈 바 및 우하단 줌 컨트롤 영역과 지명 라벨 충돌 회피
          { x0: 0, y0: 0, x1: W, y1: 42 },
          { x0: W - 140, y0: H - 46, x1: W, y1: H }
        ];
        if (PH) overlayBoxes(r).forEach(b => occupied.push(b));
        if (!FILM && SON && SEASON.todayId) todayBoxes(W, H, bs).forEach(b => occupied.push(b));
        const labelCandidates = [];

        if (FILM) { ctx.save(); ctx.globalAlpha = 0.35; } // 영화처럼 보기 중에는 다른 이야기는 작은 점으로 흐리게
        items.forEach((item, idx) => {
          const cnt = item.nodes.length;
          const rad = itemRadius(item);
          const key = cnt > 1 ? `cl-${idx}` : item.nodes[0].id;
          const isHov = hoverTarget && hoverTarget.key === key;
          item._titled = false;

          if (cnt > 1) {
            hitTargets.push({
              key, kind: 'cluster', sx: item.sx, sy: item.sy, r: rad + 4,
              nodes: item.nodes, sites: item.sites, lonSum: item.lonSum, latSum: item.latSum
            });
            const ownBox = {
              x0: item.sx - rad - 22, y0: item.sy - rad - 18,
              x1: item.sx + rad + 22, y1: item.sy + rad + 18
            };
            occupied.push(ownBox);
            item._own = ownBox;

            if (FILM) { ctx.beginPath(); ctx.arc(item.sx, item.sy, 4, 0, Math.PI * 2); ctx.fillStyle = dark ? '#ebcb7e' : '#5a4632'; ctx.fill(); }
            else if (PH) {
              const lit = SON && item.nodes.some(m => m.ch === SEASON.ch), rn = repNode(item.nodes);
              const o = { dark, focus: item.hasFocus, hov: isHov, count: cnt, glow: lit, dim: SON && !lit };
              if (!(PB && drawIconPin(item.sx, item.sy, rad * 2, rn, o, clusterInk(item.nodes)))) drawMedal(item.sx, item.sy, PB ? phRadius(item) : rad, rn, o);
            }
            else {
            ctx.save();
            if (item.hasFocus) {
              ctx.beginPath();
              ctx.arc(item.sx, item.sy, rad + 4.5, 0, Math.PI * 2);
              ctx.fillStyle = dark ? 'rgba(255, 217, 120, 0.28)' : 'rgba(174, 51, 40, 0.22)';
              ctx.fill();
            }
            ctx.beginPath();
            ctx.arc(item.sx, item.sy, rad, 0, Math.PI * 2);
            ctx.fillStyle = item.hasFocus ? '#9c2f23' : (dark ? '#263a6e' : '#4a3622');
            ctx.fill();
            ctx.lineWidth = (item.hasFocus || isHov) ? 2.2 : 1.6;
            ctx.strokeStyle = item.hasFocus ? '#fff6db' : (dark ? '#ebcb7e' : '#f6ecd4');
            ctx.stroke();

            ctx.font = `700 ${cnt >= 100 ? '9.5px' : '10.5px'} "IBM Plex Sans KR", sans-serif`;
            ctx.fillStyle = '#fffaf0';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(String(cnt), item.sx, item.sy + 0.5);
            ctx.restore();
            }

            if (item.hasFocus || (cam.zoom >= 5.2 && item.sites.size === 1) || (PH && cam.zoom >= 1.8)) {
              labelCandidates.push({
                sx: item.sx, sy: item.sy, rad, item,
                own: ownBox,
                text: PH ? `${storyLabel(repNode(item.nodes))} 외 ${cnt - 1}` : shortPlaceName(item.nodes[0]),
                prio: item.hasFocus ? 100 : (20 + cnt + (SON && item.nodes.some(m => m.ch === SEASON.ch) ? 15 : 0))
              });
            }
          } else {
            const n = item.nodes[0];
            hitTargets.push({
              key, kind: 'pin', sx: item.sx, sy: item.sy, r: Math.max(9, rad + 4),
              node: n, nodes: item.nodes
            });
            const ownBox = {
              x0: item.sx - rad - 3, y0: item.sy - rad - 3,
              x1: item.sx + rad + 3, y1: item.sy + rad + 3
            };
            occupied.push(ownBox);
            item._own = ownBox;

            if (FILM) { ctx.beginPath(); ctx.arc(item.sx, item.sy, 3, 0, Math.PI * 2); ctx.fillStyle = dark ? '#ebcb7e' : '#5a4632'; ctx.fill(); }
            else if (PH && (PB || (n.img && !n.typ))) {
              const lit = SON && n.ch === SEASON.ch;
              const o = { dark, focus: item.hasFocus, hov: isHov, glow: lit, dim: SON && !lit };
              if (!(PB && drawIconPin(item.sx, item.sy, rad * 2, n, o))) {
                if (n.img && !n.typ) drawMedal(item.sx, item.sy, PB ? phRadius(item) : rad, n, o);
                else { ctx.beginPath(); ctx.arc(item.sx, item.sy, 5, 0, Math.PI * 2); ctx.fillStyle = dark ? '#ebcb7e' : '#5a4632'; ctx.fill(); }
              }
            }
            else {
            ctx.save();
            if (item.hasFocus) {
              ctx.beginPath();
              ctx.arc(item.sx, item.sy, rad + 4.8, 0, Math.PI * 2);
              ctx.fillStyle = dark ? 'rgba(255, 217, 120, 0.30)' : 'rgba(174, 51, 40, 0.24)';
              ctx.fill();
            }
            ctx.beginPath();
            ctx.arc(item.sx, item.sy, rad, 0, Math.PI * 2);
            ctx.fillStyle = sphColorById[n.sphere_id] || (chById[n.ch] && chById[n.ch].color) || '#233A7C';
            ctx.fill();
            ctx.lineWidth = (item.hasFocus || isHov) ? 2.3 : 1.35;
            ctx.strokeStyle = item.hasFocus ? '#fff9e6' : (dark ? '#e8c776' : '#fbf4e3');
            ctx.stroke();
            ctx.restore();
            }

            if (item.hasFocus || item.hasNb || cam.zoom >= 2.6) {
              labelCandidates.push({
                sx: item.sx, sy: item.sy, rad, item,
                own: ownBox,
                text: PH ? storyLabel(n) : shortPlaceName(n),
                isFocus: item.hasFocus,
                prio: item.hasFocus ? 100 : (item.hasNb ? 60 : (n.beyond ? 30 : (n.deep ? 20 : 10)))
              });
            }
          }
        });
        if (FILM) { ctx.restore(); hitTargets = []; }
        if (PB) drawRegionTitles(W, H, bs, dark, occupied, items);

        labelCandidates.sort((a, b) => b.prio - a.prio);
        const maxLabels = cam.zoom < 1.6 ? 6 : (cam.zoom < 3.2 ? 10 : (cam.zoom < 6.0 ? 15 : 22));
        let placedCount = 0;

        ctx.save();
        ctx.textAlign = 'center';
        ctx.lineJoin = 'round';
        ctx.miterLimit = 2;

        for (let i = 0; !FILM && i < labelCandidates.length && placedCount < maxLabels; i++) {
          const c = labelCandidates[i];
          if (!c.text || (c.item && c.item._titled)) continue;
          ctx.font = `${c.isFocus ? '700 12px' : '700 11px'} "Gowun Batang", serif`;
          const tw = ctx.measureText(c.text).width;
          const padX = 6, textH = 12;

          const tryPositions = [
            { tx: c.sx, ty: c.sy - c.rad - 5, box: { x0: c.sx - tw / 2 - padX, y0: c.sy - c.rad - 5 - textH, x1: c.sx + tw / 2 + padX, y1: c.sy - c.rad - 2 } },
            { tx: c.sx, ty: c.sy + c.rad + 12, box: { x0: c.sx - tw / 2 - padX, y0: c.sy + c.rad + 2, x1: c.sx + tw / 2 + padX, y1: c.sy + c.rad + 14 } }
          ];

          for (const pos of tryPositions) {
            if (pos.box.x0 < 16 || pos.box.x1 > W - 16 || pos.box.y0 < 44 || pos.box.y1 > H - 14) continue;
            if (!rectsOverlap(pos.box, occupied, PH ? c.own : null)) {
              occupied.push(pos.box);
              ctx.lineWidth = c.isFocus ? 3.6 : 3.1;
              ctx.strokeStyle = dark ? 'rgba(12, 17, 34, 0.92)' : 'rgba(248, 242, 229, 0.94)';
              ctx.strokeText(c.text, pos.tx, pos.ty);
              ctx.fillStyle = c.isFocus ? (dark ? '#ffe08a' : '#8f2419') : (dark ? '#efe6d2' : '#2b2015');
              ctx.fillText(c.text, pos.tx, pos.ty);
              placedCount++;
              break;
            }
          }
        }
        ctx.restore();
        if (!FILM && SON && SEASON.todayId) drawTodayWindow(W, H, bs, dark);
        if (FILM) drawFilmStops(W, H, bs, dark);
      }

      ctx.save();
      ctx.strokeStyle = dark ? 'rgba(211, 176, 103, 0.36)' : 'rgba(98, 73, 40, 0.52)';
      ctx.lineWidth = 1.4;
      ctx.strokeRect(5, 5, W - 10, H - 10);
      ctx.lineWidth = 0.7;
      ctx.strokeRect(9, 9, W - 18, H - 18);
      if (W > 420 && H > 230) drawCompassRose(32, H - 32, dark);
      ctx.restore();
    }

    draw();
    pinRedraw = draw;

    function pickAt(sx, sy) {
      for (let i = hitTargets.length - 1; i >= 0; i--) {
        const t = hitTargets[i];
        if (t.box ? (sx >= t.box.x0 - 2 && sx <= t.box.x1 + 2 && sy >= t.box.y0 - 2 && sy <= t.box.y1 + 2) : Math.hypot(t.sx - sx, t.sy - sy) <= t.r) return t;
      }
      return null;
    }

    let dragging = false, dragMoved = false, lastPt = { x: 0, y: 0 };
    canvas.addEventListener('pointerdown', ev => {
      cancelAnimationFrame(animRaf);
      dragging = true; dragMoved = false;
      hideTip();
      lastPt = { x: ev.clientX, y: ev.clientY };
      try { canvas.setPointerCapture(ev.pointerId); } catch (e) {}
    });
    canvas.addEventListener('pointermove', ev => {
      const rect = canvas.getBoundingClientRect();
      const sx = ev.clientX - rect.left, sy = ev.clientY - rect.top;
      if (dragging) {
        const dx = ev.clientX - lastPt.x, dy = ev.clientY - lastPt.y;
        if (Math.hypot(dx, dy) > 3) dragMoved = true;
        const bs = baseScale(rect.width, rect.height);
        cam.lon -= dx / (bs * cam.zoom * ASPECT_X);
        cam.lat += dy / (bs * cam.zoom);
        STATE.lens = '';
        clampCam();
        lastPt = { x: ev.clientX, y: ev.clientY };
        draw();
      } else {
        const hit = pickAt(sx, sy);
        const prevKey = hoverTarget ? hoverTarget.key : '';
        const nextKey = hit ? hit.key : '';
        hoverTarget = hit;
        if (prevKey !== nextKey) {
          canvas.style.cursor = hit ? 'pointer' : 'grab';
          draw();
        }
        if (hit) showTip(hit, rect.width, rect.height);
        else hideTip();
      }
    });
    canvas.addEventListener('pointerleave', () => {
      hoverTarget = null;
      hideTip();
      draw();
    });
    canvas.addEventListener('pointerup', ev => {
      if (!dragging) return;
      dragging = false;
      if (!dragMoved) {
        const rect = canvas.getBoundingClientRect();
        const hit = pickAt(ev.clientX - rect.left, ev.clientY - rect.top);
        if (hit) {
          hideTip();
          if (hit.kind === 'filmStop') {
            if (FILM && FILM.go) FILM.go(hit.stepIdx);
          } else if (hit.kind === 'routeStop') {
            onSelectPin(hit.node.id, hit.stepIdx);
          } else if (hit.kind === 'pin') {
            onSelectPin(hit.node.id, null);
          } else if (hit.kind === 'cluster') {
            const cLon = hit.lonSum / hit.nodes.length;
            const cLat = hit.latSum / hit.nodes.length;
            const singleCity = hit.sites && hit.sites.size === 1;
            if (!singleCity && cam.zoom < 7.5) {
              STATE.lens = '';
              flyTo(cLon, cLat, Math.min(9.2, cam.zoom * 2.1));
              onSelectCluster(hit.nodes, singleCity ? cleanPlaceLine(hit.nodes[0]) : '이 권역의 도시 이야기');
            } else {
              if (cam.zoom < 6.2) {
                STATE.lens = '';
                flyTo(cLon, cLat, 6.8);
              }
              onSelectCluster(hit.nodes, singleCity ? cleanPlaceLine(hit.nodes[0]) : '이 주변 지역의 이야기');
            }
          }
        }
      }
    });
    canvas.addEventListener('wheel', ev => {
      ev.preventDefault();
      cancelAnimationFrame(animRaf);
      hideTip();
      const rect = canvas.getBoundingClientRect();
      const bs = baseScale(rect.width, rect.height);
      const mx = ev.clientX - rect.left, my = ev.clientY - rect.top;
      const [mLon, mLat] = unproject(mx, my, rect.width, rect.height, bs);
      const factor = ev.deltaY < 0 ? 1.2 : 0.84;
      cam.zoom = Math.max(0.95, Math.min(24.0, cam.zoom * factor));
      cam.lon = mLon - (mx - rect.width * 0.5) / (bs * cam.zoom * ASPECT_X);
      cam.lat = mLat + (my - rect.height * 0.52) / (bs * cam.zoom);
      STATE.lens = '';
      clampCam();
      draw();
    }, { passive: false });

    const zIn = sectionEl.querySelector('[data-az-in]');
    const zOut = sectionEl.querySelector('[data-az-out]');
    const zWorld = sectionEl.querySelector('[data-az-world]');
    if (zIn) zIn.onclick = () => { STATE.lens = ''; flyTo(cam.lon, cam.lat, Math.min(24, cam.zoom * 1.5)); };
    if (zOut) zOut.onclick = () => { STATE.lens = ''; flyTo(cam.lon, cam.lat, Math.max(0.95, cam.zoom / 1.5)); };
    if (zWorld) zWorld.onclick = () => {
      STATE.lens = 'world';
      STATE.clusterCards = null;
      if (STATE.view === 'routes' && STATE.routeId && routeById[STATE.routeId]) {
        const rc = routeById[STATE.routeId].cam;
        flyTo(rc.lon, rc.lat, rc.zoom);
        return;
      }
      sectionEl.querySelectorAll('[data-lens-id]').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.lensId === 'world')));
      if (STATE.inFind) { const dc = findDefaultCam(); flyTo(dc.lon, dc.lat, dc.zoom); return; }
      flyTo(8.0, 18.0, 1.0);
    };

    atlasCleanup = () => { cancelAnimationFrame(animRaf); ro.disconnect(); if (pinRedraw === draw) pinRedraw = null; };
    return { flyTo, redraw: draw, fitTo };
  }

  /* =========================================================================
   * 3. 허브 메인 화면 렌더링
   * ========================================================================= */
  function ensureDefaultRouteSelection() {
    const routesList = (G && G.historicalRoutes) || [];
    if (!routesList.length) return null;
    let rt = STATE.routeId ? routeById[STATE.routeId] : null;
    if (!rt) {
      rt = routesList[0];
      STATE.routeId = rt.id;
      STATE.routeStepIdx = 0;
    }
    const idx = Math.max(0, Math.min(rt.stops.length - 1, STATE.routeStepIdx || 0));
    STATE.routeStepIdx = idx;
    return rt;
  }

  async function renderHub() {
    // 늦게 도착한 호출(첫 화면 setTimeout 등)이 이미 '찾기'로 넘어간 화면을 전시관으로 덮어쓰지 않게 해요.
    if (!location.hash.startsWith('#hub')) return;
    const viewEl = document.getElementById('view');
    if (!viewEl) return;
    document.body.classList.remove('on-cover', 'lock');
    const sheet = document.getElementById('sheet');
    if (sheet) sheet.hidden = true;

    const hp = parseHubHash();
    // '둘러보기'(#hub)는 전시관만 보여 줘요. 지도·분야·연결망은 '찾기'(#find)로 옮겼어요(2026-11-29).
    if (!hp || isPlainHubHash(hp)) {
      STATE.inFind = false;
      drawExhibitsDOM(viewEl);
      window.scrollTo(0, 0);
      return;
    }
    if (hp.view === 'beyond') { location.href = 'beyond.html'; return; }
    PENDING_HP = hp;
    whenIXReady(() => { if (location.hash.startsWith('#hub')) location.replace('#find'); });
  }

  function isPlainHubHash(hp) {
    if (hp.view === 'exhibits') return true;
    return !hp.view && !hp.focus && !hp.ch && !hp.era && !hp.region && !hp.sphere && !hp.zoom && !hp.lens && !hp.route;
  }

  // 예전 '#hub?...' 주소(카드의 '지도에서 위치 보기' 등)를 찾기 화면 상태로 옮겨 적용 (자료를 불러온 뒤에 불러요)
  function applyHubParams(hp) {
    if (hp) {
      if (hp.focus && byId[hp.focus]) STATE.focus = hp.focus;
      if (hp.view && ['exhibits', 'map', 'browse', 'era', 'net'].includes(hp.view)) {
        STATE.view = hp.view;
      } else if (hp.view === 'routes') {
        STATE.view = 'map';
      }
      if (hp.ch) STATE.ch = hp.ch;
      if (hp.era) STATE.era = hp.era;
      if (hp.region) STATE.region = hp.region;
      if (hp.sphere) STATE.sphere = hp.sphere;
      if (hp.route && routeById[hp.route]) {
        const rt = routeById[hp.route];
        STATE.view = 'routes';
        STATE.routeId = rt.id;
        STATE.routeStepIdx = 0;
        STATE.lens = '';
        STATE.clusterCards = null;
        STATE.mapCam = { lon: rt.cam.lon, lat: rt.cam.lat, zoom: rt.cam.zoom };
        if (!hp.focus && rt.stops && rt.stops[0]) STATE.focus = rt.stops[0].id;
      } else if (hp.lens) {
        const lObj = LENS_PRESETS.find(l => l.id === hp.lens);
        if (lObj) {
          STATE.view = 'map';
          STATE.lens = lObj.id;
          STATE.routeId = '';
          STATE.mapCam = { lon: lObj.lon, lat: lObj.lat, zoom: lObj.zoom };
        }
      }
      if (hp.zoom === 'city' && byId[STATE.focus]) {
        const fn = byId[STATE.focus];
        STATE.view = 'map';
        STATE.routeId = '';
        if (fn.lat != null && fn.lon != null) {
          STATE.lens = '';
          STATE.mapCam = { lon: fn.lon, lat: fn.lat, zoom: cityZoomFor(fn) };
          const sibs = sameSiteNodesFor(fn, filterNodes());
          STATE.clusterCards = sibs.length > 1 ? sibs : null;
          STATE.clusterLabel = sibs.length > 1 ? cleanPlaceLine(fn) : '';
        }
      } else if ((!hp.view || hp.view === 'map') && !hp.zoom && !hp.lens && !hp.route) {
        if (!hp.view && !hp.focus && !hp.ch && !hp.era && !hp.region && !hp.sphere) {
          // 메뉴의 '둘러보기'(#hub)를 누르면 첫 화면은 전시관
          STATE.view = 'exhibits';
        } else {
          STATE.view = 'map';
          STATE.routeId = '';
          STATE.lens = 'world';
          STATE.mapCam = { lon: 8.0, lat: 18.0, zoom: 1.0 };
        }
      }
    }
    if (STATE.view === 'routes') {
      const rt = ensureDefaultRouteSelection();
      if (rt && rt.stops[STATE.routeStepIdx]) STATE.focus = rt.stops[STATE.routeStepIdx].id;
    }
  }

  // 찾기 화면: 맨 위 검색창(원래 찾기 검색)은 그대로 두고, 그 옆에 조건 버튼, 아래에 지도·분야·연결망
  async function mountFindStage() {
    if (!/^#find\b/.test(location.hash)) return;
    const viewEl = document.getElementById('view');
    const q = viewEl && viewEl.querySelector('#q');
    const leafIn = q && q.closest('.leaf-in');
    if (!leafIn) return;
    const existing = leafIn.querySelector('#findStage');
    if (existing) {
      // 이미 찾기 화면인데 예전 주소(카드의 '지도에서 위치 보기' 등)로 다시 들어온 경우: 그 장소·이야기로 바로 옮겨 줘요.
      if (PENDING_HP && STATE.inFind && G) {
        const hp = PENDING_HP;
        PENDING_HP = null;
        applyHubParams(hp);
        STATE.findPicked = !!(hp.focus && byId[hp.focus]);
        STATE.era = '';
        if (!['map', 'browse', 'net', 'routes'].includes(STATE.view)) {
          STATE.view = 'map';
          STATE.routeId = '';
          STATE.lens = 'world';
          STATE.mapCam = findDefaultCam();
        }
        await drawHubDOM(existing);
        const r = existing.getBoundingClientRect();
        if (r.top < 56 || r.top > window.innerHeight * 0.6) window.scrollTo({ top: Math.max(0, r.top + window.scrollY - 70) });
      }
      return;
    }
    const outer = leafIn.closest('.wrap');
    if (outer) outer.classList.add('find-wide');
    const bar = document.createElement('div');
    bar.className = 'find-bar';
    q.parentNode.insertBefore(bar, q);
    bar.appendChild(q);
    const slot = document.createElement('span');
    slot.id = 'findTgSlot';
    slot.className = 'find-tg';
    bar.appendChild(slot);
    const stage = document.createElement('div');
    stage.id = 'findStage';
    stage.className = 'find-stage';
    leafIn.appendChild(stage);
    const leaf = leafIn.closest('.leaf') || leafIn;
    const sync = () => {
      const typing = !!q.value.trim();
      stage.hidden = typing;
      slot.hidden = typing;
      leaf.classList.toggle('find-browsing', !typing);
    };
    q.addEventListener('input', sync);
    sync();
    stage.innerHTML = '<div class="hub-loading">지도와 목록을 펼치는 중이에요…</div>';
    try {
      await Promise.all([ensureGraph(), ensureAtlas(), ensureIndexData().catch(() => null)]);
    } catch (e) {
      stage.innerHTML = '<div class="hub-loading">자료를 불러오지 못했어요. 새로고침해 주세요.</div>';
      return;
    }
    if (!document.body.contains(stage)) return;
    if (!STATE.inFind && !PENDING_HP && STATE.view === 'map' && STATE.lens === 'world') STATE.mapCam = findDefaultCam();
    STATE.inFind = true;
    STATE.q = '';
    STATE.netTrail = [];
    if (PENDING_HP) {
      const hp = PENDING_HP;
      PENDING_HP = null;
      applyHubParams(hp);
      STATE.findPicked = !!(hp.focus && byId[hp.focus]);
    }
    STATE.era = ''; // 시대 조건은 찾기 화면에서 쓰지 않아요
    if (!['map', 'browse', 'net', 'routes'].includes(STATE.view)) {
      STATE.view = 'map';
      STATE.routeId = '';
      STATE.lens = 'world';
      STATE.mapCam = findDefaultCam();
    }
    if (!byId[STATE.focus]) STATE.focus = 'sci-meridian';
    await drawHubDOM(stage);
  }

  // 본 사이트가 카드 목록(IX)을 다 불러온 뒤에 주소를 바꿔요. 너무 일찍 바꾸면 찾기 화면이 빈 목록으로 열려요.
  function whenIXReady(fn) {
    const ready = () => { try { return typeof IX === 'object' && !!IX; } catch (e) { return true; } };
    if (ready()) { fn(); return; }
    let n = 0;
    const t = setInterval(() => { if (ready() || ++n > 200) { clearInterval(t); fn(); } }, 50);
  }

  // 찾기 화면 지도의 첫 위치: 휴대폰처럼 좁은 화면에서는 이야기가 가장 많은 유럽·지중해 쪽을 당겨서 보여 줘요.
  function findDefaultCam() {
    return (window.innerWidth || 1024) < 600 ? { lon: 25.0, lat: 33.0, zoom: 2.0 } : { lon: 8.0, lat: 18.0, zoom: 1.0 };
  }

  // 예전 '모두 둘러보기'(#all) → 찾기 화면의 '분야' (분야 이름 칸부터)
  function goFindBrowse() {
    STATE.view = 'browse';
    STATE.bCat = '';
    STATE.bLimit = 24;
    location.replace('#find');
    const st = document.getElementById('findStage');
    if (st && STATE.inFind) drawHubDOM(st); // 이미 찾기 화면이면 바로 다시 그리기
  }

  function placeFindToggle(viewEl) {
    const slot = document.getElementById('findTgSlot');
    if (!slot) return;
    const tg = viewEl.querySelector('#hubFilterToggle');
    slot.replaceChildren();
    if (tg) slot.appendChild(tg);
  }

  // 지도에서 점을 눌렀을 때만 아래에 뜨는 작은 카드 (사진·제목·한 줄·이야기 펼치기)
  // 찾기 화면의 작은 이야기 카드 (지도·연결망 공용). 아직 읽을 쪽이 없는 이야기는 '준비 중'으로만 보여 줘요.
  function hasStoryPage(m) { return !!(m && (m.deep || m.inSite || m.beyond)); }
  function findThumbHTML(m) {
    return `<span class="find-pick-th">${m.img && !m.typ ? `<img src="${esc(m.img)}" alt="" loading="lazy">` : esc([...m.t][0] || '글')}</span>`;
  }
  function findPickCardHTML(m) {
    const tx = `<span class="find-pick-tx"><b>${esc(m.t)}</b><small>${esc(cleanPlaceLine(m))}</small>${cleanCardSub(m) ? `<span>${esc(cleanCardSub(m))}</span>` : ''}</span>`;
    if (!hasStoryPage(m)) return `<div class="find-pick is-soon">${findThumbHTML(m)}${tx}<span class="find-pick-go">준비 중인 이야기</span></div>`;
    return `<a class="find-pick" href="${esc(cardHref(m))}">${findThumbHTML(m)}${tx}<span class="find-pick-go">이야기 펼치기</span></a>`;
  }

  // 연결망에서 쓰는 '이어진 이야기' 목록 (같은 이야기가 두 번 이어져 있으면 한 번만, 역사로 이어진 쪽을 먼저)
  function netNbs(id) {
    const seen = new Set([id]);
    return (adj[id] || []).filter(nb => nb.node && !seen.has(nb.id) && seen.add(nb.id));
  }

  // 찾기 > 연결망 아래: 가운데 이야기 카드 + 이어진 이야기 목록 (누르면 그 이야기가 가운데로 와요)
  function renderFindNetHTML(n) {
    const nbs = netNbs(n.id);
    const lim = STATE.netLimit || 12;
    const hasHist = nbs.some(x => x.isHist);
    // 시안: 읽을 수 있는 이야기는 사진·질문과 함께, 준비 중인 이야기는 맨 아래 한 줄로
    const ready = FIND_NEW ? nbs.filter(nb => hasStoryPage(nb.node)) : nbs;
    const soon = FIND_NEW ? nbs.filter(nb => !hasStoryPage(nb.node)) : [];
    const row = nb => {
      const m = nb.node;
      const meta = [cleanPlaceLine(m), cleanShortYear(m)].filter(Boolean).join(' · ');
      const hook = FIND_NEW && m.q ? m.q : '';
      return `<li><button type="button" class="find-net-row${nb.isHist ? ' is-hist' : ''}" data-net-go="${esc(m.id)}">
          ${findThumbHTML(m)}
          <span class="find-pick-tx"><b>${esc(m.t)}</b><small>${esc(meta)}</small>${nb.isHist && nb.histWhy ? `<span>${esc(nb.histWhy)}</span>` : (hook ? `<span class="find-net-q">“${esc(hook)}”</span>` : '')}</span>
          ${FIND_NEW && !nb.isHist ? '' : `<span class="find-net-tag">${nb.isHist ? '역사로 이어짐' : '함께 읽기'}</span>`}
        </button></li>`;
    };
    const soonHTML = soon.length
      ? `<p class="find-net-soon">준비 중인 이야기 ${soon.length}편 · ${soon.slice(0, 10).map(nb => `<button type="button" data-net-go="${esc(nb.id)}">${esc(nb.node.t)}</button>`).join('<span aria-hidden="true">, </span>')}${soon.length > 10 ? ` 외 ${soon.length - 10}편` : ''}</p>`
      : '';
    return `<div class="find-picks">${findPickCardHTML(n)}</div>
      <div class="find-net-list">
        <p class="find-pick-k">이어진 이야기 ${nbs.length}편</p>
        ${nbs.length
          ? `<p class="find-net-how">그림의 점이나 아래 이야기를 누르면 그 이야기가 가운데로 와요.${hasHist ? ' 붉은 선은 역사로 이어진 이야기예요.' : ''}</p>
        ${ready.length ? `<ul class="find-net-rows">${ready.slice(0, lim).map(row).join('')}</ul>` : ''}
        ${ready.length > lim ? `<button type="button" class="hub-more-btn find-more" data-net-more>더 보기 (남은 ${ready.length - lim}편)</button>` : ''}
        ${soonHTML}`
          : '<p class="find-net-how">이 이야기와 이어진 이야기는 아직 없어요.</p>'}
      </div>`;
  }

  /* 찾기 새 시안: 이야기 꼬리잡기 — 두 이야기를 고르면 그 사이를 잇는 이야기를 하나씩 따라가요.
   * 고리마다 '왜 이어지는지' 한 줄은 data/story-links.json 에서 가져와요 (사이트에 이미 있는 글에서 모은 것). */
  let LINKS = null, linksLoading = null, CH_ADJ = null;
  const CHAIN = { a: '', b: '', path: null, step: 0, pick: '', q: '', msg: '', avoid: null };
  const CH_COST = { hist: 1, qa: 1, route: 1, text: 1.3, site: 1.8, set: 2, go: 5 };
  function ensureLinks() {
    if (LINKS) return Promise.resolve(LINKS);
    if (linksLoading) return linksLoading;
    linksLoading = fetch('data/story-links.json?v=3')
      .then(r => (r.ok ? r.json() : null))
      .catch(() => null)
      .then(d => {
        LINKS = d && d.links ? d : { links: {}, puzzles: [] };
        CH_ADJ = new Map();
        Object.keys(LINKS.links).forEach(key => {
          const r = LINKS.links[key];
          if (r.k === 'route') return; /* 전파 길에서 나온 고리도 함께 내림 (2026-11-30) */
          const [a, b] = key.split('|');
          if (!byId[a] || !byId[b]) return;
          r.key = key;
          if (!CH_ADJ.has(a)) CH_ADJ.set(a, []);
          if (!CH_ADJ.has(b)) CH_ADJ.set(b, []);
          CH_ADJ.get(a).push({ id: b, r });
          CH_ADJ.get(b).push({ id: a, r });
        });
        linksLoading = null;
        return LINKS;
      });
    return linksLoading;
  }
  // 가장 잘 설명된 길: 역사·카드의 물음·옛길·본문 문장으로 이어진 고리를 먼저, 설명이 없는 고리는 되도록 피해요
  function chainFind(a, b, avoid) {
    if (!CH_ADJ || !CH_ADJ.has(a) || !CH_ADJ.has(b) || a === b) return null;
    const dist = new Map([[a, 0]]), prev = new Map(), done = new Set(), q = [[0, a]];
    while (q.length) {
      let mi = 0;
      for (let i = 1; i < q.length; i++) if (q[i][0] < q[mi][0]) mi = i;
      const [d, x] = q.splice(mi, 1)[0];
      if (done.has(x)) continue;
      done.add(x);
      if (x === b) break;
      (CH_ADJ.get(x) || []).forEach(({ id: y, r }) => {
        if (done.has(y) || (avoid && avoid.has(y) && y !== b)) return;
        const nd = d + (CH_COST[r.k] || 5) + 0.35;
        if (!dist.has(y) || nd < dist.get(y)) { dist.set(y, nd); prev.set(y, [x, r]); q.push([nd, y]); }
      });
    }
    if (!prev.has(b)) return null;
    const nodes = [b], links = [];
    while (nodes[nodes.length - 1] !== a) {
      const [x, r] = prev.get(nodes[nodes.length - 1]);
      links.push(r);
      nodes.push(x);
    }
    nodes.reverse();
    links.reverse();
    return links.length <= 9 ? { nodes, links } : null;
  }
  function chainPool() { return CH_ADJ ? [...CH_ADJ.keys()].map(id => byId[id]).filter(n => n && n.inSite) : []; }
  function chainPuzzles() { return ((LINKS && LINKS.puzzles) || []).filter(p => p && byId[p[0]] && byId[p[1]] && CH_ADJ.has(p[0]) && CH_ADJ.has(p[1])); }
  function chainRandomPair() {
    const pool = chainPool().filter(n => n.deep);
    for (let t = 0; t < 40 && pool.length > 1; t++) {
      const a = pool[Math.floor(Math.random() * pool.length)], b = pool[Math.floor(Math.random() * pool.length)];
      if (!a || !b || a.id === b.id || a.ch === b.ch) continue;
      const p = chainFind(a.id, b.id);
      if (p && p.links.length >= 3 && p.links.length <= 6 && !p.links.some(r => r.k === 'go')) return [a.id, b.id];
    }
    return null;
  }
  function josaRo(w) {
    const c = [...String(w || '')].reverse().find(x => /[가-힣]/.test(x));
    if (!c) return '로';
    const f = (c.charCodeAt(0) - 0xac00) % 28;
    return f === 0 || f === 8 ? '로' : '으로';
  }
  function chainName(t) { return /[「『‘“]/.test(t) ? t : `「${t}」`; }
  function chainWhyHTML(r, x, y) {
    const src = r.f && byId[r.f] ? byId[r.f] : null;
    let lb = '', body = '';
    if (r.k === 'hist') { lb = '역사로 이어져요'; body = esc(r.w); }
    else if (r.k === 'qa') { lb = src ? `${chainName(src.t)} 카드의 물음` : '카드의 물음'; body = `<span class="fc-qq">“${esc(r.q)}”</span> ${esc(r.w)}`; }
    else if (r.k === 'route') { lb = `옛길 · ${r.r || ''}`; body = esc(r.w); }
    else if (r.k === 'text') { lb = src ? `${chainName(src.t)}에 이렇게 나와요` : '카드에 이렇게 나와요'; body = esc(r.w); }
    else if (r.k === 'site') { lb = '같은 곳'; body = esc(`둘 다 ${shortPlaceName(x) || cleanPlaceLine(x)}의 이야기예요.`); }
    else if (r.k === 'set') {
      lb = '같은 묶음';
      const ka = String(r.key || '').split('|')[0];
      const px = ka === x.id ? r.pa : r.pb, py = ka === x.id ? r.pb : r.pa;
      body = esc(`둘 다 ‘${r.w}’ 묶음에 실렸어요.`) + (px && py ? ' ' + esc(`‘${px}’에서 ‘${py}’${josaRo(py)} 이어져요.`) : '');
    }
    else { lb = '함께 읽기'; body = '카드를 만들 때 함께 보라고 적어 둔 사이예요. 왜 이어지는지는 아직 적지 않았어요.'; }
    return `<p class="fc-why"><b class="fc-lb">${esc(lb)}</b>${body}</p>`;
  }
  function chainKid() { const b = document.getElementById('kid'); return !!(b && b.getAttribute('aria-pressed') === 'true'); }
  function chainCardHTML(n, role) {
    const ch = chById[n.ch];
    const meta = [ch && ch.t, cleanPlaceLine(n), cleanShortYear(n)].filter(Boolean).join(' · ');
    const q = chainKid() ? (n.kq || n.q) : n.q;
    return `<a class="fc-card${role ? ` is-${role}` : ''}" href="${esc(cardHref(n))}">
          <span class="fc-ph">${n.img && !n.typ ? `<img src="${esc(n.img)}" alt="" loading="lazy" decoding="async" style="object-position:${cvPos(n.cv)}">` : ''}${role === 'a' ? '<em>출발</em>' : (role === 'b' ? '<em>도착</em>' : '')}</span>
          <span class="fc-tx"><small>${esc(meta)}</small><b>${esc(n.t)}</b>${q ? `<span class="fc-q">“${esc(q)}”</span>` : ''}<i>이야기 펼치기 →</i></span>
        </a>`;
  }
  function chainEndHTML(n, which) {
    const on = CHAIN.pick === which;
    return `<div class="fc-end">
          <span class="fc-end-k">${which === 'a' ? '출발' : '도착'} 이야기</span>
          <button type="button" class="fc-end-card${on ? ' on' : ''}" data-chain-pick="${which}" aria-expanded="${on}">
            <span class="fc-end-ph">${n && n.img && !n.typ ? `<img src="${esc(n.img)}" alt="" style="object-position:${cvPos(n.cv)}">` : ''}</span>
            <span class="fc-end-tx"><b>${n ? esc(n.t) : '골라 주세요'}</b><small>${on ? '고르는 중…' : '바꾸기'}</small></span>
          </button>
        </div>`;
  }
  function chainResultsHTML() {
    const norm = v => String(v || '').replace(/[\s「」『』‘’“”'"·()]/g, '').toLowerCase();
    const q = norm(CHAIN.q);
    let list;
    if (q) {
      list = chainPool().filter(n => norm(n.t).includes(q) || norm(n.place_label).includes(q))
        .sort((x, y) => (norm(y.t).startsWith(q) - norm(x.t).startsWith(q)) || (norm(y.t).includes(q) - norm(x.t).includes(q)) || ((y.deep ? 1 : 0) - (x.deep ? 1 : 0)) || x.t.length - y.t.length);
    }
    else {
      const ids = [];
      if (SEASON && SEASON.todayId) ids.push(SEASON.todayId);
      chainPuzzles().forEach(p => ids.push(p[0], p[1]));
      const seen = new Set();
      list = ids.map(id => byId[id]).filter(n => n && CH_ADJ.has(n.id) && !seen.has(n.id) && seen.add(n.id));
    }
    list = list.slice(0, 12);
    if (!list.length) return '<li class="fc-none">찾는 이야기가 없어요. 다른 낱말로 찾아보세요.</li>';
    return list.map(n => `<li><button type="button" data-chain-choose="${esc(n.id)}">${findThumbHTML(n)}<span><b>${esc(n.t)}</b><small>${esc([chById[n.ch] && chById[n.ch].t, cleanPlaceLine(n)].filter(Boolean).join(' · '))}</small></span></button></li>`).join('');
  }
  function renderChainHTML() {
    const A = byId[CHAIN.a], B = byId[CHAIN.b], P = CHAIN.path;
    const puz = chainPuzzles().slice(0, 5);
    let pathHTML = '';
    if (P) {
      const hops = P.links.length, parts = [];
      for (let i = 0; i <= CHAIN.step && i < P.nodes.length; i++) {
        if (i > 0) {
          const r = P.links[i - 1];
          parts.push(`<li class="fc-link fc-k-${esc(r.k)}"${i === CHAIN.step ? ' data-new' : ''}><span class="fc-knot" aria-hidden="true">${i}</span>${chainWhyHTML(r, byId[P.nodes[i - 1]], byId[P.nodes[i]])}</li>`);
        }
        parts.push(`<li class="fc-step">${chainCardHTML(byId[P.nodes[i]], i === 0 ? 'a' : (i === hops ? 'b' : ''))}</li>`);
      }
      const told = P.links.filter(r => r.k !== 'go').length;
      pathHTML = `<ol class="fc-path" aria-live="polite">${parts.join('')}</ol>
        <div class="fc-ctrl">${CHAIN.step >= hops
          ? `<p class="fc-done"><b>${hops}고리 만에 이어졌어요!</b>${told === hops ? '고리마다 이어진 까닭이 있었어요.' : `고리 ${hops}개 가운데 ${told}개에 까닭이 적혀 있어요.`}</p>
          <button type="button" class="fc-btn" data-chain-alt>다른 길로 가 보기</button>
          <button type="button" class="fc-btn" data-chain-top>다른 짝 고르기</button>`
          : `<button type="button" class="fh-go" data-chain-next>다음 고리 보기 <span aria-hidden="true">→</span></button>
          <button type="button" class="fc-btn" data-chain-all>한꺼번에 보기</button>
          <span class="fc-prog">${CHAIN.step} / ${hops}고리</span>`}</div>`;
    }
    return `<div class="fw-head">
        <p class="fw-k">이야기 꼬리잡기</p>
        <h3>이 둘은 어떻게 이어질까요?</h3>
        <p class="fw-sub">두 이야기를 고르면 그 사이를 잇는 이야기를 하나씩 따라가요. 고리마다 왜 이어지는지 한 줄씩 붙어 있어요.</p>
      </div>
      <div class="fc-pick">
        ${chainEndHTML(A, 'a')}
        <span class="fc-mid" aria-hidden="true">→<b>?</b></span>
        ${chainEndHTML(B, 'b')}
        <button type="button" class="fh-go fc-run" data-chain-run${A && B && A !== B ? '' : ' disabled'}>${P ? '처음부터 다시' : '따라가 보기'} <span aria-hidden="true">→</span></button>
      </div>
      ${CHAIN.pick ? `<div class="fc-picker">
        <label class="fc-search-l">${CHAIN.pick === 'a' ? '출발' : '도착'} 이야기 고르기<input type="search" class="fc-search" data-chain-q placeholder="이야기 이름이나 곳으로 찾기 (예: 고요한 밤, 켈스, 로마)" value="${esc(CHAIN.q)}" autocomplete="off"></label>
        <ul class="fc-results" data-chain-results>${chainResultsHTML()}</ul>
        <button type="button" class="fc-btn" data-chain-cancel>닫기</button>
      </div>` : ''}
      ${puz.length ? `<div class="fc-sugg"><span>이런 짝은 어때요?</span>${puz.map((p, i) => `<button type="button" data-chain-puz="${i}"${p[0] === CHAIN.a && p[1] === CHAIN.b ? ' aria-pressed="true"' : ''}>${esc(byId[p[0]].t)} → ${esc(byId[p[1]].t)}</button>`).join('')}<button type="button" class="fc-rand" data-chain-random>아무 둘이나</button></div>` : ''}
      ${CHAIN.msg ? `<p class="fc-msg" role="status">${esc(CHAIN.msg)}</p>` : ''}
      ${pathHTML}`;
  }
  function paintChain(box, focusSel) {
    if (!box || !document.body.contains(box)) return;
    box.innerHTML = renderChainHTML();
    const run = () => {
      CHAIN.msg = '';
      CHAIN.avoid = null;
      const p = chainFind(CHAIN.a, CHAIN.b);
      CHAIN.path = p;
      CHAIN.step = p ? 1 : 0;
      if (!p) CHAIN.msg = '아직 이 둘을 잇는 길을 찾지 못했어요. 다른 이야기를 골라 보세요.';
      paintChain(box, p ? '[data-new]' : '.fc-msg');
    };
    box.querySelectorAll('[data-chain-pick]').forEach(b => b.onclick = () => {
      CHAIN.pick = CHAIN.pick === b.dataset.chainPick ? '' : b.dataset.chainPick;
      CHAIN.q = '';
      paintChain(box, CHAIN.pick ? '.fc-search' : null);
    });
    const wireChoose = () => box.querySelectorAll('[data-chain-choose]').forEach(b => b.onclick = () => {
      if (CHAIN.pick === 'a') CHAIN.a = b.dataset.chainChoose; else CHAIN.b = b.dataset.chainChoose;
      CHAIN.msg = CHAIN.a === CHAIN.b ? '출발과 도착이 같은 이야기예요. 하나를 바꿔 주세요.' : '';
      CHAIN.pick = '';
      CHAIN.path = null;
      CHAIN.step = 0;
      paintChain(box, '[data-chain-run]');
    });
    wireChoose();
    const qi = box.querySelector('[data-chain-q]');
    if (qi) {
      qi.addEventListener('input', () => {
        CHAIN.q = qi.value;
        const ul = box.querySelector('[data-chain-results]');
        if (ul) { ul.innerHTML = chainResultsHTML(); wireChoose(); }
      });
      qi.addEventListener('keydown', ev => { if (ev.key === 'Escape') { CHAIN.pick = ''; paintChain(box, '[data-chain-run]'); } });
    }
    const cancel = box.querySelector('[data-chain-cancel]');
    if (cancel) cancel.onclick = () => { CHAIN.pick = ''; paintChain(box); };
    const rb = box.querySelector('[data-chain-run]');
    if (rb) rb.onclick = run;
    box.querySelectorAll('[data-chain-puz]').forEach(b => b.onclick = () => {
      const p = chainPuzzles()[+b.dataset.chainPuz];
      if (!p) return;
      CHAIN.a = p[0]; CHAIN.b = p[1]; CHAIN.pick = '';
      run();
    });
    const rnd = box.querySelector('[data-chain-random]');
    if (rnd) rnd.onclick = () => {
      const p = chainRandomPair();
      if (!p) { CHAIN.msg = '알맞은 짝을 찾지 못했어요. 한 번 더 눌러 보세요.'; paintChain(box, '.fc-msg'); return; }
      CHAIN.a = p[0]; CHAIN.b = p[1]; CHAIN.pick = '';
      run();
    };
    const nx = box.querySelector('[data-chain-next]');
    if (nx) nx.onclick = () => { CHAIN.step = Math.min(CHAIN.path.links.length, CHAIN.step + 1); paintChain(box, '[data-new]'); };
    const all = box.querySelector('[data-chain-all]');
    if (all) all.onclick = () => { CHAIN.step = CHAIN.path.links.length; paintChain(box); };
    const alt = box.querySelector('[data-chain-alt]');
    if (alt) alt.onclick = () => {
      const P = CHAIN.path;
      if (!P) return;
      const avoid = new Set(CHAIN.avoid || []);
      P.nodes.slice(1, -1).forEach(id => avoid.add(id));
      const p = chainFind(CHAIN.a, CHAIN.b, avoid);
      if (p) { CHAIN.avoid = avoid; CHAIN.path = p; CHAIN.step = 1; CHAIN.msg = ''; }
      else CHAIN.msg = '다른 길은 아직 없어요. 지금 길이 가장 잘 이어진 길이에요.';
      paintChain(box, p ? '[data-new]' : '.fc-msg');
    };
    const top = box.querySelector('[data-chain-top]');
    if (top) top.onclick = () => {
      CHAIN.pick = 'a'; CHAIN.q = '';
      paintChain(box, '.fc-search');
      const r = box.getBoundingClientRect();
      window.scrollTo({ top: Math.max(0, r.top + window.scrollY - 84), behavior: 'smooth' });
    };
    if (focusSel) {
      const el = box.querySelector(focusSel);
      if (el) {
        if (el.matches('input, button')) { try { el.focus({ preventScroll: true }); } catch (e) {} }
        const r = el.getBoundingClientRect();
        if (r.bottom > window.innerHeight - 24 || r.top < 70) window.scrollTo({ top: Math.max(0, r.top + window.scrollY - Math.max(90, window.innerHeight * 0.28)), behavior: 'smooth' });
      }
    }
  }
  async function mountChain(box) {
    if (!box) return;
    if (!LINKS) box.innerHTML = '<p class="hub-loading">이야기 꼬리잡기를 준비하는 중이에요…</p>';
    try { await Promise.all([ensureLinks(), ensureSeason()]); } catch (e) {}
    if (!document.body.contains(box)) return;
    if (!CH_ADJ || !CH_ADJ.size) { box.innerHTML = ''; box.hidden = true; return; }
    if (!CHAIN.a || !CHAIN.b || !byId[CHAIN.a] || !byId[CHAIN.b]) {
      const puz = chainPuzzles();
      if (puz.length) {
        const day = Math.floor(Date.now() / 864e5);
        const p = seasonOn() && SEASON.ch === 'christmas' ? puz[0] : puz[day % puz.length];
        CHAIN.a = p[0]; CHAIN.b = p[1];
      }
    }
    paintChain(box);
  }

  // 찾기 새 시안: 지도에서 고른 이야기를 지도 위에 엽서처럼 (큰 사진 · 제목 · 질문 한 줄 · 이야기 펼치기)
  function renderPostcardHTML(n) {
    if (!STATE.findPicked || !n) return '';
    const list = STATE.clusterCards && STATE.clusterCards.length > 1 ? STATE.clusterCards : null;
    const lead = list && !list.some(m => m.id === n.id) ? repNode(list) : n;
    const meta = [cleanPlaceLine(lead), cleanShortYear(lead)].filter(Boolean).join(' · ');
    const hook = lead.q || lead.sub || '';
    const lim = STATE.pickLimit || 8;
    return `<article class="pc">
      <button type="button" class="pc-x" data-pc-close aria-label="엽서 닫기">✕</button>
      ${lead.img && !lead.typ ? `<div class="pc-img"><img src="${esc(lead.img)}" alt="" style="object-position:${cvPos(lead.cv)}"></div>` : ''}
      <div class="pc-body">
        ${(() => { const w = windowOf(lead.id); if (!w) return ''; const isToday = w.idx === SEASON.todayIdx; return `<p class="pc-win">${isToday ? '오늘 열린 창' : '지난 창'} · ${w.date.getMonth() + 1}월 ${w.date.getDate()}일</p>${w.note ? `<p class="pc-note">${esc(w.note)}</p>` : ''}`; })()}
        ${meta ? `<p class="pc-k">${esc(meta)}</p>` : ''}
        <h3>${esc(lead.t)}</h3>
        ${hook ? `<p class="pc-q">${lead.q ? `“${esc(hook)}”` : esc(hook)}</p>` : ''}
        ${hasStoryPage(lead) ? `<a class="pc-go" href="${esc(cardHref(lead))}">이야기 펼치기 →</a>` : '<span class="pc-soon">준비 중인 이야기</span>'}
      </div>
      ${list ? `<div class="pc-more">
        <p>${esc(STATE.clusterLabel || cleanPlaceLine(lead))} · ${list.length}편</p>
        <div class="pc-strip">${list.slice(0, lim).map(m => `<button type="button" data-pc-pick="${esc(m.id)}"${m.id === lead.id ? ' class="on" aria-current="true"' : ''}><span class="pc-th">${m.img && !m.typ ? `<img src="${esc(m.img)}" alt="" loading="lazy">` : esc([...m.t][0] || '글')}</span><span>${esc(m.t)}</span></button>`).join('')}</div>
        ${list.length > lim ? `<button type="button" class="hub-more-btn find-more" data-pick-more>더 보기 (남은 ${list.length - lim}편)</button>` : ''}
      </div>` : ''}
    </article>`;
  }

  function renderFindPickHTML(n) {
    if (FIND_NEW) return renderPostcardHTML(n);
    if (!STATE.findPicked || !n) return '<p class="find-pick-hint">지도의 점을 누르면 여기에 그 이야기가 나와요.</p>';
    const one = findPickCardHTML;
    const list = STATE.clusterCards && STATE.clusterCards.length > 1 ? STATE.clusterCards : null;
    if (list) {
      const lim = STATE.pickLimit || 8;
      return `<div class="find-picks"><p class="find-pick-k">${esc(STATE.clusterLabel || cleanPlaceLine(n))} · ${list.length}편</p>${list.slice(0, lim).map(one).join('')}${list.length > lim ? `<button type="button" class="hub-more-btn find-more" data-pick-more>더 보기 (남은 ${list.length - lim}편)</button>` : ''}</div>`;
    }
    return `<div class="find-picks">${one(n)}</div>`;
  }

  function renderDietCardHTML(n) {
    const ch = chById[n.ch] || { color: '#233A7C' };
    const subLine = cleanCardSub(n);
    const locLine = cleanPlaceLine(n);
    return `<article class="hub-card-item" style="--pc:${ch.color}">
      <a class="hub-card-th" href="${esc(cardHref(n))}" data-card-id="${esc(n.id)}" aria-label="${esc(n.t)} 열기">${n.img && !n.typ ? `<img src="${esc(n.img)}" alt="" loading="lazy">` : esc([...n.t][0] || '글')}</a>
      <div class="hub-card-main">
        <a class="hub-card-link" href="${esc(cardHref(n))}" data-card-id="${esc(n.id)}">
          <b>${esc(n.t)}</b>
          <span class="hub-card-sub">${esc(subLine)}</span>
        </a>
        <button type="button" class="hub-card-loc" data-geo-jump="${esc(n.id)}" title="지도에서 이 장소 보기">${esc(locLine)}</button>
      </div>
    </article>`;
  }

  function renderTourStepperInnerHTML(rt) {
    if (!rt || !rt.stops || !rt.stops.length) return '';
    const idx = Math.max(0, Math.min(rt.stops.length - 1, STATE.routeStepIdx || 0));
    const st = rt.stops[idx];
    const sn = byId[st.id];
    const placeTxt = sn ? cleanPlaceLine(sn) : '';
    const yrTxt = sn ? cleanShortYear(sn) : '';
    return `
      <button type="button" class="hub-tour-nav" data-tour-prev>← 이전 정거장</button>
      <span class="hub-tour-status">${idx + 1} / ${rt.stops.length} · ${esc(placeTxt)}${yrTxt ? ` (${esc(yrTxt)})` : ''}</span>
      <span class="hub-tour-dots" role="group" aria-label="정거장 바로가기">
        ${rt.stops.map((s, i) => `<button type="button" class="hub-tour-dot${i === idx ? ' on' : ''}" data-tour-idx="${i}" title="${i + 1}번째 정거장">${i + 1}</button>`).join('')}
      </span>
      <button type="button" class="hub-tour-nav" data-tour-next>다음 정거장 →</button>`;
  }

  function renderInspectorHTML(focusNode, focusCh, focusNbs, forAtlas, filteredPool) {
    const activeRoute = (forAtlas && STATE.view === 'routes' && STATE.routeId) ? routeById[STATE.routeId] : null;
    const routeDrawerHTML = activeRoute
      ? `<div class="hub-route-drawer">
          <b class="hub-route-title">${esc(activeRoute.title)}</b>
          <span class="hub-route-span">${esc(activeRoute.eraSpan)}</span>
          <p class="hub-route-sum">${esc(activeRoute.summary)}</p>
          <ol class="hub-route-stops hub-thin-scroll">
            ${activeRoute.stops.map((st, idx) => {
              const sn = byId[st.id];
              if (!sn) return '';
              return `<li>
                <div class="hub-route-stop${sn.id === focusNode.id ? ' on' : ''}" data-route-stop="${esc(sn.id)}" data-route-idx="${idx}" role="button" tabindex="0">
                  <span class="hub-route-num">${st.step}</span>
                  <span class="hub-route-body">
                    <span class="hub-route-st-top">
                      <b>${esc(sn.t)}</b>
                      ${(sn.deep || sn.inSite) ? `<a class="hub-city-open" href="${esc(cardHref(sn))}">열기</a>` : ''}
                    </span>
                    <span class="hub-route-st-meta">${esc(cleanShortYear(sn) || sn.yearLabel || '')} · ${esc(cleanPlaceLine(sn))} · <em>${esc(st.role)}</em></span>
                    <span class="hub-route-st-note">${esc(st.note)}</span>
                  </span>
                </div>
              </li>`;
            }).join('')}
          </ol>
        </div>`
      : '';

    let cityList = (!activeRoute && forAtlas && STATE.clusterCards && STATE.clusterCards.length > 1) ? STATE.clusterCards : null;
    let cityTitle = STATE.clusterLabel || '';
    if (!activeRoute && forAtlas && !cityList && focusNode && focusNode.lat != null) {
      const sibs = sameSiteNodesFor(focusNode, filteredPool);
      if (sibs.length > 1) {
        cityList = sibs;
        cityTitle = cleanPlaceLine(focusNode);
      }
    }

    const cityDrawerHTML = (!activeRoute && forAtlas && cityList && cityList.length > 1)
      ? `<div class="hub-city-drawer">
          <div class="hub-city-drawer-hd">
            <b>${esc(cityTitle || '이 지역의 이야기')} (${cityList.length}장)</b>
            <small>눌러서 전환</small>
          </div>
          <ul class="hub-city-list hub-thin-scroll">
            ${cityList.map(cn => `
              <li>
                <div class="hub-city-row${cn.id === focusNode.id ? ' on' : ''}" data-city-pick="${esc(cn.id)}" role="button" tabindex="0">
                  <span style="min-width:0">
                    <span class="hub-city-row-t">${esc(cn.t)}</span>
                    <span class="hub-city-row-m">${cn.chNo}장${cn.yearLabel ? ' · ' + esc(cleanShortYear(cn) || cn.yearLabel) : ''}</span>
                  </span>
                  ${(cn.deep || cn.inSite) ? `<a class="hub-city-open" href="${esc(cardHref(cn))}">열기</a>` : ''}
                </div>
              </li>`).join('')}
          </ul>
        </div>`
      : '';

    const egoHeading = `함께 이어지는 이야기 (${focusNbs.length}편)`;
    const fullLocText = `${focusNode.place_label || focusNode.place || '보편 전통'}${focusNode.culture_sphere ? ' · ' + focusNode.culture_sphere : ''}`;

    return `
      <aside class="hub-inspector" aria-live="polite">
        ${routeDrawerHTML}
        ${cityDrawerHTML}
        <p class="hub-insp-k">${focusCh.no}장 ${esc(focusCh.t)}${focusNode.yearLabel ? ' · ' + esc(focusNode.yearLabel) : ''}</p>
        <h2>${esc(focusNode.t)}</h2>
        <button type="button" class="hub-insp-loc" data-geo-jump="${esc(focusNode.id)}" title="지도에서 이 장소로 이동">${esc(fullLocText)}</button>
        <p class="hub-insp-meta">${esc(focusNode.setName)}${focusNode.sub ? ' · ' + esc(focusNode.sub) : ''}</p>
        ${focusNode.geo_context ? `<div class="hub-geo-note">${esc(focusNode.geo_context)}</div>` : ''}
        ${focusNode.q ? `<p class="hub-insp-q">“${esc(focusNode.q)}”</p>` : ''}
        <div class="hub-insp-acts">
          ${focusNode.beyond ? `<a class="hub-btn gold" href="${focusNode.inSite && focusNode.deep ? esc(focusNode.deep) : 'beyond.html#' + esc(focusNode.id)}">손끝 체험 열기</a>` : ''}
          ${focusNode.deep && focusNode.inSite ? `<a class="hub-btn pri" href="${esc(focusNode.deep)}">깊이 읽기 열기</a>` : ''}
          ${focusNode.inSite ? `<a class="hub-btn" href="#c-${esc(focusNode.id)}">앞면 카드 요약</a>` : `<span class="hub-b-calm">수록 예정 이야기</span>`}
        </div>
        <b class="hub-ego-hd">${egoHeading}</b>
        ${focusNbs.length ? `<ul class="hub-ego-list hub-thin-scroll">${focusNbs.map(nb => `
          <li><button type="button" class="${nb.isHist ? 'is-hist' : ''}" data-focus-jump="${esc(nb.id)}">
            <span class="go-dir-tag${nb.isHist ? ' hist' : ' calm'}">${esc(nb.dir)}</span>
            <span style="min-width:0">
              <b style="display:block;font:700 13.4px var(--serif)">${esc(nb.node.t)} <small style="font-weight:500;font-family:var(--sans);font-size:11px;color:var(--ink2)">${nb.node.yearLabel ? '(' + esc(cleanShortYear(nb.node) || nb.node.yearLabel) + ')' : ''}</small></b>
              <small style="display:block;color:var(--ink3);font-weight:500;font-size:11.3px">${esc(cleanPlaceLine(nb.node))}</small>
              ${nb.isHist && nb.histWhy ? `<span class="go-hist-why">${esc(nb.histWhy)}</span>` : `<small style="color:var(--ink2);font-size:11.3px">${nb.node.chNo}장 · ${esc(nb.label)}</small>`}
            </span>
          </button></li>`).join('')}</ul>` : `<p style="margin:4px 0 0;font-size:12.3px;color:var(--ink2)">연결된 이웃 이야기가 아직 없습니다.</p>`}
      </aside>`;
  }

  /* 둘러보기 첫 화면: 특집 전시(여섯 전시관) + 아홉 가지 특별 전시관 */
  function syncHubHash(v) {
    if (STATE.inFind) return; // 찾기 화면에서는 주소를 바꾸지 않아요
    try { history.replaceState(null, '', v === 'exhibits' ? '#hub' : '#hub?view=' + v); } catch (e) {}
  }

  function drawExhibitsDOM(viewEl, forceOld) {
    if (HALL_NEW && !forceOld) { drawHallsDraftDOM(viewEl); return; }
    const EH = window.ExhibitHome, UW = window.UnifiedWing;
    viewEl.innerHTML = `
      <div class="wrap hub-page hub-exhibits">
        ${EH && EH.renderBannerHTML ? `<section id="exhibitHomeSec" class="exs-sec" aria-roledescription="carousel" aria-labelledby="exsHomeTitle">${EH.renderBannerHTML()}</section>` : ''}
        ${UW && UW.renderHomeWingHTML ? `<section id="unifiedHomeWing" class="uw-sec" aria-labelledby="uwHomeTitle">${UW.renderHomeWingHTML()}</section>` : ''}
      </div>`;
    const sec = viewEl.querySelector('#exhibitHomeSec');
    if (sec && EH && EH.wireBanner) EH.wireBanner(sec);
    document.querySelectorAll('[data-tab]').forEach(a => {
      if (a.dataset.tab === 'hub') a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    document.title = '둘러보기 · 처음 만나는 기독교 문화';
    const br = document.getElementById('brand'); if (br) br.textContent = '둘러보기';
    markViewReplaced();
  }

  // 특집 전시 시안: 깃발이 켜졌을 때만 파일을 불러와요 (기본 화면은 아무것도 더 불러오지 않아요).
  let hallsLoading = null;
  function loadHallsDraft() {
    if (hallsLoading) return hallsLoading;
    // 카드 목록(data/exhibits.json)을 먼저 읽고, 그다음 카드를 그리는 파일을 불러와요 (2026-11-30)
    // 2026-12-19 지훈 님 요청 · 쉼관 연결과 사진 출처를 같은 판으로 읽기.
    hallsLoading = fetch('data/exhibits.json?v=20261231.7', { cache: 'no-cache' })
      .then(r => { if (!r.ok) throw new Error('exhibits ' + r.status); return r.json(); })
      .then(data => new Promise((resolve, reject) => {
        window.EXHIBIT_DATA = data;
        const css = document.createElement('link');
        // 느린 연결에서도 스타일이 오기 전 카드가 전부 세로로 펼쳐지지 않게 해요.
        let styled = false, loaded = false;
        const ready = () => { if (styled && loaded) resolve(window.ExhibitHalls); };
        css.rel = 'stylesheet'; css.href = 'ext/exhibit-halls.css?v=20261231.7';
        css.onload = () => { styled = true; ready(); };
        css.onerror = () => reject(new Error('exhibit-halls styles failed'));
        document.head.appendChild(css);
        const s = document.createElement('script');
        s.src = 'ext/exhibit-halls.js?v=story-poster1';
        s.onload = () => {
          if (!window.ExhibitHalls) return reject(new Error('no ExhibitHalls'));
          loaded = true;
          ready();
        };
        s.onerror = () => reject(new Error('load failed'));
        document.head.appendChild(s);
      }))
      .catch(e => { hallsLoading = null; throw e; });
    return hallsLoading;
  }

  function drawHallsDraftDOM(viewEl) {
    viewEl.innerHTML = `
      <div class="wrap hub-page hub-exhibits hub-halls-draft">
        <div class="hub-loading" data-halls-wait>특집 전시를 펼치는 중이에요…</div>
      </div>`;
    document.querySelectorAll('[data-tab]').forEach(a => {
      if (a.dataset.tab === 'hub') a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    document.title = '둘러보기 · 처음 만나는 기독교 문화';
    const br = document.getElementById('brand'); if (br) br.textContent = '둘러보기';
    markViewReplaced();
    loadHallsDraft().then(XH => {
      const wait = viewEl.querySelector('[data-halls-wait]');
      if (!wait) return; // 그사이 다른 화면으로 옮겨 갔어요
      const box = wait.parentNode;
      box.innerHTML = XH.renderHTML();
      XH.wire(box.querySelector('[data-xh-root]'), {
        toOld: () => {
          try {
            const u = new URL(location.href);
            u.searchParams.set('hall', 'old');
            location.href = u.toString();
          } catch (e) { location.search = '?hall=old'; }
        }
      });
    }).catch(() => {
      if (viewEl.querySelector('[data-halls-wait]')) drawExhibitsDOM(viewEl, true);
    });
  }

  // 둘러보기가 화면(#view)을 차지했다는 걸 본 사이트의 화면 전환기에 알려 줘요.
  // 알려 주지 않으면 찾기·차례 같은 앞 화면으로 돌아갈 때 '같은 화면'으로 여겨 다시 그리지 않아요.
  function markViewReplaced() {
    try { if (typeof cur === 'object' && cur) cur = { v: 'hub', a: null }; } catch (e) {}
  }

  // 보는 방식 탭: 찾기 화면에서는 지도·분야·연결망 (시대 흐름은 뺐어요, 2026-11-29)
  function hubTabsHTML() {
    const tabs = STATE.inFind
      ? [['map', '지도'], ['browse', '분야'], ['net', '연결망']]
      : [['map', '세계 지도'], ['browse', '분야별 둘러보기'], ['net', '이야기 연결망']];
    const cur = STATE.view === 'routes' ? 'map' : STATE.view;
    return tabs.map(([v, l]) => `<button type="button" class="hub-vtab" role="tab" data-v="${v}" aria-selected="${cur === v}">${l}</button>`).join('');
  }

  async function drawHubDOM(viewEl) {
    if (FILM) closeFilm();
    leaveMapFull();
    if (STATE.view === 'exhibits') { drawExhibitsDOM(viewEl); return; }
    if ((STATE.view === 'map' || STATE.view === 'routes') && !ATLAS) {
      try { await ensureAtlas(); } catch (e) {}
    }
    if (FIND_NEW && STATE.inFind && STATE.view === 'browse' && G && !SEASON) {
      try { await ensureSeason(); } catch (e) {}
    }
    if (STATE.view === 'routes') {
      ensureDefaultRouteSelection();
    } else {
      STATE.routeId = '';
    }

    const filtered = filterNodes();
    const focusNode = byId[STATE.focus] || filtered[0] || G.nodes[0];
    const focusCh = chById[focusNode.ch] || { no: 1, t: '', color: '#233A7C' };
    const focusNbs = adj[focusNode.id] || [];

    const eraCounts = {};
    G.nodes.forEach(n => {
      if (STATE.scope === 'site' && !n.inSite) return;
      if (STATE.scope === 'deep' && !n.deep) return;
      eraCounts[n.era] = (eraCounts[n.era] || 0) + 1;
    });

    const mappedFiltered = filtered.filter(n => n.lat != null && n.lon != null);
    const globalUniversal = G.nodes.filter(n => n.lat == null).filter(n => {
      if (STATE.scope === 'site' && !n.inSite) return false;
      if (STATE.scope === 'deep' && !n.deep) return false;
      if (STATE.ch && n.ch !== STATE.ch) return false;
      if (STATE.era && n.era !== STATE.era) return false;
      if (STATE.sphere && n.sphere_id !== STATE.sphere) return false;
      return true;
    });

    // 활성 드롭다운 필터 집계
    const activeFilterList = [];
    if (STATE.ch && chById[STATE.ch]) activeFilterList.push({ k: 'ch', label: `${chById[STATE.ch].no}장 ${chById[STATE.ch].t}` });
    if (STATE.era) {
      const eo = (G.eras || []).find(x => x.id === STATE.era);
      if (eo) activeFilterList.push({ k: 'era', label: eo.t });
    }
    if (STATE.region) {
      const ro = (G.regions || []).find(x => x.id === STATE.region);
      if (ro) activeFilterList.push({ k: 'region', label: ro.t });
    }
    if (STATE.sphere) {
      const so = (G.cultureSpheres || []).find(x => x.id === STATE.sphere);
      if (so) activeFilterList.push({ k: 'sphere', label: so.t });
    }
    if (STATE.scope !== defaultScope()) {
      const scLabels = { all: '준비 중인 이야기까지', site: '바로 읽는 이야기', deep: '깊이 읽기 수록', beyond: '손끝 체험 수록', new4v: '새로 엮은 이야기' };
      activeFilterList.push({ k: 'scope', label: scLabels[STATE.scope] || STATE.scope });
    }

    const hasSearchOrFilter = Boolean(STATE.q.trim() || activeFilterList.length > 0);
    const hasClusterSelection = Boolean(STATE.view === 'map' && STATE.clusterCards && STATE.clusterCards.length > 1);

    const netFind = STATE.inFind && STATE.view === 'net';
    let stageHTML = '';
    if (netFind) {
      stageHTML = `${FIND_NEW ? `
        <section class="find-chain" id="findChain" aria-label="이야기 꼬리잡기"></section>
        <div class="fw-head fc-net-head"><p class="fw-k">한 이야기에서 둘러보기</p><h3>이 이야기와 이어진 이야기</h3><p class="fw-sub">가운데 이야기를 바꾸어 가며 이어진 이야기를 둘러봐요.</p></div>` : ''}
        <section class="find-net" aria-label="이어진 이야기">
          <div class="hub-canvas-wrap find-net-box" id="hubCanvasBox">
            <canvas class="hub-canvas" aria-label="이어진 이야기 그림 · 가운데: ${esc(focusNode.t)}"></canvas>
            <button type="button" class="find-net-back" data-net-back${STATE.netTrail.length ? '' : ' hidden'}>← 앞 이야기</button>
            <div class="find-net-tip" hidden></div>
          </div>
          <div class="find-net-host" id="findNetHost">${renderFindNetHTML(focusNode)}</div>
        </section>`;
    } else if (STATE.view === 'net') {
      stageHTML = `
        <div class="hub-net-grid">
          <div class="hub-canvas-wrap" id="hubCanvasBox">
            <canvas class="hub-canvas" aria-label="이야기 연결망 캔버스"></canvas>
            <div class="hub-net-hud">
              <div class="hub-net-legend">● 장별 고유색 · 금빛 테두리=깊이 읽기 · 붉은 실선=역사 계승 · 점선=주제 공명</div>
              <div class="hub-net-zoom">
                <button type="button" data-z-in aria-label="확대">＋</button>
                <button type="button" data-z-out aria-label="축소">－</button>
                <button type="button" data-z-reset>가운데 맞춤</button>
              </div>
            </div>
          </div>
          <div class="hub-inspector-host" id="hubInspectorHost">
            ${renderInspectorHTML(focusNode, focusCh, focusNbs, false, filtered)}
          </div>
        </div>`;
    } else if (STATE.view === 'era') {
      stageHTML = `
        <section class="hub-era-box">
          <b style="font:700 17px var(--serif)">이천 년 시간 흐름 · 시대를 골라 이야기를 펼쳐 보세요</b>
          <div class="hub-era-bars">
            ${G.eras.map(e => `<button type="button" class="hub-era-card" data-era-pick="${e.id}" aria-pressed="${STATE.era === e.id}"><b>${esc(e.t)}</b><small>${esc(e.range)}</small><span class="cnt">${eraCounts[e.id] || 0}편</span></button>`).join('')}
          </div>
        </section>`;
    } else if (STATE.view === 'map' || STATE.view === 'routes') {
      const isRoutes = STATE.view === 'routes';
      const routesList = G.historicalRoutes || [];
      const activeRt = isRoutes ? ensureDefaultRouteSelection() : null;

      stageHTML = `
        <section class="hub-atlas-section" id="hubAtlasSection">
          ${isRoutes && activeRt ? `
          <div class="hub-tour-deck" role="region" aria-label="열 갈래 전파 길 정거장 투어">
            <div class="hub-tour-left">
              <select id="hubRouteSelect" class="hub-route-select" aria-label="전파 여정 선택">
                ${routesList.map(rt => `<option value="${esc(rt.id)}"${rt.id === activeRt.id ? ' selected' : ''}>${esc(SHORT_ROUTE_LABELS[rt.id] || rt.title)} (${esc(rt.eraSpan)})</option>`).join('')}
              </select>
              <button type="button" class="hub-tour-overview" data-tour-overview>전체 경로 한눈에</button>
            </div>
            <div class="hub-tour-stepper" id="hubTourStepper">
              ${renderTourStepperInnerHTML(activeRt)}
            </div>
          </div>` : ''}

          <div class="hub-atlas-grid">
            <div class="hub-atlas-col">
              ${FIND_NEW && STATE.inFind && !isRoutes ? '<div class="find-season" id="findSeason" hidden></div>' : ''}
              <div class="hub-atlas-wrap" id="hubAtlasBox">
                ${!isRoutes && !STATE.inFind ? `
                <div class="hub-float-lenses" role="group" aria-label="권역 바로가기">
                  ${LENS_PRESETS.map(l => `<button type="button" class="hub-lens-btn" data-lens-id="${esc(l.id)}" aria-pressed="${STATE.lens === l.id}">${esc(l.t)}</button>`).join('')}
                </div>` : ''}
                <canvas class="hub-atlas-canvas" aria-label="양피지 세계 기독교 문화 역사 지도"></canvas>
                ${FIND_NEW && STATE.inFind && !isRoutes ? `
                <div class="find-map-acts">
                  <button type="button" class="fm-btn fm-film" data-film-open aria-expanded="false">▶ 영화처럼 보기</button>
                  <button type="button" class="fm-btn" data-map-full aria-pressed="false">⤢ 크게 보기</button>
                </div>
                <div class="find-film-pick" id="findFilmPick" hidden></div>` : ''}
                <div class="hub-float-zoom" role="group" aria-label="지도 배율 조절">
                  <button type="button" data-az-in aria-label="지도 확대">＋</button>
                  <button type="button" data-az-out aria-label="지도 축소">－</button>
                  <button type="button" data-az-world>${isRoutes ? '여정 맞춤' : '초기화'}</button>
                </div>
                <div class="hub-atlas-tip" id="hubAtlasTip" hidden></div>
              </div>
              <div class="hub-atlas-foot">
                ${isRoutes
                  ? `<span>번호 인장(1→2→3) = 시대순 정거장 · 붉은 실선 화살표(→) = 사료로 확인된 전래 경로</span>
                     <span>이전·다음 정거장 버튼이나 인장을 눌러 여정을 따라가 보세요</span>`
                  : `<span>● 문화권 거점 · 붉은 실선 화살표(→) = 역사 계승 · 점선(--) = 함께 읽는 이야기</span>
                     <span>거점을 누르면 우측 패널에 이야기를 펼쳐요</span>`}
              </div>
            </div>
            ${FIND_NEW && STATE.inFind ? `<div class="hub-inspector-host find-postcard" id="hubInspectorHost">${renderFindPickHTML(focusNode)}</div>` : `<div class="hub-inspector-host" id="hubInspectorHost">
              ${STATE.inFind ? renderFindPickHTML(focusNode) : renderInspectorHTML(focusNode, focusCh, focusNbs, true, filtered)}
            </div>`}
          </div>
          ${FIND_NEW && STATE.inFind && !isRoutes ? '<section class="find-walks" id="findWalks" aria-label="영화처럼 보기 · 여섯 갈래 산책"></section>' : ''}

          ${!isRoutes && !STATE.inFind && globalUniversal.length ? `
          <div class="hub-global-shelf" id="hubGlobalShelf" aria-label="보편 절기 및 상징 이야기 선반">
            <div class="hub-global-hd">
              <div class="hub-global-hd-copy">
                <h3>특정 도시를 넘어 세계가 함께 나누는 절기·상징 (${globalUniversal.length}편)</h3>
                <small>한 도시에 묶이지 않는 공통 전례와 일상 언어 이야기</small>
              </div>
              <div class="hub-shelf-arrows">
                <button type="button" class="hub-shelf-arrow" data-gl-prev aria-label="이전 카드로 스크롤">‹</button>
                <button type="button" class="hub-shelf-arrow" data-gl-next aria-label="다음 카드로 스크롤">›</button>
              </div>
            </div>
            <div class="hub-global-track" id="hubGlobalTrack">
              ${globalUniversal.map(gn => `<button type="button" class="hub-global-card${gn.id === focusNode.id ? ' on' : ''}" data-global-pick="${esc(gn.id)}">
                <b>${esc(gn.t)}</b>
                <span>${esc(gn.sub || gn.geo_context || gn.setName)}</span>
              </button>`).join('')}
            </div>
          </div>` : ''}
        </section>`;
    } else if (STATE.view === 'browse') {
      stageHTML = renderHubBrowseHTML();
    }

    // 하단 영역: 분야별 둘러보기 모드에서는 상단 무대가 목록이므로 중복 하단 목록 생략
    let bottomHTML = '';
    if (STATE.view === 'browse' || STATE.inFind) {
      bottomHTML = '';
    } else if (!hasSearchOrFilter && !hasClusterSelection && !STATE.showAllCards) {
      bottomHTML = `
        <section class="hub-curated-zone" aria-label="테마별 엄선 이야기 선반">
          <div class="hub-curated-head">
            <h2>지도 아래에서 먼저 펼쳐 보는 열여덟 편</h2>
            <small>장소 이름을 누르면 위 지도에서 그 도시로 바로 날아갑니다</small>
          </div>
          ${CURATED_HUB_SHELVES.map(sh => {
            const cards = sh.ids.map(id => byId[id]).filter(Boolean);
            return `<div class="hub-shelf-block">
              <div class="hub-shelf-title">
                <h3>${esc(sh.title)}</h3>
                <span>${esc(sh.desc)}</span>
              </div>
              <div class="hub-shelf-grid">
                ${cards.map(renderDietCardHTML).join('')}
              </div>
            </div>`;
          }).join('')}
          <div class="hub-more-bar">
            <button type="button" class="hub-more-btn" id="hubOpenAllBtn">전체 카드 목록 펼쳐보기 (24장씩 보기)</button>
          </div>
        </section>`;
    } else {
      const listPool = (hasClusterSelection && !hasSearchOrFilter) ? STATE.clusterCards : filtered;
      const listHeading = (hasClusterSelection && !hasSearchOrFilter)
        ? `${STATE.clusterLabel || '선택한 지역'}의 이야기`
        : (hasSearchOrFilter ? '고른 조건에 맞는 이야기' : '전체 수록 이야기');
      const visibleCards = listPool.slice(0, STATE.pageLimit);
      const remain = Math.max(0, listPool.length - visibleCards.length);

      bottomHTML = `
        <section aria-label="카드 목록">
          <div class="hub-list-hd">
            <h2>${esc(listHeading)} <span>(${listPool.length}장)</span></h2>
            <div style="display:flex;gap:8px;align-items:center">
              ${hasClusterSelection && !hasSearchOrFilter ? `<button type="button" class="hub-btn" id="hubClearClusterBtn">지역 선택 해제</button>` : ''}
              ${STATE.showAllCards && !hasSearchOrFilter && !hasClusterSelection ? `<button type="button" class="hub-btn" id="hubCloseAllBtn">추천 선반으로 돌아가기</button>` : ''}
            </div>
          </div>
          ${visibleCards.length ? `<div class="hub-grid" id="hubGrid">
            ${visibleCards.map(renderDietCardHTML).join('')}
          </div>` : `<div class="hub-loading" style="text-align:center">고른 조건에 맞는 이야기가 없습니다. 검색어나 조건을 조금 넓혀 보세요.</div>`}
          ${remain > 0 ? `<div class="hub-more-bar">
            <button type="button" class="hub-more-btn" id="hubMoreBtn">더 보기 (+${Math.min(PAGE_STEP, remain)}장 · 남은 ${remain}장)</button>
          </div>` : ''}
        </section>`;
    }

    viewEl.innerHTML = `
      <div class="${STATE.inFind ? 'hub-page hub-find' : 'wrap hub-page'}">
        <div class="hub-top-bar">
          <div class="hub-stage-tabs" role="tablist" aria-label="${STATE.inFind ? '보는 방식' : '탐색 무대 전환'}">
            ${hubTabsHTML()}
          </div>
          <div class="hub-top-right">
            ${STATE.inFind ? '' : `<input type="search" class="hub-search" id="hubQ" placeholder="${STATE.view === 'browse' ? '작품, 장소, 인물 검색…' : '제목, 도시, 인물 검색…'}" aria-label="검색" value="${esc(STATE.q)}">`}
            ${STATE.view !== 'browse' && !netFind ? `<button type="button" class="hub-filter-toggle${activeFilterList.length ? ' has-active' : ''}" id="hubFilterToggle" aria-expanded="${STATE.filtersOpen}">
              <span>조건 걸러보기</span>
              ${activeFilterList.length ? `<span class="hub-filter-cnt">${activeFilterList.length}</span>` : ''}
              <span aria-hidden="true">${STATE.filtersOpen ? '▴' : '▾'}</span>
            </button>` : ''}
          </div>
        </div>

        <div class="hub-filter-drawer" id="hubFilterDrawer"${STATE.filtersOpen && !netFind ? '' : ' hidden'}>
          <select class="hub-select" id="hubCh" aria-label="장 선택">
            <option value="">열한 장 전체</option>
            ${G.chapters.map(c => `<option value="${c.id}"${STATE.ch === c.id ? ' selected' : ''}>${c.no}장 ${esc(c.t)}</option>`).join('')}
          </select>
          <select class="hub-select" id="hubEra" aria-label="시대 선택">
            <option value="">모든 시대</option>
            ${G.eras.map(e => `<option value="${e.id}"${STATE.era === e.id ? ' selected' : ''}>${esc(e.t)}</option>`).join('')}
          </select>
          <select class="hub-select" id="hubReg" aria-label="지리 권역 선택">
            <option value="">모든 지리 권역</option>
            ${G.regions.map(r => `<option value="${r.id}"${STATE.region === r.id ? ' selected' : ''}>${esc(r.t)}</option>`).join('')}
          </select>
          <select class="hub-select" id="hubSph" aria-label="세부 문화권 선택">
            <option value="">모든 세부 문화권</option>
            ${(G.cultureSpheres || []).map(s => `<option value="${s.id}"${STATE.sphere === s.id ? ' selected' : ''}>${esc(s.t)}</option>`).join('')}
          </select>
          <select class="hub-select" id="hubScope" aria-label="수록 범위">
            <option value="all"${STATE.scope === 'all' ? ' selected' : ''}>전체 수록 이야기</option>
            <option value="site"${STATE.scope === 'site' ? ' selected' : ''}>바로 읽는 이야기</option>
            <option value="deep"${STATE.scope === 'deep' ? ' selected' : ''}>깊이 읽기 수록</option>
            <option value="beyond"${STATE.scope === 'beyond' ? ' selected' : ''}>손끝 체험 수록</option>
            <option value="new4v"${STATE.scope === 'new4v' ? ' selected' : ''}>새로 엮은 이야기</option>
          </select>
          ${(activeFilterList.length || STATE.q) ? `<button type="button" class="hub-btn" id="hubReset">조건 초기화</button>` : ''}
        </div>

        ${!STATE.filtersOpen && activeFilterList.length && !netFind ? `
        <div class="hub-active-chips" aria-label="적용된 조건">
          ${activeFilterList.map(f => `<button type="button" class="hub-chip" data-clear-filter="${esc(f.k)}">${esc(f.label)} ×</button>`).join('')}
          <button type="button" class="hub-chip-reset" id="hubChipResetAll">모두 해제</button>
        </div>` : ''}

        ${stageHTML}
        ${bottomHTML}
      </div>`;

    let atlasCtrl = null;

    // 무대 전환 탭 이벤트
    viewEl.querySelectorAll('.hub-vtab').forEach(b => b.onclick = () => {
      const nextV = b.dataset.v;
      if (nextV === STATE.view) return;
      STATE.view = nextV;
      syncHubHash(nextV);
      STATE.clusterCards = null;
      STATE.clusterLabel = '';
      if (nextV === 'map') {
        STATE.routeId = '';
        STATE.lens = 'world';
        STATE.mapCam = STATE.inFind ? findDefaultCam() : { lon: 8.0, lat: 18.0, zoom: 1.0 };
        STATE.findPicked = false;
      } else if (nextV === 'net') {
        STATE.netTrail = [];
        STATE.netLimit = 12;
      } else if (nextV === 'routes') {
        const rt = ensureDefaultRouteSelection();
        if (rt) {
          STATE.routeStepIdx = 0;
          if (rt.stops && rt.stops[0]) STATE.focus = rt.stops[0].id;
          STATE.mapCam = { lon: rt.cam.lon, lat: rt.cam.lat, zoom: rt.cam.zoom };
        }
      }
      drawHubDOM(viewEl);
    });

    // 분야별 둘러보기 필터 이벤트
    viewEl.querySelectorAll('[data-hb-tier]').forEach(b => b.onclick = () => { STATE.bTier = b.dataset.hbTier; drawHubDOM(viewEl); });
    viewEl.querySelectorAll('[data-hb-cat]').forEach(b => b.onclick = () => {
      STATE.bCat = b.dataset.hbCat; if (STATE.bCat !== 'place') STATE.bPlaceSub = ''; STATE.bLimit = 24;
      STATE.bRoomsOpen = {}; STATE.bListOpen = false;
      const pr = drawHubDOM(viewEl);
      if (FIND_NEW && STATE.inFind) Promise.resolve(pr).then(() => scrollToHall(viewEl));
    });
    viewEl.querySelectorAll('[data-hb-psub]').forEach(b => b.onclick = () => { STATE.bPlaceSub = b.dataset.hbPsub; drawHubDOM(viewEl); });
    viewEl.querySelectorAll('[data-hb-aud]').forEach(b => b.onclick = () => { STATE.bAud = b.dataset.hbAud; drawHubDOM(viewEl); });
    // 찾기 화면의 분야 목록: 기준·지역·누구와 고르기, 더 보기
    [['#hbTierSel', 'bTier'], ['#hbPsubSel', 'bPlaceSub'], ['#hbAudSel', 'bAud']].forEach(([sel, key]) => {
      const el = viewEl.querySelector(sel);
      if (el) el.onchange = ev => { STATE[key] = ev.target.value; STATE.bLimit = 24; drawHubDOM(viewEl); };
    });
    const hbMore = viewEl.querySelector('#hbMore');
    if (hbMore) hbMore.onclick = () => { STATE.bLimit = (STATE.bLimit || 24) + 24; drawHubDOM(viewEl); };
    if (FIND_NEW && STATE.inFind && STATE.view === 'browse') wireHalls(viewEl);

    // 조건 걸러보기 서랍 토글
    const ftBtn = viewEl.querySelector('#hubFilterToggle');
    if (ftBtn) {
      ftBtn.onclick = () => {
        STATE.filtersOpen = !STATE.filtersOpen;
        drawHubDOM(viewEl);
      };
    }

    // 검색 입력
    const qIn = viewEl.querySelector('#hubQ');
    let qTimer = 0;
    if (qIn) qIn.addEventListener('input', () => {
      clearTimeout(qTimer);
      qTimer = setTimeout(() => {
        STATE.q = qIn.value;
        STATE.pageLimit = PAGE_STEP;
        const caret = qIn.selectionStart;
        drawHubDOM(viewEl).then(() => {
          const q2 = viewEl.querySelector('#hubQ');
          if (q2) { q2.focus(); try { q2.setSelectionRange(caret, caret); } catch (e) {} }
        });
      }, 180);
    });

    // 드롭다운 필터 이벤트
    viewEl.querySelector('#hubScope').onchange = ev => { STATE.scope = ev.target.value; STATE.pageLimit = PAGE_STEP; STATE.clusterCards = null; drawHubDOM(viewEl); };
    viewEl.querySelector('#hubCh').onchange = ev => { STATE.ch = ev.target.value; STATE.pageLimit = PAGE_STEP; STATE.clusterCards = null; drawHubDOM(viewEl); };
    viewEl.querySelector('#hubEra').onchange = ev => { STATE.era = ev.target.value; STATE.pageLimit = PAGE_STEP; STATE.clusterCards = null; drawHubDOM(viewEl); };
    viewEl.querySelector('#hubReg').onchange = ev => { STATE.region = ev.target.value; STATE.pageLimit = PAGE_STEP; STATE.clusterCards = null; drawHubDOM(viewEl); };
    viewEl.querySelector('#hubSph').onchange = ev => { STATE.sphere = ev.target.value; STATE.pageLimit = PAGE_STEP; STATE.clusterCards = null; drawHubDOM(viewEl); };

    const resetAllFilters = () => {
      STATE.scope = defaultScope(); STATE.ch = ''; STATE.era = ''; STATE.region = ''; STATE.sphere = ''; STATE.q = '';
      STATE.pageLimit = PAGE_STEP; STATE.clusterCards = null; STATE.clusterLabel = '';
      drawHubDOM(viewEl);
    };
    const rst = viewEl.querySelector('#hubReset');
    if (rst) rst.onclick = resetAllFilters;
    const chipRst = viewEl.querySelector('#hubChipResetAll');
    if (chipRst) chipRst.onclick = resetAllFilters;
    viewEl.querySelectorAll('[data-clear-filter]').forEach(b => b.onclick = () => {
      const k = b.dataset.clearFilter;
      if (k === 'scope') STATE.scope = defaultScope();
      else STATE[k] = '';
      STATE.pageLimit = PAGE_STEP;
      STATE.clusterCards = null;
      drawHubDOM(viewEl);
    });

    // 시대 막대 클릭
    viewEl.querySelectorAll('[data-era-pick]').forEach(b => b.onclick = () => {
      STATE.era = STATE.era === b.dataset.eraPick ? '' : b.dataset.eraPick;
      STATE.pageLimit = PAGE_STEP;
      drawHubDOM(viewEl);
    });

    // 보편 절기 선반 좌우 화살표 & 카드 선택
    const glTrack = viewEl.querySelector('#hubGlobalTrack');
    const glPrev = viewEl.querySelector('[data-gl-prev]');
    const glNext = viewEl.querySelector('[data-gl-next]');
    if (glTrack && glPrev) glPrev.onclick = () => glTrack.scrollBy({ left: -500, behavior: 'smooth' });
    if (glTrack && glNext) glNext.onclick = () => glTrack.scrollBy({ left: 500, behavior: 'smooth' });

    viewEl.querySelectorAll('[data-global-pick]').forEach(b => b.onclick = () => {
      STATE.focus = b.dataset.globalPick;
      STATE.clusterCards = null;
      STATE.clusterLabel = '';
      drawHubDOM(viewEl);
    });

    // 하단 전체 목록 펼치기 / 접기 / 24장 더 보기
    const openAllBtn = viewEl.querySelector('#hubOpenAllBtn');
    if (openAllBtn) {
      openAllBtn.onclick = () => {
        STATE.showAllCards = true;
        STATE.pageLimit = PAGE_STEP;
        drawHubDOM(viewEl);
      };
    }
    const closeAllBtn = viewEl.querySelector('#hubCloseAllBtn');
    if (closeAllBtn) {
      closeAllBtn.onclick = () => {
        STATE.showAllCards = false;
        STATE.pageLimit = PAGE_STEP;
        drawHubDOM(viewEl);
      };
    }
    const clearClusterBtn = viewEl.querySelector('#hubClearClusterBtn');
    if (clearClusterBtn) {
      clearClusterBtn.onclick = () => {
        STATE.clusterCards = null;
        STATE.clusterLabel = '';
        STATE.pageLimit = PAGE_STEP;
        drawHubDOM(viewEl);
      };
    }
    const moreBtn = viewEl.querySelector('#hubMoreBtn');
    if (moreBtn) {
      moreBtn.onclick = () => {
        STATE.pageLimit += PAGE_STEP;
        drawHubDOM(viewEl);
      };
    }

    // 우측 인스펙터 내부 이벤트 바인딩 (정거장 투어 시 캔버스 재생성 없이 부분 갱신 가능하도록 분리)
    function wireInspectorEvents(scopeRoot) {
      if (!scopeRoot) return;
      scopeRoot.querySelectorAll('[data-pc-pick]').forEach(b => b.onclick = () => {
        STATE.focus = b.dataset.pcPick;
        refreshInspectorInPlace();
        if (atlasCtrl && atlasCtrl.redraw) atlasCtrl.redraw();
      });
      const pcX = scopeRoot.querySelector('[data-pc-close]');
      if (pcX) pcX.onclick = () => {
        STATE.findPicked = false;
        STATE.clusterCards = null;
        STATE.clusterLabel = '';
        refreshInspectorInPlace();
        if (atlasCtrl && atlasCtrl.redraw) atlasCtrl.redraw();
      };
      const pickMore = scopeRoot.querySelector('[data-pick-more]');
      if (pickMore) pickMore.onclick = () => { STATE.pickLimit = (STATE.pickLimit || 8) + 12; refreshInspectorInPlace(); };
      scopeRoot.querySelectorAll('[data-geo-jump]').forEach(b => b.onclick = ev => {
        ev.preventDefault();
        ev.stopPropagation();
        focusCityOnAtlas(b.dataset.geoJump, viewEl);
      });

      scopeRoot.querySelectorAll('[data-route-stop]').forEach(row => {
        const onPick = ev => {
          if (ev.target && ev.target.closest('a')) return;
          const idx = Number(row.dataset.routeIdx || 0);
          goToRouteStation(idx, true);
        };
        row.addEventListener('click', onPick);
        row.addEventListener('keydown', ev => {
          if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); onPick(ev); }
        });
      });

      scopeRoot.querySelectorAll('[data-city-pick]').forEach(row => {
        const onPick = ev => {
          if (ev.target && ev.target.closest('a')) return;
          STATE.focus = row.dataset.cityPick;
          refreshInspectorInPlace();
          if (atlasCtrl && atlasCtrl.redraw) atlasCtrl.redraw();
        };
        row.addEventListener('click', onPick);
        row.addEventListener('keydown', ev => {
          if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); onPick(ev); }
        });
      });

      scopeRoot.querySelectorAll('[data-focus-jump]').forEach(b => b.onclick = () => {
        const targetId = b.dataset.focusJump;
        STATE.focus = targetId;
        STATE.clusterCards = null;
        STATE.clusterLabel = '';
        if (STATE.view === 'routes' && STATE.routeId && routeById[STATE.routeId]) {
          const rt = routeById[STATE.routeId];
          const foundIdx = rt.stops.findIndex(s => s.id === targetId);
          if (foundIdx >= 0) {
            goToRouteStation(foundIdx, true);
            return;
          }
          STATE.view = 'map';
          STATE.routeId = '';
        }
        if (STATE.view === 'map' && byId[targetId] && byId[targetId].lat != null) {
          STATE.lens = '';
          const z = Math.max(STATE.mapCam.zoom, 3.4);
          if (atlasCtrl && atlasCtrl.flyTo) {
            atlasCtrl.flyTo(byId[targetId].lon, byId[targetId].lat, z);
            refreshInspectorInPlace();
            return;
          }
          STATE.mapCam = { lon: byId[targetId].lon, lat: byId[targetId].lat, zoom: z };
        }
        drawHubDOM(viewEl);
      });
    }

    function refreshInspectorInPlace() {
      const host = viewEl.querySelector('#hubInspectorHost');
      if (!host) return;
      const fn = byId[STATE.focus] || filtered[0] || G.nodes[0];
      const fch = chById[fn.ch] || { no: 1, t: '', color: '#233A7C' };
      const fnbs = adj[fn.id] || [];
      host.innerHTML = (STATE.inFind && (STATE.view === 'map' || STATE.view === 'routes'))
        ? renderFindPickHTML(fn)
        : renderInspectorHTML(fn, fch, fnbs, STATE.view === 'map' || STATE.view === 'routes', filtered);
      wireInspectorEvents(host);
    }

    // 열 갈래 전파 길 — 정거장 투어 이동 함수 (부드러운 카메라 비행 + 인스펙터 부분 갱신)
    function wireTourStepperEvents() {
      const stepper = viewEl.querySelector('#hubTourStepper');
      const rt = STATE.routeId ? routeById[STATE.routeId] : null;
      if (!stepper || !rt) return;
      const prevBtn = stepper.querySelector('[data-tour-prev]');
      const nextBtn = stepper.querySelector('[data-tour-next]');
      if (prevBtn) prevBtn.onclick = () => goToRouteStation((STATE.routeStepIdx - 1 + rt.stops.length) % rt.stops.length, true);
      if (nextBtn) nextBtn.onclick = () => goToRouteStation((STATE.routeStepIdx + 1) % rt.stops.length, true);
      stepper.querySelectorAll('[data-tour-idx]').forEach(b => {
        b.onclick = () => goToRouteStation(Number(b.dataset.tourIdx || 0), true);
      });
    }

    function goToRouteStation(stepIdx, animateCam) {
      const rt = STATE.routeId ? routeById[STATE.routeId] : null;
      if (!rt || !rt.stops || !rt.stops.length) return;
      const idx = Math.max(0, Math.min(rt.stops.length - 1, stepIdx));
      STATE.routeStepIdx = idx;
      const st = rt.stops[idx];
      const sn = byId[st.id];
      if (sn) STATE.focus = sn.id;

      const stepper = viewEl.querySelector('#hubTourStepper');
      if (stepper) {
        stepper.innerHTML = renderTourStepperInnerHTML(rt);
        wireTourStepperEvents();
      }
      refreshInspectorInPlace();
      if (sn && sn.lat != null && sn.lon != null && atlasCtrl && atlasCtrl.flyTo && animateCam) {
        atlasCtrl.flyTo(sn.lon, sn.lat, routeStopZoomFor(rt, sn));
      } else if (atlasCtrl && atlasCtrl.redraw) {
        atlasCtrl.redraw();
      }
    }

    // 하단 카드 장소 버튼 & 미개통 카드 클릭 처리
    viewEl.querySelectorAll('.hub-card-loc[data-geo-jump]').forEach(b => b.onclick = ev => {
      ev.preventDefault();
      ev.stopPropagation();
      focusCityOnAtlas(b.dataset.geoJump, viewEl);
    });

    viewEl.querySelectorAll('a[data-card-id]').forEach(a => {
      const cid = a.dataset.cardId, n = byId[cid];
      if (n && !n.inSite && !n.deep) {
        a.onclick = ev => {
          ev.preventDefault();
          if (n.lat != null) focusCityOnAtlas(cid, viewEl);
          else { STATE.focus = cid; STATE.view = 'net'; drawHubDOM(viewEl); window.scrollTo({ top: 0, behavior: 'smooth' }); }
        };
      }
    });

    wireInspectorEvents(viewEl.querySelector('#hubInspectorHost'));

    if (netFind) {
      mountFindNet(viewEl, focusNode.id);
      if (FIND_NEW) mountChain(viewEl.querySelector('#findChain'));
    } else if (STATE.view === 'net') {
      mountNetworkCanvas(viewEl.querySelector('#hubCanvasBox'), filtered, nid => { STATE.focus = nid; drawHubDOM(viewEl); });
    } else if (STATE.view === 'map' || STATE.view === 'routes') {
      const secEl = viewEl.querySelector('#hubAtlasSection');
      atlasCtrl = mountAtlasCanvas(
        secEl,
        mappedFiltered,
        (nid, routeStepIdx) => {
          if (STATE.view === 'routes' && routeStepIdx != null) {
            goToRouteStation(routeStepIdx, true);
            return;
          }
          STATE.focus = nid;
          const sibs = sameSiteNodesFor(byId[nid], filtered);
          STATE.clusterCards = sibs.length > 1 ? sibs : null;
          STATE.clusterLabel = sibs.length > 1 ? cleanPlaceLine(byId[nid]) : '';
          STATE.pageLimit = PAGE_STEP;
          STATE.findPicked = true;
          STATE.findScroll = true;
          STATE.pickLimit = 8;
          if (FIND_NEW && STATE.inFind) {
            STATE.findScroll = false;
            refreshInspectorInPlace();
            if (atlasCtrl) atlasCtrl.redraw();
            const h = viewEl.querySelector('#hubInspectorHost'); // 휴대폰에서는 엽서가 지도 아래에 있어서 보이게 내려 줘요
            if (h && getComputedStyle(h).position !== 'absolute') h.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
            return;
          }
          drawHubDOM(viewEl);
        },
        (cNodes, cLabel) => {
          STATE.clusterCards = cNodes;
          STATE.clusterLabel = cLabel || '';
          STATE.findPicked = true;
          STATE.focus = (FIND_NEW ? repNode(cNodes) : cNodes[0]).id;
          STATE.pageLimit = PAGE_STEP;
          STATE.pickLimit = 8;
          refreshInspectorInPlace();
          if (STATE.inFind) {
            const h = viewEl.querySelector('#hubInspectorHost');
            if (h && getComputedStyle(h).position !== 'absolute') h.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
            if (FIND_NEW && atlasCtrl) atlasCtrl.redraw();
          }
        }
      );

      // 전파 여정 드롭다운 전환 및 전체 경로 보기
      const rtSelect = secEl.querySelector('#hubRouteSelect');
      if (rtSelect) {
        rtSelect.onchange = ev => {
          const rt = routeById[ev.target.value];
          if (!rt) return;
          STATE.routeId = rt.id;
          STATE.routeStepIdx = 0;
          if (rt.stops && rt.stops[0]) STATE.focus = rt.stops[0].id;
          STATE.mapCam = { lon: rt.cam.lon, lat: rt.cam.lat, zoom: rt.cam.zoom };
          drawHubDOM(viewEl);
        };
      }
      const ovBtn = secEl.querySelector('[data-tour-overview]');
      if (ovBtn) {
        ovBtn.onclick = () => {
          const rt = STATE.routeId ? routeById[STATE.routeId] : null;
          if (rt && atlasCtrl && atlasCtrl.flyTo) atlasCtrl.flyTo(rt.cam.lon, rt.cam.lat, rt.cam.zoom);
        };
      }
      wireTourStepperEvents();

      // 세계 지도 좌상단 플로팅 권역 렌즈 클릭
      secEl.querySelectorAll('[data-lens-id]').forEach(b => b.onclick = () => {
        const lid = b.dataset.lensId;
        const lObj = LENS_PRESETS.find(x => x.id === lid);
        if (!lObj) return;
        STATE.lens = lid;
        STATE.clusterCards = null;
        STATE.clusterLabel = '';
        secEl.querySelectorAll('[data-lens-id]').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
        if (atlasCtrl && atlasCtrl.flyTo) atlasCtrl.flyTo(lObj.lon, lObj.lat, lObj.zoom);
      });
      if (FIND_NEW && STATE.inFind && STATE.view === 'map') wireFindNewMap(viewEl, secEl, atlasCtrl, refreshInspectorInPlace);
    } else if (STATE.view === 'beyond' && window.BeyondMods) {
      const stg = viewEl.querySelector('#hubBeyondStage');
      const mountDemo = key => {
        if (key === 'tenebrae') window.BeyondMods.mount(stg, 'tenebrae', {});
        else if (key === 'p52') window.BeyondMods.mount(stg, 'p52', {});
        else if (key === 'guido') window.BeyondMods.mount(stg, 'polyphony', { preset: 'guido' });
        else if (key === 'tallis') window.BeyondMods.mount(stg, 'polyphony', { preset: 'tallis' });
        else if (key === 'rouault') window.BeyondMods.mount(stg, 'rouault', {});
        else if (key === 'meridian') window.BeyondMods.mount(stg, 'meridian', { preset: 'bologna' });
        else if (key === 'braille') window.BeyondMods.mount(stg, 'braille', { preset: 'lux' });
        else if (key === 'rotate') window.BeyondMods.mount(stg, 'rotate', { preset: 'schwibbogen' });
      };
      viewEl.querySelectorAll('[data-byd-demo]').forEach(b => b.onclick = () => {
        viewEl.querySelectorAll('[data-byd-demo]').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
        mountDemo(b.dataset.bydDemo);
      });
      mountDemo('tenebrae');
    }

    if (STATE.inFind) {
      placeFindToggle(viewEl);
      if (STATE.findScroll) {
        STATE.findScroll = false;
        const h = viewEl.querySelector('#hubInspectorHost');
        if (h) h.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      }
      return;
    }
    document.querySelectorAll('[data-tab]').forEach(a => {
      if (a.dataset.tab === 'hub') a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    document.title = '둘러보기 · 처음 만나는 기독교 문화';
    const br = document.getElementById('brand'); if (br) br.textContent = '둘러보기';
    markViewReplaced();
  }

  function injectNavAndBanner() {
    // 상단 및 모바일 하단 메뉴의 '둘러보기(#all)'를 통합된 둘러보기 화면(#hub)으로 연결 (이름은 '둘러보기' 유지)
    const topAll = document.querySelector('.bar .nav [data-tab="all"]');
    if (topAll) {
      topAll.href = '#hub';
      topAll.dataset.tab = 'hub';
      topAll.textContent = '둘러보기';
    }
    const botAll = document.querySelector('.tabs [data-tab="all"]');
    if (botAll) {
      botAll.href = '#hub';
      botAll.dataset.tab = 'hub';
      const svg = botAll.querySelector('svg');
      botAll.textContent = '둘러보기';
      if (svg) botAll.prepend(svg);
    }
    const oldBanner = document.getElementById('hubHomeBanner');
    if (oldBanner) oldBanner.remove();
  }

  /* =========================================================================
   * 4. 메인 사이트 앞면 카드 열람 패널(#panel) 지역·연결망 연동
   * ========================================================================= */
  function resolveSheetCardId() {
    const h = decodeURIComponent(location.hash);
    let m = /^#c-([a-z0-9-]+)$/.exec(h);
    if (m) return m[1];
    m = /^#i-([a-z0-9-]+)$/.exec(h);
    if (m && window.IX && window.IX.items && window.IX.items[m[1]]) return window.IX.items[m[1]].card;
    m = /^#s-([a-z0-9-]+)$/.exec(h);
    if (m && window.IX && window.IX.stories && window.IX.stories[m[1]]) return window.IX.stories[m[1]].card;
    return '';
  }

  async function enhanceCardSheet() {
    const panel = document.getElementById('panel'), sheet = document.getElementById('sheet');
    if (!panel || !sheet || sheet.hidden) return;
    const cid = resolveSheetCardId();
    if (!cid) return;
    const shBody = panel.querySelector('.sh-body');
    if (!shBody || shBody.querySelector(`[data-sheet-geo="${cid}"]`)) return;

    try { await ensureGraph(); } catch (e) { return; }
    const node = byId[cid];
    if (!node || !shBody.isConnected || resolveSheetCardId() !== cid) return;
    const related = shBody.querySelector('.rc-related');

    const anchorTop = shBody.querySelector('.sh-by') || shBody.querySelector('.sh-tag') || shBody.querySelector('.sh-t');
    if (anchorTop) {
      const geoBar = document.createElement('div');
      geoBar.dataset.sheetGeo = cid;
      geoBar.className = 'sheet-geo-bar';
      const jumpHref = `#hub?view=map&focus=${encodeURIComponent(cid)}&zoom=${node.lat != null ? 'city' : 'global'}`;
      geoBar.innerHTML = `
        <div>
          <a class="geo-cul-badge" href="${esc(jumpHref)}" data-sheet-jump="${esc(cid)}">
            <span>${esc(node.place_label || node.place || '보편 전통')}</span>
            ${node.culture_sphere ? `<span class="g-sep">·</span><span class="g-sph">${esc(node.culture_sphere)}</span>` : ''}
          </a>
        </div>
        ${node.geo_context ? `<p>${esc(node.geo_context)}</p>` : ''}`;
      const geoSlot = shBody.querySelector('.rc-geo');
      if (geoSlot) geoSlot.append(geoBar);
      else anchorTop.insertAdjacentElement('afterend', geoBar);
      const jb = geoBar.querySelector('[data-sheet-jump]');
      if (jb) {
        jb.addEventListener('click', ev => {
          ev.preventDefault();
          sheet.hidden = true;
          document.body.classList.remove('lock');
          if (location.hash === jumpHref) scheduleRenderHub();
          else location.hash = jumpHref;
        });
      }
    }

    let nbs = adj[cid] || [];
    if (related) {
      const order = new Map(related.dataset.order.split(' ').map((id,i) => [id,i]));
      nbs = nbs.slice().sort((a,b) => (order.get(a.node.id) ?? Infinity) - (order.get(b.node.id) ?? Infinity));
    }
    if (!panel.querySelector(`[data-sheet-go="${cid}"]`) && (nbs.length || node.beyond)) {
      const wrap = related || document.createElement('div');
      wrap.dataset.sheetGo = cid;
      if (!related) {
        wrap.className = 'go-net-box';
        wrap.style.margin = '22px 0 8px';
      }
      wrap.innerHTML = `
        <div class="go-net-hd">
          <h3>함께 이어지는 이야기 (${nbs.length}편)</h3>
          <a class="hub-jump" href="#hub?view=map&focus=${encodeURIComponent(cid)}&zoom=${node.lat != null ? 'city' : 'global'}">세계 지도에서 위치 보기 →</a>
        </div>
        ${node.beyond ? `<p style="margin:0 0 10px"><a class="hub-btn gold" href="${node.deep ? esc(node.deep) : 'beyond.html#' + esc(cid)}">손끝 체험 카드 열기</a></p>` : ''}
        <div class="go-net-list">
          ${(related ? nbs : nbs.slice(0, 6)).map(nb => `<a class="go-net-item" href="${esc(cardHref(nb.node))}"><span class="go-net-th">${nb.node.img && !nb.node.typ ? `<img src="${esc(nb.node.img)}" alt="" loading="lazy">` : esc([...nb.node.t][0] || '글')}</span><span class="go-net-tx"><span class="go-dir-tag${nb.isHist ? ' hist' : ' calm'}">${esc(nb.dir)}</span><b>${esc(nb.node.t)}</b><span>${esc(cleanPlaceLine(nb.node))} · ${esc(cleanShortYear(nb.node) || nb.node.chNo + '장')}</span>${nb.isHist && nb.histWhy ? `<span class="go-hist-why">${esc(nb.histWhy)}</span>` : ''}</span></a>`).join('')}
        </div>`;
      if (!related) shBody.appendChild(wrap);
      else {
        related.closest('.rc-net').hidden = false;
        if (nbs.length > 6) {
          const more = document.createElement('button');
          const cards = [...related.querySelectorAll('.go-net-item')];
          more.className = 'rc-more';
          more.type = 'button';
          function expand(open) {
            cards.slice(4).forEach(a => a.hidden = !open);
            more.setAttribute('aria-expanded', String(open));
            more.textContent = open ? '목록 접기' : '나머지 ' + (cards.length - 4) + '편 보기';
          }
          expand(false);
          more.onclick = () => {
            const open = more.getAttribute('aria-expanded') !== 'true';
            expand(open);
            if (open) cards[4].focus({preventScroll:true});
            else more.scrollIntoView({block:'nearest'});
          };
          related.append(more);
        }
      }
    }
  }

  let wasInHub = false, hubQueued = false;
  function scheduleRenderHub() {
    if (hubQueued) return;
    hubQueued = true;
    Promise.resolve().then(() => {
      hubQueued = false;
      renderHub();
      window.scrollTo(0, 0);
    });
  }
  if (typeof window.show === 'function') {
    const _origShow = window.show;
    window.show = function (v, a, opt) {
      if (v === 'all' || location.hash === '#all') {
        // 예전 '모두 둘러보기'(#all)는 찾기 화면의 '분야'로 이어 줘요.
        goFindBrowse();
        return;
      }
      if (location.hash.startsWith('#hub')) { wasInHub = true; scheduleRenderHub(); return; }
      const res = _origShow.call(this, v, a, opt);
      injectNavAndBanner();
      if (v === 'find') mountFindStage();
      return res;
    };
  }
  window.addEventListener('hashchange', () => {
    if (FILM) closeFilm();
    if (!/^#find\b/.test(location.hash)) leaveMapFull();
    if (location.hash === '#all') { goFindBrowse(); return; }
    if (/^#find\b/.test(location.hash)) setTimeout(mountFindStage, 0);
    if (location.hash.startsWith('#hub')) { wasInHub = true; scheduleRenderHub(); }
    else if (wasInHub && !/^#(c|i|s)-/.test(location.hash)) {
      wasInHub = false;
      const h = decodeURIComponent(location.hash.slice(1));
      if ((!h || h === 'home') && typeof window.renderHome === 'function') {
        setTimeout(() => { if (!document.getElementById('front')) window.renderHome(); injectNavAndBanner(); }, 15);
      }
    }
  });

  function boot() {
    injectNavAndBanner();
    const viewEl = document.getElementById('view');
    if (viewEl) new MutationObserver(() => {
      if (!location.hash.startsWith('#hub')) injectNavAndBanner();
      if (/^#find\b/.test(location.hash)) mountFindStage(); // 찾기 화면이 그려질 때마다 지도·분야·연결망 붙이기
    }).observe(viewEl, { childList: true });
    const panelEl = document.getElementById('panel');
    if (panelEl) new MutationObserver(() => { enhanceCardSheet(); }).observe(panelEl, { childList: true });
    if (location.hash === '#all') { whenIXReady(goFindBrowse); }
    else if (location.hash.startsWith('#hub')) { wasInHub = true; setTimeout(() => renderHub(), 90); }
    else if (/^#find\b/.test(location.hash)) { setTimeout(() => mountFindStage(), 90); }
  }

  window.ExploreHub = { renderHub, ensureGraph, ensureAtlas, focusCityOnAtlas, mountFindStage };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
