/* -*- coding: utf-8 -*-
 * [기준 너머 더 좋은 제안] 핵심 인터랙션 모듈 3종 & 깊은 카드 양방향 연결망 브리지
 * 1) MeridianSunEngine : 접속 실제 날짜(new Date) 기준 성당 바닥 자오선 햇빛 위치·타원 계산
 * 2) BrailleTactileEngine : 루이 브라이 6점 점자 & 송암 박두성 훈맹정음 직접 타각·진동·오르간 화음 체험
 * 3) LightShadowRotateEngine : 석조·암염 부조 촛불 입사각 회전 & 슈비보겐 창안↔창밖 180° 시점 반전
 */
(function () {
  'use strict';
  if (window.BeyondMods) return;

  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));

  /* ---------- 공용 파이프오르간 Web Audio 합성기 (외부 음원 0KB) ---------- */
  let audioCtx = null;
  function playOrganChord(freqs, durSec = 0.65, gainLevel = 0.08) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!audioCtx) audioCtx = new AC();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const now = audioCtx.currentTime;
      const master = audioCtx.createGain();
      const filter = audioCtx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1450, now);
      master.gain.setValueAtTime(0.0001, now);
      master.gain.exponentialRampToValueAtTime(gainLevel, now + 0.06);
      master.gain.exponentialRampToValueAtTime(0.0001, now + durSec);
      filter.connect(master);
      master.connect(audioCtx.destination);
      freqs.forEach(f => {
        // 8' Principal + gentle 4' Octave harmonic
        [1, 2].forEach((mult, idx) => {
          const osc = audioCtx.createOscillator();
          const g = audioCtx.createGain();
          osc.type = idx === 0 ? 'triangle' : 'sine';
          osc.frequency.setValueAtTime(f * mult, now);
          g.gain.setValueAtTime(idx === 0 ? 0.75 : 0.25, now);
          osc.connect(g);
          g.connect(filter);
          osc.start(now);
          osc.stop(now + durSec + 0.04);
        });
      });
    } catch (e) {}
  }

  /* ---------- 달력·부활절·연중일수 천문 보조 함수 ---------- */
  const DAYS_IN_M = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  function isLeap(y) { return (y % 4 === 0 && y % 100 !== 0) || (y % 400 === 0); }
  function dateToDOY(y, m, d) {
    const dim = DAYS_IN_M.slice();
    if (isLeap(y)) dim[1] = 29;
    let doy = d;
    for (let i = 0; i < m - 1; i++) doy += dim[i];
    return doy;
  }
  function doyToMD(y, doy) {
    const dim = DAYS_IN_M.slice();
    if (isLeap(y)) dim[1] = 29;
    let rem = Math.max(1, Math.min(isLeap(y) ? 366 : 365, Math.round(doy)));
    let m = 0;
    while (m < 11 && rem > dim[m]) { rem -= dim[m]; m++; }
    return { m: m + 1, d: rem };
  }
  function easterMD(y) {
    const a = y % 19, b = Math.floor(y / 100), c = y % 100;
    const d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
    const g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
    const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7;
    const m = Math.floor((a + 11 * h + 22 * l) / 451);
    const mo = Math.floor((h + l - 7 * m + 114) / 31);
    const da = ((h + l - 7 * m + 114) % 31) + 1;
    return { m: mo, d: da };
  }

  /* =========================================================================
   * 1. 성당 자오선 실시간 햇빛 계산기 (MeridianSunEngine)
   * ========================================================================= */
  const MERIDIAN_SITES = {
    bologna: {
      name: '볼로냐 산 페트로니오 대성당 (1655 카시니 자오선)',
      lat: 44.4939, latStr: '북위 44°29′',
      height: 27.07, maxRod: 67.5, holeMm: 27,
      credit: '이 안내서가 그린 태양 자오선 계산 모형 · 카시니 1655년 제원(구멍 높이 27.07m · 황동선 66.8m)과 볼로냐 위도 44°29′ 기준',
      desc: '지붕 27.07m 구멍을 통과한 정오의 햇빛 원반이 계절마다 66.8m 대리석·황동 자오선 위를 오르내려요.'
    },
    pantheon: {
      name: '로마 판테온 돔 오큘러스 (서기 125년 무렵)',
      lat: 41.8986, latStr: '북위 41°54′',
      height: 43.30, maxRod: 96.0, holeMm: 8900,
      credit: '이 안내서가 그린 판테온 천창 햇빛 계산 모형 · 돔 높이 43.3m와 로마 위도 41°54′ 기준',
      desc: '지름 약 9m 하늘 창(오큘러스)으로 들어온 굵은 정오 빛기둥이 성당 바닥과 출입구 아치를 비춰요.'
    },
    chapelle: {
      name: '파리 생트샤펠 2층 예배당 색유리 (1248년)',
      lat: 48.8554, latStr: '북위 48°51′',
      height: 15.30, maxRod: 44.0, holeMm: 120,
      credit: '이 안내서가 그린 생트샤펠 태양 고도 계산 모형 · 색유리 창 높이 15.3m와 파리 위도 48°51′ 기준',
      desc: '돌벽 대신 세운 15.3m 색유리 창을 뚫고 들어온 정오의 보랏빛·붉은빛이 바닥에 닿는 거리예요.'
    },
    sophia: {
      name: '이스탄불 하기아 소피아 돔 40개 창 (537년)',
      lat: 41.0086, latStr: '북위 41°00′',
      height: 40.80, maxRod: 90.0, holeMm: 600,
      credit: '이 안내서가 그린 하기아 소피아 돔 창 햇빛 계산 모형 · 창 둘레 높이 40.8m와 위도 41°00′ 기준',
      desc: '거대한 돔 밑동에 촘촘히 뚫은 마흔 개 창으로 비껴드는 정오 빛줄기의 도달 위치예요.'
    },
    sagrada: {
      name: '바르셀로나 사그라다 파밀리아 본당 채광창',
      lat: 41.4036, latStr: '북위 41°24′',
      height: 45.00, maxRod: 99.0, holeMm: 450,
      credit: '이 안내서가 그린 사그라다 파밀리아 태양 고도 모형 · 본당 높이 45m와 바르셀로나 위도 41°24′ 기준',
      desc: '가우디가 계산한 숲 기둥 사이로 계절마다 다른 기울기의 햇살이 성당 바닥을 물들여요.'
    }
  };

  const ZODIAC_BANDS = [
    { at: 10.5, sym: '♋', ko: '하지(게자리)' },
    { at: 16.0, sym: '♌', ko: '사자자리' },
    { at: 26.6, sym: '♈♎', ko: '춘·추분' },
    { at: 42.5, sym: '♏', ko: '전갈자리' },
    { at: 66.8, sym: '♑', ko: '동지(염소자리)' }
  ];

  function mountMeridian(container, opts) {
    const now = new Date();
    const curYear = now.getFullYear();
    const totalDays = isLeap(curYear) ? 366 : 365;
    const todayDOY = dateToDOY(curYear, now.getMonth() + 1, now.getDate());
    const easter = easterMD(curYear);
    const easterDOY = dateToDOY(curYear, easter.m, easter.d);

    let siteKey = (opts && opts.preset && MERIDIAN_SITES[opts.preset]) ? opts.preset : 'bologna';
    let doy = todayDOY;
    let soundOn = false;
    let animId = 0;
    let lastMilestone = '';

    container.innerHTML = `
      <section class="byd-wrap" aria-label="성당 바닥 자오선 실시간 햇빛 시뮬레이터">
        <div class="byd-head">
          <p class="byd-kicker"><span class="dot"></span>기준 너머 더 좋은 제안 · 천문·빛 시뮬레이터</p>
          <h3 class="byd-title">오늘 정오의 햇빛은 성당 바닥 어디에 닿을까요?</h3>
          <p class="byd-sub" data-mr-desc></p>
        </div>
        <div class="byd-body">
          <div class="byd-pills" role="group" aria-label="성당 선택">
            ${Object.entries(MERIDIAN_SITES).map(([k, v]) =>
              `<button type="button" class="byd-pill" data-site="${k}" aria-pressed="${k === siteKey}">${esc(v.name.split(' (')[0])}</button>`
            ).join('')}
          </div>
          <div class="mr-stage">
            <svg class="mr-svg" viewBox="0 0 640 310" role="img" aria-label="성당 천장 구멍에서 바닥 자오선으로 내려오는 정오 햇빛 단면도와 바닥 타원 확대도"></svg>
            <div class="mr-metrics">
              <div class="mr-stat"><small>선택 날짜 (접속 연도 ${curYear}년)</small><b data-mr-date></b></div>
              <div class="mr-stat"><small>정오 태양 고도 · 적위</small><b data-mr-alt></b></div>
              <div class="mr-stat"><small>바닥 황동선 도달 거리 · 원반 크기</small><b data-mr-dist></b></div>
            </div>
          </div>
          <div class="mr-ctrl">
            <div class="mr-slider-row">
              <span>1월 1일</span>
              <input type="range" class="mr-range" min="1" max="${totalDays}" value="${todayDOY}" aria-label="1월 1일부터 12월 31일까지 날짜 움직이기">
              <span>12월 31일</span>
            </div>
            <div class="byd-pills" role="group" aria-label="주요 절기 바로가기">
              <button type="button" class="byd-pill gold-btn" data-doy="${todayDOY}">● 오늘 (${now.getMonth() + 1}월 ${now.getDate()}일)</button>
              <button type="button" class="byd-pill" data-doy="${dateToDOY(curYear, 3, 21)}">춘분 (3·21)</button>
              <button type="button" class="byd-pill" data-doy="${easterDOY}">${curYear}년 부활절 (${easter.m}·${easter.d})</button>
              <button type="button" class="byd-pill" data-doy="${dateToDOY(curYear, 6, 21)}">하지 (6·21)</button>
              <button type="button" class="byd-pill" data-doy="${dateToDOY(curYear, 9, 23)}">추분 (9·23)</button>
              <button type="button" class="byd-pill" data-doy="${dateToDOY(curYear, 12, 21)}">동지 (12·21)</button>
              <button type="button" class="byd-pill" data-mr-play>▶ 1년 궤적 재생</button>
              <button type="button" class="byd-pill" data-mr-snd aria-pressed="false">🔔 1471년 오르간 배음 켜기</button>
            </div>
          </div>
          <div class="mr-note" data-mr-note aria-live="polite"></div>
          <p class="byd-cap" data-mr-credit></p>
        </div>
      </section>`;

    const svg = container.querySelector('.mr-svg');
    const range = container.querySelector('.mr-range');
    const elDate = container.querySelector('[data-mr-date]');
    const elAlt = container.querySelector('[data-mr-alt]');
    const elDist = container.querySelector('[data-mr-dist]');
    const elNote = container.querySelector('[data-mr-note]');
    const elDesc = container.querySelector('[data-mr-desc]');
    const elCred = container.querySelector('[data-mr-credit]');
    const playBtn = container.querySelector('[data-mr-play]');
    const sndBtn = container.querySelector('[data-mr-snd]');

    function calc(dayNum) {
      const S = MERIDIAN_SITES[siteKey];
      // Cooper formula for solar declination (degrees)
      const rad = Math.PI / 180;
      const decl = 23.44 * Math.sin(((360 / 365) * (284 + dayNum)) * rad);
      const zenith = Math.max(4, Math.min(82, Math.abs(S.lat - decl)));
      const alt = 90 - zenith;
      const distM = S.height * Math.tan(zenith * rad);
      // Solar angular half-width 0.2665 deg + pinhole contribution
      const sunHalfRad = 0.2665 * rad;
      const holeM = S.holeMm / 1000;
      const minorM = holeM + 2 * S.height * Math.tan(sunHalfRad) / Math.cos(zenith * rad);
      const majorM = holeM / Math.cos(zenith * rad) + S.height * (Math.tan(zenith * rad + sunHalfRad) - Math.tan(Math.max(0.01, zenith * rad - sunHalfRad)));
      // Earth orbital speed (km/s) — perihelion around Jan 3 (DOY 3)
      const orbSpeed = 29.78 + 0.50 * Math.cos(((360 / 365) * (dayNum - 3)) * rad);
      return { S, decl, zenith, alt, distM, minorCm: minorM * 100, majorCm: majorM * 100, orbSpeed };
    }

    function render(triggerSound) {
      const md = doyToMD(curYear, doy);
      const C = calc(doy);
      const S = C.S;
      const minD = S.height * Math.tan((S.lat - 23.44) * Math.PI / 180);
      const maxD = S.height * Math.tan((S.lat + 23.44) * Math.PI / 180);
      const eqD = S.height * Math.tan(S.lat * Math.PI / 180);

      // Map floor distance [0 .. maxD*1.06] -> SVG x [92 .. 606]
      const x0 = 92, xMax = 602;
      const mapX = m => x0 + Math.min(1, Math.max(0, m / (maxD * 1.05))) * (xMax - x0);
      const hitX = mapX(C.distM);
      const holeX = x0, holeY = 28, floorY = 186;

      // Ellipse visual rx/ry on zoomed brass bar (bottom track y=258)
      const ratio = Math.min(5.2, Math.max(1.05, C.majorCm / Math.max(1, C.minorCm)));
      const ryVis = 10.5;
      const rxVis = Math.min(44, ryVis * ratio);

      const sumX = mapX(minD), eqX = mapX(eqD), winX = mapX(maxD), todX = mapX(calc(todayDOY).distM);

      svg.innerHTML = `
        <defs>
          <linearGradient id="mrBeam" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#fff4c2" stop-opacity="0.92"/>
            <stop offset="55%" stop-color="#f6cc68" stop-opacity="0.34"/>
            <stop offset="100%" stop-color="#f3b844" stop-opacity="0.08"/>
          </linearGradient>
          <radialGradient id="mrSunDisc" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="#fffef4"/>
            <stop offset="58%" stop-color="#ffd86b"/>
            <stop offset="100%" stop-color="#e39624" stop-opacity="0"/>
          </radialGradient>
        </defs>
        <!-- Cathedral cross-section background -->
        <rect x="0" y="0" width="640" height="206" fill="#17130f"/>
        <path d="M26 206 V48 Q58 14 92 22 L616 22 V206 Z" fill="#211b15" stroke="#3c3125" stroke-width="1.4"/>
        <!-- Nave arches -->
        ${[190, 310, 430, 550].map(ax => `<path d="M${ax - 48} 186 V88 Q${ax} 56 ${ax + 48} 88 V186" fill="none" stroke="#2f261d" stroke-width="1.3"/>`).join('')}
        <!-- Plumb line -->
        <line x1="${holeX}" y1="${holeY}" x2="${holeX}" y2="${floorY}" stroke="#6f6250" stroke-width="1" stroke-dasharray="3 3"/>
        <text x="${holeX - 6}" y="114" fill="#9d8e78" font-size="10.5" text-anchor="end">높이 ${S.height.toFixed(2)}m</text>
        <!-- Sunbeam cone -->
        <polygon points="${holeX - 3},${holeY} ${holeX + 3},${holeY} ${hitX + rxVis * 0.55},${floorY} ${hitX - rxVis * 0.55},${floorY}" fill="url(#mrBeam)"/>
        <circle cx="${holeX}" cy="${holeY}" r="5.5" fill="#fff6cf" stroke="#d9a441" stroke-width="1.5"/>
        <text x="${holeX + 10}" y="${holeY - 4}" fill="#f6dc96" font-size="10.5" font-weight="600">천장 채광공 (${S.latStr})</text>
        <!-- Brass meridian floor rod -->
        <line x1="${x0}" y1="${floorY}" x2="${xMax}" y2="${floorY}" stroke="#d4a64a" stroke-width="3.2"/>
        ${[
          { x: sumX, l: '하지' },
          { x: eqX,  l: '춘·추분' },
          { x: winX, l: '동지' }
        ].map(m => `<line x1="${m.x.toFixed(1)}" y1="${floorY - 5}" x2="${m.x.toFixed(1)}" y2="${floorY + 5}" stroke="#e7c675" stroke-width="1.4"/>
          <text x="${m.x.toFixed(1)}" y="${floorY + 16}" fill="#bfb098" font-size="10" text-anchor="middle">${m.l}</text>`).join('')}
        <circle cx="${todX.toFixed(1)}" cy="${floorY}" r="3.2" fill="#ff6f59"/>
        <ellipse cx="${hitX.toFixed(1)}" cy="${floorY}" rx="${Math.max(5, rxVis * 0.45).toFixed(1)}" ry="3.6" fill="#fff6c4"/>

        <!-- Bottom Zoomed Marble & Brass Meridian Strip -->
        <rect x="14" y="216" width="612" height="82" rx="8" fill="#262019" stroke="#473a2b"/>
        <text x="26" y="233" fill="#cfc1a9" font-size="10.5" font-weight="600">바닥 황동 자오선 평면 확대 (태양 타원 실제 종횡비 ${ratio.toFixed(2)} : 1)</text>
        <line x1="${x0}" y1="262" x2="${xMax}" y2="262" stroke="#dcb053" stroke-width="4"/>
        ${siteKey === 'bologna' ? ZODIAC_BANDS.map(z => {
          const zx = mapX(z.at);
          return `<g transform="translate(${zx.toFixed(1)},262)">
            <rect x="-11" y="-20" width="22" height="13" rx="2" fill="#382f24" stroke="#705c42" stroke-width="0.8"/>
            <text x="0" y="-10" fill="#e9cfa0" font-size="9.5" text-anchor="middle">${z.sym}</text>
          </g>`;
        }).join('') : ''}
        <ellipse cx="${hitX.toFixed(1)}" cy="262" rx="${rxVis.toFixed(1)}" ry="${ryVis.toFixed(1)}" fill="url(#mrSunDisc)"/>
        <ellipse cx="${hitX.toFixed(1)}" cy="262" rx="${(rxVis * 0.62).toFixed(1)}" ry="${(ryVis * 0.62).toFixed(1)}" fill="#fffbe3" opacity="0.92"/>
        <text x="${Math.min(590, Math.max(60, hitX)).toFixed(1)}" y="291" fill="#ffe094" font-size="11" font-weight="700" text-anchor="middle">${md.m}월 ${md.d}일 · ${C.distM.toFixed(2)}m 지점</text>
      `;

      const isToday = doy === todayDOY;
      elDate.textContent = `${md.m}월 ${md.d}일${isToday ? ' (오늘)' : ''}`;
      elAlt.textContent = `고도 ${C.alt.toFixed(1)}° · 적위 ${C.decl >= 0 ? '+' : ''}${C.decl.toFixed(1)}°`;
      elDist.textContent = `${C.distM.toFixed(2)} m · 타원 ${Math.round(C.majorCm)}×${Math.round(C.minorCm)}cm`;
      elDesc.textContent = S.desc;
      elCred.textContent = S.credit;

      let special = '';
      if (Math.abs(doy - todayDOY) === 0) special = `접속하신 오늘(${curYear}년 ${md.m}월 ${md.d}일) 정오, 햇빛은 수직점으로부터 <b>${C.distM.toFixed(2)}m</b> 떨어진 황동선 위에 내려앉아요. `;
      if (Math.abs(doy - easterDOY) <= 1) special += `이날은 춘분 뒤 보름달 다음 주일로 정한 <b>${curYear}년 부활절</b>이에요! 카시니가 이 선을 깔아 바로잡으려 한 바로 그 날이에요.`;
      else if (Math.abs(C.decl) < 0.9) special += `낮과 밤의 길이가 같아지는 <b>춘·추분</b> 무렵이에요. 니케아 공의회 부활절 계산의 기준점이에요.`;
      else if (C.decl > 22.8) special += `해가 가장 높이 뜨는 <b>하지</b> 무렵이라 햇빛이 입구 쪽 가장 가까운 자리(${C.distM.toFixed(1)}m)에 작고 또렷한 동그라미로 맺혀요.`;
      else if (C.decl < -22.8) special += `해가 가장 낮게 비스듬히 드는 <b>동지</b> 무렵이라 성당 끝(${C.distM.toFixed(1)}m)까지 길쭉한 황금 타원으로 늘어나요(지구 공전 속도 약 ${C.orbSpeed.toFixed(2)}km/s).`;
      else special += `현재 지구 공전 속도는 초속 약 <b>${C.orbSpeed.toFixed(2)}km</b>예요. 겨울로 갈수록 타원이 길어지고 하루 이동 폭도 빨라져요.`;
      elNote.innerHTML = special;

      if (triggerSound && soundOn) {
        const ms = Math.abs(C.decl) < 1.0 ? 'eq' : (C.decl > 22.8 ? 'sum' : (C.decl < -22.8 ? 'win' : (Math.abs(doy - easterDOY) <= 1 ? 'eas' : '')));
        if (ms && ms !== lastMilestone) {
          lastMilestone = ms;
          const chords = { eq: [261.63, 392.00, 523.25], sum: [329.63, 493.88, 659.25], win: [220.00, 329.63, 440.00], eas: [293.66, 440.00, 587.33] };
          playOrganChord(chords[ms], 0.85, 0.08);
        }
      }
    }

    range.addEventListener('input', () => { stopAnim(); doy = +range.value; render(true); });
    container.querySelectorAll('[data-doy]').forEach(b => b.addEventListener('click', () => {
      stopAnim();
      doy = +b.dataset.doy;
      range.value = doy;
      lastMilestone = '';
      render(true);
      if (soundOn) playOrganChord([261.63, 329.63, 392.00], 0.65, 0.07);
    }));
    container.querySelectorAll('[data-site]').forEach(b => b.addEventListener('click', () => {
      siteKey = b.dataset.site;
      container.querySelectorAll('[data-site]').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
      render(false);
    }));
    sndBtn.addEventListener('click', () => {
      soundOn = !soundOn;
      sndBtn.setAttribute('aria-pressed', String(soundOn));
      sndBtn.textContent = soundOn ? '🔊 1471년 오르간 배음 켜짐' : '🔔 1471년 오르간 배음 켜기';
      if (soundOn) playOrganChord([261.63, 392.00, 523.25], 0.75, 0.08);
    });

    function stopAnim() {
      if (animId) { cancelAnimationFrame(animId); animId = 0; playBtn.textContent = '▶ 1년 궤적 재생'; }
    }
    playBtn.addEventListener('click', () => {
      if (animId) { stopAnim(); return; }
      playBtn.textContent = '⏸ 멈추기';
      let acc = doy;
      const step = () => {
        acc += 0.85;
        if (acc > totalDays) acc = 1;
        doy = Math.round(acc);
        range.value = doy;
        render(true);
        animId = requestAnimationFrame(step);
      };
      animId = requestAnimationFrame(step);
    });

    render(false);
  }

  /* =========================================================================
   * 2. 배리어프리 6점 점자 타각기 & 훈맹정음 (BrailleTactileEngine)
   * ========================================================================= */
  // bitmask: dot1=1, dot2=2, dot3=4, dot4=8, dot5=16, dot6=32
  const maskOf = dots => dots.reduce((m, d) => m | (1 << (d - 1)), 0);
  const LATIN_BRAILLE = {
    [maskOf([1])]: 'A', [maskOf([1,2])]: 'B', [maskOf([1,4])]: 'C', [maskOf([1,4,5])]: 'D',
    [maskOf([1,5])]: 'E', [maskOf([1,2,4])]: 'F', [maskOf([1,2,4,5])]: 'G', [maskOf([1,2,5])]: 'H',
    [maskOf([2,4])]: 'I', [maskOf([2,4,5])]: 'J', [maskOf([1,3])]: 'K', [maskOf([1,2,3])]: 'L',
    [maskOf([1,3,4])]: 'M', [maskOf([1,3,4,5])]: 'N', [maskOf([1,3,5])]: 'O', [maskOf([1,2,3,4])]: 'P',
    [maskOf([1,2,3,4,5])]: 'Q', [maskOf([1,2,3,5])]: 'R', [maskOf([2,3,4])]: 'S', [maskOf([2,3,4,5])]: 'T',
    [maskOf([1,3,6])]: 'U', [maskOf([1,2,3,6])]: 'V', [maskOf([2,4,5,6])]: 'W', [maskOf([1,3,4,6])]: 'X',
    [maskOf([1,3,4,5,6])]: 'Y', [maskOf([1,3,5,6])]: 'Z'
  };
  const HANGUL_BRAILLE = {
    [maskOf([4])]: '초성 ㅂ', [maskOf([6])]: '초성 ㅅ', [maskOf([5])]: '초성 ㄹ', [maskOf([4,6])]: '초성 ㅈ',
    [maskOf([1,2,6])]: '모음 ㅏ', [maskOf([1,3,5])]: '모음 ㅣ', [maskOf([1,3,6])]: '모음 ㅜ', [maskOf([1,2,3,6])]: '모음 ㅡ',
    [maskOf([2,3])]: '종성 ㅊ', [maskOf([2,3,5,6])]: '종성 ㅇ', [maskOf([1,2])]: '종성 ㅂ', [maskOf([2,5])]: '종성 ㄴ'
  };
  const DOT_FREQS = [261.63, 293.66, 329.63, 392.00, 440.00, 523.25]; // C4 D4 E4 G4 A4 C5

  const MISSIONS = {
    lux: {
      script: 'latin',
      title: '라틴어 ‘L - U - X (빛)’ 타각하기',
      steps: [
        { label: 'L (1·2·3점)', dots: [1, 2, 3], ch: 'L' },
        { label: 'U (1·3·6점)', dots: [1, 3, 6], ch: 'U' },
        { label: 'X (1·3·4·6점)', dots: [1, 3, 4, 6], ch: 'X' }
      ],
      doneMsg: '완성했어요! 어둠 속에서 손끝으로 찍어 낸 첫 말씀 “LUX(빛)”예요.'
    },
    hangul: {
      script: 'hangul',
      title: '송암 박두성 『훈맹정음』 한글 점자 ‘빛’ 3칸 타각하기',
      steps: [
        { label: '초성 ㅂ (4점)', dots: [4], ch: 'ㅂ' },
        { label: '모음 ㅣ (1·3·5점)', dots: [1, 3, 5], ch: 'ㅣ' },
        { label: '종성 ㅊ (2·3점)', dots: [2, 3], ch: 'ㅊ' }
      ],
      doneMsg: '완성했어요! 1926년 송암 박두성이 초성·중성·종성을 나누어 만든 한글 점자 “빛” 세 칸이에요.'
    },
    sarang: {
      script: 'hangul',
      title: '『훈맹정음』 한글 점자 ‘사·랑’ 5칸 타각하기',
      steps: [
        { label: '초성 ㅅ (6점)', dots: [6], ch: 'ㅅ' },
        { label: '모음 ㅏ (1·2·6점)', dots: [1, 2, 6], ch: 'ㅏ' },
        { label: '초성 ㄹ (5점)', dots: [5], ch: 'ㄹ' },
        { label: '모음 ㅏ (1·2·6점)', dots: [1, 2, 6], ch: 'ㅏ' },
        { label: '종성 ㅇ (2·3·5·6점)', dots: [2, 3, 5, 6], ch: 'ㅇ' }
      ],
      doneMsg: '완성했어요! 손끝으로 전하는 한글 점자 “사랑” 다섯 칸을 모두 찍었어요.'
    }
  };

  function mountBraille(container, opts) {
    let missionKey = (opts && opts.preset && MISSIONS[opts.preset]) ? opts.preset : 'lux';
    let stepIdx = 0;
    let active = new Set();
    let soundOn = true;
    const tape = [];
    // Visual layout order in 2-col grid: [1, 4, 2, 5, 3, 6]
    const GRID_ORDER = [
      { d: 1, k: 'F' }, { d: 4, k: 'J' },
      { d: 2, k: 'D' }, { d: 5, k: 'K' },
      { d: 3, k: 'S' }, { d: 6, k: 'L' }
    ];

    container.innerHTML = `
      <section class="byd-wrap" aria-label="6점 점자 직접 타각 및 훈맹정음 체험기">
        <div class="byd-head">
          <p class="byd-kicker"><span class="dot"></span>기준 너머 더 좋은 제안 · 배리어프리 공감각 타각기</p>
          <h3 class="byd-title">손끝으로 찍어 보는 여섯 점 — 브라이 점자와 『훈맹정음』</h3>
          <p class="byd-sub">점(1~6번)을 눌러 볼록하게 세운 뒤 ‘양피지에 찍기’를 눌러 보세요. 키보드 숫자(1~6)나 점자 타자기 자판(F·D·S / J·K·L)으로도 칠 수 있어요.</p>
        </div>
        <div class="byd-body">
          <div class="byd-pills" role="group" aria-label="점자 미션 고르기">
            <button type="button" class="byd-pill" data-ms="lux" aria-pressed="${missionKey === 'lux'}">1824 루이 브라이 ‘LUX(빛)’</button>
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
          <div class="br-tape" aria-label="내가 찍은 양피지 점자 띠" data-br-tape></div>
          <div class="br-scale">
            <b style="font-size:13px">손바닥 성경 1권 vs 점자 성경 전 25권 (송암 박두성 아연판 2,381장)</b>
            <p class="byd-cap" style="margin:3px 0 0">점자는 손끝으로 만져야 해서 글자 크기를 줄일 수 없어요. 일반 성경 한 권을 점자로 찍으면 무거운 책 스물다섯 권이 쌓여요.</p>
            <div class="br-books" aria-hidden="true">
              <span class="br-bk1" title="일반 성경 1권"></span>
              ${Array.from({ length: 25 }, (_, i) => `<span class="br-bk25" title="점자 성경 ${i + 1}권"></span>`).join('')}
            </div>
          </div>
        </div>
      </section>`;

    const dotBtns = container.querySelectorAll('.br-dot');
    const elSteps = container.querySelector('[data-br-steps]');
    const elRead = container.querySelector('[data-br-readout]');
    const elTape = container.querySelector('[data-br-tape]');
    const sndBtn = container.querySelector('[data-br-snd]');

    function vibrate(pat) { try { if (navigator.vibrate) navigator.vibrate(pat); } catch (e) {} }

    function currentChar() {
      const m = maskOf([...active]);
      const M = MISSIONS[missionKey];
      if (!m) return { ch: '빈 칸', desc: '아직 세운 점이 없어요.' };
      if (M.script === 'hangul') {
        const h = HANGUL_BRAILLE[m] || (LATIN_BRAILLE[m] ? `영문 ${LATIN_BRAILLE[m]}` : '조합 점형');
        return { ch: h, desc: `누른 점: ${[...active].sort().join('·')}번` };
      }
      const l = LATIN_BRAILLE[m] || (HANGUL_BRAILLE[m] || '기호/약자 점형');
      return { ch: l, desc: `누른 점: ${[...active].sort().join('·')}번` };
    }

    function render() {
      const M = MISSIONS[missionKey];
      dotBtns.forEach(b => {
        const d = +b.dataset.dot;
        b.setAttribute('aria-pressed', String(active.has(d)));
      });
      elSteps.innerHTML = M.steps.map((st, idx) =>
        `<span class="br-step-chip ${idx < stepIdx ? 'done' : (idx === stepIdx ? 'cur' : '')}">${idx < stepIdx ? '✓ ' : ''}${esc(st.label)}</span>`
      ).join('');

      const info = currentChar();
      const target = M.steps[stepIdx];
      const matchTarget = target && maskOf(target.dots) === maskOf([...active]);
      elRead.innerHTML = `<span class="big-char">${esc(info.ch)}</span><span>${esc(info.desc)}</span>` +
        (target
          ? `<div style="margin-top:6px;font-size:13px;color:var(--byd-ink2)">이번 차례 목표: <b>${esc(target.label)}</b>${matchTarget ? ' — <b style="color:#2e6b4f">정확해요! ‘양피지에 찍기’를 눌러 보세요.</b>' : ''}</div>`
          : `<div style="margin-top:6px;font-size:13.5px;color:#2e6b4f;font-weight:600">${esc(M.doneMsg)}</div>`);

      if (!tape.length) {
        elTape.innerHTML = `<span style="font-size:13px;opacity:.75">양피지 점자 띠가 비어 있어요. 첫 글자를 타각해 보세요.</span>`;
      } else {
        elTape.innerHTML = tape.map(it =>
          `<span style="display:inline-flex;align-items:center;gap:5px"><span class="br-cell-mini" aria-hidden="true">${[1,4,2,5,3,6].map(d => `<i class="${it.dots.includes(d) ? 'on' : ''}"></i>`).join('')}</span><b style="font-size:13.5px">${esc(it.label)}</b></span>`
        ).join('');
      }
    }

    function toggleDot(d) {
      if (active.has(d)) active.delete(d); else active.add(d);
      vibrate(22);
      if (soundOn && active.has(d)) playOrganChord([DOT_FREQS[d - 1]], 0.35, 0.06);
      render();
    }

    function stampCell() {
      if (!active.size) return;
      const dots = [...active].sort((a, b) => a - b);
      const M = MISSIONS[missionKey];
      const target = M.steps[stepIdx];
      const isMatch = target && maskOf(target.dots) === maskOf(dots);
      const info = currentChar();
      tape.push({ dots, label: isMatch ? target.ch : info.ch.replace(/^초성 |^모음 |^종성 /, '') });
      if (soundOn) playOrganChord(dots.map(d => DOT_FREQS[d - 1]), 0.65, 0.07);
      if (isMatch) {
        stepIdx++;
        vibrate(stepIdx >= M.steps.length ? [30, 45, 40] : 30);
      } else {
        vibrate(20);
      }
      active.clear();
      render();
    }

    dotBtns.forEach(b => b.addEventListener('click', () => toggleDot(+b.dataset.dot)));
    container.querySelector('[data-br-stamp]').addEventListener('click', stampCell);
    container.querySelector('[data-br-hint]').addEventListener('click', () => {
      const target = MISSIONS[missionKey].steps[stepIdx] || MISSIONS[missionKey].steps[0];
      stepIdx = Math.min(stepIdx, MISSIONS[missionKey].steps.length - 1);
      active = new Set(target.dots);
      if (soundOn) playOrganChord(target.dots.map(d => DOT_FREQS[d - 1]), 0.45, 0.06);
      render();
    });
    container.querySelector('[data-br-clear]').addEventListener('click', () => {
      active.clear(); tape.length = 0; stepIdx = 0; render();
    });
    container.querySelectorAll('[data-ms]').forEach(b => b.addEventListener('click', () => {
      missionKey = b.dataset.ms;
      stepIdx = 0; active.clear(); tape.length = 0;
      container.querySelectorAll('[data-ms]').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
      render();
    }));
    sndBtn.addEventListener('click', () => {
      soundOn = !soundOn;
      sndBtn.setAttribute('aria-pressed', String(soundOn));
      sndBtn.textContent = soundOn ? '🔊 오르간 화음 켜짐' : '🔇 오르간 화음 꺼짐';
    });

    // Perkins Brailler & numeric keyboard support when focus is inside widget
    container.addEventListener('keydown', ev => {
      const keyMap = { '1': 1, '2': 2, '3': 3, '4': 4, '5': 5, '6': 6, f: 1, d: 2, s: 3, j: 4, k: 5, l: 6 };
      const k = ev.key.toLowerCase();
      if (keyMap[k]) { ev.preventDefault(); toggleDot(keyMap[k]); }
      else if (ev.key === ' ') { ev.preventDefault(); stampCell(); }
    });

    render();
  }

  /* =========================================================================
   * 3. 빛·그림자 회전 & 창안↔창밖 180° 시점 반전 (LightShadowRotateEngine)
   * ========================================================================= */
  function schwibbogenSVG(side, shadowShift) {
    const isOut = side === 'out';
    const shX = shadowShift * 0.42;
    const candles = Array.from({ length: 11 }, (_, i) => {
      const t = (i / 10) * Math.PI;
      const x = 320 - Math.cos(t) * 196;
      const y = 262 - Math.sin(t) * 146;
      return { x, y };
    });
    return `<svg viewBox="0 0 640 400" width="100%" height="100%" role="img" aria-label="${isOut ? '눈 내리는 밤 골목길 바깥에서 바라본 창가 슈비보겐 등불' : '따뜻한 방 안 창가에서 벽에 그림자를 드리운 슈비보겐 촛대'}">
      <defs>
        <radialGradient id="sbRoom_${side}" cx="50%" cy="62%" r="65%">
          <stop offset="0%" stop-color="${isOut ? '#3c2a14' : '#5e3b18'}"/>
          <stop offset="65%" stop-color="${isOut ? '#141c30' : '#2a1a0d'}"/>
          <stop offset="100%" stop-color="${isOut ? '#090e1c' : '#140c06'}"/>
        </radialGradient>
        <radialGradient id="sbFlame_${side}" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#fffbe0"/>
          <stop offset="45%" stop-color="#ffcc5c" stop-opacity="0.72"/>
          <stop offset="100%" stop-color="#ff9429" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <rect width="640" height="400" fill="url(#sbRoom_${side})"/>
      ${!isOut ? `
        <!-- Room wall dynamic cast shadow -->
        <g transform="translate(${shX.toFixed(1)}, -16) scale(1.12)" opacity="0.28" fill="#070402">
          <path d="M104 292 A216 164 0 0 1 536 292 L536 306 L104 306 Z"/>
        </g>` : `
        <!-- Night sky snow & village roofs outside -->
        <path d="M0 336 L110 296 L210 330 L430 318 L548 286 L640 326 V400 H0 Z" fill="#0b1120"/>
        ${Array.from({ length: 34 }, (_, k) => {
          const sx = (k * 97 + 23) % 620 + 10, sy = (k * 61 + 17) % 350 + 14, sr = (k % 3) + 1.4;
          return `<circle cx="${sx}" cy="${sy}" r="${sr}" fill="#e9f1ff" opacity="${(0.35 + (k % 5) * 0.12).toFixed(2)}"/>`;
        }).join('')}`}
      <!-- Window sill & frame -->
      <rect x="86" y="34" width="468" height="296" rx="6" fill="${isOut ? 'rgba(255,214,130,0.10)' : 'rgba(14,22,42,0.52)'}" stroke="${isOut ? '#2b3548' : '#5b3f24'}" stroke-width="10"/>
      <!-- Schwibbogen Arch & Miners Silhouette -->
      <g transform="${isOut ? 'translate(640,0) scale(-1,1)' : ''}">
        <path d="M118 292 A202 150 0 0 1 522 292" fill="none" stroke="${isOut ? '#d8a648' : '#cfa04c'}" stroke-width="11"/>
        <rect x="108" y="288" width="424" height="14" rx="3" fill="${isOut ? '#8e6624' : '#9c7130'}"/>
        <!-- Two miners & Erzgebirge hammer/pick emblem -->
        <circle cx="320" cy="214" r="24" fill="none" stroke="#d8ad59" stroke-width="4.5"/>
        <path d="M308 224 L332 202 M332 224 L308 202" stroke="#d8ad59" stroke-width="4" stroke-linecap="round"/>
        <path d="M254 288 L266 236 L284 250 L278 288 Z M386 288 L374 236 L356 250 L362 288 Z" fill="#c79843"/>
        ${candles.map(c => `
          <rect x="${(c.x - 3.2).toFixed(1)}" y="${(c.y - 16).toFixed(1)}" width="6.4" height="17" rx="1.5" fill="#f7eed8"/>
          <circle cx="${c.x.toFixed(1)}" cy="${(c.y - 24).toFixed(1)}" r="20" fill="url(#sbFlame_${side})"/>
          <ellipse cx="${c.x.toFixed(1)}" cy="${(c.y - 22).toFixed(1)}" rx="3.2" ry="6.5" fill="#fffdf0"/>
        `).join('')}
      </g>
      <!-- Window muntin crossbars (in front when outside!) -->
      <line x1="320" y1="34" x2="320" y2="330" stroke="${isOut ? '#1f2838' : 'rgba(91,63,36,0.55)'}" stroke-width="${isOut ? 9 : 5}"/>
      <line x1="86" y1="176" x2="554" y2="176" stroke="${isOut ? '#1f2838' : 'rgba(91,63,36,0.55)'}" stroke-width="${isOut ? 8 : 4}"/>
      ${isOut ? `<rect x="92" y="40" width="456" height="284" fill="none" stroke="rgba(220,236,255,0.24)" stroke-width="8" stroke-dasharray="18 9"/>` : ''}
      <rect x="64" y="328" width="512" height="18" rx="4" fill="${isOut ? '#263042' : '#6c4b2b'}"/>
    </svg>`;
  }

  function mountRotate(container, opts) {
    const preset = (opts && opts.preset) || 'conques';
    const isWindowMode = preset === 'schwibbogen';

    // Find best image on current deep page if not passed in opts
    let imgSrc = (opts && opts.img) || '';
    if (!imgSrc) {
      const pageImg = document.querySelector('.sc figure img, .lc-in img');
      if (pageImg) imgSrc = pageImg.getAttribute('src') || '';
    }

    if (isWindowMode) {
      let flipped = false;
      let shadowAngle = -24;
      container.innerHTML = `
        <section class="byd-wrap" aria-label="창안과 창밖 180도 시점 반전 및 그림자 회전">
          <div class="byd-head">
            <p class="byd-kicker"><span class="dot"></span>기준 너머 더 좋은 제안 · 시점 회전(rotate)</p>
            <h3 class="byd-title">방 안의 촛대일까, 눈보라 밤길의 등불일까?</h3>
            <p class="byd-sub">단추를 눌러 따뜻한 방 안 시점(0°)에서 눈 내리는 바깥 골목길 시점(180°)으로 창문을 뒤집어 보세요.</p>
          </div>
          <div class="byd-body">
            <div class="rot-viewport">
              <span class="rot-candle-badge" data-rot-badge>방 안 창가 시점 (0°)</span>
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
                <input type="range" class="mr-range" min="-65" max="65" value="-24" data-rot-sh aria-label="방 안 벽면 그림자 각도 조절">
                <span>오른쪽 그림자</span>
              </div>
            </div>
            <div class="mr-note" data-rot-say aria-live="polite"></div>
            <p class="byd-cap">이 안내서가 그린 슈비보겐 안팎 시점 모형 · 에르츠산맥 광산 마을 창가 등불 전통 바탕</p>
          </div>
        </section>`;

      const card3d = container.querySelector('[data-rot-3d]');
      const fIn = container.querySelector('[data-rot-in]');
      const fOut = container.querySelector('[data-rot-out]');
      const badge = container.querySelector('[data-rot-badge]');
      const flipBtn = container.querySelector('[data-rot-flip]');
      const shRange = container.querySelector('[data-rot-sh]');
      const say = container.querySelector('[data-rot-say]');

      function draw() {
        fIn.innerHTML = schwibbogenSVG('in', shadowAngle);
        fOut.innerHTML = schwibbogenSVG('out', -shadowAngle);
        card3d.style.transform = flipped ? 'rotateY(180deg)' : 'rotateY(0deg)';
        badge.textContent = flipped ? '창밖 눈보라 밤길 시점 (180°)' : `방 안 창가 시점 (0° · 그림자 ${shadowAngle > 0 ? '+' : ''}${shadowAngle}°)`;
        flipBtn.setAttribute('aria-pressed', String(flipped));
        flipBtn.textContent = flipped ? '↻ 따뜻한 방 안 시점으로 돌아오기' : '↻ 창밖 눈길 시점으로 180° 뒤집기';
        say.innerHTML = flipped
          ? '유리창 바깥 눈보라 치는 어두운 골목길로 나왔어요. 내 방을 꾸미던 촛대가 바깥에서는 <b>어둠 속 이웃과 가족에게 길을 알려 주는 등불</b>로 빛나고 있어요.'
          : '방 안 창가에 놓인 열한 개 촛불이 벽 위로 긴 그림자를 드리워요. 이제 단추를 눌러 유리창 바깥 밤길에서 이 창문을 마주 바라보세요.';
      }
      flipBtn.addEventListener('click', () => { flipped = !flipped; draw(); });
      shRange.addEventListener('input', () => { shadowAngle = +shRange.value; if (flipped) flipped = false; draw(); });
      draw();
      return;
    }

    // Relief Raking-Light Mode (art2-conques, ch-wieliczka, cat-notredame, bet-door)
    let angle = -42; // -80 .. +80 degrees
    let orbitId = 0;
    const uid = 'rk_' + Math.random().toString(36).slice(2, 7);

    container.innerHTML = `
      <section class="byd-wrap" aria-label="입체 부조 촛불 입사각 회전 비추기">
        <div class="byd-head">
          <p class="byd-kicker"><span class="dot"></span>기준 너머 더 좋은 제안 · 빛·그림자 회전(rotate)</p>
          <h3 class="byd-title">촛불 각도를 돌려 돌과 소금에 새긴 깊이를 깨워 보세요</h3>
          <p class="byd-sub">그림 위를 좌우로 문지르거나 아래 손잡이를 밀면 촛불 입사각(-80° ~ +80°)에 따라 부조의 그림자 방향과 입체 결이 달라져요.</p>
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
            ${imgSrc ? `<img src="${esc(imgSrc)}" alt="촛불 입사각으로 비춰 보는 부조 도판" data-rot-img>` : ''}
            <div class="rot-raking" data-rot-rk></div>
            <div class="rot-glow" data-rot-gl></div>
          </div>
          <div class="rot-ctrl">
            <div class="mr-slider-row">
              <span>왼쪽 촛불 (-80°)</span>
              <input type="range" class="mr-range" min="-80" max="80" value="-42" data-rot-range aria-label="촛불 입사각 회전">
              <span>오른쪽 촛불 (+80°)</span>
            </div>
            <div class="byd-pills" style="margin-bottom:0">
              <button type="button" class="byd-pill" data-ang="-68">왼쪽 비껴 비추기</button>
              <button type="button" class="byd-pill" data-ang="0">정면 빛 (0°)</button>
              <button type="button" class="byd-pill" data-ang="68">오른쪽 비껴 비추기</button>
              <button type="button" class="byd-pill gold-btn" data-rot-orbit>▶ 천천히 촛불 돌려 보기</button>
            </div>
          </div>
          <p class="byd-cap">정면 낮빛에서는 평평해 보이던 정 자국과 인물의 옷주름이, 비스듬히 스치는 촛불(비껴 비추기) 아래에서 깊은 음영으로 되살아나요.</p>
        </div>
      </section>`;

    const box = container.querySelector('[data-rot-box]');
    const im = container.querySelector('[data-rot-img]');
    const rk = container.querySelector('[data-rot-rk]');
    const gl = container.querySelector('[data-rot-gl]');
    const badge = container.querySelector('[data-rot-ang]');
    const range = container.querySelector('[data-rot-range]');
    const pt = container.querySelector('[data-pt]');
    const orbitBtn = container.querySelector('[data-rot-orbit]');

    if (im) im.style.filter = `url(#${uid}) contrast(1.06)`;

    function paint() {
      const norm = (angle + 80) / 160; // 0..1
      const lx = (10 + norm * 80).toFixed(1);
      const px = Math.round(60 + norm * 520);
      const pz = Math.round(65 + (1 - Math.abs(angle) / 80) * 145);
      if (pt) { pt.setAttribute('x', String(px)); pt.setAttribute('z', String(pz)); }
      const shadeSide = angle < 0 ? '90deg' : '270deg';
      const strength = (Math.abs(angle) / 80 * 0.56).toFixed(2);
      rk.style.background = `linear-gradient(${shadeSide}, rgba(255,232,175,0) 0%, rgba(12,8,4,${strength}) 100%)`;
      gl.style.background = `radial-gradient(circle at ${lx}% 42%, rgba(255,222,138,0.34) 0%, rgba(255,180,72,0) 58%)`;
      badge.textContent = `🕯 촛불 입사각 ${angle > 0 ? '+' : ''}${Math.round(angle)}° ${Math.abs(angle) > 45 ? '· 깊은 부조 음영' : (Math.abs(angle) < 12 ? '· 정면 빛' : '')}`;
    }

    function stopOrbit() {
      if (orbitId) { cancelAnimationFrame(orbitId); orbitId = 0; orbitBtn.textContent = '▶ 천천히 촛불 돌려 보기'; }
    }
    range.addEventListener('input', () => { stopOrbit(); angle = +range.value; paint(); });
    container.querySelectorAll('[data-ang]').forEach(b => b.addEventListener('click', () => {
      stopOrbit(); angle = +b.dataset.ang; range.value = angle; paint();
    }));
    box.addEventListener('pointermove', ev => {
      if (ev.pointerType === 'mouse' && !ev.buttons) return;
      stopOrbit();
      const r = box.getBoundingClientRect();
      const k = Math.max(0, Math.min(1, (ev.clientX - r.left) / r.width));
      angle = -80 + k * 160;
      range.value = Math.round(angle);
      paint();
    });
    orbitBtn.addEventListener('click', () => {
      if (orbitId) { stopOrbit(); return; }
      orbitBtn.textContent = '⏸ 멈추기';
      let t0 = performance.now();
      const loop = t => {
        angle = Math.sin((t - t0) / 1400) * 74;
        range.value = Math.round(angle);
        paint();
        orbitId = requestAnimationFrame(loop);
      };
      orbitId = requestAnimationFrame(loop);
    });

    paint();
  }

  /* =========================================================================
   * 4. 깊은 카드(site/deep/*.html) 자동 마운트 & 양방향 연결망(go) 주입
   * ========================================================================= */
  const CARD_MOD_BINDINGS = {
    'sci-meridian':     { mod: 'meridian', preset: 'bologna' },
    'lit-pantheon':     { mod: 'meridian', preset: 'pantheon' },
    'house-chapelle':   { mod: 'meridian', preset: 'chapelle' },
    'house-sophia':     { mod: 'meridian', preset: 'sophia' },
    'sf-sagrada':       { mod: 'meridian', preset: 'sagrada' },
    'poly-braille':     { mod: 'braille',  preset: 'lux' },
    'kor2-parkduseong': { mod: 'braille',  preset: 'hangul' },
    'ob-argenteus':     { mod: 'braille',  preset: 'lux' },
    'book-sinaiticus':  { mod: 'braille',  preset: 'lux' },
    'wd-xmas':          { mod: 'braille',  preset: 'lux' },
    'epi2-schwibbogen': { mod: 'rotate',   preset: 'schwibbogen' },
    'craft-pyramid':    { mod: 'rotate',   preset: 'schwibbogen' },
    'art2-conques':     { mod: 'rotate',   preset: 'conques' },
    'ch-wieliczka':     { mod: 'rotate',   preset: 'wieliczka' },
    'cat-notredame':    { mod: 'rotate',   preset: 'notredame' },
    'bet-door':         { mod: 'rotate',   preset: 'betdoor' }
  };

  function mount(el, modName, opts) {
    if (!el) return;
    if (modName === 'meridian') mountMeridian(el, opts);
    else if (modName === 'braille') mountBraille(el, opts);
    else if (modName === 'rotate') mountRotate(el, opts);
  }

  async function autoEnhanceDeepPage() {
    if (typeof window.DATA !== 'object' || !window.DATA || !window.DATA.id) return;
    const cid = window.DATA.id;
    const anchor = document.getElementById('imagine') || document.getElementById('deep');
    if (!anchor) return;

    // 1) Mount [기준 너머] module if bound to this deep card
    const bind = CARD_MOD_BINDINGS[cid];
    if (bind && !document.getElementById('bydAutoMount')) {
      const holder = document.createElement('div');
      holder.id = 'bydAutoMount';
      anchor.parentNode.insertBefore(holder, anchor);
      mount(holder, bind.mod, bind);
    }

    // 2) Mount bidirectional go network strip from ../data/hub-graph.json
    try {
      const res = await fetch('../data/hub-graph.json');
      if (!res.ok) return;
      const G = await res.json();
      const byId = {};
      G.nodes.forEach(n => { byId[n.id] = n; });
      const neighbors = [];
      G.edges.forEach(e => {
        if (e.a === cid && byId[e.b]) neighbors.push({ n: byId[e.b], dir: e.bi ? '↔ 양방향 연결' : (e.dir === 'ab' ? '→ 이어지는 이야기' : '← 이 카드를 부른 이야기'), why: e.la });
        else if (e.b === cid && byId[e.a]) neighbors.push({ n: byId[e.a], dir: e.bi ? '↔ 양방향 연결' : (e.dir === 'ba' ? '→ 이어지는 이야기' : '← 이 카드를 부른 이야기'), why: e.lb });
      });
      if (!neighbors.length || document.getElementById('goNetAuto')) return;
      const deepSec = document.getElementById('deep') || anchor;
      const box = document.createElement('section');
      box.id = 'goNetAuto';
      box.className = 'go-net-box';
      box.setAttribute('aria-label', '양방향으로 이어진 이웃 카드');
      box.innerHTML = `
        <div class="go-net-hd">
          <h3>이야기 그물망 · 함께 이어진 카드 (${neighbors.length}장)</h3>
          <a class="hub-jump" href="../#hub?focus=${encodeURIComponent(cid)}">전권 탐색 허브에서 그물망 보기 →</a>
        </div>
        <div class="go-net-list">
          ${neighbors.slice(0, 8).map(({ n, dir }) => {
            const href = n.deep ? (n.deep.startsWith('deep/') ? n.deep.slice(5) : `../${n.deep}`) : (n.inSite ? `../#c-${n.id}` : `../#hub?focus=${n.id}`);
            const imgUrl = n.img ? `../${n.img}` : '';
            return `<a class="go-net-item" href="${esc(href)}">
              <span class="go-net-th">${imgUrl && !n.typ ? `<img src="${esc(imgUrl)}" alt="" loading="lazy">` : esc([...n.t][0] || '✦')}</span>
              <span class="go-net-tx"><span class="go-dir-tag">${esc(dir)}</span><b>${esc(n.t)}</b><span>${n.chNo}장 · ${esc(n.sub || n.setName)}</span></span>
            </a>`;
          }).join('')}
        </div>`;
      deepSec.parentNode.insertBefore(box, deepSec.nextSibling);
    } catch (e) {}
  }

  window.BeyondMods = { mount, mountMeridian, mountBraille, mountRotate, CARD_MOD_BINDINGS };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', autoEnhanceDeepPage);
  else autoEnhanceDeepPage();
})();
