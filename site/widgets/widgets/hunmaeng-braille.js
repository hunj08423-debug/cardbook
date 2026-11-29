export function dotsToMask(dots) {
  let m = 0;
  for (const d of dots) if (d >= 1 && d <= 6) m |= 1 << (d - 1);
  return m;
}

export function maskToDots(mask) {
  const out = [];
  for (let d = 1; d <= 6; d++) if (mask & (1 << (d - 1))) out.push(d);
  return out;
}

export function maskToBrailleChar(mask) {
  return String.fromCodePoint(0x2800 + (mask & 0x3f));
}

export function mirrorMask(mask) {
  let m = 0;
  if (mask & 1) m |= 8;
  if (mask & 2) m |= 16;
  if (mask & 4) m |= 32;
  if (mask & 8) m |= 1;
  if (mask & 16) m |= 2;
  if (mask & 32) m |= 4;
  return m;
}

const CHO = [['ㄱ',[4]],['ㄴ',[1,4]],['ㄷ',[2,4]],['ㄹ',[5]],['ㅁ',[1,5]],['ㅂ',[4,5]],['ㅅ',[6]],['ㅈ',[4,6]],['ㅊ',[5,6]],['ㅋ',[1,2,4]],['ㅌ',[1,2,5]],['ㅍ',[1,4,5]],['ㅎ',[2,4,5]]];
const JUNG = [['ㅏ',[1,2,6],'아'],['ㅑ',[3,4,5],'야'],['ㅓ',[2,3,4],'어'],['ㅕ',[1,5,6],'여'],['ㅗ',[1,3,6],'오'],['ㅛ',[3,4,6],'요'],['ㅜ',[1,3,4],'우'],['ㅠ',[1,4,6],'유'],['ㅡ',[2,4,6],'으'],['ㅣ',[1,3,5],'이'],['ㅐ',[1,2,3,5],'애'],['ㅔ',[1,3,4,5],'에'],['ㅖ',[3,4],'예'],['ㅘ',[1,2,3,6],'와'],['ㅚ',[1,3,4,5,6],'외'],['ㅝ',[1,2,3,4],'워'],['ㅢ',[2,4,5,6],'의']];
const JONG = [['ㄱ',[1]],['ㄴ',[2,5]],['ㄷ',[3,5]],['ㄹ',[2]],['ㅁ',[2,6]],['ㅂ',[1,2]],['ㅅ',[3]],['ㅇ',[2,3,5,6]],['ㅈ',[1,3]],['ㅊ',[2,3]],['ㅋ',[2,3,5]],['ㅌ',[2,3,6]],['ㅍ',[2,5,6]],['ㅎ',[3,5,6]],['ㅆ',[3,4]]];
const ABBR = [['가',[1,2,4,6]],['나',[1,4]],['다',[2,4]],['마',[1,5]],['바',[4,5]],['사',[1,2,3]],['자',[4,6]],['카',[1,2,4]],['타',[1,2,5]],['파',[1,4,5]],['하',[2,4,5]],['억',[1,4,5,6]],['언',[2,3,4,5,6]],['얼',[2,3,4,5]],['연',[1,6]],['열',[1,2,5,6]],['영',[1,2,4,5,6]],['옥',[1,3,4,6]],['온',[1,2,3,5,6]],['옹',[1,2,3,4,5,6]],['운',[1,2,4,5]],['울',[1,2,3,4,6]],['은',[1,3,5,6]],['을',[2,3,4,6]],['인',[1,2,3,4,5]]];

const MASK_MAP = new Map();
const addRole = (dots, role) => {
  const k = dotsToMask(dots);
  if (!MASK_MAP.has(k)) MASK_MAP.set(k, []);
  MASK_MAP.get(k).push(role);
};
CHO.forEach(([c, d]) => addRole(d, `초성 ${c}`));
addRole([6], '된소리표');
JUNG.forEach(([v, d, s]) => addRole(d, `모음 ${v}(‘${s}’)`));
JONG.forEach(([c, d]) => addRole(d, `종성 ${c}`));
ABBR.forEach(([w, d]) => addRole(d, `약자 ‘${w}’`));
addRole([3, 6], '붙임표(모음 구분)');
addRole([4, 5, 6], '약자 ‘것’(⠸⠎) 첫 칸');
addRole([3, 4, 5, 6], '수표(숫자 시작)');

