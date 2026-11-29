export const SPEC = Object.freeze({
  cardId: 'sci-meridian',
  latDeg: 44.493,
  gnomonHeightM: 27.07,
  apertureDiameterMm: 27.07,
  apertureDiameterM: 0.02707,
  lineLengthM: 66.811,
  obliquityDeg: 23.4393
});

const MDAYS = [0, 31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const ZODIAC_KO = [
  '양자리 (0°)', '황소자리 (30°)', '쌍둥이자리 (60°)', '게자리 (90°)',
  '사자자리 (120°)', '처녀자리 (150°)', '천칭자리 (180°)', '전갈자리 (210°)',
  '궁수자리 (240°)', '염소자리 (270°)', '물병자리 (300°)', '물고기자리 (330°)'
];

export const ZODIAC_STATIONS = [
  { deg: 90, dec: 23.4393, pair: '게자리', idx: [3] },
  { deg: 60, dec: 20.15, pair: '쌍둥이·사자', idx: [2, 4] },
  { deg: 30, dec: 11.47, pair: '황소·처녀', idx: [1, 5] },
  { deg: 0, dec: 0, pair: '양·천칭', idx: [0, 6] },
  { deg: 330, dec: -11.47, pair: '물고기·전갈', idx: [11, 7] },
  { deg: 300, dec: -20.15, pair: '물병·궁수', idx: [10, 8] },
  { deg: 270, dec: -23.4393, pair: '염소자리', idx: [9] }
].map((s) => ({
  ...s,
  distM: +(SPEC.gnomonHeightM * Math.tan(((SPEC.latDeg - s.dec) * Math.PI) / 180)).toFixed(2)
}));

export function dayOfYear(month, day) {
  const m = Math.min(12, Math.max(1, month | 0));
  let n = Math.min(MDAYS[m], Math.max(1, day | 0));
  for (let i = 1; i < m; i++) n += MDAYS[i];
  return n;
}

export function computeMeridianState(month, day) {
  const m = Math.min(12, Math.max(1, month | 0));
  const d = Math.min(MDAYS[m], Math.max(1, day | 0));
  const N = dayOfYear(m, d);
  const rad = Math.PI / 180;
  const M = (357.5291 + 0.98560028 * (N - 0.18)) * rad;
  const C = 1.9148 * Math.sin(M) + 0.02 * Math.sin(2 * M) + 0.0003 * Math.sin(3 * M);
  const lambdaDeg = (((M / rad) + C + 282.9372) % 360 + 360) % 360;
  const decDeg = Math.asin(Math.sin(SPEC.obliquityDeg * rad) * Math.sin(lambdaDeg * rad)) / rad;
  const zenithDeg = SPEC.latDeg - decDeg;
  const distM = SPEC.gnomonHeightM * Math.tan(zenithDeg * rad);
  const slantM = SPEC.gnomonHeightM / Math.cos(zenithDeg * rad);
  const alphaDeg = 0.5331 * (1 + 0.01671 * Math.cos(M));
  const ha = alphaDeg * 0.5 * rad;
  const majOpt = SPEC.gnomonHeightM * (Math.tan(zenithDeg * rad + ha) - Math.tan(zenithDeg * rad - ha));
  const minOpt = 2 * slantM * Math.tan(ha);
  const majorM = Math.hypot(majOpt, SPEC.apertureDiameterM);
  const minorM = Math.hypot(minOpt, SPEC.apertureDiameterM);
  const eccentricity = Math.sqrt(Math.max(0, 1 - (minorM / majorM) ** 2));
  const relBrightness = Math.min(1, Math.max(0.06, (Math.cos(zenithDeg * rad) / Math.cos((SPEC.latDeg - SPEC.obliquityDeg) * rad)) ** 3));
  const zodiacIndex = Math.floor(lambdaDeg / 30) % 12;
  return {
    month: m, day: d, dayOfYear: N, lambdaDeg, decDeg, zenithDeg, altDeg: 90 - zenithDeg,
    distM, slantM, majorCm: majorM * 100, minorCm: minorM * 100, eccentricity, relBrightness,
    zodiacIndex, zodiacName: ZODIAC_KO[zodiacIndex]
  };
}

const STYLE_ID = 'cc-w-meridian-style';
const CSS = `.cc-ms{--bg:#fbf8f1;--ink:#231f1a;--mut:#655c50;--ln:#d9cfbe;--gd:#b57f1b;--cd:#f3ede0;--vt:#1d222b;font-family:"Pretendard","Noto Serif KR",system-ui,sans-serif;color:var(--ink);background:var(--bg);border:1px solid var(--ln);border-radius:16px;padding:16px;box-sizing:border-box;max-width:100%;overflow-x:hidden}[data-theme="dark"] .cc-ms,.cc-ms[data-theme="dark"]{--bg:#191815;--ink:#f2ece1;--mut:#b5aa99;--ln:#38332b;--gd:#e3ad46;--cd:#23201b;--vt:#10131a}.cc-ms *,.cc-ms *::before,.cc-ms *::after{box-sizing:border-box}.cc-ms-r{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:10px}.cc-ms-r.bw{justify-content:space-between}.cc-ms-b,.cc-ms-dt{min-width:48px;min-height:48px;padding:8px 12px;border-radius:10px;border:1px solid var(--ln);background:var(--cd);color:var(--ink);font-size:.92rem;font-weight:600;cursor:pointer;touch-action:manipulation}.cc-ms-b[aria-pressed="true"],.cc-ms-b.on{background:var(--gd);color:#fff;border-color:var(--gd)}.cc-ms-b:focus-visible,.cc-ms-dt:focus-visible{outline:3px solid var(--gd);outline-offset:2px}.cc-ms-st{background:var(--vt);border-radius:12px;padding:10px;margin:10px 0;border:1px solid var(--ln)}.cc-ms-svg{width:100%;height:auto;display:block}.cc-ms-lg{display:flex;flex-wrap:wrap;gap:10px;font-size:.82rem;color:var(--mut);margin:6px 0 10px}.cc-ms-d{display:inline-block;width:10px;height:10px;border-radius:50%;margin-right:5px}.cc-ms-mt{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,140px),1fr));gap:8px;margin-bottom:12px}.cc-ms-k{background:var(--cd);border:1px solid var(--ln);border-radius:10px;padding:10px 12px}.cc-ms-kl{font-size:.78rem;color:var(--mut);display:block}.cc-ms-kv{font-size:1.02rem;font-weight:700;margin-top:2px;display:block;overflow-wrap:anywhere}.cc-ms-nt{background:var(--cd);border-left:4px solid var(--gd);border-radius:8px;padding:12px 14px;line-height:1.62;font-size:.95rem;word-break:keep-all;overflow-wrap:anywhere}.cc-ms-q{margin-top:8px;font-weight:700;color:var(--gd)}`;

export function mountMeridianSundial(container, options = {}) {
  if (typeof document !== 'undefined' && !document.getElementById(STYLE_ID)) {
    const s = document.createElement('style');
    s.id = STYLE_ID;
    s.textContent = CSS;
    document.head.appendChild(s);
  }
  const now = new Date();
  const tM = now.getMonth() + 1;
  const tD = now.getDate();
  const state = { month: options.month || tM, day: options.day || tD, mode: options.mode === 'kid' ? 'kid' : 'docent' };
  const showMode = options.showLocalModeToggle !== false;
  const PRESETS = [
    ['spring', '춘분 3.20', 3, 20], ['summer', '하지 6.21', 6, 21],
    ['autumn', '추분 9.23', 9, 23], ['winter', '동지 12.21', 12, 21],
    ['today', '오늘로 복귀', tM, tD]
  ];

  container.innerHTML = `<div class="cc-ms" data-widget-root="sci-meridian"><div class="cc-ms-r bw"><strong>산 페트로니오 대성당 자오선 정오 천문 계산기</strong>${showMode ? '<button type="button" class="cc-ms-b" data-role="mode" aria-pressed="false">아이와 함께</button>' : ''}</div><div class="cc-ms-r" role="group" aria-label="절기 원탭 프리셋">${PRESETS.map(([id, lb, m, d]) => `<button type="button" class="cc-ms-b" data-preset="${id}" data-m="${m}" data-d="${d}">${lb}</button>`).join('')}</div><div class="cc-ms-r" role="group" aria-label="월별 및 날짜 이동"><button type="button" class="cc-ms-b" data-sm="-1">-1개월</button><button type="button" class="cc-ms-b" data-sd="-1">-1일</button><input type="date" class="cc-ms-dt" data-role="date" aria-label="관측 날짜 선택" min="2026-01-01" max="2026-12-31"><button type="button" class="cc-ms-b" data-sd="1">+1일</button><button type="button" class="cc-ms-b" data-sm="1">+1개월</button></div><div class="cc-ms-st" aria-hidden="true"><svg class="cc-ms-svg" viewBox="0 0 680 300" role="img" aria-label="대성당 천장 채광 구멍 단면도와 바닥 황동 자오선 평면도"><defs><linearGradient id="msBeamG" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#ffe799" stop-opacity="0.88"/><stop offset="100%" stop-color="#f5b841" stop-opacity="0.18"/></linearGradient></defs><rect x="12" y="10" width="656" height="158" rx="8" fill="#151922" stroke="#30384a"/><path d="M38,158 L38,28 Q180,12 340,28 L646,28 L646,158 Z" fill="#1b212d" stroke="#3c465c"/><line x1="38" y1="158" x2="639" y2="158" stroke="#c99b3b" stroke-width="3.5"/><line x1="38" y1="28" x2="132" y2="158" stroke="#5c6880" stroke-dasharray="3 3"/><line x1="38" y1="28" x2="277" y2="158" stroke="#5c6880" stroke-dasharray="3 3"/><line x1="38" y1="28" x2="639" y2="158" stroke="#5c6880" stroke-dasharray="3 3"/><polygon data-s="beam" points="38,28 275,158 280,158" fill="url(#msBeamG)"/><line data-s="ray" x1="38" y1="28" x2="277" y2="158" stroke="#ffd56b" stroke-width="2"/><circle cx="38" cy="28" r="5" fill="#fff3c4" stroke="#e0a526" stroke-width="2"/><circle data-s="spot" cx="277" cy="158" r="4.5" fill="#ffe28a"/><rect x="12" y="178" width="492" height="110" rx="8" fill="#1f232b" stroke="#384052"/><line x1="38" y1="233" x2="486" y2="233" stroke="#d4a23c" stroke-width="4"/><g data-s="plaques"></g><ellipse data-s="pspot" cx="216" cy="233" rx="8" ry="5" fill="#ffe082" stroke="#fff8dc" stroke-width="1.2"/><rect x="514" y="178" width="154" height="110" rx="8" fill="#151820" stroke="#384052"/><circle cx="591" cy="233" r="10.5" fill="none" stroke="#6f7d99" stroke-dasharray="3 2" stroke-width="1.2"/><ellipse data-s="zpen" cx="591" cy="233" rx="20" ry="14" fill="#f7c35c" fill-opacity="0.18"/><ellipse data-s="zdisk" cx="591" cy="233" rx="18" ry="12" fill="#ffe285" stroke="#fff6d6" stroke-width="1.2"/></svg></div><div class="cc-ms-lg"><span><i class="cc-ms-d" style="background:#ffe285"></i>상단: 천장 구멍(27.07m) 단면도</span><span><i class="cc-ms-d" style="background:#d4a23c"></i>하단 좌: 황동선(66.811m)·황도 12궁 대리석 판</span><span><i class="cc-ms-d" style="background:#6f7d99"></i>하단 우: 태양 타원 확대(점선=하지 28cm 원)</span></div><div class="cc-ms-mt" aria-live="polite" data-role="metrics"></div><div class="cc-ms-nt" aria-live="polite" data-role="caption"></div></div>`;

  const $ = (sel) => container.querySelector(sel);
  const dateEl = $('[data-role="date"]');
  const modeBtn = $('[data-role="mode"]');

  function render() {
    const c = computeMeridianState(state.month, state.day);
    dateEl.value = `2026-${String(c.month).padStart(2, '0')}-${String(c.day).padStart(2, '0')}`;
    const sx = 38 + Math.min(SPEC.lineLengthM, Math.max(0, c.distM)) * 8.995;
    const hs = Math.max(2.5, (c.majorCm / 100) * 4.5);
    $('[data-s="beam"]').setAttribute('points', `38,28 ${(sx - hs).toFixed(1)},158 ${(sx + hs).toFixed(1)},158`);
    $('[data-s="ray"]').setAttribute('x2', sx.toFixed(1));
    $('[data-s="spot"]').setAttribute('cx', sx.toFixed(1));

    $('[data-s="plaques"]').innerHTML = ZODIAC_STATIONS.map((st) => {
      const px = (38 + st.distM * 6.705).toFixed(1);
      const on = st.idx.includes(c.zodiacIndex);
      const f = on ? '#f0b849' : '#4a5368';
      const sk = on ? '#fff4cc' : '#76829c';
      return `<rect x="${(px - 5).toFixed(1)}" y="208" width="10" height="10" rx="2" transform="rotate(45 ${px} 213)" fill="${f}" stroke="${sk}"/><rect x="${(px - 5).toFixed(1)}" y="248" width="10" height="10" rx="2" transform="rotate(45 ${px} 253)" fill="${f}" stroke="${sk}"/>`;
    }).join('');

    const pspot = $('[data-s="pspot"]');
    pspot.setAttribute('cx', (38 + Math.min(SPEC.lineLengthM, Math.max(0, c.distM)) * 6.705).toFixed(1));
    pspot.setAttribute('rx', Math.max(4, (c.majorCm / 100) * 11).toFixed(1));
    pspot.setAttribute('ry', Math.max(3.2, (c.minorCm / 100) * 11).toFixed(1));
    pspot.setAttribute('fill-opacity', (0.35 + c.relBrightness * 0.65).toFixed(2));

    const zRx = Math.min(68, Math.max(9.5, c.majorCm * 0.375));
    const zRy = Math.min(44, Math.max(9.2, c.minorCm * 0.375));
    const zd = $('[data-s="zdisk"]');
    zd.setAttribute('rx', zRx.toFixed(1));
    zd.setAttribute('ry', zRy.toFixed(1));
    zd.setAttribute('fill-opacity', (0.28 + c.relBrightness * 0.72).toFixed(2));
    $('[data-s="zpen"]').setAttribute('rx', (zRx + 4).toFixed(1));
    $('[data-s="zpen"]').setAttribute('ry', (zRy + 3).toFixed(1));

    container.querySelectorAll('[data-preset]').forEach((b) => {
      const hit = Number(b.dataset.m) === c.month && Number(b.dataset.d) === c.day;
      b.classList.toggle('on', hit);
      b.setAttribute('aria-pressed', String(hit));
    });
    if (modeBtn) {
      const kid = state.mode === 'kid';
      modeBtn.setAttribute('aria-pressed', String(kid));
      modeBtn.textContent = kid ? '도록 기본으로 보기' : '아이와 함께';
    }

    const zLabel = c.zodiacName.split(' ')[0];
    const majTxt = c.majorCm >= 100 ? `${(c.majorCm / 100).toFixed(2)} m` : `${c.majorCm.toFixed(1)} cm`;
    $('[data-role="metrics"]').innerHTML = `<div class="cc-ms-k"><span class="cc-ms-kl">관측 월·일 · 황도궁</span><span class="cc-ms-kv">${c.month}월 ${c.day}일 · ${zLabel}</span></div><div class="cc-ms-k"><span class="cc-ms-kl">정오 황동선 위치 (x)</span><span class="cc-ms-kv">${c.distM.toFixed(2)} m / 66.81 m</span></div><div class="cc-ms-k"><span class="cc-ms-kl">태양 적위(δ) · 천정각(z)</span><span class="cc-ms-kv">${c.decDeg >= 0 ? '+' : ''}${c.decDeg.toFixed(2)}° · ${c.zenithDeg.toFixed(2)}°</span></div><div class="cc-ms-k"><span class="cc-ms-kl">태양 타원 (장축×단축)</span><span class="cc-ms-kv">${majTxt} × ${c.minorCm.toFixed(1)} cm (e=${c.eccentricity.toFixed(2)})</span></div>`;

    const desc = c.majorCm > 120
      ? `겨울 햇빛이 비스듬히 들어와 바닥 태양 상이 ${(c.majorCm / 100).toFixed(2)} m 길이의 옅은 타원으로 길게 늘어나요.`
      : c.majorCm < 35
        ? `여름 정오 태양이 높이 떠서 약 ${c.majorCm.toFixed(0)} cm 지름의 작고 또렷한 금빛 원반이 맺혀요.`
        : `정오 햇빛이 바닥 황동선 ${c.distM.toFixed(2)} m 지점의 ${zLabel} 대리석 표지판 구간을 비추고 있어요.`;

    $('[data-role="caption"]').innerHTML = state.mode === 'kid'
      ? `<div>성당 천장 27 m 높이에 뚫린 작은 구멍으로 들어온 정오 햇빛이 거대한 달력 바늘처럼 바닥 위를 걸어가요. ${desc}</div><div class="cc-ms-q">관찰 질문: ‘하지 6.21’과 ‘동지 12.21’을 번갈아 눌러 볼까요? 어떨 때 바닥의 햇빛 동그라미가 가장 길쭉해지나요?</div>`
      : `<div>1655년 카시니는 천장 27.07 m 구멍(지름 27.07 mm)으로 정오 태양의 남중 위치를 정밀 측정했어요. ${desc}</div>`;
    if (options.onStateChange) options.onStateChange(c);
  }

  container.addEventListener('click', (e) => {
    const p = e.target.closest('[data-preset]');
    if (p) { state.month = +p.dataset.m; state.day = +p.dataset.d; render(); return; }
    const sm = e.target.closest('[data-sm]');
    if (sm) {
      state.month = ((state.month - 1 + (+sm.dataset.sm) + 12) % 12) + 1;
      state.day = Math.min(state.day, MDAYS[state.month]);
      render(); return;
    }
    const sd = e.target.closest('[data-sd]');
    if (sd) {
      const dt = new Date(2026, state.month - 1, state.day + (+sd.dataset.sd));
      state.month = dt.getMonth() + 1; state.day = dt.getDate();
      render(); return;
    }
    if (e.target.closest('[data-role="mode"]')) { state.mode = state.mode === 'kid' ? 'docent' : 'kid'; render(); }
  });

  dateEl.addEventListener('change', () => {
    const [, m, d] = dateEl.value.split('-').map(Number);
    if (m && d) { state.month = m; state.day = d; render(); }
  });

  const onMode = (ev) => { if (ev.detail?.mode) { state.mode = ev.detail.mode === 'kid' ? 'kid' : 'docent'; render(); } };
  window.addEventListener('cc-widget-mode', onMode);
  render();
  return {
    setMode(m) { state.mode = m === 'kid' ? 'kid' : 'docent'; render(); },
    setDate(m, d) { state.month = m; state.day = d; render(); },
    getState() { return computeMeridianState(state.month, state.day); },
    destroy() { window.removeEventListener('cc-widget-mode', onMode); container.innerHTML = ''; }
  };
}

export default mountMeridianSundial;
