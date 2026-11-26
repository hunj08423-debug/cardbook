/* -*- coding: utf-8 -*-
 * [기준 너머 더 좋은 제안] 핵심 인터랙션 모듈 7종 & 양방향 연결망 브리지 (beyond-mods.js)
 *
 * 1차 모듈:
 *  1) meridian  : 접속 실제 날짜(new Date) 기준 성당 바닥 자오선·천창 햇빛 위치 계산 (sci-meridian 등)
 *  2) braille   : 브라이 6점 점자 & 송암 박두성 훈맹정음 타각·진동·오르간 화음 (poly-braille 등)
 *  3) rotate    : 부조 촛불 입사각 회전 & 슈비보겐 창안↔창밖 180° 시점 반전 (epi2-schwibbogen, art2-conques 등)
 * 2차 명품 모듈:
 *  4) tenebrae  : 테네브레 삼각 촛대 15촛불 단계별 소등 & 15단계 조도 암전 + 미제레레 성가 잔향 (lent-tenebrae)
 *  5) p52       : 요한복음 파피루스 P52 신용카드(85.6×53.98mm) 1:1 실물 대조 & 앞뒷면 투과 코덱스 뒤집기 (arch-p52)
 *  6) polyphony : 귀도의 손 계이름 마디 터치(Ut~La) & 탤리스 40성부 8합창단 StereoPanner 원형 공간음향 (mus-guido / mus2-tallis)
 *  7) rouault   : 루오 스테인드글라스 검은 납선(윤곽선) 켜기/끄기 동시 대비 광학 실험 (art-rouault)
 */
