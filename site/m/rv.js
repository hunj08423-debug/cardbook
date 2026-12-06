// 한 장면 검수(christculture.net/m/play.html)
// - 누구에게나: '자세히 → 근거와 검토'에 전공자 검토 상태(근거 확인, 검수로 고친 곳, 고친 기록)를 보여 줘요.
// - 검수자 링크로 들어온 기기에서만: 오른쪽 '검수' 단추, 자막 위 질문 표시, 검수 칸.
// 서버는 /api/review/hj/... (worker/review/hj.js)예요. play.html은 window.HJ로 이 파일과 이어져요.
(() => {
  'use strict';
  const HJ = window.HJ;
  if (!HJ || !HJ.players || !HJ.players.length) return;
  const API = '/api/review/hj/';
  const $ = (s, r = document) => r.querySelector(s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const QS = new URLSearchParams(location.search);
  let IS_RV = false;
  try { IS_RV = localStorage.getItem('hj-rv') === '1'; } catch (e) { IS_RV = false; }
  if (!document.querySelector('link[href^="rv.css"]')) {
    const l = document.createElement('link');
    l.rel = 'stylesheet'; l.href = 'rv.css?v=1';
    document.head.appendChild(l);
  }

  const KIND = { '성경': 'bible', '유물': 'thing', '논문': 'paper' };
  const FIXK = ['edit', 'both', 'wording'];
  const day = d => { const m = String(d || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? `${+m[1]}.${+m[2]}.${+m[3]}` : esc(d); };

  // 자막 속 말 찾기: 줄바꿈 막는 빈칸, 보이지 않는 글자는 무시해요(서버 shorts.js와 같아요).
  const reEsc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const norm = s => String(s == null ? '' : s).replace(/[⁠​-‍﻿­]/g, '').replace(/[\s ]+/g, ' ').trim();
  function looseRe(mark) {
    const cs = [...norm(mark)];
    return cs.length ? new RegExp(cs.map(c => (c === ' ' ? '[\\s\\u00a0]+' : reEsc(c))).join('[\\u2060\\u200b-\\u200d\\ufeff\\u00ad]*'), 'g') : null;
  }
  function capHtml(t, marks) {
    const spans = [];
    for (const mk of marks || []) {
      const re = looseRe(mk);
      if (!re) continue;
      let m;
      while ((m = re.exec(t))) { spans.push([m.index, m.index + m[0].length]); if (!m[0].length) re.lastIndex++; }
    }
    spans.sort((a, b) => a[0] - b[0]);
    let out = '', last = 0;
    for (const [a, b] of spans) {
      if (a < last) continue;
      out += esc(t.slice(last, a)) + `<mark class="rv-mark">${esc(t.slice(a, b))}</mark>`;
      last = b;
    }
    return out + esc(t.slice(last));
  }

  const S = { me: null, view: {}, open: false, p: null, beat: 0, cm: false, cmSent: false, draft: {}, err: '' };

  async function call(path, body) {
    const post = body !== undefined;
    const r = await fetch(API + path, {
      method: post ? 'POST' : 'GET', credentials: 'same-origin', cache: 'no-store',
      headers: post ? { 'x-review': '1', 'content-type': 'application/json' } : { 'x-review': '1' },
      body: post ? JSON.stringify(body) : undefined
    });
    let j = {};
    try { j = await r.json(); } catch (e) { j = {}; }
    if (r.status === 401 && j.code === 'rv-login') { signOut(); throw new Error(j.error || '검수자 링크로 다시 들어와 주세요.'); }
    if (!r.ok || !j.ok) throw new Error(j.error || '문제가 생겼어요. 잠시 뒤 다시 해 주세요.');
    return j;
  }

  // ---------- 누구에게나: '자세히'의 검토 상태 ----------
  const PUB = new Map();
  async function pubOf(id) {
    if (S.view[id]) return S.view[id].pub;
    const c = PUB.get(id);
    if (c && Date.now() - c.at < 60e3) return c.data;
    let data = null;
    try {
      const r = await fetch(API + 'state?id=' + encodeURIComponent(id));
      const j = await r.json();
      if (r.ok && j.ok) data = { checks: j.checks || {}, lines: j.lines || [] };
    } catch (e) { data = null; }
    PUB.set(id, { at: Date.now(), data });
    return data;
  }
  const basisBeats = d => d.beats.map((b, i) => i).filter(i => d.beats[i].g != null && (d.basis || []).some(x => x.g === d.beats[i].g));

  let sheetSeq = 0, lastP = null;
  function renderPub(p, data) {
    const box = $('#shB');
    if (!box) return;
    const d = p.d, checks = (data && data.checks) || {}, lines = (data && data.lines) || [];
    const bIdx = basisBeats(d);
    const seen = new Set(bIdx.filter(i => (checks[i] || []).length || lines.some(l => l.beat === i)));
    const fixed = new Set(lines.filter(l => FIXK.includes(l.kind)).map(l => l.beat));
    const rv = box.querySelector('p.rv');
    if (rv && (seen.size || lines.length)) {
      rv.classList.add('rv-live');
      rv.innerHTML = `<b>검토 중</b> · 자막 ${bIdx.length}개 가운데 ${seen.size}개를 전공자가 확인했어요${fixed.size ? ` · 검수로 고친 곳 ${fixed.size}곳` : ''}<br>`
        + '‘근거가 맞아요’ 확인은 전공자가 누르는 대로 바로 남고, 고친 곳은 운영자가 근거를 확인한 뒤 반영해요.'
        + (lines.length ? `<ul class="rv-log">${lines.slice().reverse().map(l => `<li><b>${day(l.date)}</b> · ${esc(l.text)}${l.srcs && l.srcs.length ? ` (근거: ${esc(l.srcs.join(' · '))})` : ''}</li>`).join('')}</ul>` : '');
    }
    for (const i of bIdx) {
      const li = box.querySelector('#bs-' + d.beats[i].g);
      if (!li) continue;
      const ck = checks[i] || [], ls = lines.filter(l => l.beat === i);
      let h = '';
      if (ck.length) h += `<p class="rvb">✓ 전공자 ${ck.length}분이 근거를 확인했어요 · ${esc(ck.join(', '))}</p>`;
      if (ls.some(l => FIXK.includes(l.kind))) h += '<p class="rvb">검수로 고친 자막이에요.</p>';
      else if (ls.some(l => l.kind === 'confirm')) h += '<p class="rvb">✓ 전공자가 지금 자막이 맞다고 확인했어요.</p>';
      const add = [...new Set(ls.flatMap(l => l.srcs || []))];
      if (add.length) h += `<p class="rvb add">검수로 더한 출처: ${esc(add.join(' · '))}</p>`;
      if (IS_RV && S.me) h += `<button type="button" class="rv-mini" data-rvgo="${i}">이 자막 검수하기</button>`;
      if (h) (li.lastElementChild || li).insertAdjacentHTML('beforeend', h);
    }
  }
  window.HJrv = {
    async sheet(p) {
      const seq = ++sheetSeq;
      lastP = p;
      let data = null;
      try { data = await pubOf(p.d.id); } catch (e) { data = null; }
      if (seq !== sheetSeq || $('#sheet').hidden) return;
      renderPub(p, data);
    }
  };
  const shEl = $('#sheet');
  if (shEl) {
    shEl.addEventListener('click', e => {
      const b = e.target.closest('[data-rvgo]');
      if (b && lastP && IS_RV && S.me) openRv(lastP, Number(b.dataset.rvgo));
    });
  }

  if (!IS_RV) return;

  // ---------- 검수자 ----------
  const ICON = '<svg viewBox="0 0 24 24"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L20 20"/><path d="M7.8 10.6l1.9 1.9 3.4-3.6"/></svg>';
  let RVS = null, BODY = null;

  function signOut() {
    if (!IS_RV) return;
    IS_RV = false;
    try { localStorage.removeItem('hj-rv'); } catch (e) { /* 그만 */ }
    if (S.open) closeRv();
    for (const p of HJ.players) {
      if (p._rvBtn) p._rvBtn.remove();
      if (p._rvChip) p._rvChip.remove();
      if (p._rvTag) p._rvTag.remove();
      p._rvBtn = null;
    }
    HJ.toast('검수자 모드가 꺼졌어요 · 받으신 링크로 다시 들어와 주세요');
  }

  const LOADING = new Map();
  function ensureView(id, force) {
    if (!force && S.view[id]) return Promise.resolve(S.view[id]);
    if (LOADING.has(id)) return LOADING.get(id);
    const pr = call('short?id=' + encodeURIComponent(id))
      .then(j => { S.view[id] = j; return j; })
      .finally(() => LOADING.delete(id));
    LOADING.set(id, pr);
    return pr;
  }

  function openOf(id) {
    const v = S.view[id];
    if (v) {
      const wait = v.questions.filter(q => !q.my && !q.full);
      const asks = v.questions.filter(q => q.my && q.dec && q.dec.asked).length + Object.values(v.cAsks || {}).filter(x => x.asked).length;
      return { n: wait.length, a: asks, beats: wait.map(q => q.beat) };
    }
    const m = S.me || { open: {}, asks: {}, qbeats: {} };
    return { n: m.open[id] || 0, a: m.asks[id] || 0, beats: m.qbeats[id] || [] };
  }

  function refresh(p) {
    if (!p || !p._rvBtn) return;
    const o = openOf(p.d.id), k = o.n + o.a;
    const bd = p._rvBtn.querySelector('.bdg');
    bd.hidden = !k;
    bd.textContent = String(k);
    p._rvBtn.setAttribute('aria-label', `${p.d.title} 검수 칸 열기${o.n ? ` · 여쭙는 질문 ${o.n}개` : ''}${o.a ? ` · 운영자가 여쭌 것 ${o.a}개` : ''}`);
    const b = p.d.beats[p.i];
    p._rvChip.hidden = S.open || !b || !!b.verse || !!b.q || !o.beats.includes(p.i);
    const v = S.view[p.d.id];
    p._rvTag.hidden = !v || !v.pub.lines.some(l => l.beat === p.i && FIXK.includes(l.kind));
  }

  function openRv(p, beat) {
    if (!IS_RV || !p || !p._rvBtn) return;
    const sh = $('#sheet');
    if (sh && !sh.hidden) sh.hidden = true;
    const n = p.d.beats.length;
    const want = Number.isInteger(beat) && beat >= 0 ? beat : (p.i >= 0 ? p.i : 0);
    S.p = p; S.open = true; S.cm = false; S.cmSent = false; S.err = '';
    S.beat = Math.min(n - 1, Math.max(0, want));
    p.pause();
    if (p.i !== S.beat || p.el.classList.contains('done')) { p.el.classList.remove('done'); p.go(S.beat); p.pause(); }
    p._rvBtn.setAttribute('aria-pressed', 'true');
    refresh(p);
    RVS.hidden = false;
    RVS.querySelector('.rvs-in').scrollTop = 0;
    render();
    const x = RVS.querySelector('.rv-x');
    if (x) x.focus({ preventScroll: true });
    ensureView(p.d.id, true).then(() => { if (S.open && S.p === p) render(); refresh(p); })
      .catch(e => { if (S.open && S.p === p) { S.err = e.message; render(); } });
  }

  function closeRv() {
    if (!S.open) return;
    S.open = false;
    RVS.hidden = true;
    const p = S.p;
    if (p && p._rvBtn) { p._rvBtn.setAttribute('aria-pressed', 'false'); refresh(p); }
    if (HJ.active) HJ.active.resume();
    if (p && p._rvBtn) p._rvBtn.focus({ preventScroll: true });
  }

  function goBeat(nb) {
    const p = S.p;
    if (!p || nb < 0 || nb >= p.d.beats.length) return;
    S.beat = nb; S.cm = false; S.cmSent = false; S.err = '';
    p.el.classList.remove('done');
    p.go(nb);
    p.pause();
    render();
    RVS.querySelector('.rvs-in').scrollTop = 0;
  }

  // ---------- 검수 칸 그리기 ----------
  const rid = key => 'rvrp-' + String(key).replace(/[^a-z0-9]/gi, '-');
  function thumbOf(d, b) {
    const m = d.media && d.media[b.m];
    return m ? (m.type === 'img' ? m.src : m.poster || '') : '';
  }
  function chipsHtml(d, basis, lines) {
    const src = {};
    (d.sources || []).forEach(s => { src[s.id] = s; });
    const chip = id => {
      const s = src[id];
      if (!s) return '';
      const lab = `<b class="k ${KIND[s.kind] || ''}">${esc(s.kind)}</b>${esc(s.short)}`;
      return s.u ? `<a href="${esc(s.u)}" target="_blank" rel="noopener">${lab}&nbsp;↗</a>` : `<span>${lab}</span>`;
    };
    const add = [...new Set(lines.flatMap(l => l.srcs || []))];
    const h = (basis.s || []).map(chip).join('') + add.map(x => `<span><b class="k rv">검수</b>${esc(x)}</span>`).join('');
    return h ? `<p class="rv-chips">${h}</p>` : '';
  }
  function canSend(q) {
    const a = S.draft[`ans|${q.id}`] || {};
    if (a.pick == null) return false;
    if (a.pick === 'own' && !String(a.note || '').trim()) return false;
    const o = a.pick !== 'own' ? q.opts[a.pick] : null;
    return (o && o.keep) || !!String(a.src || '').trim() || !!a.nosrc;
  }
  function needsSrc(q) {
    const a = S.draft[`ans|${q.id}`] || {};
    const o = a.pick != null && a.pick !== 'own' ? q.opts[a.pick] : null;
    return a.pick != null && !(o && o.keep);
  }
  function repBox(key, label, hint, placeholder) {
    const dr = S.draft[`rep|${key}`] || '';
    return `<label class="rv-f" for="${rid(key)}">${label} <span>${hint}</span></label>`
      + `<textarea id="${rid(key)}" data-d="rep|${esc(key)}" placeholder="${esc(placeholder)}">${esc(dr)}</textarea>`
      + `<div class="rv-row" style="margin-top:10px"><button type="button" class="rv-btn main" data-a="rep" data-k="${esc(key)}" ${dr.trim() ? '' : 'disabled'}>덧붙이기</button></div>`;
  }
  function formHtml(q) {
    const a = S.draft[`ans|${q.id}`] || {};
    const need = needsSrc(q);
    let h = `<p class="rv-blind">${q.n ? `먼저 답한 분이 ${q.n}분 있어요(받는 답 ${q.cap}개 중 ${q.n}개). 그분들의 답과 근거는 내 답을 보낸 뒤에 보여요.`
      : `아직 답한 분이 없어요. 첫 답이 돼요(받는 답 ${q.cap}개).`}</p>`;
    const opts = q.opts.map((o, k) => [k, o.label]).concat([['own', '제 생각은 달라요 · 말로 답할게요']]);
    h += opts.map(([k, l]) => `<button type="button" class="rv-opt" data-a="pick" data-q="${esc(q.id)}" data-v="${k}" aria-pressed="${String(a.pick) === String(k)}"><span class="dot"></span><span>${esc(l)}</span></button>`).join('');
    if (a.pick != null) {
      h += `<label class="rv-f" for="rvq-n-${esc(q.id)}">${a.pick === 'own' ? '말씀해 주세요' : '한마디 <span>(적지 않아도 돼요)</span>'}</label>`
        + `<textarea id="rvq-n-${esc(q.id)}" data-d="ans|${esc(q.id)}|note">${esc(a.note || '')}</textarea>`
        + `<label class="rv-f" for="rvq-s-${esc(q.id)}">근거나 자료 <span class="${need ? 'need' : ''}">${need ? '(고치자는 답에는 꼭 필요해요)' : '(적지 않아도 돼요)'}</span></label>`
        + `<input type="text" id="rvq-s-${esc(q.id)}" data-d="ans|${esc(q.id)}|src" value="${esc(a.src || '')}" placeholder="예: 논문 이름과 쪽, 기관 자료 주소">`;
      if (need) h += `<label class="rv-cb"><input type="checkbox" id="rvq-x-${esc(q.id)}" data-d="ans|${esc(q.id)}|nosrc" ${a.nosrc ? 'checked' : ''}><span>지금은 자료가 없어요</span></label>`;
      h += `<p class="rv-warn" data-warn="${esc(q.id)}" ${need && !String(a.src || '').trim() && !a.nosrc ? '' : 'hidden'}>고치자는 답은 근거가 있어야 반영돼요. 자료가 당장 없으면 ‘지금은 자료가 없어요’를 눌러 주세요.</p>`;
    }
    return h + `<div class="rv-row" style="margin-top:12px"><button type="button" class="rv-btn main" data-a="send" data-q="${esc(q.id)}" ${canSend(q) ? '' : 'disabled'}>이 답 보내기</button></div>`;
  }
  function sentHtml(q) {
    const m = q.my, dec = q.dec || {};
    let h = `<div class="rv-sent"><p><b>보냈어요</b> · <span class="rv-st t-${esc(dec.tone || 'wait')}">${esc(dec.status || '운영자가 살펴보는 중')}</span></p>`
      + `<p class="rv-small">고르신 답: ${esc(m.label)}${m.src ? ` · 근거: ${esc(m.src)}` : m.nosrc ? ' · 근거 없이 보냄' : ''}</p>`
      + (m.note ? `<p class="rv-small">“${esc(m.note)}”</p>` : '')
      + (q.full ? `<p class="rv-small">받는 답이 다 모였어요(${q.n}/${q.cap}). 이제 다른 검수자 화면에서는 이 질문이 내려가요.</p>` : '')
      + (dec.msg && !dec.asked ? `<p class="rv-msg">운영자가 보낸 말: “${esc(dec.msg)}”</p>` : '') + '</div>';
    if (dec.asked) h += `<div class="rv-ask"><span class="rv-lab">운영자가 여쭤요</span><p>“${esc(dec.msg)}”</p><p class="rv-small">아래 ‘한마디 덧붙이기’로 답해 주세요.</p></div>`;
    h += `<span class="rv-lab" style="margin-top:14px">이제 다른 전공자들의 답도 보여요</span><p class="rv-small">${q.n}분이 답했어요${q.n > 1 ? ` · ${q.groups.length > 1 ? '의견이 갈려요' : '의견이 모였어요'}` : ''}</p>`;
    for (const g of q.groups) {
      h += `<div class="rv-g"><b>${esc(g.label)}</b><span class="n">${g.n}분</span>${g.mine ? '<span class="rv-me">내 답</span>' : ''}</div>`;
      h += g.list.map(a => `<div class="rv-a"><span class="who">${esc(a.who)}</span><span class="${a.src ? 'src' : 'nosrc'}">${a.src ? `근거: ${esc(a.src)}`
        : a.nosrc ? '근거 없음 · 지금은 자료가 없다고 하셨어요' : '근거를 적지 않았어요'}</span>${a.note ? `<span class="note">“${esc(a.note)}”</span>` : ''}</div>`).join('');
    }
    h += q.reps.map(r => `<p class="rv-small">내가 덧붙인 말 · “${esc(r.text)}”</p>`).join('');
    if (!dec.final) h += repBox(`q:${q.id}`, '한마디 덧붙이기', '(다른 답을 보고 더할 근거나 생각이 있으면)', '예: 원 논문에는 …라고 적혀 있어요');
    return h;
  }
  function qHtml(q, b) {
    let h = `<div class="rv-q"><span class="rv-lab">이 자막에 여쭙는 질문</span><h3>${esc(q.head)}</h3><p class="rv-t" style="font-size:15.5px">${capHtml(b.t, [q.mark])}</p>`;
    if (q.srcs.length || q.why) {
      h += `<div class="rv-src"><span class="rv-lab" style="color:var(--ink2)">자료가 말하는 것</span>`
        + q.srcs.map(s => `<div class="rv-sr"><span>${s.u ? `<a href="${esc(s.u)}" target="_blank" rel="noopener">${esc(s.who)}&nbsp;↗</a>` : esc(s.who)}</span><b>${esc(s.says)}</b></div>`).join('')
        + (q.why ? `<p class="rv-why">${esc(q.why)}</p>` : '') + '</div>';
    }
    return h + (q.my ? sentHtml(q) : formHtml(q)) + '</div>';
  }

  function html() {
    const p = S.p, d = p.d, i = S.beat, b = d.beats[i], v = S.view[d.id];
    const basis = b.g != null ? (d.basis || []).find(x => x.g === b.g) : null;
    const lines = v ? v.pub.lines.filter(l => l.beat === i) : [];
    const qs = v ? v.questions.filter(q => q.beat === i) : [];
    const thumb = thumbOf(d, b);
    let h = `<div class="rv-hd"><span class="rv-k">검수자 칸</span>`
      + `<button type="button" class="rv-nav" data-a="prev" ${i === 0 ? 'disabled' : ''} aria-label="이전 자막">‹</button>`
      + `<span class="rv-no">자막 ${i + 1} / ${d.beats.length}</span>`
      + `<button type="button" class="rv-nav" data-a="next" ${i === d.beats.length - 1 ? 'disabled' : ''} aria-label="다음 자막">›</button>`
      + `<span class="sp"></span><button type="button" class="rv-x" data-a="close">닫기</button></div>`;
    if (S.err) h += `<p class="rv-err" role="alert">${esc(S.err)}</p>`;
    h += `<div class="rv-cap">${thumb ? `<img src="${esc(thumb)}" alt="">` : ''}<div><p class="rv-ttl">${esc(d.title)}${b.verse ? ' · 성경 구절' : b.q ? ' · 생각해 보기' : ''}</p>`
      + `<p class="rv-t">${capHtml(b.t, qs.map(q => q.mark))}</p>${b.ref ? `<p class="rv-ref">${esc(b.ref)}</p>` : ''}`
      + `${lines.some(l => FIXK.includes(l.kind)) ? '<span class="rv-tag">검수로 고친 자막</span>' : ''}</div></div>`;
    const test = S.me && S.me.me && S.me.me.test;
    if (basis) {
      const ck = v ? (v.pub.checks[i] || []) : [];
      const my = v ? v.myChecks.find(x => x.beat === i) : null;
      h += `<div class="rv-box"><span class="rv-lab">근거</span><p class="rv-why">${esc(basis.t)}</p>${chipsHtml(d, basis, lines)}</div>`
        + `<div class="rv-ck"><p>${ck.length ? `전공자 ${ck.length}분이 이 근거가 맞다고 확인했어요 · ${esc(ck.join(', '))}` : '아직 이 근거를 확인한 분이 없어요.'}</p>`
        + `<div class="rv-row"><button type="button" class="rv-btn ${my ? 'on' : ''}" data-a="check" aria-pressed="${!!my}" ${v ? '' : 'disabled'}>`
        + `${my ? (my.removed ? '운영자가 기록에서 뺀 확인이에요 · 지우기' : '근거가 맞다고 확인했어요 · 되돌리기') : '근거가 맞아요'}</button>`
        + `<button type="button" class="rv-btn plain" data-a="cm" aria-expanded="${S.cm}">고칠 곳이 있어요</button></div>`
        + (my && !my.removed && test ? '<p class="rv-note">시험용 링크라 이 확인은 공개 기록에 남지 않아요.</p>' : '') + '</div>';
    } else {
      h += `<div class="rv-box"><p class="rv-why">${b.q ? '생각해 볼 거리 질문이라 따로 근거가 없어요. 의견은 남길 수 있어요.' : '이 자막에는 따로 적어 둔 근거가 없어요. 의견은 남길 수 있어요.'}</p></div>`
        + `<div class="rv-row" style="margin-top:10px"><button type="button" class="rv-btn plain" data-a="cm" aria-expanded="${S.cm}">이 화면에 의견 남기기</button></div>`;
    }
    // 자막 의견
    const cms = v ? (v.comments[i] || []) : [];
    const others = cms.filter(c => !c.mine && c.open), mine = cms.filter(c => c.mine);
    const ask = v && v.cAsks ? v.cAsks[i] : null;
    if (S.cmSent) h += '<p class="rv-ok" role="status">의견을 보냈어요. ‘내 검수’에서 어떻게 되는지 볼 수 있어요.</p>';
    if (ask) {
      h += `<div class="rv-ask"><span class="rv-lab">${ask.asked ? '이 자막에 남기신 의견에 운영자가 여쭤요' : '운영자가 여쭌 말'}</span><p>“${esc(ask.msg)}”</p>`
        + ask.reps.map(r => `<p class="rv-small">내가 덧붙인 말 · “${esc(r.text)}”</p>`).join('')
        + repBox(`c:${d.id}:${i}`, '한마디 덧붙이기', '(근거나 생각을 더해 주세요)', '예: 이 기록은 …에 실려 있어요') + '</div>';
    }
    if (mine.length) {
      h += `<div class="rv-sec"><span class="rv-lab">이 자막에 내가 남긴 의견</span>` + mine.map(c => `<div class="rv-cm"><span class="txt">“${esc(c.text)}”</span>`
        + `${c.src ? `<span class="src">근거: ${esc(c.src)}</span>` : ''}<div class="rv-row"><span class="rv-st t-${esc(c.tone)}">${esc(c.status)}</span>`
        + `${c.plusN ? `<span class="n">같은 생각 ${c.plusN}분</span>` : ''}</div>${c.msg && !c.open ? `<p class="rv-msg">운영자가 보낸 말: “${esc(c.msg)}”</p>` : ''}</div>`).join('') + '</div>';
    }
    if (S.cm) {
      const dr = S.draft[`cm|${d.id}|${i}`] || {};
      h += '<div class="rv-sec">';
      if (others.length) {
        h += `<span class="rv-lab">이 자막에 먼저 온 의견 ${others.length}개</span>` + others.map(c => `<div class="rv-cm"><span class="who">${esc(c.who)}</span><span class="txt">“${esc(c.text)}”</span>`
          + `${c.src ? `<span class="src">근거: ${esc(c.src)}</span>` : ''}<div class="rv-row"><span class="n">같은 생각 ${c.plusN}분</span>`
          + `<button type="button" class="rv-btn small ${c.myPlus ? 'on' : ''}" data-a="plus" data-c="${c.id}" aria-pressed="${c.myPlus}">${c.myPlus ? '같은 생각이라고 보냈어요 · 되돌리기' : '저도 같은 생각이에요'}</button></div></div>`).join('')
          + '<p class="rv-note">생각이 다르거나 더할 것이 있으면 아래에 적어 주세요.</p>';
      }
      h += `<label class="rv-f" for="rvcm-t">어떻게 고치면 좋을까요? 왜 그런지도 적어 주세요</label>`
        + `<textarea id="rvcm-t" data-d="cm|${esc(d.id)}|${i}|text" placeholder="예: ‘…’보다 ‘…’가 정확해요. 이 기록은 …">${esc(dr.text || '')}</textarea>`
        + `<label class="rv-f" for="rvcm-s">근거나 자료 <span>(사실을 고치자는 의견이면 꼭 적어 주세요)</span></label>`
        + `<input type="text" id="rvcm-s" data-d="cm|${esc(d.id)}|${i}|src" value="${esc(dr.src || '')}" placeholder="예: 논문 이름과 쪽, 기관 자료 주소">`
        + `<div class="rv-row" style="margin-top:12px"><button type="button" class="rv-btn main" data-a="cmsend" ${String(dr.text || '').trim() ? '' : 'disabled'}>의견 보내기</button>`
        + `<button type="button" class="rv-btn plain" data-a="cm">접기</button></div></div>`;
    }
    // 질문
    for (const q of qs) h += qHtml(q, b);
    if (!v) h += '<p class="rv-load">검수 칸을 불러오는 중이에요…</p>';
    // 질문이 있는 자막으로 건너가기
    const allQ = v ? v.questions : [];
    if (allQ.length) {
      const beats = [...new Set(allQ.map(q => q.beat))].sort((x, y) => x - y);
      h += `<div class="rv-jump"><span class="lab">질문이 있는 자막</span>` + beats.map(bt => {
        const sent = allQ.filter(q => q.beat === bt).every(q => q.my);
        return `<button type="button" data-a="jump" data-b="${bt}" aria-pressed="${bt === i}" class="${sent ? 'sent' : ''}">자막 ${bt + 1}${sent ? ' · 보냄' : ''}</button>`;
      }).join('') + '</div>';
    }
    if (test) h += '<p class="rv-note">시험용 링크예요. 남기신 것은 공개 기록에 남지 않아요.</p>';
    return h + '<p class="rv-foot"><a href="rv.html">내 검수 모두 보기 →</a></p>';
  }

  function render() {
    if (!S.open || !BODY) return;
    const ae = document.activeElement;
    const keep = ae && RVS.contains(ae) && ae.id ? { id: ae.id, s: ae.selectionStart, e: ae.selectionEnd } : null;
    BODY.innerHTML = html();
    if (keep) {
      const el = document.getElementById(keep.id);
      if (el) {
        el.focus({ preventScroll: true });
        try { if (keep.s != null) el.setSelectionRange(keep.s, keep.e); } catch (e) { /* 체크 칸 */ }
      }
    }
    sync();
  }

  // 글을 쓰는 동안에는 다시 그리지 않고, 단추가 눌릴 수 있는지만 고쳐요.
  function sync() {
    if (!S.open) return;
    const d = S.p.d, i = S.beat, v = S.view[d.id];
    RVS.querySelectorAll('[data-a="send"]').forEach(b => { const q = v && v.questions.find(x => x.id === b.dataset.q); b.disabled = !q || !canSend(q); });
    RVS.querySelectorAll('[data-warn]').forEach(w => {
      const q = v && v.questions.find(x => x.id === w.dataset.warn), a = S.draft[`ans|${w.dataset.warn}`] || {};
      w.hidden = !(q && needsSrc(q) && !String(a.src || '').trim() && !a.nosrc);
    });
    const cs = RVS.querySelector('[data-a="cmsend"]');
    if (cs) cs.disabled = !String((S.draft[`cm|${d.id}|${i}`] || {}).text || '').trim();
    RVS.querySelectorAll('[data-a="rep"]').forEach(b => { b.disabled = !String(S.draft[`rep|${b.dataset.k}`] || '').trim(); });
  }

  function onField(e) {
    const t = e.target, k = t.dataset && t.dataset.d;
    if (!k) return;
    const parts = k.split('|');
    if (parts[0] === 'rep') S.draft[k] = t.value;
    else {
      const key = parts.slice(0, -1).join('|'), f = parts[parts.length - 1];
      S.draft[key] = { ...(S.draft[key] || {}), [f]: t.type === 'checkbox' ? t.checked : t.value };
    }
    sync();
  }

  async function onClick(e) {
    if (e.target === RVS) { closeRv(); return; }
    const b = e.target.closest('[data-a]');
    if (!b || !RVS.contains(b) || b.disabled) return;
    const a = b.dataset.a, p = S.p, d = p.d, i = S.beat;
    if (a === 'close') { closeRv(); return; }
    if (a === 'prev' || a === 'next') { goBeat(i + (a === 'next' ? 1 : -1)); return; }
    if (a === 'jump') { goBeat(Number(b.dataset.b)); return; }
    if (a === 'cm') {
      S.cm = !S.cm; S.cmSent = false;
      render();
      if (S.cm) { const t = $('#rvcm-t'); if (t) t.focus(); }
      return;
    }
    if (a === 'pick') {
      const k = `ans|${b.dataset.q}`, cur = S.draft[k] || {}, val = b.dataset.v === 'own' ? 'own' : Number(b.dataset.v);
      S.draft[k] = { ...cur, pick: cur.pick === val ? null : val };
      render();
      return;
    }
    const v = S.view[d.id];
    let path, body;
    if (a === 'check') { const my = v && v.myChecks.find(x => x.beat === i); path = 'check'; body = { short: d.id, beat: i, on: !my }; }
    else if (a === 'plus') { path = 'plus'; body = { comment: Number(b.dataset.c), on: b.getAttribute('aria-pressed') !== 'true' }; }
    else if (a === 'cmsend') { const dr = S.draft[`cm|${d.id}|${i}`] || {}; path = 'comment'; body = { short: d.id, beat: i, text: dr.text || '', src: dr.src || '' }; }
    else if (a === 'send') {
      const q = b.dataset.q, dr = S.draft[`ans|${q}`] || {};
      path = 'answer';
      body = { qid: q, ...(dr.pick === 'own' ? { own: true } : { pick: dr.pick }), note: dr.note || '', src: dr.src || '', nosrc: !!dr.nosrc };
    } else if (a === 'rep') { const k = b.dataset.k; path = 'reply'; body = { key: k, text: S.draft[`rep|${k}`] || '' }; }
    else return;
    b.disabled = true;
    S.err = '';
    try {
      const j = await call(path, body);
      S.view[d.id] = j.view;
      if (a === 'cmsend') { delete S.draft[`cm|${d.id}|${i}`]; S.cm = false; S.cmSent = true; }
      if (a === 'send') { delete S.draft[`ans|${body.qid}`]; HJ.toast('답을 보냈어요 · 이제 다른 분들의 답도 보여요'); }
      if (a === 'rep') { delete S.draft[`rep|${body.key}`]; HJ.toast('덧붙였어요'); }
      if (a === 'check') HJ.toast(body.on ? '근거가 맞다고 남겼어요' : '확인을 되돌렸어요');
    } catch (err) {
      S.err = err.message;
    }
    if (S.open && S.p === p) render();
    refresh(p);
  }

  async function start() {
    try {
      S.me = await call('me');
    } catch (e) {
      if (IS_RV) HJ.toast('검수 정보를 불러오지 못했어요 · 잠시 뒤 다시 열어 주세요');
      return;
    }
    if (!IS_RV) return;
    // 검수 칸
    RVS = document.createElement('div');
    RVS.className = 'rvs'; RVS.id = 'rvSheet'; RVS.hidden = true;
    RVS.innerHTML = '<div class="rvs-in" role="dialog" aria-modal="true" aria-label="검수자 칸"><div class="rvs-body"></div></div>';
    BODY = RVS.querySelector('.rvs-body');
    ($('#phone') || document.body).appendChild(RVS);
    RVS.addEventListener('click', onClick);
    RVS.addEventListener('input', onField);
    RVS.addEventListener('change', onField);
    // 검수 칸이 열려 있는 동안 화살표·빈칸 키가 영상을 넘기지 않게
    window.addEventListener('keydown', e => {
      if (!S.open) return;
      e.stopPropagation();
      if (e.key === 'Escape') { e.preventDefault(); closeRv(); }
    }, true);
    // 편마다 '검수' 단추, 질문 표시, 고친 자막 표시
    for (const p of HJ.players) {
      const rail = $('.rail', p.el), cap = $('.cap', p.el);
      if (!rail || !cap) continue;
      const btn = document.createElement('button');
      btn.type = 'button'; btn.className = 'b-rv'; btn.setAttribute('aria-pressed', 'false');
      btn.innerHTML = `${ICON}<span>검수</span><i class="bdg" hidden></i>`;
      btn.addEventListener('click', () => openRv(p));
      rail.insertBefore(btn, rail.firstChild);
      const chip = document.createElement('button');
      chip.type = 'button'; chip.className = 'rv-chip'; chip.hidden = true; chip.textContent = '이 자막에 여쭙는 질문이 있어요';
      chip.addEventListener('click', e => { e.stopPropagation(); openRv(p); });
      cap.insertBefore(chip, cap.firstChild);
      const tag = document.createElement('span');
      tag.className = 'rv-fixed'; tag.hidden = true; tag.textContent = '검수로 고친 자막';
      cap.appendChild(tag);
      p._rvBtn = btn; p._rvChip = chip; p._rvTag = tag;
    }
    const P = Object.getPrototypeOf(HJ.players[0]);
    const oGo = P.go, oResume = P.resume, oEnter = P.enter;
    P.go = function (i) { oGo.call(this, i); refresh(this); };
    P.resume = function () { if (S.open) return undefined; return oResume.call(this); };
    P.enter = function () {
      oEnter.call(this);
      const p = this;
      ensureView(p.d.id).then(() => refresh(p)).catch(() => { /* 다음에 다시 */ });
    };
    HJ.players.forEach(refresh);
    if (HJ.active) ensureView(HJ.active.d.id).then(() => refresh(HJ.active)).catch(() => {});
    // rv.html의 ‘질문부터 보기’ · ‘답하러 가기’: play.html?s=편&rv=1(&b=자막 번호)
    if (QS.get('rv')) {
      const p = HJ.players.find(x => x.d.id === QS.get('s')) || HJ.active || HJ.players[0];
      const bq = QS.get('b');
      let beat = bq != null && bq !== '' ? Number(bq) : NaN;
      if (!Number.isInteger(beat)) { const o = openOf(p.d.id); beat = o.beats.length ? Math.min(...o.beats) : 0; }
      requestAnimationFrame(() => openRv(p, beat));
    }
  }
  start();
})();
