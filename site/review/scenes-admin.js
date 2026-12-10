// 성경 장면 카드 검수 운영자 화면: christculture.net/review/scenes.html
// 2026-12-10 · 지훈님 '검수 문제는 검수 기능을 지난번처럼 틀로 만들어 놓읍시다' · Claude
// 한 장면 운영자 화면(hanjang.js)을 그대로 본떴어요. 다른 점: 서버 /api/review/admin/sc/, 영상의 한 줄 대신 카드의 문장, 편 대신 장면 카드.
// 같은 질문·같은 문장에 온 답과 의견을 묶음으로 모아 보고, 묶음마다 한 번 정해요.
// 정하면 검수 서버가 GitHub의 site/bible/data/scenes/<장>.json(문장)과 검수 기록(site/data/reviews.json의 scenes 칸)을 커밋 하나로 고쳐요.
(() => {
  'use strict';
  const app = document.getElementById('app');
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const when = iso => {
    const d = new Date(iso);
    return isNaN(d) ? '' : `${d.getMonth() + 1}월 ${d.getDate()}일 ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  };
  const uniq = a => [...new Set(a.filter(Boolean))];
  const mailto = (bcc, subject, body) => `mailto:?${bcc && bcc.length ? `bcc=${encodeURIComponent(bcc.join(','))}&` : ''}subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body.replace(/\n/g, '\r\n'))}`;

  let ST = null;
  const V = {
    tab: 'wait', sel: '', mode: {}, grp: {}, to: {}, msg: {}, src: {}, word: {}, prev: {}, sure: '', busy: false, flash: null,
    p: { label: '', greet: '', field: 'arch', all: true, shorts: [], test: false }, made: null,
    q: { text: '', checked: '', report: null, saved: false }
  };

  async function api(path, body) {
    const opt = body === undefined
      ? { method: 'GET', headers: { 'x-review': '1' } }
      : { method: 'POST', headers: { 'x-review': '1', 'content-type': 'application/json' }, body: JSON.stringify(body) };
    const r = await fetch('/api/review/admin/' + path, { credentials: 'same-origin', ...opt });
    let j = {};
    try { j = await r.json(); } catch (e) { j = {}; }
    if (r.status === 401 && j.code === 'login') { ST = null; login(); throw new Error('login'); }
    if (!r.ok || !j.ok) throw new Error(j.error || '문제가 생겼어요. 잠시 뒤 다시 해 주세요.');
    return j;
  }
  async function reload() {
    ST = await api('sc/state');
    document.getElementById('reload').hidden = false;
    document.getElementById('logout').hidden = false;
  }

  // ---------- 작은 도구 ----------
  const reEsc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const norm = s => String(s == null ? '' : s).replace(/[⁠​-‍﻿­]/g, '').replace(/[\s ]+/g, ' ').trim();
  function hl(text, mark) {
    const t = String(text || ''), cs = [...norm(mark)];
    if (!cs.length) return esc(t);
    const re = new RegExp(cs.map(c => (c === ' ' ? '[\\s\\u00a0]+' : reEsc(c))).join('[\\u2060\\u200b-\\u200d\\ufeff\\u00ad]*'), 'g');
    let out = '', last = 0, m;
    while ((m = re.exec(t))) { out += esc(t.slice(last, m.index)) + `<mark>${esc(m[0])}</mark>`; last = m.index + m[0].length; if (!m[0].length) re.lastIndex++; }
    return out + esc(t.slice(last));
  }
  const shortOf = id => { const s = ST.shorts.find(x => x.id === id); return s ? { ...s, title: s.kick ? `${s.kick} · ${s.title}` : s.title, beats: s.beats || [] } : { id, title: id, beats: [] }; };
  // 장면 번호 'gen-001-3' → 카드 쪽 주소 '/bible/scenes/#GEN.1.3'
  const cardUrl = id => { const m = /^([0-9a-z]{2,3})-(\d{3})-(\d{1,2})$/.exec(String(id || '')); return '/bible/scenes/' + (m ? `#${m[1].toUpperCase()}.${Number(m[2])}.${Number(m[3])}` : ''); };
  const B = (act, v, label, cls, extra) => `<button type="button" class="btn ${cls || ''}" data-act="${act}" data-v="${esc(v)}" ${V.busy ? 'disabled' : ''} ${extra || ''}>${label}</button>`;
  const isFinal = d => d && (d.status === 'done' || d.status === 'declined');
  const OSTAT = d => (!d ? '기다림' : d.status === 'asked' ? '근거를 여쭘' : d.status === 'replied' ? '덧붙인 말이 옴' : d.status === 'busy' ? '처리하는 중'
    : d.status === 'declined' ? '반영하지 않음' : d.mode === 'keep' ? '확인함 남김' : d.mode === 'both' ? '함께 적음' : d.wording ? '표현 다듬음' : '반영함');
  const bid = b => b.id || b.key;
  const titleOf = b => `${shortOf(b.short).title} · 문장 ${b.beat + 1}${b.type === 'q' ? ` · ${b.q.name}` : ''}`;
  const isTest = b => (b.type === 'q' ? b.answers.length && b.answers.every(a => a.test) : b.test);

  // ---------- 화면 ----------
  function login(message) {
    document.getElementById('reload').hidden = true;
    document.getElementById('logout').hidden = true;
    app.innerHTML = `<form class="box stack" id="login" style="max-width:440px;margin:36px auto">
      <h1 style="font-size:26px">운영자 로그인</h1>
      <label class="f">비밀번호<input type="password" id="pw" autocomplete="current-password" required></label>
      ${message ? `<p class="err" role="alert">${esc(message)}</p>` : ''}
      <button class="btn" type="submit">로그인</button>
      <p class="small muted">카드 검수 대기함과 같은 비밀번호예요. 한 번 로그인하면 14일 동안 유지돼요.</p>
    </form>`;
    const pw = document.getElementById('pw');
    if (pw) pw.focus();
  }

  let flashTimer = 0;
  function render() {
    if (!ST) return;
    clearTimeout(flashTimer);
    if (V.flash && V.flash.kind === 'green') {
      const f = V.flash;
      flashTimer = setTimeout(() => { if (V.flash !== f) return; V.flash = null; const el = app.querySelector('.flash'); if (el) el.remove(); }, 5000);
    }
    const all = ST.bundles.filter(b => (b.type === 'q' ? b.answers.length || b.dec : true));
    const wait = all.filter(b => !isFinal(b.dec)).sort((x, y) => String(x.last).localeCompare(String(y.last)));
    const done = all.filter(b => isFinal(b.dec)).sort((x, y) => String(y.dec.decided || '').localeCompare(String(x.dec.decided || '')));
    const live = ST.checks.filter(c => !c.removed && !c.test).length;
    const tabs = [['wait', `기다리는 것 ${wait.length}`], ['done', `처리한 것 ${done.length}`], ['checks', `근거 확인 ${live}`], ['people', '검수자 링크'], ['questions', '질문']];
    let body;
    if (V.tab === 'wait') body = vBundles(wait);
    else if (V.tab === 'done') body = vBundles(done);
    else if (V.tab === 'checks') body = vChecks();
    else if (V.tab === 'people') body = vPeople();
    else body = vQuestions();
    app.innerHTML = `<div class="stack">
      ${V.flash ? `<div class="flash box ${V.flash.kind}" role="${V.flash.kind === 'red' ? 'alert' : 'status'}">${esc(V.flash.text)}</div>` : ''}
      ${!ST.setup.token ? '<p class="box orange small">GitHub 열쇠(GITHUB_TOKEN)가 아직 없어서, 정해도 문장에 반영할 수 없어요. 저장소의 REVIEW.md 설정 3단계를 해 주세요.</p>' : ''}
      <div class="row" role="group" aria-label="화면 고르기">${tabs.map(t => `<button type="button" class="btn small ${V.tab === t[0] ? '' : 'plain'}" data-act="tab" data-v="${t[0]}" aria-pressed="${V.tab === t[0]}">${esc(t[1])}</button>`).join('')}</div>
      ${body}</div>`;
  }

  // ---------- 묶음 ----------
  function vBundles(list) {
    if (!list.length) {
      return `<p class="box">${V.tab === 'wait' ? '기다리는 묶음이 없어요. ‘검수자 링크’에서 전공자께 보낼 링크를 만들 수 있어요.' : '아직 처리한 묶음이 없어요.'}</p>`;
    }
    const cur = list.find(b => bid(b) === V.sel) || list[0];
    V.sel = bid(cur);
    return `<div class="cols"><div class="stack s" id="list">${list.map(b => vRow(b, b === cur)).join('')}</div>
      <section class="box detail stack" id="detail" aria-label="고른 묶음">${vDetail(cur)}</section></div>`;
  }
  function vRow(b, on) {
    const d = b.dec, n = b.type === 'q' ? b.answers.length : b.comments.length;
    const sub = b.type === 'q'
      ? `답 ${n}/${b.q.cap}${n >= 2 ? (b.groups.length > 1 ? ' · 의견이 갈려요' : ' · 의견이 모였어요') : ''}`
      : `의견 ${n}개 · 같은 생각 ${b.comments.reduce((t, c) => t + c.plus, 0)}분`;
    const split = b.type === 'q' && b.groups.length > 1;
    return `<button type="button" class="item" data-act="sel" data-v="${esc(bid(b))}" aria-pressed="${on}">
      <span class="row" style="gap:6px"><span class="tag ${b.type === 'q' ? '' : 'orange'}">${b.type === 'q' ? '질문' : '문장 의견'}</span>
        <span class="tag ${isFinal(d) ? 'green' : d && d.status === 'replied' ? 'red' : 'gray'}">${esc(OSTAT(d))}</span>${isTest(b) ? '<span class="tag gray">시험</span>' : ''}</span>
      <span class="t">${esc(titleOf(b))}</span>
      <span class="small" style="${split ? 'color:var(--orange);font-weight:600' : 'color:var(--ink2)'}">${esc(sub)}</span></button>`;
  }

  function srcRows(list) {
    return (list || []).map(s => `<div class="src"><span>${s.u ? `<a href="${esc(s.u)}" target="_blank" rel="noopener">${esc(s.who)} ↗</a>` : esc(s.who)}</span><b>${esc(s.says || '')}</b></div>`).join('');
  }

  function defMsg(b, mode, g, wording) {
    const split = b.type === 'q' && b.groups.length > 1;
    if (mode === 'ask') return split ? '의견이 갈려서 정하기 전에 여쭤요. 근거로 삼으신 자료가 있으면 알려 주세요.' : '반영하기 전에 여쭤요. 근거로 삼으신 자료가 있으면 알려 주세요.';
    if (mode === 'decline') return '이번에는 문장을 그대로 두었어요. 자료를 더 찾아본 뒤 다시 여쭐게요. 고맙습니다.';
    if (mode === 'both') return '자료와 전공자 의견이 갈려서, 문장에 두 가지를 함께 적었어요. 고맙습니다.';
    if (b.type === 'c') return wording ? '의견을 바탕으로 문장의 표현을 다듬었어요. 고맙습니다.' : '의견을 바탕으로 문장을 고쳤어요. 고맙습니다.';
    if (!g) return '';
    if (g.keep) return '지금 문장이 맞다는 답을 따라 그대로 두고 ‘확인함’을 남겼어요. 고맙습니다.';
    return split ? '의견이 갈렸는데, 근거가 분명한 답을 따라 문장을 고쳤어요. 다른 답을 주신 분들도 고맙습니다.' : '답해 주신 대로 문장을 고쳤어요. 고맙습니다.';
  }

  // 지금 고른 방식으로 정할 때 필요한 것들
  function plan(b) {
    const k = b.key, isQ = b.type === 'q';
    const modes = isQ
      ? [['fix', '한 답으로 정하기', '근거가 분명한 답을 골라요']].concat(b.groups.length > 1 ? [['both', '갈린다고 함께 적기', '갈린다는 것을 문장에 그대로 적어요']] : [])
        .concat([['ask', '더 여쭙기', '정하기 전에 근거를 여쭤요'], ['decline', '반영하지 않기', '이번에는 그대로 둬요']])
      : [['fix', '고칠 문장 쓰기', '의견을 바탕으로 고쳐 써요'], ['ask', '더 여쭙기', '근거를 여쭤요'], ['decline', '반영하지 않기', '이번에는 그대로 둬요']];
    const mode = modes.some(m => m[0] === V.mode[k]) ? V.mode[k] : 'fix';
    const g = isQ ? b.groups.find(x => x.key === V.grp[k]) || null : null;
    const keep = isQ && mode === 'fix' && g && g.keep;
    const wording = !isQ && mode === 'fix' && !!V.word[k];
    const dk = `${k}|${mode}|${g ? g.key : ''}`;
    const defTo = isQ ? (mode === 'both' ? b.q.both || '' : g && g.to ? g.to : '') : b.now;
    const to = V.to[dk] != null ? V.to[dk] : defTo;
    const msg = V.msg[dk] != null ? V.msg[dk] : defMsg(b, mode, g, wording);
    const opSrc = V.src[dk] || '';
    const answerSrcs = isQ
      ? (mode === 'both' ? uniq([...(b.q.bothSrcs || []), ...b.answers.map(a => a.src)]) : g && !keep ? uniq(b.answers.filter(a => g.ids.includes(a.id)).map(a => a.src)) : [])
      : (wording ? [] : uniq(b.comments.map(c => c.src)));
    const needTo = (mode === 'fix' && !keep && (!isQ || g)) || mode === 'both';
    const needOp = mode === 'fix' && !keep && !wording && (isQ ? !!g && g.srcN === 0 : answerSrcs.length === 0);
    const srcs = mode === 'ask' || mode === 'decline' || keep || wording ? [] : uniq([...answerSrcs, opSrc.trim()]);
    const testOnly = isQ ? (mode === 'fix' && g ? g.test : mode === 'both' && b.answers.every(a => a.test)) : (mode === 'fix' && b.test);
    const sameTo = isQ ? norm(to) === norm(b.q.mark) : norm(to) === norm(b.now);
    const cant = (isQ && mode === 'fix' && !g) || (needTo && (!norm(to) || sameTo)) || !msg.trim() || (needOp && !opSrc.trim())
      || (mode !== 'ask' && mode !== 'decline' && testOnly) || (mode === 'both' && !srcs.length);
    return { modes, mode, g, keep, wording, dk, to, msg, opSrc, srcs, needTo, needOp, cant, testOnly };
  }

  function vDetail(b) {
    const d = b.dec, isQ = b.type === 'q', s = shortOf(b.short);
    let h = `<div class="row" style="justify-content:space-between"><span class="row" style="gap:6px"><span class="tag ${isQ ? '' : 'orange'}">${isQ ? '질문' : '문장 의견'}</span>
      <span class="tag ${isFinal(d) ? 'green' : 'gray'}">${esc(OSTAT(d))}</span>${isTest(b) ? '<span class="tag gray">시험</span>' : ''}</span>
      <button type="button" class="link small" data-act="tolist">목록 보기</button></div>
      <h2>${esc(titleOf(b))}</h2>
      <p class="small muted">${isQ ? '사실 고치기 · 운영자가 정하면 반영돼요' : '문장에 온 의견 · 같은 문장에 온 의견을 한데 모았어요'} · <a href="${esc(cardUrl(b.short))}" target="_blank" rel="noopener">카드에서 보기 ↗</a></p>
      <div class="box sand stack s"><h3>지금 문장 (문장 ${b.beat + 1} / ${s.beats.length})</h3><p class="quote">${isQ ? hl(b.now, b.q.mark) : esc(b.now)}</p></div>`;
    if (isQ) {
      const q = b.q, n = b.answers.length;
      h += `<div class="stack s"><h3>여쭌 것</h3><p><b>${esc(q.head)}</b></p>${srcRows(q.srcs)}${q.why ? `<p class="small muted">${esc(q.why)}</p>` : ''}</div>
        <div class="row"><b>${n}분이 답했어요</b><span class="small muted">(받는 답 ${q.cap}개 중 ${n}개)</span>${n > 1 ? `<span class="tag ${b.groups.length > 1 ? 'orange' : 'green'}">${b.groups.length > 1 ? '의견이 갈려요' : '의견이 모였어요'}</span>` : ''}</div>`;
      for (const g of b.groups) {
        const list = b.answers.filter(a => g.ids.includes(a.id));
        h += `<div class="box stack s"><div class="row" style="gap:6px"><b>${esc(g.label)}</b><span class="tag gray">${g.n}분 · ${Math.round(g.n / Math.max(1, n) * 100)}%</span>
          <span class="tag ${g.srcN ? 'green' : 'orange'}">${g.srcN ? `근거 적은 답 ${g.srcN}개` : '근거 적은 답 없음'}</span>${g.test ? '<span class="tag gray">시험</span>' : ''}</div>
          ${list.map(a => `<div class="sent stack s"><span class="small"><b>${esc(a.who)}</b> <span class="muted">· ${esc(a.plabel)} · ${when(a.at)}</span></span>
            <span class="small" style="${a.src ? 'color:var(--green);font-weight:600' : 'color:var(--ink2)'}">${a.src ? `근거: ${esc(a.src)}` : a.nosrc ? '근거 없음 · 지금은 자료가 없다고 하셨어요' : '근거를 적지 않았어요'}</span>
            ${a.note ? `<span class="quote" style="font-size:15px">“${esc(a.note)}”</span>` : ''}</div>`).join('')}</div>`;
      }
    } else {
      if (b.comments.some(c => norm(c.t) && norm(c.t) !== norm(b.now))) h += '<p class="box orange small">의견을 남긴 뒤에 문장이 바뀌었어요. 아래 의견에 적힌 ‘본 문장’과 견주어 보세요.</p>';
      h += `<div class="stack s"><h3>의견 ${b.comments.length}개</h3>${b.comments.map(c => `<div class="box stack s">
        <span class="small"><b>${esc(c.who)}</b> <span class="muted">· ${esc(c.plabel)} · ${when(c.at)}</span></span>
        <span class="quote">“${esc(c.text)}”</span>
        <span class="small" style="${c.src ? 'color:var(--green);font-weight:600' : 'color:var(--ink2)'}">${c.src ? `근거: ${esc(c.src)}` : '근거를 적지 않았어요'}</span>
        ${c.plus ? `<span class="small muted">같은 생각 ${c.plus}분 · ${esc(c.plusWho.join(', '))}</span>` : ''}
        ${norm(c.t) && norm(c.t) !== norm(b.now) ? `<span class="small muted">본 문장: ${esc(c.t)}</span>` : ''}</div>`).join('')}</div>`;
    }
    if (b.replies.length) h += `<div class="box sand stack s"><h3>덧붙인 말</h3>${b.replies.map(r => `<p class="small"><b>${esc(r.who)}</b> · ${when(r.at)}<br>“${esc(r.text)}”</p>`).join('')}</div>`;
    h += isFinal(d) ? vDone(b) : vDecide(b);
    return h;
  }

  function vDecide(b) {
    const P = plan(b), k = b.key, isQ = b.type === 'q', d = b.dec;
    let h = '';
    if (d && (d.status === 'asked' || d.status === 'replied')) {
      h += `<p class="box ${d.status === 'replied' ? 'green' : 'orange'} small">${d.status === 'replied' ? '여쭌 말에 덧붙인 말이 왔어요. 위에서 볼 수 있어요.' : '근거를 여쭸어요. 답한 분의 ‘내 검수’에 여쭌 말이 떠 있어요. 기다리지 않고 지금 정해도 돼요.'}<br>여쭌 말: “${esc(d.msg)}”</p>`;
    }
    h += `<div class="stack s"><h3>어떻게 할까요?</h3>${P.modes.map(m => `<button type="button" class="opt" data-act="mode" data-v="${m[0]}" aria-pressed="${m[0] === P.mode}"><span class="dot"></span><span><b>${esc(m[1])}</b><br><span class="small muted">${esc(m[2])}</span></span></button>`).join('')}</div>`;
    if (isQ && P.mode === 'fix') {
      h += `<div class="stack s"><h3>따를 답</h3>${b.groups.map(g => `<button type="button" class="opt" data-act="grp" data-v="${esc(g.key)}" aria-pressed="${!!P.g && P.g.key === g.key}"><span class="dot"></span>
        <span>${esc(g.label)} · ${g.n}분 · ${g.srcN ? `근거 ${g.srcN}개` : '근거 없음'}${g.test ? ' · 시험' : ''}</span></button>`).join('')}</div>`;
      if (!P.g) h += '<p class="small muted">따를 답을 골라 주세요.</p>';
      else if (P.keep) h += '<p class="box green small">지금 문장이 맞다는 답이에요. 문장은 그대로 두고 공개 기록에 ‘확인함’을 남겨요.</p>';
    }
    if (P.needTo) {
      const label = P.mode === 'both' ? `함께 적을 말 (‘${esc(norm(b.q.mark))}’ 자리에 들어가요. 고쳐 써도 돼요)` : isQ ? `고칠 말 (‘${esc(norm(b.q.mark))}’ 자리에 들어가요)` : '고칠 문장 (지금 문장에서 고쳐 써 주세요)';
      h += `<label class="f">${label}${isQ ? `<input type="text" data-to="${esc(P.dk)}" value="${esc(P.to)}">` : `<textarea data-to="${esc(P.dk)}" rows="3">${esc(P.to)}</textarea>`}</label>`;
      if (!isQ) h += `<label class="row small" style="gap:10px;flex-wrap:nowrap;cursor:pointer"><input type="checkbox" data-act="word" ${P.wording ? 'checked' : ''} style="width:20px;height:20px;accent-color:var(--blue);flex:none"><span><b>사실은 그대로 두고 표현만 다듬어요</b> · 근거 없이도 돼요. 공개 기록에는 ‘표현만 다듬었어요’로 남아요.</span></label>`;
    }
    if (P.needOp) {
      h += `<div class="box red stack s" data-red ${P.opSrc.trim() ? 'hidden' : ''}><p class="small"><b>${isQ ? '이 답에는 근거를 적은 분이 없어요.' : '근거를 적은 의견이 없어요.'}</b> 이대로는 반영할 수 없어요. 근거를 여쭙거나, 운영자가 직접 찾은 근거를 아래에 적어 주세요.${isQ ? '' : ' 표현만 다듬는 거라면 위의 칸을 체크하세요.'}</p>
        <div class="row"><button type="button" class="btn small line" data-act="mode" data-v="ask">더 여쭙기로 바꾸기</button></div></div>`;
    }
    if (P.mode === 'both') h += '<p class="box blue small">함께 적을 때는 이 질문에 모아 둔 자료가 근거가 돼요. 그 자료들이 공개 기록의 근거에도 붙어요.</p>';
    if ((P.mode === 'fix' && !P.keep && !P.wording && (!isQ || P.g)) || P.mode === 'both') {
      h += `<label class="f">${P.needOp ? '운영자가 찾은 근거 <span class="o">(적어야 반영할 수 있어요. 예: 논문 이름과 쪽, 기관 자료 주소)</span>' : '운영자가 더할 근거 <span class="o">(적지 않아도 돼요)</span>'}<input type="text" data-src="${esc(P.dk)}" value="${esc(P.opSrc)}"></label>`;
    }
    if (P.mode === 'fix' || P.mode === 'both') h += `<p class="small" data-srcs ${P.srcs.length ? '' : 'hidden'}>공개 기록에 붙는 근거: ${esc(P.srcs.join(' · '))}</p>`;
    if (P.testOnly && P.mode !== 'ask' && P.mode !== 'decline') h += '<p class="box orange small">시험용 링크로 남긴 것만 있어요. 시험은 ‘더 여쭙기’나 ‘반영하지 않기’로만 해 보세요. 문장을 고치거나 ‘확인함’을 남길 수는 없어요.</p>';
    if (P.needTo) {
      const pv = V.prev[P.dk];
      h += `<div class="stack s"><div class="row"><button type="button" class="btn small line" data-act="preview" ${V.busy || P.cant ? 'disabled' : ''}>고친 모습 미리 보기</button><span class="small muted">GitHub의 지금 파일로 만들어 봐요. 아직 고치지는 않아요.</span></div>
        ${pv ? (pv.err ? `<p class="box red small" data-pv>${esc(pv.err)}</p>` : `<div class="box blue stack s" data-pv><p class="small"><b>지금</b> ${esc(pv.from)}</p><p class="small"><b>고친 뒤</b> ${esc(pv.to)}</p>
          ${pv.basisNote ? `<p class="small">${esc(pv.basisNote)}</p>` : ''}${pv.left && pv.left.length ? `<p class="small" style="color:var(--orange)"><b>다른 글에도 옛 말이 있어요(손으로 고쳐야 해요):</b><br>${pv.left.map(x => `${esc(x.where)}: ${esc(x.text)}`).join('<br>')}</p>` : ''}</div>`) : ''}</div>`;
    }
    h += `<label class="f">${P.mode === 'ask' ? '여쭙는 말 <span class="o">(답한 분들의 ‘내 검수’에 떠요)</span>' : '답한 분들께 보낼 한 줄 <span class="o">(모두의 ‘내 검수’에 같이 떠요)</span>'}<textarea data-msg="${esc(P.dk)}" rows="2">${esc(P.msg)}</textarea></label>`;
    const go = P.mode === 'ask' ? '여쭙기' : P.mode === 'decline' ? '반영하지 않기' : P.keep ? '‘확인함’ 남기기' : P.mode === 'both' ? '함께 적어 반영하기' : isQ ? '이 답으로 반영하기' : '고친 문장 반영하기';
    h += `<div class="row">${B('decide', k, go, P.mode === 'decline' ? 'plain' : P.mode === 'ask' ? 'line' : 'green', P.cant ? 'disabled' : '')}
      ${P.mode === 'fix' || P.mode === 'both' ? '<span class="small muted">GitHub에 커밋하고 1~2분 뒤 카드에 보여요.</span>' : ''}</div>`;
    return h;
  }

  function vDone(b) {
    const d = b.dec, line = d.line;
    const text = d.status === 'declined' ? '반영하지 않았어요. 문장은 그대로예요.' : d.mode === 'keep' ? '‘확인함’을 남겼어요. 문장은 그대로예요.' : '반영했어요. 1~2분 뒤 카드에 보여요.';
    const body = `${d.msg}\n\n${line ? `${line.text}\n\n` : ''}카드에서 보기: ${location.origin}${cardUrl(b.short)}\n\n고맙습니다.`;
    let h = `<div class="box ${d.status === 'declined' ? 'sand' : 'green'} stack s"><p><b>${text}</b> <span class="small muted">${when(d.decided)}</span></p>
      ${line ? `<p class="small">공개 기록: ${esc(line.text)}</p>` : ''}
      ${d.to && d.from ? `<p class="small"><b>고치기 전</b> ${esc(d.from)}<br><b>고친 뒤</b> ${esc(d.to)}</p>` : ''}
      ${d.srcs && d.srcs.length ? `<p class="small">근거: ${esc(d.srcs.join(' · '))}</p>` : ''}
      <p class="small">답한 분들께 보낸 말: “${esc(d.msg)}”</p>
      ${d.commit ? `<p class="small"><a href="${esc(d.commit)}" target="_blank" rel="noopener">GitHub 커밋 보기 ↗</a></p>` : ''}</div>`;
    if (b.emails.length) h += `<div class="row"><a class="btn small line" href="${esc(mailto(b.emails, '‘성경 장면 카드’ 검수 결과를 알려 드려요', body))}">메일로도 알리기 (${b.emails.length}분)</a><span class="small muted">결과를 메일로도 받겠다고 하신 분들이에요(숨은 참조로 넣어요).</span></div>`;
    if (V.sure === `undo-${d.id}`) {
      h += `<div class="box orange stack s"><p class="small">정말 되돌릴까요? ${d.commit ? '한 번 더 누르면 GitHub에 되돌리는 커밋을 올리고 공개 기록에서도 지워요. ' : ''}묶음은 다시 ‘기다리는 것’으로 가요.</p>
        <div class="row">${B('undo', d.id, '네, 되돌릴게요', 'dark small')}<button type="button" class="btn small plain" data-act="unsure">그만두기</button></div></div>`;
    } else h += `<div class="row"><button type="button" class="btn small plain" data-act="sure" data-v="undo-${d.id}">되돌리기</button></div>`;
    return h;
  }

  // ---------- 근거 확인 ----------
  function vChecks() {
    const list = ST.checks;
    const rows = list.map(c => `<div class="box row" style="justify-content:space-between">
      <span class="stack" style="gap:2px"><b>${esc(shortOf(c.short).title)} · 문장 ${c.beat + 1}</b>
      <span class="small muted">${esc(c.who)} · ${esc(c.plabel)} · ${when(c.at)} · ${c.test ? '시험(공개 안 됨)' : c.removed ? '기록에서 뺐어요' : '공개 기록에 있어요'}</span></span>
      ${c.test ? '' : `<button type="button" class="btn small plain" data-act="ck" data-v="${c.id}" data-on="${c.removed ? 0 : 1}">${c.removed ? '다시 넣기' : '기록에서 빼기'}</button>`}</div>`).join('');
    return `<div class="stack"><p class="box sand small">‘근거가 맞아요’는 전공자가 누르는 대로 바로 공개 기록에 남아요. 이상한 확인(예: 다른 사람이 링크를 쓴 것 같은 경우)은 여기서 기록에서 뺄 수 있어요. 뺀 확인은 그분의 ‘내 검수’에 ‘운영자가 기록에서 뺌’으로 보여요.</p>
      ${rows || '<p class="small muted">아직 근거 확인이 없어요.</p>'}</div>`;
  }

  // ---------- 검수자 링크 ----------
  function inviteMail(greet, link) {
    return `${greet ? `${greet}께` : '안녕하세요.'}\n\n성경 장면마다 그와 이어지는 사본·유물·이웃 나라의 기록을 보여 주는 ‘성경 장면 카드’(christculture.net/bible/scenes)를 만들고 있어요. 카드의 문장마다 근거(논문, 유물, 기관 자료)를 붙여 두었는데, 전공하신 분의 눈으로 한 번 봐 주시면 큰 도움이 될 것 같아 연락드려요.\n\n아래 링크를 컴퓨터나 휴대폰으로 열어 주세요. 카드를 읽으시다가 문장을 누르시면 그 문장의 근거를 보실 수 있어요. 근거가 맞으면 ‘근거가 맞아요’, 고칠 곳이 있으면 의견을 남겨 주세요. 여쭙고 싶은 질문이 있는 문장에는 점선 밑줄이 그어져 있어요.\n\n${link}\n\n이 링크는 한 분만을 위해 만든 링크라, 다른 분께는 전하지 말아 주세요.\n\n고맙습니다.`;
  }
  function vPeople() {
    const f = V.p;
    const withQ = ST.shorts.map(s => ({ ...s, n: ST.questions.filter(q => q.short === s.id && q.status === 'open' && (!q.fields.length || q.fields.includes(f.field))).length }));
    const seeN = withQ.filter(s => f.all || f.shorts.includes(s.id)).reduce((t, s) => t + s.n, 0);
    const form = `<section class="box stack">
      <h2>검수자 링크 만들기</h2>
      <label class="f">누구에게 보내나요? <span class="o">(운영자만 봐요. 예: ○○대 ○○○ 교수님)</span><input type="text" data-p="label" value="${esc(f.label)}"></label>
      <label class="f">인사말 <span class="o">(링크를 열면 맨 위에 나와요. 예: ○○○ 박사님)</span><input type="text" data-p="greet" value="${esc(f.greet)}"></label>
      <label class="f">분야 <span class="o">(이름 대신 분야만 밝히시면 ‘고고학 전공자 한 분’처럼 적어요. 질문도 이 분야 것만 보여요)</span><select data-p="field">${Object.entries(ST.fields).map(([v, l]) => `<option value="${v}" ${v === f.field ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>
      <div class="stack s"><h3>질문을 여쭐 장면 카드</h3>
        <button type="button" class="opt" data-act="pall" data-v="1" aria-pressed="${f.all}"><span class="dot"></span><span>모든 카드 <span class="small muted">(분야가 맞는 질문은 모두 보여요)</span></span></button>
        <button type="button" class="opt" data-act="pall" data-v="0" aria-pressed="${!f.all}"><span class="dot"></span><span>카드 고르기</span></button>
        ${f.all ? '' : `<div class="stack s" style="padding-left:12px">${withQ.map(s => `<label class="row small" style="gap:10px;flex-wrap:nowrap;cursor:pointer"><input type="checkbox" data-act="pshort" value="${esc(s.id)}" ${f.shorts.includes(s.id) ? 'checked' : ''} style="width:20px;height:20px;accent-color:var(--blue);flex:none"><span>${esc(s.kick ? `${s.kick} · ${s.title}` : s.title)} <span class="muted">· 이 분야 열린 질문 ${s.n}개</span></span></label>`).join('')}</div>`}
        <p class="small muted">질문이 없는 카드도 읽으시다가 ‘근거가 맞아요’나 의견은 남기실 수 있어요. 이 링크로 보일 질문: ${seeN}개</p></div>
      <label class="row small" style="gap:10px;flex-wrap:nowrap;cursor:pointer"><input type="checkbox" data-act="ptest" ${f.test ? 'checked' : ''} style="width:20px;height:20px;accent-color:var(--blue);flex:none"><span><b>시험용 링크</b> · 운영자가 직접 눌러 볼 때 써요. 남긴 것이 공개 기록에 남지 않고, 그것만으로는 문장을 고치거나 ‘확인함’을 남길 수 없어요. 나중에 한꺼번에 지울 수 있어요.</span></label>
      <button type="button" class="btn" data-act="mkp" ${V.busy ? 'disabled' : ''} style="align-self:flex-start">링크 만들기</button>
      ${V.made ? `<div class="box green stack s"><p style="font-weight:600;color:var(--green)">링크를 만들었어요. 이 링크를 가진 분만 검수자 모드로 들어올 수 있어요.</p>
        <input type="text" readonly value="${esc(V.made.link)}" aria-label="검수자 링크" onclick="this.select()">
        <div class="row"><button type="button" class="btn small" data-act="copy" data-text="${esc(V.made.link)}">링크 복사</button>
        ${V.made.test ? '' : `<a class="btn small line" href="${esc(mailto([], '‘성경 장면 카드’ 검수를 부탁드려요', inviteMail(V.made.greet, V.made.link)))}">메일 초안 열기</a>`}</div></div>` : ''}
    </section>`;
    const row = p => {
      const st = p.revoked ? '닫음' : p.joined ? `시작함 · ${when(p.joined)}${p.seen ? ` · 최근 ${when(p.seen)}` : ''}` : '아직 열어 보지 않음';
      return `<div class="box stack s"><div class="row" style="justify-content:space-between"><span class="stack" style="gap:2px"><b>${esc(p.label)}</b>
        <span class="small muted">${esc(p.fieldLabel)} · ${p.shorts.includes('*') ? '모든 카드' : esc(p.shorts.map(id => shortOf(id).title).join(', '))} · ${esc(st)}</span>
        <span class="small">${p.joined ? `공개 기록에는 ‘${esc(p.who)}’${p.notify ? ` · 결과 메일: ${esc(p.email)}` : ''}` : ''}</span>
        <span class="small muted">답 ${p.counts.answers} · 의견 ${p.counts.comments} · 근거 확인 ${p.counts.checks}</span></span>
        <span class="row">${p.test ? '<span class="tag gray">시험</span>' : ''}${p.revoked ? '' : `<button type="button" class="btn small plain" data-act="copy" data-text="${esc(p.link)}">링크 복사</button>`}
        <button type="button" class="btn small plain" data-act="revoke" data-v="${p.id}" data-back="${p.revoked ? 1 : 0}">${p.revoked ? '다시 열기' : '링크 닫기'}</button></span></div>
        ${p.test ? (V.sure === `clear-${p.id}` ? `<div class="box orange stack s"><p class="small">이 시험용 링크로 남긴 답·의견·근거 확인을 모두 지울까요? 시험으로 정한 결정이 있으면 ‘처리한 것’에서 먼저 되돌려 주세요.</p>
          <div class="row">${B('clear', p.id, '네, 지울게요', 'dark small')}<button type="button" class="btn small plain" data-act="unsure">그만두기</button></div></div>`
          : `<div class="row"><button type="button" class="btn small plain" data-act="sure" data-v="clear-${p.id}">시험 기록 지우기</button></div>`) : ''}</div>`;
    };
    return `<div class="stack">${form}<section class="stack s"><h2>만든 링크</h2>${ST.people.length ? ST.people.map(row).join('') : '<p class="small muted">아직 만든 링크가 없어요.</p>'}</section></div>`;
  }

  // ---------- 질문 ----------
  function vQuestions() {
    const Q = V.q, rep = Q.report;
    const ready = rep && rep.valid && Q.checked === Q.text && !Q.saved;
    const SL = { open: '열림', closed: '닫힘', busy: '처리하는 중' };
    const row = q => `<div class="box row" style="justify-content:space-between">
      <span class="stack" style="gap:2px"><span><b>${esc(shortOf(q.short).title)} · 문장 ${q.beat + 1}</b> · ${esc(q.name)} <span class="tag ${q.status === 'open' ? 'green' : 'gray'}">${SL[q.status] || q.status}</span></span>
      <span class="small muted">${esc(q.head)} · ${esc(q.fields.map(x => ST.fields[x] || x).join(', ') || '모든 분야')} · 답 ${q.n}/${q.cap}</span></span>
      ${q.status === 'busy' ? '' : `<button type="button" class="btn small plain" data-act="qset" data-v="${esc(q.id)}" data-open="${q.status === 'open' ? 0 : 1}">${q.status === 'open' ? '닫기' : '다시 열기'}</button>`}</div>`;
    const repHtml = !rep ? '' : `<div class="stack s">
      <p style="font-weight:600;color:${rep.valid ? 'var(--green)' : '#8E2A21'}">${Q.saved ? `질문 ${rep.report.length}개를 넣었어요.` : rep.valid ? `질문 ${rep.report.length}개 모두 괜찮아요(${esc(rep.from)}의 장면 카드 파일로 확인). ‘넣기’를 누르면 들어가요.` : '고칠 곳이 있어요. 아래 안내대로 고친 뒤 다시 확인해 주세요.'}</p>
      ${rep.report.map(r => `<div class="box ${r.ok ? 'green' : 'red'} stack s">
        <p><b>${esc(r.title || r.short || '')}${r.beat != null && r.title ? ` · 문장 ${r.beat + 1}` : ''}${r.name ? ` · ${esc(r.name)}` : ''}</b> <span class="small muted">${esc(r.id)}${r.exists ? ' · 이미 있는 질문이라 글만 바꿔요' : ' · 새 질문'}${r.answers ? ` · 들어온 답 ${r.answers}개` : ''}</span></p>
        ${r.ok ? (r.now ? `<p class="small">지금 문장: “${esc(r.now)}”</p>` : '') : ''}${(r.errors || []).map(x => `<p class="small err">${esc(x)}</p>`).join('')}${(r.notes || []).map(x => `<p class="small">${esc(x)}</p>`).join('')}</div>`).join('')}</div>`;
    const open = ST.questions.filter(q => q.status !== 'closed'), closed = ST.questions.filter(q => q.status === 'closed');
    return `<div class="stack">
      <section class="box stack"><h2>질문 넣기</h2>
        <p class="small">질문은 GitHub에 올리지 않고 이 데이터베이스에만 둬요. Claude가 만들어 드린 질문 파일(cardbook 폴더의 _검수질문 폴더, ‘장면 카드 질문 · …’)을 고르거나 내용을 붙여 넣은 뒤 ‘확인해 보기’를 누르세요. 카드의 문장에서 여쭐 말을 찾을 수 있는지 확인해요.</p>
        <label class="f">질문 파일<input type="file" accept=".json,application/json" data-act="qfile"></label>
        <label class="f">또는 붙여 넣기<textarea data-q="text" rows="6" spellcheck="false" style="font:13.5px/1.5 ui-monospace,Consolas,monospace">${esc(Q.text)}</textarea></label>
        <div class="row">${B('qdry', 0, '확인해 보기', 'line')}<button type="button" class="btn" data-act="qsave" ${ready && !V.busy ? '' : 'disabled'}>넣기</button></div>
        ${repHtml}</section>
      <p class="box sand small">정한 질문은 저절로 닫혀요(되돌리면 다시 열려요). 질문마다 받는 답은 정해진 수(보통 3개)까지예요. 다 모이면 다른 검수자 화면에서는 내려가요.</p>
      <h2>열린 질문 ${open.length}개</h2>${open.map(row).join('') || '<p class="small muted">없어요. 위의 ‘질문 넣기’로 넣어 주세요.</p>'}
      <h2>닫힌 질문 ${closed.length}개</h2>${closed.map(row).join('') || '<p class="small muted">없어요.</p>'}
      <div class="row"><button type="button" class="btn small plain" data-act="qexport">질문 모두 내려받기(백업)</button></div></div>`;
  }
  function parseQuestions(text) {
    const j = JSON.parse(text);
    if (Array.isArray(j)) return j;
    if (j && Array.isArray(j.questions)) return j.questions;
    if (j && typeof j === 'object') return [j];
    throw new Error('bad');
  }

  // ---------- 하는 일 ----------
  async function run(fn, ok) {
    V.busy = true; V.flash = null; render();
    try {
      await fn();
      await reload();
      if (ok) V.flash = { text: ok, kind: 'green' };
    } catch (e) {
      if (e.message === 'login') return;
      V.flash = { text: e.message, kind: 'red' };
    }
    V.busy = false; render();
  }
  function copy(text) {
    const done = () => { V.flash = { text: '복사했어요.', kind: 'green' }; render(); };
    if (navigator.clipboard) navigator.clipboard.writeText(text).then(done, () => { V.flash = { text: '복사하지 못했어요. 칸을 눌러 직접 복사해 주세요.', kind: 'red' }; render(); });
  }
  const curBundle = () => (ST ? ST.bundles.find(b => bid(b) === V.sel) : null);

  app.addEventListener('click', async e => {
    const b = e.target.closest('[data-act]');
    if (!b || !app.contains(b) || b.disabled || !ST) return;
    const a = b.dataset.act, v = b.dataset.v;
    if (a === 'tab') { V.tab = v; V.flash = null; V.sure = ''; render(); return; }
    if (a === 'sel') {
      V.sel = v; V.flash = null; V.sure = ''; render();
      const d = document.getElementById('detail');
      if (d && window.innerWidth < 820) d.scrollIntoView({ block: 'start' });
      return;
    }
    if (a === 'tolist') { const l = document.getElementById('list'); if (l) l.scrollIntoView({ block: 'start' }); return; }
    if (a === 'copy') { copy(b.dataset.text || ''); return; }
    if (a === 'sure') { V.sure = v; render(); return; }
    if (a === 'unsure') { V.sure = ''; render(); return; }
    const X = curBundle();
    if (a === 'mode' && X) { V.mode[X.key] = v; render(); return; }
    if (a === 'grp' && X) { V.grp[X.key] = v; render(); return; }
    if (a === 'word' && X) { V.word[X.key] = b.checked; render(); return; }
    if (a === 'pall') { V.p.all = v === '1'; render(); return; }
    if (a === 'pshort') { V.p.shorts = b.checked ? uniq(V.p.shorts.concat(b.value)) : V.p.shorts.filter(x => x !== b.value); render(); return; }
    if (a === 'ptest') { V.p.test = b.checked; return; }
    if (a === 'preview' && X) {
      const P = plan(X);
      V.busy = true; render();
      try {
        const j = await api('sc/decide', body(X, P, true));
        V.prev[P.dk] = j.preview || { err: '미리 볼 것이 없어요.' };
      } catch (err) { if (err.message !== 'login') V.prev[P.dk] = { err: err.message }; }
      V.busy = false; render(); return;
    }
    if (a === 'decide' && X) {
      const P = plan(X);
      if (P.cant) return;
      let ok = false;
      await run(async () => { await api('sc/decide', body(X, P, false)); ok = true; }, P.mode === 'ask' ? '여쭸어요. 답한 분들의 ‘내 검수’에 떠요.' : P.mode === 'decline' ? '반영하지 않기로 했어요.' : P.keep ? '‘확인함’을 남겼어요.' : '반영했어요. 1~2분 뒤 카드에 보여요.');
      if (ok && P.mode !== 'ask') { V.tab = 'done'; if (X.type === 'c') V.sel = ''; render(); }
      return;
    }
    if (a === 'undo') {
      V.sure = '';
      let ok = false;
      await run(async () => { await api('sc/undo', { id: Number(v) }); ok = true; }, '되돌렸어요. 묶음이 ‘기다리는 것’으로 돌아갔어요.');
      if (ok && X) { V.tab = 'wait'; V.sel = X.key; render(); }
      return;
    }
    if (a === 'ck') { await run(() => api('sc/check', { id: Number(v), removed: b.dataset.on === '1' }), b.dataset.on === '1' ? '기록에서 뺐어요.' : '다시 넣었어요.'); return; }
    if (a === 'mkp') {
      const f = V.p;
      if (!f.label.trim()) { V.flash = { text: '누구에게 보내는 링크인지 적어 주세요.', kind: 'red' }; render(); return; }
      if (!f.all && !f.shorts.length) { V.flash = { text: '질문을 여쭐 카드를 하나 이상 골라 주세요.', kind: 'red' }; render(); return; }
      let made = null;
      await run(async () => { made = await api('sc/person', { label: f.label, greet: f.greet, field: f.field, shorts: f.all ? ['*'] : f.shorts, test: f.test }); }, '링크를 만들었어요.');
      if (made) { V.made = { link: made.link, greet: f.greet, test: f.test }; V.p = { label: '', greet: '', field: f.field, all: true, shorts: [], test: false }; render(); }
      return;
    }
    if (a === 'revoke') { await run(() => api('sc/person/revoke', { id: Number(v), back: b.dataset.back === '1' }), b.dataset.back === '1' ? '링크를 다시 열었어요.' : '링크를 닫았어요. 그 기기들의 검수자 모드도 꺼져요.'); return; }
    if (a === 'clear') { V.sure = ''; await run(() => api('sc/person/clear', { id: Number(v) }), '시험 기록을 지웠어요.'); return; }
    if (a === 'qset') { await run(() => api('sc/question', { id: v, open: b.dataset.open === '1' }), b.dataset.open === '1' ? '질문을 다시 열었어요.' : '질문을 닫았어요.'); return; }
    if (a === 'qdry' || a === 'qsave') {
      let list;
      try { list = parseQuestions(V.q.text); } catch (err) { V.flash = { text: '질문 파일을 읽지 못했어요. 파일 모양(JSON)을 확인해 주세요.', kind: 'red' }; render(); return; }
      const save = a === 'qsave', text = V.q.text;
      V.busy = true; V.flash = null; render();
      try {
        const j = await api('sc/questions/import', { questions: list, save });
        V.q.report = j; V.q.checked = text; V.q.saved = !!j.saved;
        if (j.saved) { await reload(); V.flash = { text: '질문을 넣었어요.', kind: 'green' }; }
      } catch (err) { if (err.message !== 'login') V.flash = { text: err.message, kind: 'red' }; }
      V.busy = false; render(); return;
    }
    if (a === 'qexport') {
      try {
        const j = await api('sc/questions/export');
        const blob = new Blob([JSON.stringify(j, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const el = document.createElement('a');
        el.href = url; el.download = `장면 카드 질문 백업 ${new Date().toISOString().slice(0, 10)}.json`;
        document.body.appendChild(el); el.click(); el.remove();
        setTimeout(() => URL.revokeObjectURL(url), 2000);
      } catch (err) { if (err.message !== 'login') { V.flash = { text: err.message, kind: 'red' }; render(); } }
    }
  });

  function body(X, P, dry) {
    const o = { key: X.key, mode: P.mode, msg: P.msg, src: P.opSrc, dry };
    if (X.type === 'q') { if (P.g) o.group = P.g.key; if (P.needTo) o.to = P.to; }
    else { o.from = X.now; o.to = P.to; o.wording = P.wording; o.upto = X.upto; }
    return o;
  }

  app.addEventListener('change', e => {
    const t = e.target;
    if (t.matches && t.matches('input[type=file][data-act=qfile]') && t.files && t.files[0]) {
      const fr = new FileReader();
      fr.onload = () => { V.q = { text: String(fr.result || ''), checked: '', report: null, saved: false }; render(); };
      fr.onerror = () => { V.flash = { text: '파일을 읽지 못했어요.', kind: 'red' }; render(); };
      fr.readAsText(t.files[0], 'utf-8');
      return;
    }
    if (t.dataset && t.dataset.p === 'field') { V.p.field = t.value; render(); }
  });

  // 글을 쓰는 동안에는 다시 그리지 않아요(단추가 눌릴 수 있는지만 고쳐요).
  app.addEventListener('input', e => {
    const t = e.target;
    if (!ST) return;
    if (t.dataset.q === 'text') { V.q.text = t.value; V.q.saved = false; const s = app.querySelector('[data-act=qsave]'); if (s) s.disabled = true; return; }
    if (t.dataset.p && t.dataset.p !== 'field') { V.p[t.dataset.p] = t.value; return; }
    const X = curBundle();
    if (!X) return;
    if (t.dataset.to != null) { V.to[t.dataset.to] = t.value; delete V.prev[t.dataset.to]; }
    else if (t.dataset.msg != null) V.msg[t.dataset.msg] = t.value;
    else if (t.dataset.src != null) V.src[t.dataset.src] = t.value;
    else return;
    const P = plan(X);
    const go = app.querySelector('[data-act=decide]');
    if (go) go.disabled = P.cant || V.busy;
    const pv = app.querySelector('[data-act=preview]');
    if (pv) pv.disabled = P.cant || V.busy;
    const red = app.querySelector('[data-red]');
    if (red) red.hidden = !(P.needOp && !P.opSrc.trim());
    const sl = app.querySelector('[data-srcs]');
    if (sl) { sl.hidden = !P.srcs.length; sl.textContent = `공개 기록에 붙는 근거: ${P.srcs.join(' · ')}`; }
    if (t.dataset.to != null) { const box = app.querySelector('[data-pv]'); if (box) box.hidden = true; }
  });

  app.addEventListener('submit', async e => {
    if (e.target.id !== 'login') return;
    e.preventDefault();
    const pw = document.getElementById('pw').value;
    try {
      const r = await fetch('/api/review/admin/login', { method: 'POST', headers: { 'content-type': 'application/json' }, credentials: 'same-origin', body: JSON.stringify({ password: pw }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.ok) { login(j.error || '로그인하지 못했어요.'); return; }
      await reload();
      render();
    } catch (err) { login(err.message === 'login' ? '' : err.message); }
  });

  document.getElementById('reload').addEventListener('click', async () => {
    V.prev = {}; V.flash = null;
    try { await reload(); render(); } catch (e) { if (e.message !== 'login') { V.flash = { text: e.message, kind: 'red' }; render(); } }
  });
  document.getElementById('logout').addEventListener('click', async () => {
    await fetch('/api/review/admin/logout', { method: 'POST', credentials: 'same-origin' }).catch(() => {});
    ST = null; login('로그아웃했어요.');
  });

  (async () => {
    try { await reload(); render(); }
    catch (e) {
      if (e.message === 'login') return;
      app.innerHTML = `<div class="box red stack s"><p><b>장면 카드 검수 화면을 열지 못했어요.</b></p><p>${esc(e.message)}</p></div>`;
    }
  })();
})();
