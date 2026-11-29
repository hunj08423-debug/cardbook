/* -*- coding: utf-8 -*-
 * 통합 특별전 & 손끝 실험실·직관 도해·별밤 서가 연동 모듈 (ext/unified-wing.js)
 * - 대문(#home) 9대 엄선 전시관 통합 쇼케이스
 * - 상단 메뉴(#bar .nav) 및 탐색 허브(#hub) 바로가기
 * - 깊이 읽기(deep/*.html) & 앞면 카드 시트(#panel) 65개 카드별 3단계 직관 도해·물리 실험실·4K 밤하늘 자동 연동
 */
(function () {
  'use strict';
  if (window.UnifiedWing) return;

  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));

  const IS_DEEP = !!(window.DATA && window.DATA.id && document.querySelector('.top')) || /\/deep\/[^/]+\.html$/i.test(location.pathname);
  const IS_BEYOND = /\/beyond\.html$/i.test(location.pathname);
  const BASE = IS_DEEP ? '../' : '';

  let CARD_LINKS = null;
  let LOADING_LINKS = null;

  function ensureCardLinks() {
    if (CARD_LINKS) return Promise.resolve(CARD_LINKS);
    if (LOADING_LINKS) return LOADING_LINKS;
    LOADING_LINKS = fetch(BASE + 'data/unified-card-links.json?v=2')
      .then(r => (r.ok ? r.json() : { cards: {} }))
      .then(d => { CARD_LINKS = (d && d.cards) || {}; return CARD_LINKS; })
      .catch(() => { CARD_LINKS = {}; return CARD_LINKS; });
    return LOADING_LINKS;
  }

  function lineIcon(kind) {
    if (kind === 'lab') {
      return '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7.5 3h5M8.5 3v4.4L4.3 14.6A1.7 1.7 0 0 0 5.8 17h8.4a1.7 1.7 0 0 0 1.5-2.4L11.5 7.4V3"/><path d="M6.2 12.5h7.6"/></svg>';
    }
    if (kind === 'diagram') {
      return '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2.5" y="3" width="15" height="14" rx="2"/><path d="M2.5 8h15M8.5 8v9"/></svg>';
    }
    if (kind === 'light') {
      return '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="10" cy="10" r="3.5"/><path d="M10 2.5v2M10 15.5v2M2.5 10h2M15.5 10h2M4.7 4.7l1.4 1.4M13.9 13.9l1.4 1.4M15.3 4.7l-1.4 1.4M6.1 13.9l-1.4 1.4"/></svg>';
    }
    if (kind === 'clock') {
      return '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="10" cy="10" r="7.2"/><path d="M10 6v4.2l2.8 1.8"/></svg>';
    }
    if (kind === 'touch') {
      return '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="10" cy="7" r="3.2"/><path d="M5.5 16.5c.8-2.8 2.4-4.2 4.5-4.2s3.7 1.4 4.5 4.2"/></svg>';
    }
    return '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 2.5 12.1 7.8 17.5 10l-5.4 2.2L10 17.5 7.9 12.2 2.5 10l5.4-2.2z"/></svg>';
  }

  /* 1. 상단 내비게이션 바(#bar .nav)에 핵심 특별관 메뉴 추가 (데스크톱 전용, 390px 무영향) */
  function injectTopNavLinks() {
    if (IS_DEEP || IS_BEYOND) return;
    const nav = document.querySelector('#bar .nav');
    if (!nav || nav.querySelector('[data-uw-nav="beyond"]')) return;

    const aBeyond = document.createElement('a');
    aBeyond.href = 'beyond.html';
    aBeyond.dataset.uwNav = 'beyond';
    aBeyond.textContent = '손끝 실험실';

    const aBible = document.createElement('a');
    aBible.href = 'bible/index.html';
    aBible.dataset.uwNav = 'bible';
    aBible.textContent = '별과 모닥불';

    nav.appendChild(aBeyond);
    nav.appendChild(aBible);
  }

  /* 2. 대문(#home) 통합 특별전 섹션(#unifiedHomeWing) 렌더링 */
  function renderHomeWingHTML() {
    return `
      <div class="uw-shell">
        <div class="uw-head">
          <div class="uw-head-copy">
            <p class="uw-eyebrow">INTERACTIVE EXHIBITIONS &amp; VISUAL MONOGRAPHS · 아홉 가지 특별 전시관</p>
            <h2 class="uw-title" id="uwHomeTitle">손끝으로 원리를 깨우고, 밤하늘 아래 머무는 시간</h2>
            <p class="uw-sub">삼천 년 전 성서의 밤바람과 시나이 반도 4K 실측 은하수부터, 3초 만에 공간 원리가 읽히는 직관 그림책 도해와 스무 가지 고대·근대 자연과학 물리 실험실까지 이 자리에서 바로 펼쳐 보세요.</p>
          </div>
          <nav class="uw-head-pills" aria-label="특별 전시 빠른 이동">
            <a class="uw-qpill" href="bible/index.html">별과 모닥불 사이</a>
            <a class="uw-qpill" href="sinai-sky/index.html">시나이 4K 밤하늘</a>
            <a class="uw-qpill" href="beyond.html">기준 너머 체험관</a>
            <a class="uw-qpill" href="science-labs/index.html">물리 실험실 20선</a>
            <a class="uw-qpill" href="diagrams/index.html">3초 직관 도해</a>
          </nav>
        </div>

        <div class="uw-hero-grid">
          <article class="uw-hero-card">
            <div class="uw-hero-art">
              <img src="bible/assets/art/lobby_desert.jpg" alt="" loading="lazy" decoding="async">
            </div>
            <div class="uw-hero-shade"></div>
            <p class="uw-hero-kicker">AMBIENT BIBLE JOURNEY · 3D 성서 풍경 &amp; 66권 두루마리 서가</p>
            <h3 class="uw-hero-t"><a href="bible/index.html">『별과 모닥불 사이』 — 밤바람과 모닥불이 건네는 이야기</a></h3>
            <p class="uw-hero-desc">마므레 상수리나무 그늘, 베들레헴 황금 보리밭, 광야의 별밤, 양치기 언덕의 불씨, 새벽 갈릴리 호숫가까지 다섯 갈래 성서 시간 여행과 전권 서가를 거닐어 보세요.</p>
            <div class="uw-hero-actions">
              <a class="uw-btn-primary" href="bible/index.html">성경 시간 여행 열기 →</a>
              <a class="uw-btn-ghost" href="bible/index.html#/GEN/18">창세기 마므레</a>
              <a class="uw-btn-ghost" href="bible/index.html#/JHN/21">요한복음 갈릴리</a>
            </div>
          </article>

          <article class="uw-hero-card">
            <div class="uw-hero-art">
              <img src="sinai-sky/assets/sinai_airglow_base.webp" alt="" loading="lazy" decoding="async">
              <img class="uw-fg-matte" src="sinai-sky/assets/sinai_foreground_matte.webp" alt="" loading="lazy" decoding="async">
            </div>
            <div class="uw-hero-shade"></div>
            <p class="uw-hero-kicker">CELESTIAL SPHERE 28.54°N · NASA Gaia·Hipparcos 실측 성도</p>
            <h3 class="uw-hero-t"><a href="sinai-sky/index.html">시나이 밤하늘 — 성 카타리나 산릉 위 4K 실측 은하수 천구</a></h3>
            <p class="uw-hero-desc">남부 시나이 화강암 능선과 우산아카시아 수관 너머로 북위 28.54° 자전축을 따라 입체 일주하는 은하수와 대기 감광을 원화 100% 감상 모드로 바라보세요.</p>
            <div class="uw-hero-actions">
              <a class="uw-btn-primary" href="sinai-sky/index.html">4K 실측 천구 감상하기 →</a>
              <a class="uw-btn-ghost" href="deep/keep-sinai.html">시나이 수도원 깊이 읽기</a>
            </div>
          </article>
        </div>

        <div class="uw-cat-grid">
          <article class="uw-cat-card">
            <div>
              <div class="uw-cat-top">
                <span class="uw-cat-tag">${lineIcon('star')}<span>기준 너머 전용관</span></span>
                <span class="uw-cat-badge">핵심 9종 + 심화 4종</span>
              </div>
              <h3 class="uw-cat-t"><a href="beyond.html">‘기준 너머’ 명품 손끝 인터랙션 체험관</a></h3>
              <p class="uw-cat-desc">테네브레 15초 촛대 소등, 요한복음 파피루스 P52 실물 대조, 귀도의 손과 탤리스 40성부 공간음향 등 아홉 가지 체험 모듈을 한곳에 모았습니다.</p>
              <div class="uw-subchips">
                <a class="uw-subchip" href="beyond.html#lent-tenebrae">테네브레 촛대</a>
                <a class="uw-subchip" href="beyond.html#arch-p52">파피루스 P52</a>
                <a class="uw-subchip" href="beyond.html#mus2-tallis">탤리스 40성부</a>
              </div>
            </div>
            <div class="uw-cat-foot">
              <a class="uw-go-link" href="beyond.html">전용관 열기 →</a>
              <a class="uw-alt-link" href="widgets/index.html">독립 위젯 4종 보기</a>
            </div>
          </article>

          <article class="uw-cat-card uw-span-2">
            <div>
              <div class="uw-cat-top">
                <span class="uw-cat-tag">${lineIcon('lab')}<span>고고학 · 자연철학 모노그래프</span></span>
                <span class="uw-cat-badge">Plates 01 – 20 전집</span>
              </div>
              <h3 class="uw-cat-t"><a href="science-labs/index.html">고대·중세·근대 자연과학 마이크로 물리 실험실 20선</a></h3>
              <p class="uw-cat-desc">기원전 8세기 예루살렘 실로암 터널의 양방향 음향 굴착과 지중해 곡물선 유라굴로 표류 벡터부터, 중세 성당 가위 아치·파스칼린 계산기·맥스웰 색팽이까지 스무 가지 사료를 정밀 물리 방정식 도판으로 직접 실험합니다.</p>
              <div class="uw-subchips">
                <a class="uw-subchip" href="science-labs/lab_01.html">01 실로암 터널 음향</a>
                <a class="uw-subchip" href="science-labs/lab_02.html">02 유라굴로 항해 벡터</a>
                <a class="uw-subchip" href="science-labs/lab_03.html">03 사해사본 근적외선 루페</a>
                <a class="uw-subchip" href="science-labs/lab_11.html">11 파스칼린 기어 계산기</a>
                <a class="uw-subchip" href="science-labs/lab_12.html">12 맥스웰 색팽이 합성</a>
                <a class="uw-subchip" href="science-labs/lab_16.html">16 웰스 가위 아치 역학</a>
                <a class="uw-subchip" href="science-labs/lab_20.html">20 성당 성가 잔향 음향</a>
              </div>
            </div>
            <div class="uw-cat-foot">
              <a class="uw-go-link" href="science-labs/index.html">20종 전체 실험 도록 펼치기 →</a>
              <a class="uw-alt-link" href="study/index.html">밤의 서재 함께 읽기</a>
            </div>
          </article>

          <article class="uw-cat-card">
            <div>
              <div class="uw-cat-top">
                <span class="uw-cat-tag">${lineIcon('diagram')}<span>3단계 구조 그림책</span></span>
                <span class="uw-cat-badge">v2 대표 3종 · 전체 25종</span>
              </div>
              <h3 class="uw-cat-t"><a href="diagrams/index.html">‘3초 직관 그림책’ 단계별 도해 모음</a></h3>
              <p class="uw-cat-desc">복잡한 건축 단면과 기계 원리를 ① 기본 구조 → ② 문제 상황 → ③ 해결 원리 3단계 탭으로 조립하듯 이해하는 직관 도해입니다.</p>
              <div class="uw-subchips">
                <a class="uw-subchip" href="diagrams/index.html#card-kch-geumsan">김제 금산교회 ㄱ자</a>
                <a class="uw-subchip" href="diagrams/index.html#card-modch-ronchamp">롱샹 빛의 벽</a>
                <a class="uw-subchip" href="diagrams/index.html#card-mon2-wells">웰스 가위 아치</a>
              </div>
            </div>
            <div class="uw-cat-foot">
              <a class="uw-go-link" href="diagrams/index.html">3단계 직관 시트 →</a>
              <a class="uw-alt-link" href="diagrams/gallery.html">25종 전체 갤러리</a>
            </div>
          </article>

          <article class="uw-cat-card">
            <div>
              <div class="uw-cat-top">
                <span class="uw-cat-tag">${lineIcon('light')}<span>색채 · 광학 실험실</span></span>
                <span class="uw-cat-badge">샤르트르 · 사그라다</span>
              </div>
              <h3 class="uw-cat-t"><a href="labs-ambient/proto_stained_glass.html">스테인드글라스 납선·색온도 광학 실험실</a></h3>
              <p class="uw-cat-desc">유물 돋보기(Loupe)로 중세 색유리의 미세 기포와 H자 납선을 관찰하고, 동쪽 아침부터 서쪽 노을까지 시간대별 빛 번짐을 조절해 보세요.</p>
            </div>
            <div class="uw-cat-foot">
              <a class="uw-go-link" href="labs-ambient/proto_stained_glass.html">광학 실험실 열기 →</a>
              <a class="uw-alt-link" href="beyond.html#lab-stained-glass">전용관에서 보기</a>
            </div>
          </article>

          <article class="uw-cat-card">
            <div>
              <div class="uw-cat-top">
                <span class="uw-cat-tag">${lineIcon('light')}<span>공간 · 채광 실험실</span></span>
                <span class="uw-cat-badge">롱샹 · 오사카 · 금산</span>
              </div>
              <h3 class="uw-cat-t"><a href="labs-ambient/proto_arch_light.html">건축과 빛 실험실 — 롱샹 · 빛의 교회 · 금산교회</a></h3>
              <p class="uw-cat-desc">남쪽 햇빛 고도와 나팔형 벽 두께, 십자 틈새, ㄱ자 예배당 모서리 설교자 위치를 드래그하며 성소의 빛과 시선 설계를 실험합니다.</p>
            </div>
            <div class="uw-cat-foot">
              <a class="uw-go-link" href="labs-ambient/proto_arch_light.html">건축 실험실 열기 →</a>
              <a class="uw-alt-link" href="beyond.html#lab-arch-light">전용관에서 보기</a>
            </div>
          </article>

          <article class="uw-cat-card">
            <div>
              <div class="uw-cat-top">
                <span class="uw-cat-tag">${lineIcon('clock')}<span>천문 · 기계식 시계</span></span>
                <span class="uw-cat-badge">볼로냐 · 솔즈베리</span>
              </div>
              <h3 class="uw-cat-t"><a href="labs-ambient/proto_astronomy_meridian.html">성당 자오선 해시계 · 중세 무쇠 탈진기 실험실</a></h3>
              <p class="uw-cat-desc">볼로냐 대성당 지붕 27m 바늘구멍이 그리는 정오 태양 타원과 1386년 솔즈베리 대성당 폴리오트 탈진기의 왕복 주기를 손끝으로 조작해 보세요.</p>
            </div>
            <div class="uw-cat-foot">
              <a class="uw-go-link" href="labs-ambient/proto_astronomy_meridian.html">천문·탈진기 열기 →</a>
              <a class="uw-alt-link" href="beyond.html#lab-astronomy">전용관에서 보기</a>
            </div>
          </article>

          <article class="uw-cat-card uw-span-2">
            <div>
              <div class="uw-cat-top">
                <span class="uw-cat-tag">${lineIcon('touch')}<span>눈높이 전환 · 다크 서재 톤</span></span>
                <span class="uw-cat-badge">독립 위젯 4종 쇼케이스</span>
              </div>
              <h3 class="uw-cat-t"><a href="widgets/index.html">박물관 손끝 도록 — 도록 기본 &amp; 아이와 함께 독립 위젯 4종</a></h3>
              <p class="uw-cat-desc">상단 토글 하나로 절제된 어른 도록 해설과 ‘아이와 함께’ 눈높이 관찰 질문, 다크 서재 톤을 즉시 오가는 볼로냐 자오선 · 1926 훈맹정음 점자 타각기 · 귀도의 손 · 테네브레 15초 감광 전시관입니다.</p>
            </div>
            <div class="uw-cat-foot">
              <a class="uw-go-link" href="widgets/index.html">독립 위젯 쇼케이스 열기 →</a>
              <a class="uw-alt-link" href="study/index.html">밤의 서재 5인 도록 →</a>
            </div>
          </article>
        </div>
      </div>`;
  }

  function mountHomeWing() {
    if (IS_DEEP || IS_BEYOND) return;
    if (location.hash.startsWith('#hub')) return;
    const front = document.getElementById('front');
    if (!front) return;

    const anchor = document.getElementById('exhibitHomeSec') || document.getElementById('curatedHomeSec') || front;
    let sec = document.getElementById('unifiedHomeWing');
    if (!sec) {
      sec = document.createElement('section');
      sec.id = 'unifiedHomeWing';
      sec.className = 'wrap uw-sec';
      sec.setAttribute('aria-labelledby', 'uwHomeTitle');
      sec.innerHTML = renderHomeWingHTML();
      anchor.insertAdjacentElement('afterend', sec);
    } else if (sec.previousElementSibling !== anchor) {
      anchor.insertAdjacentElement('afterend', sec);
    }
  }

  /* 3. 탐색 허브(#hub) 내 빠른 전시관 이동 바 */
  function mountHubStrip() {
    if (IS_DEEP || IS_BEYOND) return;
    const hubWrap = document.querySelector('#view .hub-page') || document.querySelector('#view .hub-wrap');
    if (!hubWrap || document.getElementById('unifiedHubStrip')) return;
    if (hubWrap.classList.contains('hub-exhibits')) return; // 전시관 화면에는 같은 바로가기가 이미 있음

    const strip = document.createElement('nav');
    strip.id = 'unifiedHubStrip';
    strip.className = 'uw-hub-strip';
    strip.setAttribute('aria-label', '손끝 실험실 및 특별 서재 바로가기');
    strip.innerHTML = `
      <span class="uw-hub-strip-k">특별 실험실 · 별밤 서가</span>
      <a class="uw-qpill" href="bible/index.html">별과 모닥불 사이 (성경 여정)</a>
      <a class="uw-qpill" href="sinai-sky/index.html">시나이 4K 실측 밤하늘</a>
      <a class="uw-qpill" href="beyond.html">기준 너머 체험관</a>
      <a class="uw-qpill" href="science-labs/index.html">자연과학 물리 실험실 20선</a>
      <a class="uw-qpill" href="diagrams/index.html">3초 직관 도해 (v2 · 25선)</a>
      <a class="uw-qpill" href="widgets/index.html">손끝 독립 위젯 4종</a>`;

    const sis = document.getElementById('sisterHubSec');
    if (sis && sis.parentNode === hubWrap) hubWrap.insertBefore(strip, sis);
    else hubWrap.appendChild(strip);
  }

  /* 4. 카드별(deep/*.html 및 #panel 앞면 시트) 맞춤형 3단계 도해·실험실·천구 자동 장착 */
  async function buildCardWingElement(cid, uidPrefix) {
    const map = await ensureCardLinks();
    const info = map[cid];
    if (!info) return null;

    const box = document.createElement('section');
    box.className = 'uw-card-wing';
    box.dataset.uwCard = cid;
    box.setAttribute('aria-label', '연동 직관 도해 및 손끝 실험실');

    let diagHTML = '';
    if (info.diagram) {
      const v2 = info.diagram.v2;
      if (v2 && Array.isArray(v2.steps) && v2.steps.length) {
        diagHTML = `
          <div class="uw-diag-stage" data-uw-v2="${esc(cid)}">
            <div class="uw-card-wing-hd">
              <div>
                <p class="uw-card-wing-k">3초 직관 그림책 도해 · 3단계 레이어</p>
                <h3 class="uw-card-wing-t">${esc(v2.title)}</h3>
              </div>
              <a class="uw-alt-link" href="${esc(BASE + 'diagrams/index.html#card-' + cid)}">비교 시트에서 크게 보기 →</a>
            </div>
            <div class="uw-step-tabs" role="tablist">
              ${v2.steps.map(st => `<button type="button" class="uw-step-btn${st.n === 3 ? ' is-on' : ''}" data-step-n="${st.n}">${esc(st.btn)}</button>`).join('')}
            </div>
            <div class="uw-svg-mount" data-svg-src="${esc(BASE + info.diagram.svg)}"></div>
            <p class="uw-step-cap"><b class="uw-st-h"></b><span class="uw-st-d"></span></p>
          </div>`;
      } else {
        diagHTML = `
          <div class="uw-diag-stage">
            <div class="uw-card-wing-hd">
              <div>
                <p class="uw-card-wing-k">구조·원리 직관 도해</p>
                <h3 class="uw-card-wing-t">한눈에 읽는 핵심 구조 도판</h3>
              </div>
              <a class="uw-alt-link" href="${esc(BASE + info.diagram.galleryHref)}">25종 도해 갤러리 →</a>
            </div>
            <div class="uw-svg-mount"><img src="${esc(BASE + info.diagram.svg)}" alt="핵심 구조 도해" loading="lazy"></div>
          </div>`;
      }
    }

    const items = [];
    if (info.sinaiSky) {
      items.push({
        kicker: '4K WebGL 실측 은하수 천구 · 북위 28.54°',
        title: info.sinaiSky.title,
        desc: info.sinaiSky.desc,
        href: BASE + info.sinaiSky.href,
        cta: '밤하늘 열기 →'
      });
    }
    (info.ambientLabs || []).forEach(lb => {
      items.push({
        kicker: '광학 · 공간 · 천문 심화 실험실',
        title: lb.title,
        desc: lb.desc,
        href: BASE + lb.href,
        cta: '실험실 열기 →'
      });
    });
    if (info.widget) {
      items.push({
        kicker: '박물관 손끝 도록 · 어른/아이 눈높이 전환',
        title: info.widget.title,
        desc: '단독 화면에서 도록 기본 해설과 아이 눈높이 모드를 오가며 조작해 보세요.',
        href: BASE + info.widget.href,
        cta: '위젯 열기 →'
      });
    }
    (info.scienceLabs || []).forEach(sl => {
      items.push({
        kicker: `자연과학 마이크로 물리 실험실 · ${sl.plateNo}`,
        title: sl.title,
        desc: `${sl.series} · 성서 본문(${sl.bibleLabel}) 및 실측 방정식 시뮬레이터`,
        href: BASE + sl.href,
        cta: '물리 도판 열기 →',
        extraHref: sl.bibleRoute ? BASE + sl.bibleRoute : '',
        extraLabel: sl.bibleLabel ? `별과 모닥불 (${sl.bibleLabel})` : ''
      });
    });

    const listHTML = items.length ? `
      ${!diagHTML ? `<div class="uw-card-wing-hd"><div><p class="uw-card-wing-k">함께 체험하는 실험실 · 천구 도판</p><h3 class="uw-card-wing-t">손끝으로 직접 움직여 보는 연결 전시</h3></div></div>` : ''}
      <div class="uw-linked-list">
        ${items.map(it => `
          <div class="uw-linked-item">
            <div class="uw-linked-tx">
              <small>${esc(it.kicker)}</small>
              <b>${esc(it.title)}</b>
              <span>${esc(it.desc)}</span>
              ${it.extraHref ? `<a class="uw-alt-link" style="display:inline-block;margin-top:4px" href="${esc(it.extraHref)}">${esc(it.extraLabel)} 바로가기 →</a>` : ''}
            </div>
            <a class="uw-linked-cta" href="${esc(it.href)}">${esc(it.cta)}</a>
          </div>`).join('')}
      </div>` : '';

    box.innerHTML = diagHTML + listHTML;

    // v2 3단계 SVG 인라인 로드 및 탭 바인딩
    const v2Wrap = box.querySelector('[data-uw-v2]');
    if (v2Wrap && info.diagram && info.diagram.v2) {
      const v2 = info.diagram.v2;
      const mountEl = v2Wrap.querySelector('.uw-svg-mount');
      const hEl = v2Wrap.querySelector('.uw-st-h');
      const dEl = v2Wrap.querySelector('.uw-st-d');
      const applyStep = stepN => {
        const svg = mountEl.querySelector('svg');
        if (svg) svg.setAttribute('data-step', String(stepN));
        v2Wrap.querySelectorAll('.uw-step-btn').forEach(b => {
          b.classList.toggle('is-on', Number(b.dataset.stepN) === stepN);
        });
        const stObj = v2.steps.find(x => x.n === stepN) || v2.steps[v2.steps.length - 1];
        if (stObj) {
          if (hEl) hEl.textContent = stObj.headline;
          if (dEl) dEl.textContent = stObj.desc;
        }
      };
      try {
        const res = await fetch(mountEl.dataset.svgSrc);
        if (res.ok) {
          const rawSvg = await res.text();
          const sfx = '_' + uidPrefix + '_' + cid.replace(/[^a-z0-9]/gi, '');
          mountEl.innerHTML = rawSvg
            .replace(/\bid="([^"]+)"/g, `id="$1${sfx}"`)
            .replace(/url\(#([^)]+)\)/g, `url(#$1${sfx})`)
            .replace(/aria-labelledby="[^"]*"/, '');
        }
      } catch (e) {}
      v2Wrap.querySelectorAll('.uw-step-btn').forEach(b => {
        b.addEventListener('click', () => applyStep(Number(b.dataset.stepN)));
      });
      applyStep(3);
    }

    return box;
  }

  async function enhanceDeepCardPage() {
    if (!IS_DEEP || !window.DATA || !window.DATA.id) return;
    const cid = window.DATA.id;
    if (document.querySelector(`[data-uw-card="${cid}"]`)) return;
    const anchor = document.getElementById('imagine') || document.getElementById('deep');
    if (!anchor || !anchor.parentNode) return;
    const box = await buildCardWingElement(cid, 'deep');
    if (!box || document.querySelector(`[data-uw-card="${cid}"]`)) return;
    anchor.parentNode.insertBefore(box, anchor);
  }

  function resolveFrontSheetCardId() {
    const h = decodeURIComponent(location.hash || '');
    let m = /^#c-([a-z0-9-]+)$/i.exec(h);
    if (m) return m[1];
    m = /^#i-([a-z0-9-]+)$/i.exec(h);
    if (m && window.IX && window.IX.items && window.IX.items[m[1]]) return window.IX.items[m[1]].card;
    m = /^#s-([a-z0-9-]+)$/i.exec(h);
    if (m && window.IX && window.IX.stories && window.IX.stories[m[1]]) return window.IX.stories[m[1]].card;
    return '';
  }

  async function enhanceFrontSheet() {
    if (IS_DEEP || IS_BEYOND) return;
    const panel = document.getElementById('panel');
    const sheet = document.getElementById('sheet');
    if (!panel || !sheet || sheet.hidden) return;
    const cid = resolveFrontSheetCardId();
    if (!cid) return;
    const shBody = panel.querySelector('.sh-body');
    if (!shBody || shBody.querySelector(`[data-uw-card="${cid}"]`)) return;

    const box = await buildCardWingElement(cid, 'sheet');
    if (!box) return;
    const currentBody = panel.querySelector('.sh-body');
    if (!currentBody || currentBody.querySelector(`[data-uw-card="${cid}"]`)) return;
    const goBox = currentBody.querySelector('.go-net-box');
    if (goBox) currentBody.insertBefore(box, goBox);
    else currentBody.appendChild(box);
  }

  function syncMainView() {
    // 상단 메뉴의 '손끝 실험실'·'별과 모닥불' 버튼은 빼고, 아홉 가지 특별 전시관은
    // 홈 대신 '둘러보기' 첫 화면(전시관 탭)에서 보여 줍니다(explore-hub.js가 그림).
    // 지도·목록 화면 아래 '특별 실험실 · 별밤 서가' 바로가기 줄도 뺐어요(2026-11-29).
    const oldStrip = document.getElementById('unifiedHubStrip');
    if (oldStrip) oldStrip.remove();
  }

  function boot() {
    if (IS_DEEP) {
      enhanceDeepCardPage();
      return;
    }
    if (IS_BEYOND) return;

    syncMainView();
    const viewEl = document.getElementById('view');
    if (viewEl) {
      new MutationObserver(() => syncMainView()).observe(viewEl, { childList: true });
    }
    const panelEl = document.getElementById('panel');
    if (panelEl) {
      new MutationObserver(() => enhanceFrontSheet()).observe(panelEl, { childList: true });
    }
    window.addEventListener('hashchange', () => {
      setTimeout(syncMainView, 30);
      setTimeout(enhanceFrontSheet, 60);
    });
    // 여섯 갈래 산책(#curatedHomeSec) 및 전시 배너(#exhibitHomeSec) 비동기 마운트 직후 위치 재정렬
    setTimeout(syncMainView, 220);
    setTimeout(syncMainView, 650);
  }

  window.UnifiedWing = { mountHomeWing, renderHomeWingHTML, enhanceDeepCardPage, enhanceFrontSheet };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