export function decodeCell(mask) {
  const m = mask & 0x3f;
  if (!m) return { mask: 0, char: '⠀', dots: [], roles: ['빈 칸 (점 없음)'] };
  return { mask: m, char: maskToBrailleChar(m), dots: maskToDots(m), roles: MASK_MAP.get(m) || [] };
}

export const PRESETS = [
  {
    id: 'sarang', word: '사랑', cells: [
      { dots: [1, 2, 3], label: '사 (약자)', abbrNote: '자주 쓰이는 ‘사’는 초성 ㅅ과 모음 ㅏ 두 칸 대신 약자 한 칸(1-2-3)으로 줄여 읽어요.' },
      { dots: [5], label: '초성 ㄹ' }, { dots: [1, 2, 6], label: '모음 ㅏ' }, { dots: [2, 3, 5, 6], label: '종성 ㅇ' }
    ]
  },
  {
    id: 'bit', word: '빛', cells: [
      { dots: [4, 5], label: '초성 ㅂ' }, { dots: [1, 3, 5], label: '모음 ㅣ' }, { dots: [2, 3], label: '종성 ㅊ' }
    ]
  },
  {
    id: 'malsseum', word: '말씀', cells: [
      { dots: [1, 5], label: '마 (약자)', abbrNote: '초성 ㅁ 뒤에 모음 ㅏ가 오면 ㅏ를 생략하고 ‘마’ 약자 한 칸(1-5)으로 줄여 읽어요.' },
      { dots: [2], label: '종성 ㄹ' }, { dots: [6], label: '된소리표' }, { dots: [6], label: '초성 ㅅ(→ㅆ)' },
      { dots: [2, 4, 6], label: '모음 ㅡ' }, { dots: [2, 6], label: '종성 ㅁ' }
    ]
  },
  {
    id: 'somang', word: '소망', cells: [
      { dots: [6], label: '초성 ㅅ' }, { dots: [1, 3, 6], label: '모음 ㅗ' },
      { dots: [1, 5], label: '마 (약자)', abbrNote: '받침 ㅇ이 붙는 ‘망’에서도 ‘마’ 약자(1-5)를 그대로 써서 칸 수를 아껴요.' },
      { dots: [2, 3, 5, 6], label: '종성 ㅇ' }
    ]
  },
  {
    id: 'eunhye', word: '은혜', cells: [
      { dots: [1, 3, 5, 6], label: '은 (약자)', abbrNote: '첫소리 ㅇ을 생략하고 모음 ㅡ와 받침 ㄴ을 합친 ‘은’ 약자 한 칸(1-3-5-6)으로 줄여 읽어요.' },
      { dots: [2, 4, 5], label: '초성 ㅎ' }, { dots: [3, 4], label: '모음 ㅖ' }
    ]
  }
];

