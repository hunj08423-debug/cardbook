export const HEXACHORD = [
  { step: 1, syl: 'Ut', modern: '도 (C4)', hz: 261.63, interval: '으뜸 시작음', latin: 'Ut queant laxis', ko: '당신의 종들이 느긋한 목소리로', xp: 18, yp: 62, sx: 61, sy: 211, waveR: 38, color: '#c6862e' },
  { step: 2, syl: 'Re', modern: '레 (D4)', hz: 293.66, interval: 'Ut–Re 온음', latin: 'Resonare fibris', ko: '목청껏 울려 노래할 수 있도록', xp: 36, yp: 58, sx: 122, sy: 197, waveR: 34, color: '#be7a2a' },
  { step: 3, syl: 'Mi', modern: '미 (E4)', hz: 329.63, interval: 'Mi–Fa 핵심 반음 아래 마디', latin: 'Mira gestorum', ko: '당신이 행하신 놀라운 일들을', xp: 33, yp: 28, sx: 112, sy: 95, waveR: 30, color: '#c94f38', semitone: true },
  { step: 4, syl: 'Fa', modern: '파 (F4)', hz: 349.23, interval: 'Mi–Fa 핵심 반음 위 마디 (절반 보폭!)', latin: 'Famuli tuorum', ko: '당신의 종들이 찬양하게 하소서', xp: 50, yp: 19, sx: 170, sy: 65, waveR: 28, color: '#d4573b', semitone: true },
  { step: 5, syl: 'Sol', modern: '솔 (G4)', hz: 392.00, interval: 'Fa–Sol 온음', latin: 'Solve polluti', ko: '더럽혀진 입술의 허물을', xp: 68, yp: 27, sx: 231, sy: 92, waveR: 24, color: '#3e7b8a' },
  { step: 6, syl: 'La', modern: '라 (A4)', hz: 440.00, interval: 'Sol–La 온음', latin: 'Labii reatum', ko: '깨끗이 풀어 주소서 (성 요한 찬미가)', xp: 83, yp: 42, sx: 282, sy: 143, waveR: 21, color: '#466999' }
];

const STYLE_ID = 'cc-w-guido-style';
const CSS = `.cc-gh{--bg:#fbf8f1;--ink:#231f1a;--mut:#665c4f;--ln:#d9cfbd;--ac:#a84c32;--gd:#b98223;--cd:#f3ede0;font-family:"Pretendard","Noto Serif KR",system-ui,sans-serif;color:var(--ink);background:var(--bg);border:1px solid var(--ln);border-radius:16px;padding:16px;box-sizing:border-box;max-width:100%;overflow-x:hidden}[data-theme="dark"] .cc-gh,.cc-gh[data-theme="dark"]{--bg:#191815;--ink:#f2ece1;--mut:#b5aa98;--ln:#3a342c;--ac:#e27356;--gd:#e3ad46;--cd:#24201b}.cc-gh *,.cc-gh *::before,.cc-gh *::after{box-sizing:border-box}.cc-gh-r{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:10px}.cc-gh-r.bw{justify-content:space-between}.cc-gh-b{min-width:48px;min-height:48px;padding:8px 12px;border-radius:10px;border:1px solid var(--ln);background:var(--cd);color:var(--ink);font-size:.92rem;font-weight:600;cursor:pointer;touch-action:manipulation}.cc-gh-b.on,.cc-gh-b[aria-pressed="true"]{background:var(--ac);color:#fff;border-color:var(--ac)}.cc-gh-b.sm{border-color:var(--ac)}.cc-gh-b:focus-visible,.cc-gh-hit:focus-visible{outline:3px solid var(--gd);outline-offset:2px}.cc-gh-ly{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,250px),1fr));gap:14px;align-items:center;margin:10px 0}.cc-gh-hb{position:relative;width:100%;max-width:340px;margin:0 auto;overflow:hidden;border-radius:14px;border:1px solid var(--ln);background:#efe6d4}[data-theme="dark"] .cc-gh .cc-gh-hb,.cc-gh[data-theme="dark"] .cc-gh-hb{background:#23201b}.cc-gh-svg{width:100%;height:auto;display:block}.cc-gh-hit{position:absolute;min-width:48px;min-height:48px;width:48px;height:48px;transform:translate(-50%,-50%);border-radius:50%;border:2px solid transparent;background:transparent;cursor:pointer;padding:0;touch-action:manipulation}.cc-gh-hit.on{border-color:var(--ac);box-shadow:0 0 0 3px rgba(212,87,59,.24)}.cc-gh-st{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,130px),1fr));gap:8px}.cc-gh-wv{transform-origin:center;animation:ccGhPulse 1.5s ease-out infinite}@keyframes ccGhPulse{0%{opacity:.85;transform:scale(.82)}100%{opacity:0;transform:scale(1.55)}}@media (prefers-reduced-motion:reduce){.cc-gh-wv{animation:none;opacity:.45}}.cc-gh-ch{background:var(--cd);border:1px solid var(--ln);border-radius:10px;padding:12px 14px;margin-bottom:10px;line-height:1.58;overflow-wrap:anywhere}.cc-gh-nt{background:var(--cd);border-left:4px solid var(--gd);border-radius:8px;padding:12px 14px;line-height:1.62;font-size:.95rem;word-break:keep-all;overflow-wrap:anywhere}.cc-gh-q{margin-top:8px;font-weight:700;color:var(--gd)}`;

