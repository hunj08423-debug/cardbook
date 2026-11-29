/**
 * Widget 4: 테네브레(Tenebrae) 삼각 촛대 15자루 감광 연출기 (lent-tenebrae)
 * Pure Vanilla ES Module — Zero-Text SVG, 0Hz Flicker, 15th Christ Candle Hide & Radiant Return
 */

// 15 candles on triangular hercia: Left slope 7 (odd 1..13), Right slope 7 (even 2..14), Summit #15 (Christ candle)
export const CANDLES = (() => {
  const list = [];
  for (let k = 0; k < 7; k++) {
    list.push({
      order: k * 2 + 1,
      side: 'left',
      label: `좌측 아래 ${k + 1}단 (${k * 2 + 1}번째 소등)`,
      x: Math.round(74 + k * 33),
      y: Math.round(206 - k * 22)
    });
    list.push({
      order: k * 2 + 2,
      side: 'right',
      label: `우측 아래 ${k + 1}단 (${k * 2 + 2}번째 소등)`,
      x: Math.round(526 - k * 33),
      y: Math.round(206 - k * 22)
    });
  }
  list.push({
    order: 15,
    side: 'apex',
    isChrist: true,
    label: '15번째 정점 그리스도의 초 (불을 끄지 않고 숨김 후 귀환)',
    x: 300,
    y: 48
  });
  return list.sort((a, b) => a.order - b.order);
})();

const MISERERE_BEATS = [
  '시편 51편 (미제레레) 묵상 1/3 — “하느님, 당신의 인자하심으로 저를 불쌍히 여기소서.”',
  '시편 51편 (미제레레) 묵상 2/3 — “제 안에 정결한 마음을 새로 지어 주시고 굳건한 영을 새롭게 하소서.”',
  '시편 51편 (미제레레) 묵상 3/3 — 제단 뒤 그늘에서도 꺼지지 않은 그리스도의 빛이 고요한 어둠을 뚫고 다시 걸어 나와요.'
];

const STYLE_ID = 'cc-w-tenebrae-style';
const CSS = `
.cc-tb{--tenebrae-lux:1;--tb-ink:#f4ede0;--tb-muted:#c9beaa;--tb-line:#4c4234;--tb-amber:#e8a93e;font-family:"Pretendard","Noto Serif KR",system-ui,sans-serif;color:var(--tb-ink);background:color-mix(in srgb,#2b2319 calc(var(--tenebrae-lux)*72%),#0d0c0a);background-color:#1c1711;border:1px solid var(--tb-line);border-radius:16px;padding:16px;box-sizing:border-box;max-width:100%;overflow-x:hidden;transition:background-color .7s ease,border-color .7s ease}
.cc-tb *,.cc-tb *::before,.cc-tb *::after{box-sizing:border-box}
.cc-tb-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:10px}
.cc-tb-row.between{justify-content:space-between}
.cc-tb-btn{min-width:48px;min-height:48px;padding:8px 14px;border-radius:10px;border:1px solid var(--tb-line);background:rgba(255,248,232,.08);color:var(--tb-ink);font-size:.92rem;font-weight:600;cursor:pointer;touch-action:manipulation;transition:background .25s,border-color .25s}
.cc-tb-btn.is-primary{background:#9d6b1e;border-color:#d99e3e;color:#fff}
.cc-tb-btn[aria-pressed="true"]{background:var(--tb-amber);color:#1a140b;border-color:var(--tb-amber)}
.cc-tb-btn:focus-visible,.cc-tb-cbtn:focus-visible{outline:3px solid var(--tb-amber);outline-offset:2px}
.cc-tb-stage{border-radius:12px;padding:8px;margin:8px 0 10px;border:1px solid var(--tb-line);background:radial-gradient(circle at 50% 24%,rgba(246,188,82,calc(var(--tenebrae-lux)*0.34)),rgba(11,10,9,.95) 74%);transition:background .7s ease}
.cc-tb-svg{width:100%;height:auto;display:block;cursor:pointer}
.cc-tb-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(48px,1fr));gap:6px;margin-bottom:12px}
.cc-tb-cbtn{min-width:48px;min-height:48px;padding:4px 6px;border-radius:8px;border:1px solid var(--tb-line);background:rgba(255,248,232,.06);color:var(--tb-muted);font-size:.82rem;font-weight:700;cursor:pointer;touch-action:manipulation}
.cc-tb-cbtn.is-lit{background:rgba(232,169,62,.22);border-color:var(--tb-amber);color:#fff6df}
.cc-tb-cbtn.is-hidden{background:rgba(196,120,32,.26);border-style:dashed;border-color:#e89b3e;color:#ffe4b5}
.cc-tb-status{background:rgba(255,248,232,.06);border:1px solid var(--tb-line);border-radius:10px;padding:10px 12px;margin-bottom:10px;font-size:.93rem;line-height:1.58;overflow-wrap:anywhere}
.cc-tb-note{background:rgba(255,248,232,.06);border-left:4px solid var(--tb-amber);border-radius:8px;padding:12px 14px;line-height:1.62;font-size:.95rem;word-break:keep-all;overflow-wrap:anywhere}
.cc-tb-q{margin-top:8px;font-weight:700;color:var(--tb-amber)}
`;