const STYLE_ID = 'cc-w-braille-style';
const CSS = `.cc-hb{--bg:#fbf8f1;--ink:#221e19;--ln:#d8cebc;--ac:#8f5b1e;--cd:#f3ede0;--pl:#e7decb;font-family:"Pretendard","Noto Serif KR",system-ui,sans-serif;color:var(--ink);background:var(--bg);border:1px solid var(--ln);border-radius:16px;padding:16px;box-sizing:border-box;max-width:100%;overflow-x:hidden}[data-theme="dark"] .cc-hb,.cc-hb[data-theme="dark"]{--bg:#191815;--ink:#f2ece1;--ln:#3a342c;--ac:#e2aa4a;--cd:#24201b;--pl:#2c3038}.cc-hb *,.cc-hb *::before,.cc-hb *::after{box-sizing:border-box}.cc-hb-r{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:10px}.cc-hb-r.bw{justify-content:space-between}.cc-hb-b{min-width:48px;min-height:48px;padding:8px 12px;border-radius:10px;border:1px solid var(--ln);background:var(--cd);color:var(--ink);font-size:.92rem;font-weight:600;cursor:pointer;touch-action:manipulation}.cc-hb-b.on,.cc-hb-b[aria-pressed="true"]{background:var(--ac);color:#fff;border-color:var(--ac)}.cc-hb-b:focus-visible,.cc-hb-d:focus-visible{outline:3px solid var(--ac);outline-offset:2px}.cc-hb-bd{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr));gap:14px;align-items:start;margin:10px 0}.cc-hb-pw{background:var(--pl);border:1px solid var(--ln);border-radius:14px;padding:14px;text-align:center}.cc-hb-pd{display:grid;grid-template-columns:repeat(2,minmax(60px,74px));gap:10px 18px;justify-content:center;margin:10px auto}.cc-hb-d{min-width:60px;min-height:60px;border-radius:50%;border:2px solid var(--ln);background:var(--bg);color:var(--ink);font-size:1rem;font-weight:700;cursor:pointer;touch-action:manipulation}.cc-hb-d.tg{border-style:dashed;border-color:var(--ac);border-width:2.5px}.cc-hb-d[aria-pressed="true"]{background:var(--ac);color:#fff;border-style:solid;border-color:var(--ac)}.cc-hb.mir .cc-hb-d[aria-pressed="true"]{box-shadow:inset 0 4px 8px rgba(0,0,0,.45)}.cc-hb-st{background:var(--cd);border:1px solid var(--ln);border-radius:12px;padding:12px}.cc-hb-svg{width:100%;max-height:84px;height:auto;display:block;margin-bottom:8px}.cc-hb-cs{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}.cc-hb.mir .cc-hb-cs{flex-direction:row-reverse}.cc-hb-cb{min-width:48px;min-height:48px;padding:6px 10px;border-radius:8px;border:1px solid var(--ln);background:var(--bg);color:var(--ink);cursor:pointer;font-size:.86rem;font-weight:600}.cc-hb-cb.cur{border:2px solid var(--ac);background:var(--pl)}.cc-hb-ro{background:var(--cd);border:1px solid var(--ln);border-radius:10px;padding:10px 12px;margin-bottom:10px;font-size:.93rem;line-height:1.55;overflow-wrap:anywhere}.cc-hb-nt{background:var(--cd);border-left:4px solid var(--ac);border-radius:8px;padding:12px 14px;line-height:1.62;font-size:.95rem;word-break:keep-all;overflow-wrap:anywhere}.cc-hb-q{margin-top:8px;font-weight:700;color:var(--ac)}`;