function createCathedralEngine() {
  let ctx = null;
  let conv = null;
  function playTone(hz, dur = 0.85) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!ctx) {
      ctx = new AC();
      const len = Math.floor(ctx.sampleRate * 1.6);
      const buf = ctx.createBuffer(2, len, ctx.sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const data = buf.getChannelData(ch);
        let prev = 0;
        for (let i = 0; i < len; i++) {
          prev = prev * 0.78 + (Math.random() * 2 - 1) * 0.22;
          data[i] = prev * Math.pow(1 - i / len, 2.8) * 0.36;
        }
      }
      conv = ctx.createConvolver();
      conv.buffer = buf;
      conv.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume();
    const now = ctx.currentTime;
    const flt = ctx.createBiquadFilter();
    flt.type = 'lowpass';
    flt.frequency.setValueAtTime(1080, now);
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.22, now + 0.055);
    env.gain.exponentialRampToValueAtTime(0.0008, now + dur);

    [['sine', hz, 1], ['triangle', hz, 0.28], ['sine', hz * 2, 0.06]].forEach(([tp, f, g]) => {
      const o = ctx.createOscillator();
      const gn = ctx.createGain();
      o.type = tp;
      o.frequency.setValueAtTime(f, now);
      gn.gain.value = g;
      o.connect(gn);
      gn.connect(flt);
      o.start(now);
      o.stop(now + dur + 0.04);
    });
    flt.connect(env);
    env.connect(ctx.destination);
    if (conv) env.connect(conv);
  }
  return { playTone, close() { if (ctx) { ctx.close(); ctx = null; } } };
}