function injectStyle() {
  if (typeof document !== 'undefined' && !document.getElementById(STYLE_ID)) {
    const el = document.createElement('style');
    el.id = STYLE_ID;
    el.textContent = CSS;
    document.head.appendChild(el);
  }
}

export function mountTenebraeHearse(container, options = {}) {
  injectStyle();
  const timers = [];

  let state = {
    lit: new Set(CANDLES.map((c) => c.order)), // #15 always stays in lit (never extinguished!)
    christPhase: 'lit', // 'lit' | 'hidden' | 'returned'
    miserereIdx: 0,
    mode: options.mode === 'kid' ? 'kid' : 'docent'
  };
  const showModeBtn = options.showLocalModeToggle !== false;

  const clearTimers = () => {
    while (timers.length) clearTimeout(timers.pop());
  };

  function computeLux() {
    const disciplesLit = [...state.lit].filter((n) => n <= 14).length; // 0..14
    if (state.christPhase === 'hidden') return 0.06; // Deepest sanctuary twilight, amber warmth preserved
    if (state.christPhase === 'returned' && disciplesLit === 0) return 0.34; // Radiant Christ candle return
    // 15 calm steps from 1.00 (all 15 lit) down to 0.14 (only #15 burning)
    return +(0.14 + (disciplesLit / 14) * 0.86).toFixed(3);
  }

  function startHideAndReturnSequence() {
    clearTimers();
    for (let i = 1; i <= 14; i++) state.lit.delete(i);
    state.lit.add(15); // Flame never extinguished
    state.christPhase = 'hidden';
    state.miserereIdx = 0;
    render();

    const reduced = typeof window !== 'undefined' &&
      window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const stepMs = reduced ? 900 : 1350;

    timers.push(setTimeout(() => { state.miserereIdx = 1; render(); }, stepMs));
    timers.push(setTimeout(() => { state.miserereIdx = 2; render(); }, stepMs * 2));
    timers.push(setTimeout(() => {
      state.christPhase = 'returned';
      render();
    }, stepMs * 3));
  }

  container.innerHTML = `
    <div class="cc-tb" data-widget-root="lent-tenebrae">
      <div class="cc-tb-row between">
        <div><strong>테네브레(Tenebrae) 삼각 촛대 15자루 감광 연출기</strong></div>
        ${showModeBtn ? `<button type="button" class="cc-tb-btn" data-role="mode-btn" aria-pressed="false">아이와 함께</button>` : ''}
      </div>
      <div class="cc-tb-row" role="group" aria-label="전례 진행 조작">
        <button type="button" class="cc-tb-btn is-primary" data-role="next-btn">시편 한 편 마치고 초 끄기</button>
        <button type="button" class="cc-tb-btn" data-role="reset-btn">처음부터 다시 켜기</button>
      </div>
      <div class="cc-tb-stage">
        <svg class="cc-tb-svg" data-svg="hearse" viewBox="0 0 600 280" role="img" aria-label="테네브레 삼각 촛대 15자루 시각 연출">
          <defs>
            <radialGradient id="tbFlameHalo">
              <stop offset="0%" stop-color="#ffe79c" stop-opacity="0.9"/>
              <stop offset="55%" stop-color="#e89a2e" stop-opacity="0.32"/>
              <stop offset="100%" stop-color="#e89a2e" stop-opacity="0"/>
            </radialGradient>
            <radialGradient id="tbHiddenWarmth">
              <stop offset="0%" stop-color="#e89830" stop-opacity="0.58"/>
              <stop offset="100%" stop-color="#e89830" stop-opacity="0"/>
            </radialGradient>
          </defs>
          <line x1="220" y1="268" x2="380" y2="268" stroke="#7d6440" stroke-width="7" stroke-linecap="round"/>
          <line x1="300" y1="74" x2="300" y2="268" stroke="#8c7048" stroke-width="6"/>
          <polygon points="56,226 300,68 544,226" fill="none" stroke="#9e7f50" stroke-width="6" stroke-linejoin="round"/>
          <line x1="94" y1="226" x2="506" y2="226" stroke="#7d6440" stroke-width="4"/>
          <g data-svg="candles"></g>
          <g data-svg="altar-veil"></g>
        </svg>
      </div>
      <div class="cc-tb-grid" data-role="candle-grid" role="group" aria-label="15자루 촛불 개별 선택"></div>
      <div class="cc-tb-status" aria-live="polite" data-role="status"></div>
      <div class="cc-tb-note" aria-live="polite" data-role="caption"></div>
    </div>
  `;

  const rootEl = container.querySelector('.cc-tb');
  const candlesG = container.querySelector('[data-svg="candles"]');
  const veilG = container.querySelector('[data-svg="altar-veil"]');
  const hearseSvg = container.querySelector('[data-svg="hearse"]');
  const gridEl = container.querySelector('[data-role="candle-grid"]');
  const statusEl = container.querySelector('[data-role="status"]');
  const captionEl = container.querySelector('[data-role="caption"]');
  const nextBtn = container.querySelector('[data-role="next-btn"]');
  const modeBtn = container.querySelector('[data-role="mode-btn"]');

  function render() {
    const lux = computeLux();
    rootEl.style.setProperty('--tenebrae-lux', String(lux));

    const disciplesOut = 14 - [...state.lit].filter((n) => n <= 14).length;

    if (disciplesOut < 14) {
      nextBtn.textContent = `시편 한 편 마치고 초 끄기 (${disciplesOut + 1}/14번째 소등)`;
    } else if (state.christPhase === 'lit') {
      nextBtn.textContent = '15번째 그리스도의 초 제단 뒤로 숨기기 (소등 금지)';
    } else if (state.christPhase === 'hidden') {
      nextBtn.textContent = '시편 51편 마치고 빛의 귀환 즉시 보기';
    } else {
      nextBtn.textContent = '전례 완주 · 제단 뒤 숨김과 귀환 다시 보기';
    }

    if (modeBtn) {
      const isKid = state.mode === 'kid';
      modeBtn.setAttribute('aria-pressed', String(isKid));
      modeBtn.textContent = isKid ? '도록 기본으로 보기' : '아이와 함께';
    }

    candlesG.innerHTML = CANDLES.map((c) => {
      const isLit = c.isChrist ? true : state.lit.has(c.order);
      const hiddenChrist = c.isChrist && state.christPhase === 'hidden';
      const returnedChrist = c.isChrist && state.christPhase === 'returned';
      const stemH = c.isChrist ? 26 : 20;
      const waxFill = c.isChrist ? '#fff7e2' : '#dfd4be';
      let flameSvg = '';
      if (isLit && !hiddenChrist) {
        const haloR = returnedChrist ? 46 : (c.isChrist ? 28 : 18);
        flameSvg = `
          <circle cx="${c.x}" cy="${c.y - 10}" r="${haloR}" fill="url(#tbFlameHalo)"/>
          <path d="M ${c.x} ${c.y - 20} C ${c.x - 5} ${c.y - 11}, ${c.x - 4} ${c.y - 4}, ${c.x} ${c.y - 3} C ${c.x + 4} ${c.y - 4}, ${c.x + 5} ${c.y - 11}, ${c.x} ${c.y - 20} Z" fill="#ffd978"/>
          <circle cx="${c.x}" cy="${c.y - 8}" r="2.2" fill="#fffdf4"/>
        `;
      } else if (!isLit) {
        flameSvg = `<line x1="${c.x}" y1="${c.y - 4}" x2="${c.x}" y2="${c.y}" stroke="#5b5349" stroke-width="1.8"/>`;
      }
      return `
        <g data-svg-candle="${c.order}">
          <rect x="${c.x - 4}" y="${c.y}" width="8" height="${stemH}" rx="2" fill="${waxFill}" stroke="#8d7958" stroke-width="1"/>
          ${flameSvg}
        </g>
      `;
    }).join('');

    // When 15th Christ candle is hidden behind the altar: stone arch screen + preserved warm amber glow!
    veilG.innerHTML = state.christPhase === 'hidden'
      ? `<circle cx="300" cy="44" r="44" fill="url(#tbHiddenWarmth)"/>
         <path d="M272,78 L272,34 Q300,14 328,34 L328,78 Z" fill="#1c1916" stroke="#b98032" stroke-width="2"/>
         <circle cx="300" cy="46" r="6" fill="#e89a2e" fill-opacity="0.55"/>`
      : '';

    gridEl.innerHTML = CANDLES.map((c) => {
      const isLit = c.isChrist ? true : state.lit.has(c.order);
      const isHidden = c.isChrist && state.christPhase === 'hidden';
      const cls = isHidden ? 'is-hidden' : (isLit ? 'is-lit' : '');
      const tag = c.isChrist ? '15★' : String(c.order);
      const stTxt = c.isChrist ? (isHidden ? '제단 뒤 숨김(온기 보존)' : '켜짐') : (isLit ? '켜짐' : '꺼짐');
      return `<button type="button" class="cc-tb-cbtn ${cls}" data-candle-btn="${c.order}" aria-pressed="${isLit}" aria-label="${c.order}번 초 ${stTxt}">${tag}</button>`;
    }).join('');

    let ritualLine = '';
    if (state.christPhase === 'hidden') {
      ritualLine = `<strong>제단 뒤 숨김 단계 (호박색 온기 보존):</strong> ${MISERERE_BEATS[state.miserereIdx]}`;
    } else if (state.christPhase === 'returned') {
      ritualLine = `<strong>빛의 귀환 완료:</strong> 어둠 속 시편 51편(미제레레) 묵상이 끝나고, 꺼지지 않았던 15번째 그리스도의 초가 다시 제단 정점 위로 환하게 걸어 나왔어요.`;
    } else if (disciplesOut === 14) {
      ritualLine = `<strong>14자루 소등 완료:</strong> 제자들을 상징하는 양쪽 14자루가 모두 꺼지고, 정점의 15번째 그리스도의 초만 홀로 타오르고 있어요.`;
    } else {
      ritualLine = `<strong>현재 조도 단계 (${15 - disciplesOut}/15 · --tenebrae-lux: ${lux.toFixed(2)}):</strong> 양쪽 아래 끝에서부터 번갈아 ${disciplesOut}자루가 꺼졌어요.`;
    }
    statusEl.innerHTML = ritualLine;

    if (state.mode === 'kid') {
      captionEl.innerHTML = `
        <div>성주간 밤 성당에서는 노래가 한 편 끝날 때마다 삼각 촛대의 양쪽 아래부터 촛불을 하나씩 꺼 나가요. 하지만 맨 꼭대기 15번째 촛불만큼은 절대 입으로 불어 끄지 않고 제단 뒤에 살짝 숨겨 두었다가 다시 환하게 모셔 나와요!</div>
        <div class="cc-tb-q">관찰 질문: 14개의 초가 다 꺼진 뒤 15번째 꼭대기 초가 제단 뒤로 숨었을 때, 돌 가리개 뒤쪽에는 어떤 빛깔의 온기가 남아 있나요?</div>
      `;
    } else {
      captionEl.innerHTML = `
        <div>테네브레(Tenebrae, ‘어둠’) 전례의 삼각 촛대(hercia)는 시편이 끝날 때마다 양쪽 아래 끝부터 14자루를 차례로 소등해요. 마지막 15번째 그리스도의 초는 불을 끄지 않고 제단 뒤 그늘에 잠시 숨겼다가, 시편 51편(미제레레) 묵상 뒤 다시 환하게 걸어 나오며 부활의 희망을 드러내요.</div>
      `;
    }

    if (typeof options.onStateChange === 'function') options.onStateChange({ lux, disciplesOut, christPhase: state.christPhase });
  }

  function toggleIndividualCandle(order) {
    clearTimers();
    if (order === 15) {
      if (state.christPhase === 'hidden') {
        state.christPhase = 'returned';
        render();
      } else {
        startHideAndReturnSequence();
      }
      return;
    }
    state.christPhase = 'lit';
    if (state.lit.has(order)) state.lit.delete(order);
    else state.lit.add(order);
    render();
  }

  container.addEventListener('click', (e) => {
    if (e.target.closest('[data-role="next-btn"]')) {
      const nextToSnuff = CANDLES.find((c) => !c.isChrist && state.lit.has(c.order));
      if (nextToSnuff) {
        clearTimers();
        state.christPhase = 'lit';
        state.lit.delete(nextToSnuff.order);
        render();
      } else if (state.christPhase === 'hidden') {
        clearTimers();
        state.christPhase = 'returned';
        render();
      } else {
        startHideAndReturnSequence();
      }
      return;
    }
    if (e.target.closest('[data-role="reset-btn"]')) {
      clearTimers();
      state.lit = new Set(CANDLES.map((c) => c.order));
      state.christPhase = 'lit';
      state.miserereIdx = 0;
      render();
      return;
    }
    const cbtn = e.target.closest('[data-candle-btn]');
    if (cbtn) {
      toggleIndividualCandle(Number(cbtn.dataset.candleBtn));
      return;
    }
    if (e.target.closest('[data-role="mode-btn"]')) {
      state.mode = state.mode === 'kid' ? 'docent' : 'kid';
      render();
    }
  });

  hearseSvg.addEventListener('click', (e) => {
    const g = e.target.closest('[data-svg-candle]');
    if (g) toggleIndividualCandle(Number(g.dataset.svgCandle));
  });

  const onGlobalMode = (ev) => {
    if (ev.detail && ev.detail.mode) {
      state.mode = ev.detail.mode === 'kid' ? 'kid' : 'docent';
      render();
    }
  };
  window.addEventListener('cc-widget-mode', onGlobalMode);

  render();
  return {
    setMode(mode) { state.mode = mode === 'kid' ? 'kid' : 'docent'; render(); },
    getState() { return { lux: computeLux(), litCount: state.lit.size, christPhase: state.christPhase }; },
    destroy() { clearTimers(); window.removeEventListener('cc-widget-mode', onGlobalMode); container.innerHTML = ''; }
  };
}

export default mountTenebraeHearse;