export function mountHunmaengBraille(container, options = {}) {
  if (typeof document !== 'undefined' && !document.getElementById(STYLE_ID)) {
    const s = document.createElement('style');
    s.id = STYLE_ID;
    s.textContent = CSS;
    document.head.appendChild(s);
  }
  const state = {
    presetIdx: 0, cellIdx: 0, mask: dotsToMask(PRESETS[0].cells[0].dots),
    mirror: false, mode: options.mode === 'kid' ? 'kid' : 'docent'
  };
  const showMode = options.showLocalModeToggle !== false;

  container.innerHTML = `<div class="cc-hb" data-widget-root="kor2-parkduseong"><div class="cc-hb-r bw"><strong>1926 『훈맹정음』 6점 한글 점자 타각기</strong>${showMode ? '<button type="button" class="cc-hb-b" data-role="mode" aria-pressed="false">아이와 함께</button>' : ''}</div><div class="cc-hb-r" role="group" aria-label="검증 단어 프리셋">${PRESETS.map((p, i) => `<button type="button" class="cc-hb-b" data-preset="${i}">${p.word} (${p.cells.length}칸)</button>`).join('')}</div><div class="cc-hb-r" role="group" aria-label="아연판 반전 및 조작"><button type="button" class="cc-hb-b" data-role="mirror" aria-pressed="false">뒷면 아연판 타각면(우→좌 거울상) 뒤집기</button><button type="button" class="cc-hb-b" data-role="fill">현재 칸 정답 채우기</button><button type="button" class="cc-hb-b" data-role="clear">패드 비우기</button></div><div class="cc-hb-bd"><div class="cc-hb-pw"><div data-role="ptitle" style="font-weight:700;font-size:.9rem"></div><div class="cc-hb-pd" data-role="pad" role="group" aria-label="6점 점자 타각 패드"></div><div class="cc-hb-r" style="justify-content:center;margin-bottom:0"><button type="button" class="cc-hb-b" data-step="-1">이전 칸</button><button type="button" class="cc-hb-b" data-step="1">다음 칸</button></div></div><div class="cc-hb-st"><div data-role="stitle" style="font-weight:700;font-size:.9rem;margin-bottom:6px"></div><svg class="cc-hb-svg" data-s="plate" viewBox="0 0 360 80" aria-hidden="true"></svg><div class="cc-hb-cs" data-role="cbtns" role="group" aria-label="단어 칸별 선택"></div></div></div><div class="cc-hb-ro" aria-live="polite" data-role="readout"></div><div class="cc-hb-nt" aria-live="polite" data-role="caption"></div></div>`;

  const $ = (sel) => container.querySelector(sel);
  const rootEl = $('.cc-hb');
  const mirrorBtn = $('[data-role="mirror"]');
  const modeBtn = $('[data-role="mode"]');

  function render() {
    const preset = PRESETS[state.presetIdx];
    const targetCell = preset.cells[state.cellIdx];
    const targetMask = dotsToMask(targetCell.dots);
    const decoded = decodeCell(state.mask);
    rootEl.classList.toggle('mir', state.mirror);
    mirrorBtn.setAttribute('aria-pressed', String(state.mirror));
    mirrorBtn.textContent = state.mirror ? '읽는 앞면(좌→우 양각)으로 돌아가기' : '뒷면 아연판 타각면(우→좌 거울상) 뒤집기';

    if (modeBtn) {
      const kid = state.mode === 'kid';
      modeBtn.setAttribute('aria-pressed', String(kid));
      modeBtn.textContent = kid ? '도록 기본으로 보기' : '아이와 함께';
    }
    container.querySelectorAll('[data-preset]').forEach((b, i) => {
      const on = i === state.presetIdx;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', String(on));
    });

    const layout = state.mirror ? [4, 1, 5, 2, 6, 3] : [1, 4, 2, 5, 3, 6];
    $('[data-role="ptitle"]').textContent = state.mirror ? '찍는 뒷면 (거울상: 왼열 4·5·6 / 오른열 1·2·3)' : '읽는 앞면 (표준: 왼열 1·2·3 / 오른열 4·5·6)';
    $('[data-role="pad"]').innerHTML = layout.map((d) => {
      const on = Boolean(state.mask & (1 << (d - 1)));
      const tg = Boolean(targetMask & (1 << (d - 1)));
      return `<button type="button" class="cc-hb-d${tg ? ' tg' : ''}" data-dot="${d}" aria-pressed="${on}" aria-label="${d}번 점 ${on ? '켜짐' : '꺼짐'}">${d}</button>`;
    }).join('');

    const svgCells = state.mirror ? [...preset.cells].reverse() : preset.cells;
    const xStart = Math.max(12, (360 - svgCells.length * 52) / 2);
    const pts = [[14, 18], [14, 40], [14, 62], [32, 18], [32, 40], [32, 62]];
    $('[data-s="plate"]').innerHTML = `<rect x="4" y="4" width="352" height="72" rx="10" fill="${state.mirror ? '#464d59' : '#efe5cf'}" stroke="#9d8d72"/>` +
      svgCells.map((c, vi) => {
        const oi = state.mirror ? preset.cells.length - 1 - vi : vi;
        const cur = oi === state.cellIdx;
        const vm = state.mirror ? mirrorMask(cur ? state.mask : dotsToMask(c.dots)) : (cur ? state.mask : dotsToMask(c.dots));
        const x0 = xStart + vi * 52;
        return `<rect x="${x0 + 2}" y="8" width="42" height="64" rx="6" fill="${cur ? 'rgba(226,170,74,0.22)' : 'none'}" stroke="${cur ? '#d69427' : 'transparent'}" stroke-width="2"/>` +
          pts.map(([dx, dy], bit) => {
            const lit = Boolean(vm & (1 << bit));
            return `<circle cx="${x0 + dx}" cy="${dy}" r="${lit ? 5.6 : 3.6}" fill="${lit ? (state.mirror ? '#ffd480' : '#8f5b1e') : 'none'}" stroke="${lit ? '#5e3a10' : '#9d8d72'}" stroke-width="1.4"/>`;
          }).join('');
      }).join('');

    const fUni = preset.cells.map((c) => maskToBrailleChar(dotsToMask(c.dots))).join('');
    const bUni = [...preset.cells].reverse().map((c) => maskToBrailleChar(mirrorMask(dotsToMask(c.dots)))).join('');
    $('[data-role="stitle"]').textContent = state.mirror ? `‘${preset.word}’ 아연판 뒷면 타각 순서 (우→좌: ${bUni})` : `‘${preset.word}’ 앞면 촉독 순서 (좌→우: ${fUni})`;
    $('[data-role="cbtns"]').innerHTML = preset.cells.map((c, i) => `<button type="button" class="cc-hb-cb${i === state.cellIdx ? ' cur' : ''}" data-cidx="${i}">${i + 1}칸 ${maskToBrailleChar(dotsToMask(c.dots))} · ${c.label}</button>`).join('');

    const mirCh = maskToBrailleChar(mirrorMask(state.mask));
    $('[data-role="readout"]').innerHTML = `<div><strong>실시간 판독:</strong> <span style="font-size:1.22rem">${decoded.char}</span> (점: ${decoded.dots.length ? decoded.dots.join('-') : '없음'} · 거울상: ${mirCh}) → <strong>${decoded.roles.join(' / ')}</strong></div><div><strong>따라 찍기 (${state.cellIdx + 1}/${preset.cells.length}칸 · ${targetCell.label}):</strong> 목표 점 <strong>${targetCell.dots.join('-')}번</strong> ${state.mask === targetMask ? '— 정확히 일치해요!' : '— 점선 번호를 눌러 맞춰 보세요.'}</div>`;

    const baseNote = targetCell.abbrNote || '1926년 박두성 선생은 첫소리 ‘ㅇ’을 생략하고 초성은 오른쪽·아래, 종성은 왼쪽·아래에 배정해 손끝 피로를 줄였어요.';
    const mirNote = state.mirror ? '1957년 완간된 한글 점자 성경 아연판 2,381장은 모두 뒷면에서 오른쪽부터 왼쪽으로 좌우를 뒤집어(1↔4, 2↔5, 3↔6) 한 점씩 새겼어요.' : '';
    $('[data-role="caption"]').innerHTML = state.mode === 'kid'
      ? `<div>손끝으로 읽는 한글 점자는 여섯 개의 볼록한 점으로 모든 소리를 담아요. ${baseNote} ${mirNote}</div><div class="cc-hb-q">관찰 질문: ‘뒷면 아연판 타각면 뒤집기’를 누르면 1번 점과 4번 점의 자리가 어떻게 바뀌는지 살펴볼까요?</div>`
      : `<div>${baseNote} ${mirNote}</div>`;
    if (options.onStateChange) options.onStateChange({ ...state, decoded });
  }

  container.addEventListener('click', (e) => {
    const d = e.target.closest('[data-dot]');
    if (d) { state.mask ^= 1 << (+d.dataset.dot - 1); render(); return; }
    const p = e.target.closest('[data-preset]');
    if (p) { state.presetIdx = +p.dataset.preset; state.cellIdx = 0; state.mask = dotsToMask(PRESETS[state.presetIdx].cells[0].dots); render(); return; }
    const cb = e.target.closest('[data-cidx]');
    if (cb) { state.cellIdx = +cb.dataset.cidx; state.mask = dotsToMask(PRESETS[state.presetIdx].cells[state.cellIdx].dots); render(); return; }
    const st = e.target.closest('[data-step]');
    if (st) {
      const len = PRESETS[state.presetIdx].cells.length;
      state.cellIdx = (state.cellIdx + (+st.dataset.step) + len) % len;
      state.mask = dotsToMask(PRESETS[state.presetIdx].cells[state.cellIdx].dots);
      render(); return;
    }
    if (e.target.closest('[data-role="mirror"]')) { state.mirror = !state.mirror; render(); return; }
    if (e.target.closest('[data-role="fill"]')) { state.mask = dotsToMask(PRESETS[state.presetIdx].cells[state.cellIdx].dots); render(); return; }
    if (e.target.closest('[data-role="clear"]')) { state.mask = 0; render(); return; }
    if (e.target.closest('[data-role="mode"]')) { state.mode = state.mode === 'kid' ? 'docent' : 'kid'; render(); }
  });

  const onMode = (ev) => { if (ev.detail?.mode) { state.mode = ev.detail.mode === 'kid' ? 'kid' : 'docent'; render(); } };
  window.addEventListener('cc-widget-mode', onMode);
  render();
  return {
    setMode(m) { state.mode = m === 'kid' ? 'kid' : 'docent'; render(); },
    getState() { return { ...state, decoded: decodeCell(state.mask) }; },
    destroy() { window.removeEventListener('cc-widget-mode', onMode); container.innerHTML = ''; }
  };
}

export default mountHunmaengBraille;