export function mountGuidoHand(container, options = {}) {
  if (typeof document !== 'undefined' && !document.getElementById(STYLE_ID)) {
    const s = document.createElement('style');
    s.id = STYLE_ID;
    s.textContent = CSS;
    document.head.appendChild(s);
  }
  const audio = createCathedralEngine();
  let seqTimer = null;
  const state = {
    activeIdx: 2,
    muted: true,
    playingSeq: false,
    mode: options.mode === 'kid' ? 'kid' : 'docent'
  };
  const showMode = options.showLocalModeToggle !== false;

  container.innerHTML = `<div class="cc-gh" data-widget-root="mus-guido"><div class="cc-gh-r bw"><strong>귀도의 손(Manus Guidonis) 6음 계이름 & 반음 체험기</strong><div class="cc-gh-r" style="margin-bottom:0"><button type="button" class="cc-gh-b" data-role="mute-btn" aria-pressed="false">소리 켜기 (현재 무음)</button>${showMode ? '<button type="button" class="cc-gh-b" data-role="mode" aria-pressed="false">아이와 함께</button>' : ''}</div></div><div class="cc-gh-r"><button type="button" class="cc-gh-b" data-role="seq" aria-pressed="false">찬미가 첫머리 순차 재생 (Ut→La)</button></div><div class="cc-gh-ly"><div class="cc-gh-hb"><svg class="cc-gh-svg" viewBox="0 0 340 340" aria-hidden="true"><path d="M98,322 C76,292 48,256 40,224 C32,196 46,184 64,194 C78,202 88,218 96,226 L96,94 C96,74 124,74 126,94 L128,176 L152,54 C154,34 184,34 186,54 L186,174 L214,68 C218,48 246,50 246,70 L242,184 L268,116 C274,98 298,104 294,124 L276,228 C270,272 246,304 218,322 Z" fill="#f6ead3" stroke="#8a7253" stroke-width="2.5" stroke-linejoin="round"/><path d="M114,238 Q168,218 238,244 M126,272 Q176,256 226,278" fill="none" stroke="#bda582" stroke-width="1.6" stroke-linecap="round"/><polyline points="61,211 122,197 112,95 170,65 231,92 282,143" fill="none" stroke="#b98223" stroke-width="2" stroke-dasharray="4 4"/><path d="M112,95 Q140,56 170,65" fill="none" stroke="#c94f38" stroke-width="4" stroke-linecap="round"/><g data-s="waves"></g><g data-s="joints"></g></svg>${HEXACHORD.map((n, i) => `<button type="button" class="cc-gh-hit" data-joint="${i}" style="left:${n.xp}%;top:${n.yp}%" aria-label="왼손 마디 ${n.step}단계 ${n.syl} ${n.modern}"></button>`).join('')}</div><div><div style="font-size:.84rem;color:var(--mut);margin-bottom:8px">왼손 손바닥 마디 또는 계이름 버튼을 눌러 보세요 (붉은 호 = 유일한 반음 계단 Mi–Fa)</div><div class="cc-gh-st" role="group" aria-label="6음 헥사코드 계이름 선택">${HEXACHORD.map((n, i) => `<button type="button" class="cc-gh-b${n.semitone ? ' sm' : ''}" data-sbtn="${i}">${n.step}. ${n.syl} · ${n.modern}${n.semitone ? ' [반음]' : ''}</button>`).join('')}</div></div></div><div class="cc-gh-ch" aria-live="polite" data-role="chant"></div><div class="cc-gh-nt" aria-live="polite" data-role="caption"></div></div>`;

  const $ = (sel) => container.querySelector(sel);
  const muteBtn = $('[data-role="mute-btn"]');
  const seqBtn = $('[data-role="seq"]');
  const modeBtn = $('[data-role="mode"]');

  const stopSeq = () => { if (seqTimer) { clearInterval(seqTimer); seqTimer = null; } state.playingSeq = false; };
  const trigger = (idx, sound = true) => {
    state.activeIdx = idx;
    if (sound && !state.muted) audio.playTone(HEXACHORD[idx].hz, 0.9);
    render();
  };

  function render() {
    const cur = HEXACHORD[state.activeIdx];
    muteBtn.setAttribute('aria-pressed', String(!state.muted));
    muteBtn.textContent = state.muted ? '소리 켜기 (현재 무음)' : '소리 끄기 (성당 배음 켜짐)';
    seqBtn.setAttribute('aria-pressed', String(state.playingSeq));
    seqBtn.textContent = state.playingSeq ? '순차 재생 멈추기' : '찬미가 첫머리 순차 재생 (Ut→La)';
    if (modeBtn) {
      const kid = state.mode === 'kid';
      modeBtn.setAttribute('aria-pressed', String(kid));
      modeBtn.textContent = kid ? '도록 기본으로 보기' : '아이와 함께';
    }

    $('[data-s="waves"]').innerHTML = `<circle cx="${cur.sx}" cy="${cur.sy}" r="${cur.waveR}" fill="none" stroke="${cur.color}" stroke-width="2.2" stroke-opacity="0.55"/><circle cx="${cur.sx}" cy="${cur.sy}" r="${(cur.waveR * 1.45).toFixed(1)}" fill="none" stroke="${cur.color}" stroke-width="1.6" stroke-opacity="0.32"/><circle class="cc-gh-wv" style="transform-origin:${cur.sx}px ${cur.sy}px" cx="${cur.sx}" cy="${cur.sy}" r="${cur.waveR}" fill="none" stroke="${cur.color}" stroke-width="2.5"/>`;
    $('[data-s="joints"]').innerHTML = HEXACHORD.map((n, i) => `<circle cx="${n.sx}" cy="${n.sy}" r="${i === state.activeIdx ? 11 : 8}" fill="${i === state.activeIdx ? n.color : '#fffdf8'}" stroke="${n.semitone ? '#c94f38' : '#7c6548'}" stroke-width="${i === state.activeIdx ? 3 : 2}"/>`).join('');

    container.querySelectorAll('[data-joint]').forEach((b, i) => b.classList.toggle('on', i === state.activeIdx));
    container.querySelectorAll('[data-sbtn]').forEach((b, i) => {
      const on = i === state.activeIdx;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', String(on));
    });

    $('[data-role="chant"]').innerHTML = `<div><strong>선택 마디:</strong> ${cur.step}단계 <strong>${cur.syl}</strong> — ${cur.modern} · <strong>${cur.hz.toFixed(2)} Hz</strong> (${cur.interval})</div><div><strong>성 요한 찬미가 첫 구절:</strong> <em>“<strong>${cur.syl}</strong>${cur.latin.slice(cur.syl.length)}”</em> — ${cur.ko}</div>`;
    const semi = cur.semitone
      ? '지금 짚으신 Mi(미)와 Fa(파) 사이는 여섯 음 가운데 유일하게 계단 높이가 절반뿐인 ‘반음’ 자리여서 중세 수도사들이 가장 주의 깊게 익혔어요.'
      : '11세기 귀도 다레초는 낯선 성가도 쉽게 부를 수 있도록 성 요한 찬미가 여섯 구절의 첫 음절(Ut·Re·Mi·Fa·Sol·La)을 왼손 마디에 새겼어요.';
    $('[data-role="caption"]').innerHTML = state.mode === 'kid'
      ? `<div>내 왼손 손바닥이 걸어 다니는 악보가 되었어요! 높은 음으로 올라갈수록 손마디 둘레의 물결 고리가 더 촘촘해지고 빛깔도 맑아져요. ${semi}</div><div class="cc-gh-q">관찰 질문: 검지 윗마디(Mi)와 중지 윗마디(Fa)를 잇는 붉은 다리를 번갈아 눌러 볼까요? 다른 계단보다 음높이 간격이 어떻게 느껴지나요?</div>`
      : `<div>${semi} 소리를 켜지 않아도 파동 반지름과 색온도 변화로 음높이와 반음 계단을 한눈에 비교할 수 있어요.</div>`;
    if (options.onStateChange) options.onStateChange({ ...state, note: cur });
  }

  container.addEventListener('click', (e) => {
    const j = e.target.closest('[data-joint]');
    if (j) { stopSeq(); trigger(+j.dataset.joint, true); return; }
    const sb = e.target.closest('[data-sbtn]');
    if (sb) { stopSeq(); trigger(+sb.dataset.sbtn, true); return; }
    if (e.target.closest('[data-role="mute-btn"]')) {
      state.muted = !state.muted;
      if (!state.muted) audio.playTone(HEXACHORD[state.activeIdx].hz, 0.75);
      render(); return;
    }
    if (e.target.closest('[data-role="seq"]')) {
      if (state.playingSeq) { stopSeq(); render(); }
      else {
        state.playingSeq = true;
        let i = 0;
        trigger(0, true);
        seqTimer = setInterval(() => {
          i += 1;
          if (i >= HEXACHORD.length) { stopSeq(); render(); return; }
          trigger(i, true);
        }, 950);
      }
      return;
    }
    if (e.target.closest('[data-role="mode"]')) { state.mode = state.mode === 'kid' ? 'docent' : 'kid'; render(); }
  });

  const onMode = (ev) => { if (ev.detail?.mode) { state.mode = ev.detail.mode === 'kid' ? 'kid' : 'docent'; render(); } };
  const onMute = (ev) => { if (typeof ev.detail?.muted === 'boolean') { state.muted = ev.detail.muted; render(); } };
  window.addEventListener('cc-widget-mode', onMode);
  window.addEventListener('cc-widget-mute', onMute);
  render();
  return {
    setMode(m) { state.mode = m === 'kid' ? 'kid' : 'docent'; render(); },
    setMuted(mu) { state.muted = Boolean(mu); render(); },
    getState() { return { ...state, note: HEXACHORD[state.activeIdx] }; },
    destroy() { stopSeq(); audio.close(); window.removeEventListener('cc-widget-mode', onMode); window.removeEventListener('cc-widget-mute', onMute); container.innerHTML = ''; }
  };
}

export default mountGuidoHand;