(function () {
  'use strict';
  if (window.BeyondMods) return;

  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));

  /* ---------- 공용 Web Audio 합성 엔진 (외부 음원 0KB · StereoPanner 지원) ---------- */
  let audioCtx = null;
  function getAudioCtx() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!audioCtx) audioCtx = new AC();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    return audioCtx;
  }

  function playOrganChord(freqs, durSec = 0.65, gainLevel = 0.075, panVal = 0) {
    try {
      const ctx = getAudioCtx();
      if (!ctx) return;
      const now = ctx.currentTime;
      const master = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1400, now);
      master.gain.setValueAtTime(0.0001, now);
      master.gain.exponentialRampToValueAtTime(gainLevel, now + 0.06);
      master.gain.exponentialRampToValueAtTime(0.0001, now + durSec);
      filter.connect(master);
      if (typeof ctx.createStereoPanner === 'function') {
        const panner = ctx.createStereoPanner();
        panner.pan.setValueAtTime(Math.max(-1, Math.min(1, panVal)), now);
        master.connect(panner);
        panner.connect(ctx.destination);
      } else {
        master.connect(ctx.destination);
      }
      freqs.forEach(f => {
        [1, 2].forEach((mult, idx) => {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = idx === 0 ? 'triangle' : 'sine';
          osc.frequency.setValueAtTime(f * mult, now);
          g.gain.setValueAtTime(idx === 0 ? 0.76 : 0.24, now);
          osc.connect(g);
          g.connect(filter);
          osc.start(now);
          osc.stop(now + durSec + 0.05);
        });
      });
    } catch (e) {}
  }

  /* ---------- 달력·부활절·연중일수 보조 ---------- */
  const DAYS_IN_M = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  function isLeap(y) { return (y % 4 === 0 && y % 100 !== 0) || (y % 400 === 0); }
  function dateToDOY(y, m, d) {
    const dim = DAYS_IN_M.slice(); if (isLeap(y)) dim[1] = 29;
    let doy = d; for (let i = 0; i < m - 1; i++) doy += dim[i]; return doy;
  }
  function doyToMD(y, doy) {
    const dim = DAYS_IN_M.slice(); if (isLeap(y)) dim[1] = 29;
    let rem = Math.max(1, Math.min(isLeap(y) ? 366 : 365, Math.round(doy))), m = 0;
    while (m < 11 && rem > dim[m]) { rem -= dim[m]; m++; }
    return { m: m + 1, d: rem };
  }
  function easterMD(y) {
    const a = y % 19, b = Math.floor(y / 100), c = y % 100;
    const d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
    const g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
    const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7;
    const m = Math.floor((a + 11 * h + 22 * l) / 451);
    return { m: Math.floor((h + l - 7 * m + 114) / 31), d: ((h + l - 7 * m + 114) % 31) + 1 };
  }

  /* =========================================================================
   * 1. 성당 자오선·천창 실시간 햇빛 계산기 (MeridianSunEngine)
   * ========================================================================= */
  const MERIDIAN_SITES = {
    bologna: {
      name: '볼로냐 산 페트로니오 대성당 (1655 카시니 자오선)',
      headTitle: '오늘 정오의 햇빛은 볼로냐 자오선 어디에 닿을까요?',
      lat: 44.4939, latStr: '북위 44°29′', height: 27.07, holeMm: 27,
      credit: '이 안내서가 그린 태양 자오선 계산 모형 · 카시니 1655년 제원(구멍 높이 27.07m · 황동선 66.8m)과 볼로냐 위도 44°29′ 기준',
      desc: '지붕 27.07m 구멍을 통과한 정오의 햇빛 원반이 계절마다 66.8m 대리석·황동 자오선 위를 오르내려요.'
    },
    pantheon: {
      name: '로마 판테온 돔 오큘러스 (서기 125년 무렵)',
      headTitle: '판테온 하늘 창(오큘러스)의 정오 빛기둥 위치',
      lat: 41.8986, latStr: '북위 41°54′', height: 43.30, holeMm: 8900,
      credit: '이 안내서가 그린 판테온 천창 햇빛 계산 모형 · 돔 높이 43.3m와 로마 위도 41°54′ 기준',
      desc: '지름 약 9m 하늘 창으로 들어온 정오 빛기둥이 계절마다 성당 벽과 바닥을 따라 움직여요.'
    },
    chapelle: {
      name: '파리 생트샤펠 2층 색유리 예배당 (1248년)',
      headTitle: '오늘 정오, 생트샤펠 15.3m 색유리 빛은 어디까지 들어올까요?',
      lat: 48.8554, latStr: '북위 48°51′', height: 15.30, holeMm: 120,
      credit: '이 안내서가 그린 생트샤펠 태양 고도 계산 모형 · 색유리 창 높이 15.3m와 파리 위도 48°51′ 기준',
      desc: '돌벽을 지우고 세운 15.3m 색유리 창을 통과한 정오의 보랏빛·붉은빛이 바닥에 닿는 거리예요.'
    },
    sophia: {
      name: '이스탄불 하기아 소피아 돔 40개 창 (537년)',
      headTitle: '하기아 소피아 돔 마흔 개 창의 정오 빛줄기 각도',
      lat: 41.0086, latStr: '북위 41°00′', height: 40.80, holeMm: 600,
      credit: '이 안내서가 그린 하기아 소피아 돔 창 햇빛 계산 모형 · 창 둘레 높이 40.8m와 위도 41°00′ 기준',
      desc: '거대한 돔 밑동에 촘촘히 뚫은 마흔 개 창으로 비껴드는 정오 빛줄기의 도달 위치예요.'
    },
    sagrada: {
      name: '바르셀로나 사그라다 파밀리아 본당 채광창',
      headTitle: '사그라다 파밀리아 숲 기둥 사이 정오 태양 고도',
      lat: 41.4036, latStr: '북위 41°24′', height: 45.00, holeMm: 450,
      credit: '이 안내서가 그린 사그라다 파밀리아 태양 고도 모형 · 본당 높이 45m와 바르셀로나 위도 41°24′ 기준',
      desc: '가우디가 설계한 채광창에서 계절마다 다른 기울기의 햇살이 성당 바닥을 물들여요.'
    }
  };

  const ZODIAC_BANDS = [
    { at: 10.5, sym: '♋' }, { at: 16.0, sym: '♌' }, { at: 26.6, sym: '♈♎' }, { at: 42.5, sym: '♏' }, { at: 66.8, sym: '♑' }
  ];

  function mountMeridian(container, opts) {
    const now = new Date(), curYear = now.getFullYear(), totalDays = isLeap(curYear) ? 366 : 365;
    const todayDOY = dateToDOY(curYear, now.getMonth() + 1, now.getDate());
    const easter = easterMD(curYear), easterDOY = dateToDOY(curYear, easter.m, easter.d);
    let siteKey = (opts && opts.preset && MERIDIAN_SITES[opts.preset]) ? opts.preset : 'bologna';
    let doy = todayDOY, soundOn = false, animId = 0, lastMilestone = '';

    container.innerHTML = `
      <section class="byd-wrap" aria-label="성당 자오선 실시간 햇빛 시뮬레이터">
        <div class="byd-head">
          <p class="byd-kicker"><span class="dot"></span>기준 너머 더 좋은 제안 · 실시간 천문·빛 계산</p>
          <h3 class="byd-title" data-mr-title></h3>
          <p class="byd-sub" data-mr-desc></p>
        </div>
        <div class="byd-body">
          <div class="byd-pills" role="group" aria-label="성당 전환">
            ${Object.entries(MERIDIAN_SITES).map(([k, v]) =>
              `<button type="button" class="byd-pill" data-site="${k}" aria-pressed="${k === siteKey}">${esc(v.name.split(' (')[0])}</button>`
            ).join('')}
          </div>
          <div class="mr-stage">
            <svg class="mr-svg" viewBox="0 0 640 310" role="img" aria-label="정오 햇빛 단면도와 바닥 타원 확대도"></svg>
            <div class="mr-metrics">
              <div class="mr-stat"><small>선택 날짜 (${curYear}년)</small><b data-mr-date></b></div>
              <div class="mr-stat"><small>정오 태양 고도 · 적위</small><b data-mr-alt></b></div>
              <div class="mr-stat"><small>바닥 도달 거리 · 빛 타원</small><b data-mr-dist></b></div>
            </div>
          </div>
          <div class="mr-ctrl">
            <div class="mr-slider-row">
              <span>1월 1일</span>
              <input type="range" class="mr-range" min="1" max="${totalDays}" value="${todayDOY}" aria-label="날짜 슬라이더">
              <span>12월 31일</span>
            </div>
            <div class="byd-pills" role="group">
              <button type="button" class="byd-pill gold-btn" data-doy="${todayDOY}">● 오늘 (${now.getMonth() + 1}·${now.getDate()})</button>
              <button type="button" class="byd-pill" data-doy="${dateToDOY(curYear, 3, 21)}">춘분 (3·21)</button>
              <button type="button" class="byd-pill" data-doy="${easterDOY}">부활절 (${easter.m}·${easter.d})</button>
              <button type="button" class="byd-pill" data-doy="${dateToDOY(curYear, 6, 21)}">하지 (6·21)</button>
              <button type="button" class="byd-pill" data-doy="${dateToDOY(curYear, 12, 21)}">동지 (12·21)</button>
              <button type="button" class="byd-pill" data-mr-play>▶ 1년 궤적 재생</button>
              <button type="button" class="byd-pill" data-mr-snd aria-pressed="false">🔔 오르간 배음 켜기</button>
            </div>
          </div>
          <div class="mr-note" data-mr-note aria-live="polite"></div>
          <p class="byd-cap" data-mr-credit></p>
        </div>
      </section>`;

    const svg = container.querySelector('.mr-svg'), range = container.querySelector('.mr-range');
    const elTitle = container.querySelector('[data-mr-title]'), elDesc = container.querySelector('[data-mr-desc]');
    const elDate = container.querySelector('[data-mr-date]'), elAlt = container.querySelector('[data-mr-alt]');
    const elDist = container.querySelector('[data-mr-dist]'), elNote = container.querySelector('[data-mr-note]');
    const elCred = container.querySelector('[data-mr-credit]'), playBtn = container.querySelector('[data-mr-play]');
    const sndBtn = container.querySelector('[data-mr-snd]');

    function calc(dayNum) {
      const S = MERIDIAN_SITES[siteKey], rad = Math.PI / 180;
      const decl = 23.44 * Math.sin(((360 / 365) * (284 + dayNum)) * rad);
      const zenith = Math.max(4, Math.min(82, Math.abs(S.lat - decl)));
      const alt = 90 - zenith, distM = S.height * Math.tan(zenith * rad);
      const sunHalfRad = 0.2665 * rad, holeM = S.holeMm / 1000;
      const minorM = holeM + 2 * S.height * Math.tan(sunHalfRad) / Math.cos(zenith * rad);
      const majorM = holeM / Math.cos(zenith * rad) + S.height * (Math.tan(zenith * rad + sunHalfRad) - Math.tan(Math.max(0.01, zenith * rad - sunHalfRad)));
      const orbSpeed = 29.78 + 0.50 * Math.cos(((360 / 365) * (dayNum - 3)) * rad);
      return { S, decl, zenith, alt, distM, minorCm: minorM * 100, majorCm: majorM * 100, orbSpeed };
    }

    function render(triggerSound) {
      const md = doyToMD(curYear, doy), C = calc(doy), S = C.S;
      const minD = S.height * Math.tan((S.lat - 23.44) * Math.PI / 180);
      const maxD = S.height * Math.tan((S.lat + 23.44) * Math.PI / 180);
      const eqD = S.height * Math.tan(S.lat * Math.PI / 180);
      const x0 = 92, xMax = 602;
      const mapX = m => x0 + Math.min(1, Math.max(0, m / (maxD * 1.05))) * (xMax - x0);
      const hitX = mapX(C.distM), holeX = x0, holeY = 28, floorY = 186;
      const ratio = Math.min(5.2, Math.max(1.05, C.majorCm / Math.max(1, C.minorCm)));
      const ryVis = 10.5, rxVis = Math.min(44, ryVis * ratio);
      const sumX = mapX(minD), eqX = mapX(eqD), winX = mapX(maxD), todX = mapX(calc(todayDOY).distM);

      svg.innerHTML = `
        <defs>
          <linearGradient id="mrBeam" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fff4c2" stop-opacity="0.92"/><stop offset="55%" stop-color="#f6cc68" stop-opacity="0.34"/><stop offset="100%" stop-color="#f3b844" stop-opacity="0.08"/></linearGradient>
          <radialGradient id="mrSunDisc" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#fffef4"/><stop offset="58%" stop-color="#ffd86b"/><stop offset="100%" stop-color="#e39624" stop-opacity="0"/></radialGradient>
        </defs>
        <rect width="640" height="206" fill="#17130f"/>
        <path d="M26 206 V48 Q58 14 92 22 L616 22 V206 Z" fill="#211b15" stroke="#3c3125" stroke-width="1.4"/>
        <line x1="${holeX}" y1="${holeY}" x2="${holeX}" y2="${floorY}" stroke="#6f6250" stroke-width="1" stroke-dasharray="3 3"/>
        <text x="${holeX - 6}" y="114" fill="#9d8e78" font-size="10.5" text-anchor="end">높이 ${S.height.toFixed(1)}m</text>
        <polygon points="${holeX - 3},${holeY} ${holeX + 3},${holeY} ${hitX + rxVis * 0.55},${floorY} ${hitX - rxVis * 0.55},${floorY}" fill="url(#mrBeam)"/>
        <circle cx="${holeX}" cy="${holeY}" r="5.5" fill="#fff6cf" stroke="#d9a441" stroke-width="1.5"/>
        <text x="${holeX + 10}" y="${holeY - 4}" fill="#f6dc96" font-size="10.5" font-weight="600">채광 위치 (${S.latStr})</text>
        <line x1="${x0}" y1="${floorY}" x2="${xMax}" y2="${floorY}" stroke="#d4a64a" stroke-width="3.2"/>
        ${[{ x: sumX, l: '하지' }, { x: eqX, l: '춘·추분' }, { x: winX, l: '동지' }].map(m =>
          `<line x1="${m.x.toFixed(1)}" y1="${floorY - 5}" x2="${m.x.toFixed(1)}" y2="${floorY + 5}" stroke="#e7c675" stroke-width="1.4"/><text x="${m.x.toFixed(1)}" y="${floorY + 16}" fill="#bfb098" font-size="10" text-anchor="middle">${m.l}</text>`
        ).join('')}
        <circle cx="${todX.toFixed(1)}" cy="${floorY}" r="3.2" fill="#ff6f59"/>
        <ellipse cx="${hitX.toFixed(1)}" cy="${floorY}" rx="${Math.max(5, rxVis * 0.45).toFixed(1)}" ry="3.6" fill="#fff6c4"/>
        <rect x="14" y="216" width="612" height="82" rx="8" fill="#262019" stroke="#473a2b"/>
        <text x="26" y="233" fill="#cfc1a9" font-size="10.5" font-weight="600">바닥 자오선 평면 확대 (태양 타원 종횡비 ${ratio.toFixed(2)} : 1)</text>
        <line x1="${x0}" y1="262" x2="${xMax}" y2="262" stroke="#dcb053" stroke-width="4"/>
        ${siteKey === 'bologna' ? ZODIAC_BANDS.map(z => `<g transform="translate(${mapX(z.at).toFixed(1)},262)"><rect x="-11" y="-20" width="22" height="13" rx="2" fill="#382f24" stroke="#705c42" stroke-width="0.8"/><text x="0" y="-10" fill="#e9cfa0" font-size="9.5" text-anchor="middle">${z.sym}</text></g>`).join('') : ''}
        <ellipse cx="${hitX.toFixed(1)}" cy="262" rx="${rxVis.toFixed(1)}" ry="${ryVis.toFixed(1)}" fill="url(#mrSunDisc)"/>
        <ellipse cx="${hitX.toFixed(1)}" cy="262" rx="${(rxVis * 0.62).toFixed(1)}" ry="${(ryVis * 0.62).toFixed(1)}" fill="#fffbe3"/>
        <text x="${Math.min(590, Math.max(60, hitX)).toFixed(1)}" y="291" fill="#ffe094" font-size="11" font-weight="700" text-anchor="middle">${md.m}월 ${md.d}일 · ${C.distM.toFixed(2)}m 지점</text>`;

      elTitle.textContent = S.headTitle;
      elDesc.textContent = S.desc;
      elCred.textContent = S.credit;
      elDate.textContent = `${md.m}월 ${md.d}일${doy === todayDOY ? ' (오늘)' : ''}`;
      elAlt.textContent = `고도 ${C.alt.toFixed(1)}° · 적위 ${C.decl >= 0 ? '+' : ''}${C.decl.toFixed(1)}°`;
      elDist.textContent = `${C.distM.toFixed(2)} m · ${Math.round(C.majorCm)}×${Math.round(C.minorCm)}cm`;
      elNote.innerHTML = doy === todayDOY
        ? `접속하신 오늘(${curYear}년 ${md.m}월 ${md.d}일) 정오, 햇빛은 수직점으로부터 <b>${C.distM.toFixed(2)}m</b> 지점에 맺혀요(지구 공전 속도 약 ${C.orbSpeed.toFixed(2)}km/s).`
        : `${md.m}월 ${md.d}일 정오 태양 고도는 <b>${C.alt.toFixed(1)}°</b>이며, 바닥 <b>${C.distM.toFixed(2)}m</b> 위치에 타원(${ratio.toFixed(2)}:1 비율)을 그려요.`;

      if (triggerSound && soundOn) {
        const ms = Math.abs(C.decl) < 1.0 ? 'eq' : (C.decl > 22.8 ? 'sum' : (C.decl < -22.8 ? 'win' : ''));
        if (ms && ms !== lastMilestone) {
          lastMilestone = ms;
          playOrganChord({ eq: [261.63, 392.0, 523.25], sum: [329.63, 493.88, 659.25], win: [220.0, 329.63, 440.0] }[ms], 0.85, 0.075);
        }
      }
    }

    function stopAnim() { if (animId) { cancelAnimationFrame(animId); animId = 0; playBtn.textContent = '▶ 1년 궤적 재생'; } }
    range.addEventListener('input', () => { stopAnim(); doy = +range.value; render(true); });
    container.querySelectorAll('[data-doy]').forEach(b => b.addEventListener('click', () => {
      stopAnim(); doy = +b.dataset.doy; range.value = doy; lastMilestone = ''; render(true);
      if (soundOn) playOrganChord([261.63, 329.63, 392.0], 0.6, 0.07);
    }));
    container.querySelectorAll('[data-site]').forEach(b => b.addEventListener('click', () => {
      siteKey = b.dataset.site;
      container.querySelectorAll('[data-site]').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
      render(false);
    }));
    sndBtn.addEventListener('click', () => {
      soundOn = !soundOn; sndBtn.setAttribute('aria-pressed', String(soundOn));
      sndBtn.textContent = soundOn ? '🔊 오르간 배음 켜짐' : '🔔 오르간 배음 켜기';
      if (soundOn) playOrganChord([261.63, 392.0, 523.25], 0.7, 0.075);
    });
    playBtn.addEventListener('click', () => {
      if (animId) { stopAnim(); return; }
      playBtn.textContent = '⏸ 멈추기';
      let acc = doy;
      const step = () => { acc += 0.85; if (acc > totalDays) acc = 1; doy = Math.round(acc); range.value = doy; render(true); animId = requestAnimationFrame(step); };
      animId = requestAnimationFrame(step);
    });
    render(false);
  }

  /* =========================================================================
   * 2. 배리어프리 6점 점자 타각기 & 훈맹정음 (BrailleTactileEngine)
   * ========================================================================= */
  const maskOf = dots => dots.reduce((m, d) => m | (1 << (d - 1)), 0);
  const LATIN_BRAILLE = {
    [maskOf([1])]: 'A', [maskOf([1,2])]: 'B', [maskOf([1,4])]: 'C', [maskOf([1,4,5])]: 'D', [maskOf([1,5])]: 'E',
    [maskOf([1,2,4])]: 'F', [maskOf([1,2,4,5])]: 'G', [maskOf([1,2,5])]: 'H', [maskOf([2,4])]: 'I', [maskOf([2,4,5])]: 'J',
    [maskOf([1,3])]: 'K', [maskOf([1,2,3])]: 'L', [maskOf([1,3,4])]: 'M', [maskOf([1,3,4,5])]: 'N', [maskOf([1,3,5])]: 'O',
    [maskOf([1,2,3,4])]: 'P', [maskOf([1,2,3,4,5])]: 'Q', [maskOf([1,2,3,5])]: 'R', [maskOf([2,3,4])]: 'S', [maskOf([2,3,4,5])]: 'T',
    [maskOf([1,3,6])]: 'U', [maskOf([1,2,3,6])]: 'V', [maskOf([2,4,5,6])]: 'W', [maskOf([1,3,4,6])]: 'X', [maskOf([1,3,4,5,6])]: 'Y', [maskOf([1,3,5,6])]: 'Z'
  };
  const HANGUL_BRAILLE = {
    [maskOf([4])]: '초성 ㅂ', [maskOf([6])]: '초성 ㅅ', [maskOf([5])]: '초성 ㄹ', [maskOf([4,6])]: '초성 ㅈ',
    [maskOf([1,2,6])]: '모음 ㅏ', [maskOf([1,3,5])]: '모음 ㅣ', [maskOf([1,3,6])]: '모음 ㅜ', [maskOf([2,3])]: '종성 ㅊ', [maskOf([2,3,5,6])]: '종성 ㅇ'
  };
  const DOT_FREQS = [261.63, 293.66, 329.63, 392.00, 440.00, 523.25];
  const MISSIONS = {
    lux: { script: 'latin', steps: [{ label: 'L (1·2·3점)', dots: [1,2,3], ch: 'L' }, { label: 'U (1·3·6점)', dots: [1,3,6], ch: 'U' }, { label: 'X (1·3·4·6점)', dots: [1,3,4,6], ch: 'X' }], doneMsg: '완성했어요! 손끝으로 찍어 낸 첫 말씀 “LUX(빛)”예요.' },
    hangul: { script: 'hangul', steps: [{ label: '초성 ㅂ (4점)', dots: [4], ch: 'ㅂ' }, { label: '모음 ㅣ (1·3·5점)', dots: [1,3,5], ch: 'ㅣ' }, { label: '종성 ㅊ (2·3점)', dots: [2,3], ch: 'ㅊ' }], doneMsg: '완성했어요! 1926년 송암 박두성의 『훈맹정음』 한글 점자 “빛” 세 칸이에요.' },
    sarang: { script: 'hangul', steps: [{ label: '초성 ㅅ (6점)', dots: [6], ch: 'ㅅ' }, { label: '모음 ㅏ (1·2·6점)', dots: [1,2,6], ch: 'ㅏ' }, { label: '초성 ㄹ (5점)', dots: [5], ch: 'ㄹ' }, { label: '모음 ㅏ (1·2·6점)', dots: [1,2,6], ch: 'ㅏ' }, { label: '종성 ㅇ (2·3·5·6점)', dots: [2,3,5,6], ch: 'ㅇ' }], doneMsg: '완성했어요! 한글 점자 “사랑” 다섯 칸을 모두 찍었어요.' }
  };

  function mountBraille(container, opts) {
    let missionKey = (opts && opts.preset && MISSIONS[opts.preset]) ? opts.preset : 'lux';
    let stepIdx = 0, active = new Set(), soundOn = true;
    const tape = [];
    const GRID_ORDER = [{ d: 1, k: 'F' }, { d: 4, k: 'J' }, { d: 2, k: 'D' }, { d: 5, k: 'K' }, { d: 3, k: 'S' }, { d: 6, k: 'L' }];

    container.innerHTML = `
      <section class="byd-wrap" aria-label="6점 점자 직접 타각 및 훈맹정음 체험기">
        <div class="byd-head">
          <p class="byd-kicker"><span class="dot"></span>기준 너머 더 좋은 제안 · 배리어프리 6점 점자 타각기</p>
          <h3 class="byd-title">손끝으로 찍어 보는 여섯 점 — 브라이 점자와 『훈맹정음』</h3>
          <p class="byd-sub">1~6번 점(또는 키보드 숫자 1~6, 점자 타자기 자판 F·D·S / J·K·L)을 눌러 세운 뒤 ‘양피지에 찍기’를 눌러 보세요.</p>
        </div>
        <div class="byd-body">
          <div class="byd-pills" role="group">
            <button type="button" class="byd-pill" data-ms="lux" aria-pressed="${missionKey === 'lux'}">1824 브라이 ‘LUX(빛)’</button>
            <button type="button" class="byd-pill" data-ms="hangul" aria-pressed="${missionKey === 'hangul'}">1926 훈맹정음 ‘빛’</button>
            <button type="button" class="byd-pill" data-ms="sarang" aria-pressed="${missionKey === 'sarang'}">훈맹정음 ‘사랑’</button>
            <button type="button" class="byd-pill" data-br-snd aria-pressed="true">🔊 오르간 화음 켜짐</button>
          </div>
          <div class="br-grid">
            <div class="br-slate" role="group" aria-label="6점 점자 셀">
              ${GRID_ORDER.map(o => `<button type="button" class="br-dot" data-dot="${o.d}" aria-pressed="false" aria-label="${o.d}번 점"><span>${o.d}<br><small>${o.k}</small></span></button>`).join('')}
            </div>
            <div class="br-panel">
              <div class="br-mission" data-br-steps></div>
              <div class="br-readout" aria-live="polite" data-br-readout></div>
              <div class="byd-pills" style="margin-bottom:0">
                <button type="button" class="byd-pill gold-btn" data-br-stamp>✦ 양피지에 찍기 (Space)</button>
                <button type="button" class="byd-pill" data-br-hint>점 자리 미리 채우기</button>
                <button type="button" class="byd-pill" data-br-clear>비우기</button>
              </div>
            </div>
          </div>
          <div class="br-tape" data-br-tape></div>
          <div class="br-scale">
            <b style="font-size:13px">일반 성경 1권 vs 점자 성경 전 25권 (송암 박두성 아연판 2,381장)</b>
            <div class="br-books" aria-hidden="true"><span class="br-bk1"></span>${Array.from({ length: 25 }, () => `<span class="br-bk25"></span>`).join('')}</div>
          </div>
        </div>
      </section>`;

    const dotBtns = container.querySelectorAll('.br-dot'), elSteps = container.querySelector('[data-br-steps]');
    const elRead = container.querySelector('[data-br-readout]'), elTape = container.querySelector('[data-br-tape]');
    const sndBtn = container.querySelector('[data-br-snd]');

    function currentChar() {
      const m = maskOf([...active]), M = MISSIONS[missionKey];
      if (!m) return { ch: '빈 칸', desc: '아직 세운 점이 없어요.' };
      const lbl = M.script === 'hangul' ? (HANGUL_BRAILLE[m] || LATIN_BRAILLE[m] || '조합 점형') : (LATIN_BRAILLE[m] || HANGUL_BRAILLE[m] || '조합 점형');
      return { ch: lbl, desc: `누른 점: ${[...active].sort().join('·')}번` };
    }
    function render() {
      const M = MISSIONS[missionKey];
      dotBtns.forEach(b => b.setAttribute('aria-pressed', String(active.has(+b.dataset.dot))));
      elSteps.innerHTML = M.steps.map((st, idx) => `<span class="br-step-chip ${idx < stepIdx ? 'done' : (idx === stepIdx ? 'cur' : '')}">${idx < stepIdx ? '✓ ' : ''}${esc(st.label)}</span>`).join('');
      const info = currentChar(), target = M.steps[stepIdx], match = target && maskOf(target.dots) === maskOf([...active]);
      elRead.innerHTML = `<span class="big-char">${esc(info.ch)}</span><span>${esc(info.desc)}</span>` +
        (target ? `<div style="margin-top:6px;font-size:13px;color:var(--byd-ink2)">목표: <b>${esc(target.label)}</b>${match ? ' — <b style="color:#2e6b4f">맞았어요! ‘양피지에 찍기’를 누르세요.</b>' : ''}</div>`
                : `<div style="margin-top:6px;font-size:13.5px;color:#2e6b4f;font-weight:600">${esc(M.doneMsg)}</div>`);
      elTape.innerHTML = tape.length
        ? tape.map(it => `<span style="display:inline-flex;align-items:center;gap:5px"><span class="br-cell-mini">${[1,4,2,5,3,6].map(d => `<i class="${it.dots.includes(d) ? 'on' : ''}"></i>`).join('')}</span><b>${esc(it.label)}</b></span>`).join('')
        : `<span style="font-size:13px;opacity:.75">양피지 점자 띠가 비어 있어요. 첫 글자를 찍어 보세요.</span>`;
    }
    function toggleDot(d) {
      if (active.has(d)) active.delete(d); else active.add(d);
      try { if (navigator.vibrate) navigator.vibrate(22); } catch (e) {}
      if (soundOn && active.has(d)) playOrganChord([DOT_FREQS[d - 1]], 0.35, 0.06);
      render();
    }
    function stampCell() {
      if (!active.size) return;
      const dots = [...active].sort((a, b) => a - b), M = MISSIONS[missionKey], target = M.steps[stepIdx];
      const isMatch = target && maskOf(target.dots) === maskOf(dots);
      tape.push({ dots, label: isMatch ? target.ch : currentChar().ch.replace(/^초성 |^모음 |^종성 /, '') });
      if (soundOn) playOrganChord(dots.map(d => DOT_FREQS[d - 1]), 0.65, 0.07);
      if (isMatch) stepIdx++;
      active.clear(); render();
    }
    dotBtns.forEach(b => b.addEventListener('click', () => toggleDot(+b.dataset.dot)));
    container.querySelector('[data-br-stamp]').onclick = stampCell;
    container.querySelector('[data-br-hint]').onclick = () => {
      const t = MISSIONS[missionKey].steps[stepIdx] || MISSIONS[missionKey].steps[0];
      active = new Set(t.dots); if (soundOn) playOrganChord(t.dots.map(d => DOT_FREQS[d - 1]), 0.45, 0.06); render();
    };
    container.querySelector('[data-br-clear]').onclick = () => { active.clear(); tape.length = 0; stepIdx = 0; render(); };
    container.querySelectorAll('[data-ms]').forEach(b => b.onclick = () => {
      missionKey = b.dataset.ms; stepIdx = 0; active.clear(); tape.length = 0;
      container.querySelectorAll('[data-ms]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); render();
    });
    sndBtn.onclick = () => { soundOn = !soundOn; sndBtn.setAttribute('aria-pressed', String(soundOn)); sndBtn.textContent = soundOn ? '🔊 오르간 화음 켜짐' : '🔇 오르간 화음 꺼짐'; };
    container.addEventListener('keydown', ev => {
      const km = { '1':1,'2':2,'3':3,'4':4,'5':5,'6':6, f:1,d:2,s:3,j:4,k:5,l:6 };
      const k = ev.key.toLowerCase();
      if (km[k]) { ev.preventDefault(); toggleDot(km[k]); } else if (ev.key === ' ') { ev.preventDefault(); stampCell(); }
    });
    render();
  }

  /* =========================================================================
   * 3. 빛·그림자 회전 & 창안↔창밖 180° 시점 반전 (LightShadowRotateEngine)
   * ========================================================================= */
  function schwibbogenSVG(side, shadowShift) {
    const isOut = side === 'out', shX = shadowShift * 0.42;
    const candles = Array.from({ length: 11 }, (_, i) => {
      const t = (i / 10) * Math.PI;
      return { x: 320 - Math.cos(t) * 196, y: 262 - Math.sin(t) * 146 };
    });
    return `<svg viewBox="0 0 640 400" width="100%" height="100%" role="img" aria-label="${isOut ? '창밖 눈길에서 본 등불' : '방 안 창가 촛대와 벽 그림자'}">
      <defs>
        <radialGradient id="sbR_${side}" cx="50%" cy="62%" r="65%"><stop offset="0%" stop-color="${isOut ? '#3c2a14' : '#5e3b18'}"/><stop offset="65%" stop-color="${isOut ? '#141c30' : '#2a1a0d'}"/><stop offset="100%" stop-color="${isOut ? '#090e1c' : '#140c06'}"/></radialGradient>
        <radialGradient id="sbF_${side}" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#fffbe0"/><stop offset="45%" stop-color="#ffcc5c" stop-opacity="0.72"/><stop offset="100%" stop-color="#ff9429" stop-opacity="0"/></radialGradient>
      </defs>
      <rect width="640" height="400" fill="url(#sbR_${side})"/>
      ${!isOut
        ? `<g transform="translate(${shX.toFixed(1)}, -16) scale(1.12)" opacity="0.28" fill="#070402"><path d="M104 292 A216 164 0 0 1 536 292 L536 306 L104 306 Z"/></g>`
        : `<path d="M0 336 L110 296 L210 330 L430 318 L548 286 L640 326 V400 H0 Z" fill="#0b1120"/>` +
          Array.from({ length: 32 }, (_, k) => `<circle cx="${(k * 97 + 23) % 620 + 10}" cy="${(k * 61 + 17) % 350 + 14}" r="${(k % 3) + 1.4}" fill="#e9f1ff" opacity="0.55"/>`).join('')}
      <rect x="86" y="34" width="468" height="296" rx="6" fill="${isOut ? 'rgba(255,214,130,0.10)' : 'rgba(14,22,42,0.52)'}" stroke="${isOut ? '#2b3548' : '#5b3f24'}" stroke-width="10"/>
      <g transform="${isOut ? 'translate(640,0) scale(-1,1)' : ''}">
        <path d="M118 292 A202 150 0 0 1 522 292" fill="none" stroke="#d8a648" stroke-width="11"/>
        <rect x="108" y="288" width="424" height="14" rx="3" fill="#9c7130"/>
        <circle cx="320" cy="214" r="24" fill="none" stroke="#d8ad59" stroke-width="4.5"/>
        <path d="M308 224 L332 202 M332 224 L308 202" stroke="#d8ad59" stroke-width="4" stroke-linecap="round"/>
        ${candles.map(c => `<rect x="${(c.x - 3.2).toFixed(1)}" y="${(c.y - 16).toFixed(1)}" width="6.4" height="17" rx="1.5" fill="#f7eed8"/><circle cx="${c.x.toFixed(1)}" cy="${(c.y - 24).toFixed(1)}" r="20" fill="url(#sbF_${side})"/><ellipse cx="${c.x.toFixed(1)}" cy="${(c.y - 22).toFixed(1)}" rx="3.2" ry="6.5" fill="#fffdf0"/>`).join('')}
      </g>
      <line x1="320" y1="34" x2="320" y2="330" stroke="${isOut ? '#1f2838' : 'rgba(91,63,36,0.55)'}" stroke-width="${isOut ? 9 : 5}"/>
      <line x1="86" y1="176" x2="554" y2="176" stroke="${isOut ? '#1f2838' : 'rgba(91,63,36,0.55)'}" stroke-width="${isOut ? 8 : 4}"/>
      <rect x="64" y="328" width="512" height="18" rx="4" fill="${isOut ? '#263042' : '#6c4b2b'}"/>
    </svg>`;
  }

  function tympanumReliefSVG(angle) {
    // Self-contained Romanesque carved stone tympanum with dynamic shadow offset dx
    const dx = (-angle / 80) * 6.5;
    return `<svg class="relief-plate" viewBox="0 0 640 400" role="img" aria-label="비껴 비추는 촛불 각도에 따라 음영이 바뀌는 로마네스크 석조 팀파눔 부조">
      <rect width="640" height="400" fill="#2c251e"/>
      <!-- Carved archivolts with dynamic shadow -->
      ${[250, 224, 198].map((r, i) => `
        <path d="M${320 - r} 352 A${r} ${r} 0 0 1 ${320 + r} 352" fill="none" stroke="#15100b" stroke-width="18" transform="translate(${(dx * (1 + i * 0.25)).toFixed(1)}, 3)"/>
        <path d="M${320 - r} 352 A${r} ${r} 0 0 1 ${320 + r} 352" fill="none" stroke="${i % 2 ? '#8f7e6a' : '#9f8d77'}" stroke-width="16"/>
      `).join('')}
      <path d="M138 352 A182 182 0 0 1 502 352 Z" fill="#6f6150" stroke="#473d31" stroke-width="3"/>
      <!-- Central Mandorla & 12 Apostle / Pilgrim relief figures -->
      <g transform="translate(${dx.toFixed(1)}, 2.5)" fill="#17110c" opacity="0.68">
        <ellipse cx="320" cy="238" rx="44" ry="74"/>
        ${Array.from({ length: 8 }, (_, k) => {
          const fx = 166 + k * 44 + (k >= 4 ? 32 : -12);
          return `<rect x="${fx - 11}" y="274" width="22" height="62" rx="9"/><circle cx="${fx}" cy="260" r="9.5"/>`;
        }).join('')}
      </g>
      <g fill="#b5a289" stroke="#5b4e3f" stroke-width="1.2">
        <ellipse cx="320" cy="238" rx="44" ry="74" fill="#9e8b72"/>
        <circle cx="320" cy="206" r="14" fill="#cbb89d"/>
        <path d="M298 278 C302 232 338 232 342 278 Z" fill="#c3af94"/>
        ${Array.from({ length: 8 }, (_, k) => {
          const fx = 166 + k * 44 + (k >= 4 ? 32 : -12);
          return `<rect x="${fx - 11}" y="274" width="22" height="62" rx="9"/><circle cx="${fx}" cy="260" r="9.5"/>`;
        }).join('')}
      </g>
      <!-- Carved Latin inscription lintel -->
      <rect x="122" y="348" width="396" height="28" fill="#7d6e5b"/>
      <text x="${(320 + dx * 0.5).toFixed(1)}" y="367" fill="#18120c" font-size="11.5" font-family="serif" letter-spacing="2.2" text-anchor="middle">O PECCATORES TRANSMUTETIS NISI MORES</text>
      <text x="320" y="366" fill="#d9c8af" font-size="11.5" font-family="serif" letter-spacing="2.2" text-anchor="middle">O PECCATORES TRANSMUTETIS NISI MORES</text>
    </svg>`;
  }

  function mountRotate(container, opts) {
    const preset = (opts && opts.preset) || 'conques';
    if (preset === 'schwibbogen' || preset === 'pyramid') {
      let flipped = false, shadowAngle = -24;
      container.innerHTML = `
        <section class="byd-wrap" aria-label="창안과 창밖 180도 시점 반전 및 그림자 회전">
          <div class="byd-head">
            <p class="byd-kicker"><span class="dot"></span>기준 너머 더 좋은 제안 · 시점·그림자 회전(rotate)</p>
            <h3 class="byd-title">방 안의 촛대일까, 눈보라 밤길의 등불일까?</h3>
            <p class="byd-sub">에르츠산맥 광산 마을 창가의 촛불을 방 안 시점(0°)과 눈 내리는 바깥 골목길 시점(180°)에서 번갈아 바라보세요.</p>
          </div>
          <div class="byd-body">
            <div class="rot-viewport">
              <span class="rot-candle-badge" data-rot-badge></span>
              <div class="rot-card3d" data-rot-3d>
                <div class="rot-face inside" data-rot-in></div>
                <div class="rot-face outside" data-rot-out></div>
              </div>
            </div>
            <div class="rot-ctrl">
              <div class="byd-pills" style="margin-bottom:0">
                <button type="button" class="byd-pill gold-btn" data-rot-flip aria-pressed="false">↻ 창밖 눈길 시점으로 180° 뒤집기</button>
              </div>
              <div class="mr-slider-row">
                <span>왼쪽 그림자</span>
                <input type="range" class="mr-range" min="-65" max="65" value="-24" data-rot-sh aria-label="벽면 그림자 각도">
                <span>오른쪽 그림자</span>
              </div>
            </div>
            <div class="mr-note" data-rot-say aria-live="polite"></div>
            <p class="byd-cap">이 안내서가 그린 에르츠산맥 창가 등불 안팎 시점 모형 · 광산 마을 전통 바탕</p>
          </div>
        </section>`;
      const card3d = container.querySelector('[data-rot-3d]'), fIn = container.querySelector('[data-rot-in]'), fOut = container.querySelector('[data-rot-out]');
      const badge = container.querySelector('[data-rot-badge]'), flipBtn = container.querySelector('[data-rot-flip]'), shRange = container.querySelector('[data-rot-sh]'), say = container.querySelector('[data-rot-say]');
      function draw() {
        fIn.innerHTML = schwibbogenSVG('in', shadowAngle);
        fOut.innerHTML = schwibbogenSVG('out', -shadowAngle);
        card3d.style.transform = flipped ? 'rotateY(180deg)' : 'rotateY(0deg)';
        badge.textContent = flipped ? '창밖 눈보라 밤길 시점 (180°)' : `방 안 창가 시점 (0° · 그림자 ${shadowAngle > 0 ? '+' : ''}${shadowAngle}°)`;
        flipBtn.setAttribute('aria-pressed', String(flipped));
        flipBtn.textContent = flipped ? '↻ 따뜻한 방 안 시점으로 돌아오기' : '↻ 창밖 눈길 시점으로 180° 뒤집기';
        say.innerHTML = flipped
          ? '유리창 바깥 눈보라 치는 골목길로 나왔어요. 내 방을 비추던 촛불이 바깥에서는 <b>어두운 밤길을 걷는 이웃을 향한 등불</b>이 되었어요.'
          : '방 안 창가에 놓인 촛불이 벽 위로 긴 그림자를 드리워요. 이제 단추를 눌러 유리창 바깥 밤길에서 이 창문을 바라보세요.';
      }
      flipBtn.onclick = () => { flipped = !flipped; draw(); };
      shRange.oninput = () => { shadowAngle = +shRange.value; if (flipped) flipped = false; draw(); };
      draw();
      return;
    }

    let angle = -45, orbitId = 0;
    let imgSrc = (opts && opts.img) || '';
    if (!imgSrc && typeof window.DATA === 'object' && window.DATA) {
      const pageImg = document.querySelector('.sc figure img, .lc-in img');
      if (pageImg) imgSrc = pageImg.getAttribute('src') || '';
    }
    const uid = 'rk_' + Math.random().toString(36).slice(2, 7);

    container.innerHTML = `
      <section class="byd-wrap" aria-label="석조 부조 촛불 입사각 회전">
        <div class="byd-head">
          <p class="byd-kicker"><span class="dot"></span>기준 너머 더 좋은 제안 · 부조 촛불 회전(rotate)</p>
          <h3 class="byd-title">촛불 각도를 돌려 돌에 새긴 깊이와 글자 음영을 깨워 보세요</h3>
          <p class="byd-sub">부조 위를 좌우로 문지르거나 손잡이를 밀어 촛불 입사각(-80° ~ +80°)을 바꿔 보세요.</p>
        </div>
        <div class="byd-body">
          <svg width="0" height="0" style="position:absolute" aria-hidden="true">
            <filter id="${uid}" x="0%" y="0%" width="100%" height="100%">
              <feColorMatrix type="luminanceToAlpha" in="SourceGraphic" result="bmap"/>
              <feDiffuseLighting in="bmap" surfaceScale="2.4" diffuseConstant="1.18" lighting-color="#ffe7b3" result="lit">
                <fePointLight x="120" y="160" z="110" data-pt/>
              </feDiffuseLighting>
              <feComposite in="SourceGraphic" in2="lit" operator="arithmetic" k1="0.82" k2="0.48" k3="0" k4="0"/>
            </filter>
          </svg>
          <div class="rot-relief-box" data-rot-box>
            <span class="rot-candle-badge" data-rot-ang></span>
            <div data-rot-media style="width:100%;height:100%"></div>
            <div class="rot-raking" data-rot-rk></div>
            <div class="rot-glow" data-rot-gl></div>
          </div>
          <div class="rot-ctrl">
            <div class="mr-slider-row">
              <span>왼쪽 촛불 (-80°)</span>
              <input type="range" class="mr-range" min="-80" max="80" value="-45" data-rot-range aria-label="촛불 입사각">
              <span>오른쪽 촛불 (+80°)</span>
            </div>
            <div class="byd-pills" style="margin-bottom:0">
              <button type="button" class="byd-pill" data-ang="-68">왼쪽 비껴 비추기</button>
              <button type="button" class="byd-pill" data-ang="0">정면 빛 (0°)</button>
              <button type="button" class="byd-pill" data-ang="68">오른쪽 비껴 비추기</button>
              <button type="button" class="byd-pill gold-btn" data-rot-orbit>▶ 천천히 촛불 돌려 보기</button>
            </div>
          </div>
          <p class="byd-cap">${imgSrc ? '이 카드의 부조 사진 위에 실시간 광원 음영 필터를 겹쳐 비추었어요.' : '이 안내서가 그린 로마네스크 팀파눔 부조 광원 모형 · 콩크 생트푸아 팀파눔 구성 바탕'}</p>
        </div>
      </section>`;

    const box = container.querySelector('[data-rot-box]'), media = container.querySelector('[data-rot-media]');
    const rk = container.querySelector('[data-rot-rk]'), gl = container.querySelector('[data-rot-gl]');
    const badge = container.querySelector('[data-rot-ang]'), range = container.querySelector('[data-rot-range]');
    const pt = container.querySelector('[data-pt]'), orbitBtn = container.querySelector('[data-rot-orbit]');

    if (imgSrc) media.innerHTML = `<img src="${esc(imgSrc)}" alt="부조 도판" style="filter:url(#${uid}) contrast(1.06)">`;

    function paint() {
      if (!imgSrc) media.innerHTML = tympanumReliefSVG(angle);
      const norm = (angle + 80) / 160, lx = (10 + norm * 80).toFixed(1);
      if (pt) {
        pt.setAttribute('x', String(Math.round(60 + norm * 520)));
        pt.setAttribute('z', String(Math.round(65 + (1 - Math.abs(angle) / 80) * 145)));
      }
      rk.style.background = `linear-gradient(${angle < 0 ? '90deg' : '270deg'}, rgba(255,232,175,0) 0%, rgba(12,8,4,${(Math.abs(angle) / 80 * 0.56).toFixed(2)}) 100%)`;
      gl.style.background = `radial-gradient(circle at ${lx}% 42%, rgba(255,222,138,0.34) 0%, rgba(255,180,72,0) 58%)`;
      badge.textContent = `🕯 촛불 입사각 ${angle > 0 ? '+' : ''}${Math.round(angle)}° ${Math.abs(angle) > 45 ? '· 깊은 부조 음영' : (Math.abs(angle) < 12 ? '· 정면 빛' : '')}`;
    }
    function stopOrbit() { if (orbitId) { cancelAnimationFrame(orbitId); orbitId = 0; orbitBtn.textContent = '▶ 천천히 촛불 돌려 보기'; } }
    range.oninput = () => { stopOrbit(); angle = +range.value; paint(); };
    container.querySelectorAll('[data-ang]').forEach(b => b.onclick = () => { stopOrbit(); angle = +b.dataset.ang; range.value = angle; paint(); });
    box.addEventListener('pointermove', ev => {
      if (ev.pointerType === 'mouse' && !ev.buttons) return;
      stopOrbit();
      const r = box.getBoundingClientRect();
      angle = -80 + Math.max(0, Math.min(1, (ev.clientX - r.left) / r.width)) * 160;
      range.value = Math.round(angle); paint();
    });
    orbitBtn.onclick = () => {
      if (orbitId) { stopOrbit(); return; }
      orbitBtn.textContent = '⏸ 멈추기';
      const t0 = performance.now();
      const loop = t => { angle = Math.sin((t - t0) / 1400) * 74; range.value = Math.round(angle); paint(); orbitId = requestAnimationFrame(loop); };
      orbitId = requestAnimationFrame(loop);
    };
    paint();
  }

  /* =========================================================================
   * 4. [2차 신규 ①] 테네브레 15촛불 단계별 소등 & 15단계 조도 변화 (lent-tenebrae)
   * ========================================================================= */
  function mountTenebrae(container) {
    // Candles 1..14 (yellow wax on slopes), Candle 15 (white apex Christ candle)
    const lit = new Array(15).fill(true);
    let hidden15 = false;
    let soundOn = true;

    // Coordinates on triangular hearse (viewBox 640x320)
    const coords = [];
    for (let i = 0; i < 7; i++) {
      // Left slope: idx 0..6 -> candles 1,3,5,7,9,11,13
      coords.push({ n: i * 2 + 1, x: 96 + i * 32, y: 224 - i * 22, white: false });
      // Right slope: candles 2,4,6,8,10,12,14
      coords.push({ n: i * 2 + 2, x: 544 - i * 32, y: 224 - i * 22, white: false });
    }
    coords.sort((a, b) => a.n - b.n);
    coords.push({ n: 15, x: 320, y: 66, white: true });

    container.innerHTML = `
      <section class="byd-wrap" aria-label="테네브레 15촛불 소등 및 조도 변화 체험">
        <div class="byd-head">
          <p class="byd-kicker"><span class="dot"></span>기준 너머 더 좋은 제안 · 성주간 테네브레 조도·성가 연출</p>
          <h3 class="byd-title">열다섯 초가 하나씩 꺼질 때, 마지막 한 줄기 빛은 어디로 갈까요?</h3>
          <p class="byd-sub">초를 직접 누르거나 ‘다음 시편 초 끄기’를 눌러 보세요. 15단계로 성당 조도가 낮아지고, 마지막 그리스도의 초에서 『미제레레』 화음이 울려요.</p>
        </div>
        <div class="byd-body">
          <div class="ten-stage" data-ten-stage>
            <div class="ten-hud">
              <span data-ten-count>켜진 초 15 / 15자루 · 성당 조도 100%</span>
              <button type="button" class="byd-pill" data-ten-snd aria-pressed="true" style="padding:4px 10px;font-size:11.5px">🔊 성가 잔향 켜짐</button>
            </div>
            <svg viewBox="0 0 640 290" width="100%" height="auto" data-ten-svg role="img" aria-label="열다섯 자루 초가 꽂힌 삼각형 테네브레 촛대"></svg>
            <div class="ten-meter"><i data-ten-bar style="width:100%"></i></div>
          </div>
          <div class="byd-pills" style="margin-top:12px;margin-bottom:0">
            <button type="button" class="byd-pill gold-btn" data-ten-next>🕯 시편 마치고 다음 초 끄기</button>
            <button type="button" class="byd-pill" data-ten-hide hidden>✦ 15번째 초 제대 뒤로 숨기기 (미제레레)</button>
            <button type="button" class="byd-pill" data-ten-reset>처음 15자루 모두 켜기</button>
          </div>
          <div class="mr-note" data-ten-note aria-live="polite"></div>
          <p class="byd-cap">이 안내서가 그린 테네브레 삼각 촛대(Hearse) 15단계 조도 모형 · 성주간 전례 규범 바탕</p>
        </div>
      </section>`;

    const stg = container.querySelector('[data-ten-stage]'), svg = container.querySelector('[data-ten-svg]');
    const elCnt = container.querySelector('[data-ten-count]'), elBar = container.querySelector('[data-ten-bar]');
    const btnNext = container.querySelector('[data-ten-next]'), btnHide = container.querySelector('[data-ten-hide]');
    const btnReset = container.querySelector('[data-ten-reset]'), btnSnd = container.querySelector('[data-ten-snd]');
    const elNote = container.querySelector('[data-ten-note]');

    function playMiserereCadence() {
      if (!soundOn) return;
      // Allegri Miserere solemn G-minor modal progression + high C shimmer
      const seq = [
        { t: 0,    f: [196.00, 233.08, 293.66, 392.00], d: 1.15 },
        { t: 950,  f: [261.63, 311.13, 392.00, 523.25, 1046.50], d: 1.35 }, // soaring C6!
        { t: 2100, f: [196.00, 246.94, 293.66, 392.00], d: 1.65 }
      ];
      seq.forEach(s => setTimeout(() => playOrganChord(s.f, s.d, 0.068), s.t));
    }

    function draw() {
      const litSlope = lit.slice(0, 14).filter(Boolean).length;
      const effLit = hidden15 ? 0 : (litSlope + (lit[14] ? 1 : 0));
      const lum = effLit / 15;
      stg.style.setProperty('--ten-lum', lum.toFixed(3));
      elBar.style.width = Math.round(lum * 100) + '%';
      elCnt.textContent = `켜진 초 ${effLit} / 15자루 · 성당 조도 ${Math.round(lum * 100)}%`;

      btnNext.hidden = litSlope === 0;
      btnHide.hidden = litSlope > 0;
      btnHide.textContent = hidden15 ? '✦ 꺼지지 않은 15번째 초 다시 모셔 오기' : '✦ 15번째 초 제대 뒤로 잠시 숨기기 (미제레레)';

      svg.innerHTML = `
        <defs>
          <radialGradient id="tnGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="#fff8d6"/>
            <stop offset="45%" stop-color="#ffbe4f" stop-opacity="0.68"/>
            <stop offset="100%" stop-color="#ff8c1a" stop-opacity="0"/>
          </radialGradient>
        </defs>
        <!-- Wooden Triangular Hearse Stand -->
        <line x1="320" y1="92" x2="320" y2="276" stroke="#5b3e24" stroke-width="10"/>
        <line x1="230" y1="276" x2="410" y2="276" stroke="#6c4b2c" stroke-width="9" stroke-linecap="round"/>
        <path d="M76 244 L320 82 L564 244 Z" fill="none" stroke="#7d5632" stroke-width="9" stroke-linejoin="round"/>
        ${coords.map(c => {
          const isOn = c.n === 15 ? (!hidden15 && lit[14]) : lit[c.n - 1];
          const cw = c.white ? 11 : 8.5, ch = c.white ? 36 : 26;
          return `<g class="ten-candle-hit" data-cn="${c.n}" transform="translate(${c.x},${c.y})" role="button" tabindex="0" aria-label="${c.n}번 ${c.white ? '그리스도의 흰 초' : '밀랍초'} ${isOn ? '켜짐' : '꺼짐'}">
            <rect x="-15" y="${-ch - 26}" width="30" height="${ch + 34}" fill="transparent"/>
            <rect x="${-cw / 2}" y="${-ch}" width="${cw}" height="${ch}" rx="2" fill="${c.white ? (hidden15 ? 'rgba(245,242,235,0.2)' : '#f7f4ec') : '#dfc07c'}" stroke="${c.white ? '#bfb8a8' : '#9c7b3c'}" stroke-width="1"/>
            <line x1="0" y1="${-ch}" x2="0" y2="${-ch - 4}" stroke="#2b1e12" stroke-width="1.3"/>
            ${isOn ? `
              <circle cx="0" cy="${-ch - 11}" r="${c.white ? 24 : 18}" fill="url(#tnGlow)"/>
              <ellipse cx="0" cy="${-ch - 10}" rx="${c.white ? 4 : 3.2}" ry="${c.white ? 8.5 : 6.8}" fill="#fffdf0"/>`
            : `<path d="M0 ${-ch - 4} Q -4 ${-ch - 14} 2 ${-ch - 22}" fill="none" stroke="rgba(210,205,198,0.32)" stroke-width="1.3"/>`}
            <text x="0" y="14" fill="#a99c88" font-size="9.5" text-anchor="middle">${c.n}</text>
          </g>`;
        }).join('')}`;

      svg.querySelectorAll('.ten-candle-hit').forEach(g => {
        const toggle = () => {
          const n = +g.dataset.cn;
          if (n === 15) {
            if (litSlope > 0) {
              elNote.innerHTML = '꼭대기 <b>15번째 흰 초(그리스도의 초)</b>는 양옆 열네 자루가 모두 꺼진 뒤에도 끝내 끄지 않아요.';
              return;
            }
            hidden15 = !hidden15;
            if (hidden15) playMiserereCadence();
            else if (soundOn) playOrganChord([196.00, 293.66, 392.00, 493.88], 1.1, 0.075);
            draw();
            return;
          }
          lit[n - 1] = !lit[n - 1];
          if (soundOn && !lit[n - 1]) {
            const pitch = 440 * Math.pow(2, -(n / 24));
            playOrganChord([pitch, pitch * 1.5], 0.4, 0.045);
          }
          draw();
        };
        g.onclick = toggle;
        g.onkeydown = ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); toggle(); } };
      });

      if (hidden15) {
        elNote.innerHTML = '<b>완전한 어둠(Tenebrae)</b> 속에서 알레그리의 『미제레레』가 울려 퍼져요. 이제 다시 단추를 눌러 꺼지지 않은 15번째 초를 제대 위로 모셔 오세요.';
      } else if (litSlope === 0) {
        elNote.innerHTML = '제자들이 모두 흩어진 밤처럼 열네 자루 초가 다 꺼지고, 꼭대기 <b>15번째 흰 초</b>만 홀로 타올라요. 제대 뒤로 잠시 숨겨 볼까요?';
      } else {
        elNote.innerHTML = `시편과 독서가 이어지며 지금까지 <b>${14 - litSlope}자루</b>의 초가 꺼졌어요. 초가 꺼질수록 성당 안은 고요한 밤으로 잠겨 들어요.`;
      }
    }

    btnNext.onclick = () => {
      const idx = lit.slice(0, 14).findIndex(Boolean);
      if (idx >= 0) {
        lit[idx] = false;
        if (soundOn) {
          const pitch = 440 * Math.pow(2, -((idx + 1) / 24));
          playOrganChord([pitch, pitch * 1.5], 0.42, 0.05);
        }
        draw();
      }
    };
    btnHide.onclick = () => {
      hidden15 = !hidden15;
      if (hidden15) playMiserereCadence();
      else if (soundOn) playOrganChord([196.00, 293.66, 392.00, 493.88], 1.1, 0.075);
      draw();
    };
    btnReset.onclick = () => { for (let i = 0; i < 15; i++) lit[i] = true; hidden15 = false; draw(); };
    btnSnd.onclick = () => { soundOn = !soundOn; btnSnd.setAttribute('aria-pressed', String(soundOn)); btnSnd.textContent = soundOn ? '🔊 성가 잔향 켜짐' : '🔇 성가 잔향 꺼짐'; };
    draw();
  }

  /* =========================================================================
   * 5. [2차 신규 ②] 파피루스 P52 신용카드 1:1 실물 대조 & 앞뒷면 투과 코덱스 뒤집기 (arch-p52)
   * ========================================================================= */
  const P52_LINES = {
    recto: {
      title: '앞면 (Recto · 가로 결 → · 요한복음 18장 31~33절)',
      marginNote: '오른쪽·위쪽 여백 보존 · 빌라도와 유대인들의 재판 문답',
      lines: [
        { gr: 'ΟΙ ΙΟΥΔΑΙΟΙ ΗΜΙΝ', ko: '유대인들이 (그에게 말하기를) 우리에게는' },
        { gr: 'ΟΥΚ ΕΞΕΣΤΙΝ ΑΠΟΚΤΕΙΝΑΙ', ko: '사람을 죽일 권한이 없나이다…' },
        { gr: 'ΟΥΔΕΝΑ ΙΝΑ Ο ΛΟΓΟΣ', ko: '이는 예수께서 자기가 어떠한 죽음으로' },
        { gr: 'ΤΟΥ ΙΗΣΟΥ ΠΛΗΡΩΘΗ ΟΝ ΕΙ', ko: '죽을 것을 가리켜 하신 말씀이 이루어지게…' },
        { gr: 'ΠΕΝ ΣΗΜΑΙΝΩΝ ΠΟΙΩ ΘΑΝΑ', ko: '빌라도가 다시 관정 안으로 들어가' },
        { gr: 'ΤΩ ΗΜΕΛΛΕΝ ΑΠΟΘΝΗΣΚΕΙΝ', ko: '예수를 불러 물어 이르되' },
        { gr: 'ΕΙΣΗΛΘΕΝ ΟΥΝ ΠΑΛΙΝ ΕΙΣ', ko: '네가 유대인의 왕이냐 (요한 18:31-33)' }
      ]
    },
    verso: {
      title: '뒷면 (Verso · 세로 결 ↓ · 요한복음 18장 37~38절)',
      marginNote: '앞면 끝줄(18:33)에서 약 150글자(3절)만 지나 바로 뒷면 첫줄(18:37)로 이어짐 → 두루마리가 아닌 접은 책(코덱스)의 결정적 증거!',
      lines: [
        { gr: 'ΤΟΥΤΟ ΓΕΓΕΝΝΗΜΑΙ', ko: '내가 이를 위하여 태어났으며' },
        { gr: 'ΚΑΙ ΕΙΣ ΤΟΥΤΟ ΕΛΗΛΥΘΑ', ko: '이를 위하여 세상에 왔나니' },
        { gr: 'ΕΙΣ ΤΟΝ ΚΟΣΜΟΝ ΙΝΑ ΜΑΡΤΥ', ko: '곧 진리에 대하여 증언하려 함이로라' },
        { gr: 'ΡΗΣΩ ΤΗ ΑΛΗΘΕΙΑ ΠΑΣ Ο ΩΝ', ko: '진리에 속한 자마다 내 소리를 듣느니라' },
        { gr: 'ΕΚ ΤΗΣ ΑΛΗΘΕΙΑΣ ΑΚΟΥΕΙ', ko: '빌라도가 그에게 이르되' },
        { gr: 'ΜΟΥ ΤΗΣ ΦΩΝΗΣ ΛΕΓΕΙ ΑΥΤΩ', ko: '“진리가 무엇이냐?” (ΤΙ ΕΣΤΙΝ ΑΛΗΘΕΙΑ)' },
        { gr: 'Ο ΠΙΛΑΤΟΣ ΤΙ ΕΣΤΙΝ ΑΛΗΘΕΙΑ', ko: '이 말을 하고 다시 유대인들에게 나가… (18:37-38)' }
      ]
    }
  };

  function papyrusSVG(side, xrayPct, lineIdx) {
    const isVerso = side === 'verso';
    const D = P52_LINES[side], OPP = P52_LINES[isVerso ? 'recto' : 'verso'];
    // Exact aspect ratio: P52 is 60mm wide x 89mm high -> scaled to 240 x 356 viewBox (4px = 1mm)
    return `<svg viewBox="0 0 260 376" width="100%" height="100%" role="img" aria-label="요한복음 파피루스 P52 ${isVerso ? '뒷면' : '앞면'} 실물 비례 모형">
      <defs>
        <linearGradient id="papBg_${side}" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#c9a978"/><stop offset="55%" stop-color="#b5915d"/><stop offset="100%" stop-color="#987544"/>
        </linearGradient>
      </defs>
      <!-- Authentic irregular fragment silhouette within 60x89mm bounding box -->
      <path d="M24 14 L228 18 L242 94 L222 182 L236 278 L196 362 L58 354 L26 286 L16 164 Z" fill="url(#papBg_${side})" stroke="#6f5129" stroke-width="2"/>
      <!-- Papyrus fiber lines (horizontal on Recto, vertical on Verso!) -->
      <g stroke="rgba(75,50,20,0.22)" stroke-width="0.9">
        ${isVerso
          ? Array.from({ length: 24 }, (_, i) => `<line x1="${28 + i * 8.5}" y1="18" x2="${28 + i * 8.5}" y2="356"/>`).join('')
          : Array.from({ length: 34 }, (_, i) => `<line x1="22" y1="${24 + i * 9.8}" x2="234" y2="${24 + i * 9.8}"/>`).join('')}
      </g>
      <!-- Top surviving codex margin indicator -->
      <rect x="30" y="20" width="192" height="32" fill="rgba(255,248,220,0.12)" stroke="rgba(90,55,15,0.35)" stroke-dasharray="3 2"/>
      <text x="126" y="40" fill="#4b3314" font-size="9.5" font-weight="700" text-anchor="middle">보존된 위쪽 책 여백 (약 2.5cm)</text>
      <!-- 7 surviving Greek lines -->
      ${D.lines.map((ln, idx) => {
        const y = 82 + idx * 36;
        const active = idx === lineIdx;
        return `<g data-pline="${idx}" style="cursor:pointer">
          ${active ? `<rect x="28" y="${y - 16}" width="198" height="24" rx="4" fill="rgba(184,50,42,0.22)" stroke="#8e231b" stroke-width="1"/>` : ''}
          <text x="36" y="${y}" fill="#241608" font-family="serif" font-weight="700" font-size="11.2" letter-spacing="0.6">${esc(ln.gr.slice(0, 18))}</text>
        </g>`;
      }).join('')}
      <!-- Backlight X-ray bleed-through of opposite side -->
      ${xrayPct > 0 ? `<g opacity="${(xrayPct / 100 * 0.58).toFixed(2)}" transform="translate(260,0) scale(-1,1)">
        ${OPP.lines.map((ln, idx) => `<text x="38" y="${82 + idx * 36}" fill="#5c1d18" font-family="serif" font-weight="700" font-size="11.2">${esc(ln.gr.slice(0, 18))}</text>`).join('')}
      </g>` : ''}
    </svg>`;
  }

  function mountP52(container) {
    let verso = false, showCard = true, xray = 0, scalePxPerMm = 3.2, lineIdx = 0;

    container.innerHTML = `
      <section class="byd-wrap" aria-label="요한복음 파피루스 P52 신용카드 1:1 실물 대조 및 코덱스 체험">
        <div class="byd-head">
          <p class="byd-kicker"><span class="dot"></span>기준 너머 더 좋은 제안 · 1:1 고고학 스케일 & 코덱스 증명</p>
          <h3 class="byd-title">신용카드만 한 파피루스 앞뒷면이 어떻게 ‘책(코덱스)’의 증거가 되었을까요?</h3>
          <p class="byd-sub">표준 신용카드(85.6×53.98mm) 실루엣과 크기를 대조해 보고, 유리판을 뒤집거나 투과광을 비춰 앞면(18:31-33)과 뒷면(18:37-38)의 맞물림을 확인해 보세요.</p>
        </div>
        <div class="byd-body">
          <div class="byd-pills" role="group">
            <button type="button" class="byd-pill gold-btn" data-p52-flip>↻ 유리판 뒤집기 · 앞면(Recto) ↔ 뒷면(Verso)</button>
            <button type="button" class="byd-pill" data-p52-cc aria-pressed="true">💳 신용카드(53.98×85.6mm) 겹쳐 보기</button>
          </div>
          <div class="p52-bench">
            <div class="p52-scene">
              <div class="p52-flip" data-p52-box>
                <div class="p52-side front" data-p52-front></div>
                <div class="p52-side back" data-p52-back></div>
              </div>
              <div class="p52-cc-overlay" data-p52-card>
                <span>💳 국제 표준 신용카드<br>(세로로 세운 크기)</span>
                <span style="text-align:right">53.98 × 85.60 mm<br>P52 = 60 × 89 mm</span>
              </div>
            </div>
            <div class="p52-greek-box" data-p52-read aria-live="polite"></div>
          </div>
          <div class="rot-ctrl">
            <div class="mr-slider-row">
              <span>투과광 끄기</span>
              <input type="range" class="mr-range" min="0" max="100" value="0" data-p52-xray aria-label="뒷면 글씨 투과광 밝기">
              <span>양면 겹쳐 비추기</span>
            </div>
            <div class="mr-slider-row">
              <span>작게 보기</span>
              <input type="range" class="mr-range" min="22" max="42" value="32" data-p52-scale aria-label="내 화면 1:1 실물 눈금 배율 보정">
              <span>내 화면 1:1 보정</span>
            </div>
          </div>
          <p class="byd-cap">이 안내서가 그린 P52(60×89mm) 및 ISO 표준 카드(53.98×85.6mm) 실측 비례 모형 · 맨체스터 존 라이랜즈 도서관 원문 바탕 · <a href="https://bible.bskorea.or.kr/bible/NKRV/JHN.18" target="_blank" rel="noopener">개역개정 요한복음 18장 보기</a></p>
        </div>
      </section>`;

    const box = container.querySelector('[data-p52-box]'), fEl = container.querySelector('[data-p52-front]'), bEl = container.querySelector('[data-p52-back]');
    const ccEl = container.querySelector('[data-p52-card]'), readEl = container.querySelector('[data-p52-read]');
    const flipBtn = container.querySelector('[data-p52-flip]'), ccBtn = container.querySelector('[data-p52-cc]');
    const xrayIn = container.querySelector('[data-p52-xray]'), scaleIn = container.querySelector('[data-p52-scale]');

    function draw() {
      // Clamp width so 390px mobile never overflows!
      const maxW = Math.min(280, (container.clientWidth || 340) - 48);
      const pW = Math.min(maxW, Math.round(60 * scalePxPerMm));
      const pH = Math.round(pW * (89 / 60));
      const ccW = Math.round(pW * (53.98 / 60));
      const ccH = Math.round(pH * (85.60 / 89));

      box.style.width = pW + 'px';
      box.style.height = pH + 'px';
      box.classList.toggle('verso', verso);

      ccEl.hidden = !showCard;
      ccEl.style.width = ccW + 'px';
      ccEl.style.height = ccH + 'px';

      fEl.innerHTML = papyrusSVG('recto', xray, verso ? -1 : lineIdx);
      bEl.innerHTML = papyrusSVG('verso', xray, verso ? lineIdx : -1);

      container.querySelectorAll('[data-pline]').forEach(g => {
        g.onclick = () => { lineIdx = +g.dataset.pline; draw(); };
      });

      const cur = P52_LINES[verso ? 'verso' : 'recto'];
      const ln = cur.lines[lineIdx] || cur.lines[0];
      readEl.innerHTML = `
        <b style="color:#ffd985">${esc(cur.title)}</b>
        <div style="margin:4px 0;font-size:12px;color:#cfc2ac">${esc(cur.marginNote)}</div>
        <div style="margin-top:6px;padding-top:6px;border-top:1px solid rgba(255,255,255,0.12)">
          <span style="color:#ff9e8a;font-weight:700">[${lineIdx + 1}행 클릭 선택]</span>
          <b style="font-family:serif;letter-spacing:0.5px;margin-left:4px">${esc(ln.gr)}</b>
          <div style="color:#f3ead8;margin-top:2px">풀이: ${esc(ln.ko)}</div>
        </div>`;
    }

    flipBtn.onclick = () => { verso = !verso; draw(); };
    ccBtn.onclick = () => { showCard = !showCard; ccBtn.setAttribute('aria-pressed', String(showCard)); draw(); };
    xrayIn.oninput = () => { xray = +xrayIn.value; draw(); };
    scaleIn.oninput = () => { scalePxPerMm = +scaleIn.value / 10; draw(); };
    draw();
  }

  /* =========================================================================
   * 6. [2차 신규 ③] 귀도의 손 계이름 & 탤리스 40성부 8합창단 원형 공간음향 (mus-guido / mus2-tallis)
   * ========================================================================= */
  const GUIDO_JOINTS = [
    { syl: 'Ut (도)', note: 'C4', f: 261.63, x: 112, y: 228, lat: 'UT queant laxis', ko: '종들이 느슨해진 성대로' },
    { syl: 'Re (레)', note: 'D4', f: 293.66, x: 146, y: 152, lat: 'REsonare fibris', ko: '울려 노래할 수 있도록' },
    { syl: 'Mi (미)', note: 'E4', f: 329.63, x: 152, y: 92,  lat: 'MIra gestorum',  ko: '당신이 행하신 놀라운 일들을' },
    { syl: 'Fa (파)', note: 'F4', f: 349.23, x: 202, y: 74,  lat: 'FAmuli tuorum',  ko: '(미-파 반음 자리 · 붉은 F줄!)' },
    { syl: 'Sol (솔)',note: 'G4', f: 392.00, x: 252, y: 88,  lat: 'SOLve polluti',  ko: '더러워진 입술의 허물을' },
    { syl: 'La (라)', note: 'A4', f: 440.00, x: 296, y: 118, lat: 'LAbii reatum',   ko: '풀어 주소서, 성 요한이여' }
  ];

  // 8 Choirs of Tallis's Spem in alium around 360 circle (each 5-part Renaissance chord!)
  const TALLIS_CHOIRS = [
    { n: 1, name: '제1합창단 (서북 · 시작)', ang: -135, freqs: [196.00, 293.66, 392.00, 493.88, 587.33] }, // G maj
    { n: 2, name: '제2합창단 (북서)',        ang: -90,  freqs: [196.00, 261.63, 329.63, 392.00, 523.25] }, // C maj
    { n: 3, name: '제3합창단 (북동)',        ang: -45,  freqs: [220.00, 261.63, 329.63, 440.00, 659.25] }, // A min
    { n: 4, name: '제4합창단 (동북)',        ang: 0,    freqs: [146.83, 220.00, 293.66, 369.99, 587.33] }, // D maj
    { n: 5, name: '제5합창단 (동남)',        ang: 45,   freqs: [196.00, 246.94, 293.66, 392.00, 783.99] }, // G high
    { n: 6, name: '제6합창단 (남동)',        ang: 90,   freqs: [174.61, 261.63, 349.23, 440.00, 523.25] }, // F maj
    { n: 7, name: '제7합창단 (남서)',        ang: 135,  freqs: [130.81, 196.00, 261.63, 329.63, 659.25] }, // C full
    { n: 8, name: '제8합창단 (서남 · 종지)', ang: 180,  freqs: [196.00, 293.66, 392.00, 493.88, 783.99] }  // G tutti
  ];

  function mountPolyphony(container, opts) {
    let tab = (opts && opts.preset === 'tallis') ? 'tallis' : 'guido';
    let curGuido = 0;
    const activeChoirs = new Set([1, 2, 3, 4, 5, 6, 7, 8]);
    let facingDeg = 0; // listener head angle
    let waveTimers = [];

    function clearWave() { waveTimers.forEach(clearTimeout); waveTimers = []; }

    function renderOuter() {
      clearWave();
      container.innerHTML = `
        <section class="byd-wrap" aria-label="귀도의 손 계이름 및 40성부 원형 공간음향">
          <div class="byd-head">
            <p class="byd-kicker"><span class="dot"></span>기준 너머 더 좋은 제안 · 중세 계이름 & 40성부 입체 공간음향</p>
            <h3 class="byd-title">${tab === 'guido' ? '왼손 마디를 짚어 부르는 천 년 전 ‘도레미파솔라’' : '나를 둥글게 에워싼 여덟 합창단 · 마흔 목소리의 파도'}</h3>
            <p class="byd-sub">${tab === 'guido' ? '손바닥 마디나 성 요한 찬미가 구절을 눌러 6음계(Ut~La)와 4선 악보(붉은 F줄·노란 C줄)를 울려 보세요.' : '합창단(1~8)을 눌러 켜고 끄거나, ‘파도 카논 & 40성부 총주’를 눌러 왼쪽 귀에서 오른쪽 귀로 휘감아 도는 입체 음향을 들어 보세요.'}</p>
          </div>
          <div class="byd-body">
            <div class="byd-pills" role="tablist">
              <button type="button" class="byd-pill" data-gp-tab="guido" aria-pressed="${tab === 'guido'}">✋ 1025년 아레초의 귀도 ‘귀도의 손’</button>
              <button type="button" class="byd-pill" data-gp-tab="tallis" aria-pressed="${tab === 'tallis'}">🏛 1570년 탤리스 40성부 8합창단 공간음향</button>
            </div>
            <div data-gp-inner></div>
          </div>
        </section>`;

      container.querySelectorAll('[data-gp-tab]').forEach(b => b.onclick = () => {
        tab = b.dataset.gpTab; renderOuter();
      });
      const inner = container.querySelector('[data-gp-inner]');
      if (tab === 'guido') renderGuido(inner);
      else renderTallis(inner);
    }

    function renderGuido(box) {
      box.innerHTML = `
        <div class="gp-grid">
          <div class="gp-stage">
            <svg viewBox="0 0 380 320" width="100%" height="auto" data-guido-svg role="img" aria-label="귀도의 왼손 계이름 마디와 4선 악보"></svg>
          </div>
          <div>
            <ul class="gp-hymn-list" data-guido-list></ul>
            <div class="byd-pills" style="margin-top:10px;margin-bottom:0">
              <button type="button" class="byd-pill gold-btn" data-guido-seq>▶ 성 요한 찬미가 첫 음 계단 연주</button>
            </div>
          </div>
        </div>
        <p class="byd-cap">이 안내서가 그린 귀도의 손(Guidonian Hand)과 4선 네우마 악보(노란 C줄 · 붉은 F줄) · 아레초의 귀도 『미크롤로구스』 바탕</p>`;

      const svg = box.querySelector('[data-guido-svg]'), list = box.querySelector('[data-guido-list]');

      function playStep(i) {
        curGuido = i;
        const J = GUIDO_JOINTS[i];
        playOrganChord([J.f, J.f * 1.5], 0.55, 0.075);
        paintGuido();
      }

      function paintGuido() {
        const J = GUIDO_JOINTS[curGuido];
        // 4-line staff y positions: C4=294(yellow), D4=286, E4=278, F4=270(red), G4=262, A4=254
        const staffY = 294 - curGuido * 8;
        svg.innerHTML = `
          <!-- Open Left Palm Silhouette -->
          <path d="M126 286 C92 268 78 228 96 192 L126 154 L136 74 C138 56 162 56 162 76 L162 140 L188 54 C192 36 216 38 214 58 L208 138 L242 62 C248 44 270 50 264 68 L246 146 L284 94 C294 80 314 90 304 106 L262 192 C252 246 218 286 168 290 Z"
            fill="#ead8b6" stroke="#8e6f42" stroke-width="2.5"/>
          <!-- Mi-Fa semitone red arc -->
          <path d="M152 92 Q177 68 202 74" fill="none" stroke="#c9382b" stroke-width="2.2" stroke-dasharray="4 2"/>
          <text x="177" y="64" fill="#ff8f82" font-size="9.5" text-anchor="middle">반음(Mi-Fa)</text>
          ${GUIDO_JOINTS.map((g, idx) => `
            <g data-gj="${idx}" style="cursor:pointer">
              <circle cx="${g.x}" cy="${g.y}" r="${idx === curGuido ? 17 : 13.5}" fill="${idx === curGuido ? '#c9382b' : '#2d2318'}" stroke="#f7dfa0" stroke-width="2"/>
              <text x="${g.x}" y="${g.y + 4}" fill="#fff8e8" font-size="10" font-weight="700" text-anchor="middle">${esc(g.syl.split(' ')[0])}</text>
            </g>`).join('')}
          <!-- Mini 4-line medieval staff with Yellow C-line & Red F-line -->
          <rect x="16" y="236" width="348" height="72" rx="6" fill="rgba(12,10,8,0.78)" stroke="#4c3f30"/>
          <line x1="28" y1="254" x2="350" y2="254" stroke="#8f8270" stroke-width="1.2"/>
          <line x1="28" y1="270" x2="350" y2="270" stroke="#d94436" stroke-width="2"/><text x="34" y="267" fill="#ff8f82" font-size="9">붉은 F줄(파)</text>
          <line x1="28" y1="286" x2="350" y2="286" stroke="#8f8270" stroke-width="1.2"/>
          <line x1="28" y1="294" x2="350" y2="294" stroke="#e3b94b" stroke-width="2"/><text x="34" y="305" fill="#f5d478" font-size="9">노란 C줄(우트/도)</text>
          <rect x="216" y="${staffY - 5}" width="12" height="10" rx="1.5" fill="#fff6cf" stroke="#c9382b" stroke-width="1.4"/>
          <text x="238" y="${staffY + 4}" fill="#ffe094" font-size="11" font-weight="700">${esc(J.syl)} · ${J.note}</text>`;

        svg.querySelectorAll('[data-gj]').forEach(el => { el.onclick = () => playStep(+el.dataset.gj); });
        list.innerHTML = GUIDO_JOINTS.map((g, idx) => `
          <li><button type="button" class="${idx === curGuido ? 'on' : ''}" data-gl="${idx}">
            <span><b>${esc(g.syl)}</b> · ${esc(g.lat)}</span>
            <small style="color:var(--byd-ink2)">${g.note}</small>
          </button></li>`).join('');
        list.querySelectorAll('[data-gl]').forEach(b => { b.onclick = () => playStep(+b.dataset.gl); });
      }

      box.querySelector('[data-guido-seq]').onclick = () => {
        clearWave();
        GUIDO_JOINTS.forEach((_, idx) => {
          waveTimers.push(setTimeout(() => playStep(idx), idx * 520));
        });
      };
      paintGuido();
    }

    function renderTallis(box) {
      let singingChoir = 0; // 0 = none, 1..8 = wave highlight, 9 = all tutti
      box.innerHTML = `
        <div class="gp-grid">
          <div class="gp-stage">
            <svg viewBox="0 0 360 320" width="100%" height="auto" data-tallis-svg role="img" aria-label="8개 합창단 40성부 원형 공간 배치도"></svg>
          </div>
          <div>
            <p style="margin:0 0 8px;font-size:13.5px"><b>켜진 합창단 (<span data-ch-cnt>40</span> / 40성부)</b> · 합창단 원을 눌러 켜고 꺼 보세요.</p>
            <div class="byd-pills">
              <button type="button" class="byd-pill gold-btn" data-tl-wave>▶ 1→8합창단 시계방향 파도 & 40성부 총주</button>
              <button type="button" class="byd-pill" data-tl-tutti>✦ 지금 켜진 합창단 화음 울리기</button>
            </div>
            <div class="mr-slider-row" style="margin-top:8px">
              <span>좌회전</span>
              <input type="range" class="mr-range" min="-180" max="180" value="0" data-tl-face aria-label="중앙 청취자 바라보는 방향 회전">
              <span>우회전</span>
            </div>
            <div class="mr-note" data-tl-note aria-live="polite" style="font-size:13px"></div>
          </div>
        </div>
        <p class="byd-cap">이 안내서가 그린 40성부(8합창단×5성부) 원형 공간음향 모형 · Web Audio StereoPanner 좌우 위상 적용</p>`;

      const svg = box.querySelector('[data-tallis-svg]'), elCnt = box.querySelector('[data-ch-cnt]');
      const faceIn = box.querySelector('[data-tl-face]'), elNote = box.querySelector('[data-tl-note]');

      function panForChoir(ch) {
        const relRad = ((ch.ang - facingDeg) * Math.PI) / 180;
        return Math.max(-1, Math.min(1, Math.sin(relRad)));
      }

      function ringChoir(ch, dur = 0.9, gain = 0.055) {
        const pan = panForChoir(ch);
        playOrganChord(ch.freqs, dur, gain, pan);
      }

      function paintTallis() {
        elCnt.textContent = String(activeChoirs.size * 5);
        svg.innerHTML = `
          <circle cx="180" cy="160" r="118" fill="none" stroke="rgba(235,203,126,0.22)" stroke-width="1.5" stroke-dasharray="5 4"/>
          <circle cx="180" cy="160" r="68" fill="none" stroke="rgba(255,255,255,0.08)" stroke-width="1"/>
          <!-- Central Listener with directional arrow -->
          <g transform="translate(180,160) rotate(${facingDeg})">
            <circle cx="0" cy="0" r="18" fill="#233A7C" stroke="#f5d478" stroke-width="2"/>
            <polygon points="0,-26 -6,-16 6,-16" fill="#f5d478"/>
            <text x="0" y="4" fill="#fff" font-size="9.5" font-weight="700" text-anchor="middle">청취</text>
          </g>
          ${TALLIS_CHOIRS.map(c => {
            const rad = ((c.ang - 90) * Math.PI) / 180;
            const cx = 180 + Math.cos(rad) * 114, cy = 160 + Math.sin(rad) * 114;
            const on = activeChoirs.has(c.n);
            const isSinging = singingChoir === c.n || (singingChoir === 9 && on);
            return `<g data-tc="${c.n}" style="cursor:pointer">
              ${isSinging ? `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="31" fill="rgba(255,212,110,0.28)"/>` : ''}
              <circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="23" fill="${on ? (isSinging ? '#d99b38' : '#3a2c1e') : '#1f1c19'}" stroke="${on ? '#f5cf76' : '#554d44'}" stroke-width="${isSinging ? 2.8 : 1.6}"/>
              <text x="${cx.toFixed(1)}" y="${(cy - 2).toFixed(1)}" fill="${on ? '#fff6e0' : '#7d7366'}" font-size="10.5" font-weight="700" text-anchor="middle">${c.n}합창</text>
              <text x="${cx.toFixed(1)}" y="${(cy + 11).toFixed(1)}" fill="${on ? '#e5c883' : '#665e54'}" font-size="8.5" text-anchor="middle">5성부</text>
            </g>`;
          }).join('')}`;

        svg.querySelectorAll('[data-tc]').forEach(g => {
          g.onclick = () => {
            const n = +g.dataset.tc, ch = TALLIS_CHOIRS[n - 1];
            if (activeChoirs.has(n)) activeChoirs.delete(n); else activeChoirs.add(n);
            if (activeChoirs.has(n)) {
              singingChoir = n;
              ringChoir(ch, 0.75, 0.065);
              const p = panForChoir(ch);
              elNote.innerHTML = `<b>${esc(ch.name)}</b> (5성부) 켜짐 · 스테레오 위치: <b>${p < -0.2 ? '왼쪽 귀(' + p.toFixed(2) + ')' : (p > 0.2 ? '오른쪽 귀(+' + p.toFixed(2) + ')' : '정면 중앙')}</b>`;
            } else {
              singingChoir = 0;
              elNote.innerHTML = `${esc(ch.name)}을 잠시 쉬게 했어요. 현재 <b>${activeChoirs.size * 5}성부</b>가 열려 있어요.`;
            }
            paintTallis();
          };
        });
      }

      faceIn.oninput = () => {
        facingDeg = +faceIn.value;
        elNote.innerHTML = `청취자 고개 방향: <b>${facingDeg > 0 ? '+' : ''}${facingDeg}°</b> — 같은 합창단이라도 내가 바라보는 방향에 따라 좌우 귀의 스테레오 위상이 실시간으로 바뀌어요.`;
        paintTallis();
      };
      box.querySelector('[data-tl-tutti]').onclick = () => {
        clearWave();
        const list = TALLIS_CHOIRS.filter(c => activeChoirs.has(c.n));
        if (!list.length) return;
        singingChoir = 9; paintTallis();
        list.forEach(c => ringChoir(c, 1.35, 0.032));
        elNote.innerHTML = `현재 켜진 <b>${list.length}개 합창단(${list.length * 5}성부)</b>이 모든 방향에서 동시에 화음을 울렸어요!`;
        waveTimers.push(setTimeout(() => { singingChoir = 0; paintTallis(); }, 1350));
      };
      box.querySelector('[data-tl-wave]').onclick = () => {
        clearWave();
        TALLIS_CHOIRS.forEach(c => activeChoirs.add(c.n));
        TALLIS_CHOIRS.forEach((c, idx) => {
          waveTimers.push(setTimeout(() => {
            singingChoir = c.n; paintTallis();
            ringChoir(c, 0.72, 0.058);
            elNote.innerHTML = `시계방향 소리의 파도: <b>${esc(c.name)}</b> 진입 (${(idx + 1) * 5} / 40성부)…`;
          }, idx * 460));
        });
        // Dramatic silence at 3.8s, then 40-voice full tutti at 4.5s!
        waveTimers.push(setTimeout(() => {
          singingChoir = 0; paintTallis();
          elNote.innerHTML = `숨을 멈추는 짧은 정적(General Pause)…`;
        }, 3800));
        waveTimers.push(setTimeout(() => {
          singingChoir = 9; paintTallis();
          TALLIS_CHOIRS.forEach(c => ringChoir(c, 1.8, 0.03));
          elNote.innerHTML = `<b>40성부 전체 총주(Tutti)!</b> 여덟 합창단 마흔 목소리가 360도 원형으로 청취자를 감싸 안아요.`;
        }, 4450));
        waveTimers.push(setTimeout(() => { singingChoir = 0; paintTallis(); }, 6300));
      };

      elNote.innerHTML = '이어폰이나 좌우 스피커로 들으시면 1합창단(왼쪽)에서 8합창단(오른쪽·뒤)까지 소리가 둥글게 이동해요.';
      paintTallis();
    }

    renderOuter();
  }

  /* =========================================================================
   * 7. [2차 신규 ④] 루오 스테인드글라스 검은 납선 켜기/끄기 광학 실험 (art-rouault)
   * ========================================================================= */
  function mountRouault(container) {
    let leadPct = 85; // 0..100
    let lightPct = 100; // 45..135
    let showProof = false;

    container.innerHTML = `
      <section class="byd-wrap" aria-label="조르주 루오 스테인드글라스 검은 납선 광학 실험">
        <div class="byd-head">
          <p class="byd-kicker"><span class="dot"></span>기준 너머 더 좋은 제안 · 색유리 검은 납선(Plomb) 광학 실험</p>
          <h3 class="byd-title">검은 테두리를 지우면 색유리 보석빛은 어떻게 바뀔까요?</h3>
          <p class="byd-sub">손잡이를 왼쪽(0%)으로 밀어 검은 납선을 완전히 꺼 보세요. 유리 색값은 똑같은데도 빛이 서로 번져 흐릿해지고, 납선을 다시 켜면 색채가 타오르듯 살아나요.</p>
        </div>
        <div class="byd-body">
          <div class="ru-stage">
            <canvas class="ru-canvas" width="640" height="400" data-ru-cv aria-label="검은 납선 두께에 따른 색유리 채도·명도 대비 실험 캔버스"></canvas>
          </div>
          <div class="rot-ctrl">
            <div class="mr-slider-row">
              <span>납선 끄기 (0%)</span>
              <input type="range" class="mr-range" min="0" max="100" value="85" data-ru-lead aria-label="검은 납선 농도 및 두께">
              <span>굵은 납선 (100%)</span>
            </div>
            <div class="mr-slider-row">
              <span>황혼 역광</span>
              <input type="range" class="mr-range" min="45" max="135" value="100" data-ru-light aria-label="성당 바깥 햇빛 투과량">
              <span>한낮 역광</span>
            </div>
            <div class="byd-pills" style="margin-bottom:0">
              <button type="button" class="byd-pill" data-ru-set="0">납선 완전히 끄기 (0% · 빛 번짐)</button>
              <button type="button" class="byd-pill gold-btn" data-ru-set="90">루오의 굵은 검은 납선 (90%)</button>
              <button type="button" class="byd-pill" data-ru-proof aria-pressed="false">🔍 같은 색값 픽셀 증명 보기</button>
            </div>
          </div>
          <div class="ru-proof" data-ru-pbox hidden>
            <div class="ru-swatch-card">
              <span class="ru-chip" style="background:#1e4db7;border:5px solid #f4efe4;box-shadow:0 0 10px rgba(30,77,183,0.35)"></span>
              <div><b>밝은 경계 위 코발트블루</b><br><small>색값 <code>#1E4DB7</code> · 둘레로 빛이 흩어져 창백해 보여요</small></div>
            </div>
            <div class="ru-swatch-card">
              <span class="ru-chip" style="background:#1e4db7;border:6px solid #12100e"></span>
              <div><b>루오의 검은 납선 안 코발트블루</b><br><small>똑같은 <code>#1E4DB7</code> · 검은 납선이 빛을 가두어 깊고 선명해요!</small></div>
            </div>
          </div>
          <p class="byd-cap">이 안내서가 그린 스테인드글라스 납선(Plomb) 동시 대비 광학 모형 · 열네 살 색유리 공방 도제 조르주 루오의 조형 원리 바탕</p>
        </div>
      </section>`;

    const cv = container.querySelector('[data-ru-cv]'), ctx = cv.getContext('2d');
    const leadIn = container.querySelector('[data-ru-lead]'), lightIn = container.querySelector('[data-ru-light]');
    const proofBtn = container.querySelector('[data-ru-proof]'), proofBox = container.querySelector('[data-ru-pbox]');

    // Stained-glass polygons (sacred halo, bowed head figure, rose petals, gothic lancet arch)
    const PANES = [
      // Background cobalt & sapphire panes
      { pts: [[80,380],[80,140],[190,42],[320,24],[320,160],[200,240]], col: [28, 72, 178] },
      { pts: [[560,380],[560,140],[450,42],[320,24],[320,160],[440,240]], col: [34, 82, 192] },
      { pts: [[80,380],[200,240],[240,380]], col: [22, 118, 92] },
      { pts: [[560,380],[440,240],[400,380]], col: [26, 126, 98] },
      // Golden Halo
      { pts: [[242,148],[272,82],[320,64],[368,82],[398,148],[368,208],[272,208]], col: [232, 176, 48] },
      // Ruby & Crimson Robe / Shoulders
      { pts: [[198,380],[232,232],[320,214],[408,232],[442,380]], col: [192, 42, 48] },
      { pts: [[248,380],[276,262],[320,248],[364,262],[392,380]], col: [214, 58, 52] },
      // Warm Amber Face & Bowed Expressionist Contour
      { pts: [[286,136],[320,118],[354,136],[348,198],[320,214],[292,198]], col: [236, 194, 126] },
      // Upper Rose Gem Accents
      { pts: [[148,158],[194,108],[236,154],[192,204]], col: [186, 46, 82] },
      { pts: [[492,158],[446,108],[404,154],[448,204]], col: [186, 46, 82] }
    ];

    function draw() {
      const W = cv.width, H = cv.height;
      const kLight = lightPct / 100;
      const kLead = leadPct / 100;

      ctx.fillStyle = kLead < 0.3 ? '#2c2723' : '#0b0908';
      ctx.fillRect(0, 0, W, H);

      // When leadline is turned off, adjacent bright glass panes suffer optical halation/bleed!
      ctx.save();
      const blurPx = ((1 - kLead) * 11).toFixed(1);
      ctx.filter = blurPx > 0.3 ? `blur(${blurPx}px)` : 'none';

      PANES.forEach(p => {
        const r = Math.min(255, Math.round(p.col[0] * kLight + (1 - kLead) * 32));
        const g = Math.min(255, Math.round(p.col[1] * kLight + (1 - kLead) * 30));
        const b = Math.min(255, Math.round(p.col[2] * kLight + (1 - kLead) * 28));
        ctx.beginPath();
        p.pts.forEach(([x, y], idx) => idx ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
        ctx.closePath();

        const cx = p.pts.reduce((s, q) => s + q[0], 0) / p.pts.length;
        const cy = p.pts.reduce((s, q) => s + q[1], 0) / p.pts.length;
        const grad = ctx.createRadialGradient(cx, cy, 6, cx, cy, 115);
        grad.addColorStop(0, `rgb(${Math.min(255, r + 26)}, ${Math.min(255, g + 24)}, ${Math.min(255, b + 20)})`);
        grad.addColorStop(1, `rgb(${r}, ${g}, ${b})`);
        ctx.fillStyle = grad;
        ctx.fill();
      });
      ctx.restore();

      // Draw Rouault's black lead cames (Plomb)
      if (kLead > 0.01) {
        ctx.save();
        ctx.strokeStyle = `rgba(14, 11, 10, ${Math.min(1, kLead * 1.08).toFixed(3)})`;
        ctx.lineWidth = 1.5 + kLead * 11.5;
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        PANES.forEach(p => {
          ctx.beginPath();
          p.pts.forEach(([x, y], idx) => idx ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
          ctx.closePath();
          ctx.stroke();
        });
        // Expressive inner facial features in Rouault's brushwork when lead > 15%
        ctx.lineWidth = 1.2 + kLead * 6.5;
        ctx.beginPath();
        ctx.moveTo(298, 160); ctx.lineTo(313, 162);
        ctx.moveTo(327, 162); ctx.lineTo(342, 160);
        ctx.moveTo(320, 162); ctx.lineTo(318, 184);
        ctx.moveTo(308, 196); ctx.lineTo(332, 196);
        ctx.stroke();
        ctx.restore();
      }

      // Outer Gothic window frame
      ctx.strokeStyle = '#14110f';
      ctx.lineWidth = 18;
      ctx.strokeRect(0, 0, W, H);

      // HUD label
      ctx.fillStyle = 'rgba(14, 11, 9, 0.78)';
      ctx.fillRect(18, 16, 254, 28);
      ctx.fillStyle = '#f6dfa4';
      ctx.font = '600 12.5px "IBM Plex Sans KR", sans-serif';
      ctx.fillText(`검은 납선 ${leadPct}% · 역광 ${lightPct}%`, 28, 35);
    }

    leadIn.oninput = () => { leadPct = +leadIn.value; draw(); };
    lightIn.oninput = () => { lightPct = +lightIn.value; draw(); };
    container.querySelectorAll('[data-ru-set]').forEach(b => b.onclick = () => {
      leadPct = +b.dataset.ruSet; leadIn.value = leadPct; draw();
    });
    proofBtn.onclick = () => {
      showProof = !showProof;
      proofBtn.setAttribute('aria-pressed', String(showProof));
      proofBox.hidden = !showProof;
    };
    draw();
  }

  /* =========================================================================
   * 8. 고증 정밀화 매핑 & 깊은 카드(site/deep/*.html) 자동 마운트
   * ========================================================================= */
  // 시대·주제가 직접 일치하는 본래 카드 ID에만 엄격 한정! (ob-argenteus 등 대리 매핑 완전 제거)
  const CARD_MOD_BINDINGS = {
    'sci-meridian':     { mod: 'meridian',  preset: 'bologna' },
    'lit-pantheon':     { mod: 'meridian',  preset: 'pantheon' },
    'house-chapelle':   { mod: 'meridian',  preset: 'chapelle' },
    'house-sophia':     { mod: 'meridian',  preset: 'sophia' },
    'sf-sagrada':       { mod: 'meridian',  preset: 'sagrada' },
    'poly-braille':     { mod: 'braille',   preset: 'lux' },
    'kor2-parkduseong': { mod: 'braille',   preset: 'hangul' },
    'epi2-schwibbogen': { mod: 'rotate',    preset: 'schwibbogen' },
    'craft-pyramid':    { mod: 'rotate',    preset: 'pyramid' },
    'art2-conques':     { mod: 'rotate',    preset: 'conques' },
    'ch-wieliczka':     { mod: 'rotate',    preset: 'wieliczka' },
    'cat-notredame':    { mod: 'rotate',    preset: 'notredame' },
    'lent-tenebrae':    { mod: 'tenebrae',  preset: 'tenebrae' },
    'arch-p52':         { mod: 'p52',       preset: 'p52' },
    'mus-guido':        { mod: 'polyphony', preset: 'guido' },
    'mus2-tallis':      { mod: 'polyphony', preset: 'tallis' },
    'art-rouault':      { mod: 'rouault',   preset: 'rouault' }
  };

  function mount(el, modName, opts) {
    if (!el) return;
    if (modName === 'meridian') mountMeridian(el, opts);
    else if (modName === 'braille') mountBraille(el, opts);
    else if (modName === 'rotate') mountRotate(el, opts);
    else if (modName === 'tenebrae') mountTenebrae(el, opts);
    else if (modName === 'p52') mountP52(el, opts);
    else if (modName === 'polyphony') mountPolyphony(el, opts);
    else if (modName === 'rouault') mountRouault(el, opts);
  }

  async function autoEnhanceDeepPage() {
    if (typeof window.DATA !== 'object' || !window.DATA || !window.DATA.id) return;
    const cid = window.DATA.id;
    const anchor = document.getElementById('imagine') || document.getElementById('deep');
    if (!anchor) return;

    const bind = CARD_MOD_BINDINGS[cid];
    if (bind && !document.getElementById('bydAutoMount')) {
      const holder = document.createElement('div');
      holder.id = 'bydAutoMount';
      anchor.parentNode.insertBefore(holder, anchor);
      mount(holder, bind.mod, bind);
    }

    try {
      const res = await fetch('../data/hub-graph.json?v=4');
      if (!res.ok) return;
      const G = await res.json();
      const byId = {}; G.nodes.forEach(n => { byId[n.id] = n; });
      const me = byId[cid];
      const neighbors = [];
      G.edges.forEach(e => {
        const h = e.hist || null;
        if (e.a === cid && byId[e.b]) {
          const isHist = !!h;
          const dir = isHist ? (h.from === cid ? '📜 역사 계승 →' : '📜 전래 뿌리 ←') : '◦ 주제 공명 · 함께 읽기';
          neighbors.push({ n: byId[e.b], isHist, dir, why: isHist ? h.why : '' });
        } else if (e.b === cid && byId[e.a]) {
          const isHist = !!h;
          const dir = isHist ? (h.from === cid ? '📜 역사 계승 →' : '📜 전래 뿌리 ←') : '◦ 주제 공명 · 함께 읽기';
          neighbors.push({ n: byId[e.a], isHist, dir, why: isHist ? h.why : '' });
        }
      });
      neighbors.sort((a, b) => Number(b.isHist) - Number(a.isHist));
      if ((!neighbors.length && !me) || document.getElementById('goNetAuto')) return;
      const deepSec = document.getElementById('deep') || anchor;
      const box = document.createElement('section');
      box.id = 'goNetAuto';
      box.className = 'go-net-box';
      box.setAttribute('aria-label', '지역 문화 맥락 및 함께 읽는 이웃 카드');
      const mapHref = `../#hub?view=map&focus=${encodeURIComponent(cid)}&zoom=${me && me.lat != null ? 'city' : 'global'}`;
      box.innerHTML = `
        <div class="go-net-hd">
          <h3>지역 문화 맥락 · 이야기 그물망${neighbors.length ? ` (${neighbors.length}장)` : ''}</h3>
          <a class="hub-jump" href="${esc(mapHref)}">양피지 아틀라스에서 위치·맥락 보기 →</a>
        </div>
        ${me ? `<div class="deep-geo-box">
          <div>
            <a class="geo-cul-badge" href="${esc(mapHref)}">
              <span>📍 ${esc(me.place_label || me.place || '보편 전통')}</span>
              ${me.culture_sphere ? `<span class="g-sep">·</span><span class="g-sph">${esc(me.culture_sphere)}</span>` : ''}
            </a>
          </div>
          ${me.geo_context ? `<p>${esc(me.geo_context)}</p>` : ''}
        </div>` : ''}
        ${neighbors.length ? `<div class="go-net-list">
          ${neighbors.slice(0, 8).map(({ n, isHist, dir, why }) => {
            const href = n.deep ? (n.deep.startsWith('deep/') ? n.deep.slice(5) : `../${n.deep}`) : (n.inSite ? `../#c-${n.id}` : `../#hub?view=map&focus=${n.id}&zoom=city`);
            const imgUrl = n.img ? `../${n.img}` : '';
            return `<a class="go-net-item" href="${esc(href)}">
              <span class="go-net-th">${imgUrl && !n.typ ? `<img src="${esc(imgUrl)}" alt="" loading="lazy">` : esc([...n.t][0] || '✦')}</span>
              <span class="go-net-tx"><span class="go-dir-tag">${esc(dir)}</span><b>${esc(n.t)}</b><span>📍 ${esc(n.place_label || n.node_place || n.place || '보편 전통')} · ${esc(n.yearLabel || n.chNo + '장')}</span>${isHist && why ? `<span style="display:block;font-size:11.5px;line-height:1.45;color:var(--ink);margin-top:2px">${esc(why)}</span>` : ''}</span>
            </a>`;
          }).join('')}
        </div>` : ''}`;
      deepSec.parentNode.insertBefore(box, deepSec.nextSibling);
    } catch (e) {}
  }

  window.BeyondMods = {
    mount, mountMeridian, mountBraille, mountRotate,
    mountTenebrae, mountP52, mountPolyphony, mountRouault,
    CARD_MOD_BINDINGS
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', autoEnhanceDeepPage);
  else autoEnhanceDeepPage();
})();
