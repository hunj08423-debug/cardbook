// 전공자가 초대 링크(christculture.net/review/#k=...)로 여는 화면
// 보내기 전까지 답은 이 기기(브라우저)에만 남아요.
(() => {
  'use strict';
  const app = document.getElementById('app');
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const k = (location.hash.match(/k=([a-z0-9]+)/i) || [])[1] || '';
  const KEY = 'rv-draft-' + k;
  let D = null;  // 서버에서 받은 초대 내용
  let Q = [];    // 지금 답할 질문(그사이 고쳐진 문장은 뺐어요)
  let S = { view: 'home', i: 0, ans: {}, credit: 'field', name: '', org: '', notify: true, email: '' };
  let err = '', sending = false;

  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };
  const restore = () => {
    try {
      const x = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (x && typeof x === 'object') S = Object.assign(S, x, { view: ['q', 'end'].includes(x.view) ? x.view : 'home' });
    } catch (e) {}
  };
  const top = () => { try { window.scrollTo(0, 0); } catch (e) {} };

  async function api(path, body) {
    const r = await fetch('/api/review/' + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    let j = {};
    try { j = await r.json(); } catch (e) {}
    if (!r.ok || !j.ok) throw new Error(j.error || '잠시 문제가 생겼어요. 조금 뒤 다시 해 주세요.');
    return j;
  }

  // 글 속의 한 부분을 칠해서 보여 줘요.
  function hl(text, mark, cls) {
    const t = String(text || ''), m = String(mark || '');
    if (!m || t.indexOf(m) < 0) return esc(t);
    return t.split(m).map(esc).join(`<mark${cls ? ` class="${cls}"` : ''}>${esc(m)}</mark>`);
  }

  const isAnswered = a => !!a && (a.kind === 'pick' || a.kind === 'nm' || (a.kind === 'own' && String(a.note || '').trim()));
  function ansLabel(q) {
    const a = S.ans[q.id];
    if (!a || !a.kind) return '답하지 않음';
    if (a.kind === 'nm') return '제 분야가 아님' + (a.ref ? ` · 추천: ${a.ref}` : '');
    if (a.kind === 'own') return String(a.note || '').trim() ? '말로 답함' : '말로 답하기 (아직 적지 않으셨어요)';
    return (q.opts[a.pick] || {}).label || '';
  }

  const msg = (title, text) => `<div class="stack" style="align-items:center;text-align:center;padding:36px 0">
    <h1>${esc(title)}</h1><p class="lead" style="max-width:520px">${esc(text)}</p>
    <a class="btn line" href="/">처음 만나는 기독교 문화 둘러보기</a></div>`;

  function vHome() {
    const n = Q.length, skipped = D.questions.length - n;
    const who = D.greet ? `${D.greet}께` : D.fieldLabel ? `${D.fieldLabel} 전공자께` : '전공하신 분께';
    return `<div class="stack" style="gap:22px">
      <section class="stack" style="gap:12px">
        <p class="kicker">${esc(who)} 드리는 부탁</p>
        <h1>카드 문장 ${n}곳을 여쭙고 싶어요</h1>
        <p class="lead">‘처음 만나는 기독교 문화’는 교회 교육 자원봉사자 한 사람이 AI의 도움을 받아 쓰는 기독교 문화 안내서예요. 카드마다 출처를 맞춰 보다가, 혼자서는 풀 수 없었던 곳만 골라 여쭤요.</p>
        <p style="font-weight:600;color:var(--blue)">질문 ${n}개 · 5분쯤 · 하나만 답하셔도 괜찮아요</p>
        ${skipped ? `<p class="small muted">보내 드린 질문 가운데 ${skipped}개는 그사이 다른 분의 답으로 고쳐져서 뺐어요.</p>` : ''}
      </section>
      <ol class="stack s" style="list-style:none;margin:0;padding:0">${Q.map((q, i) => `<li class="box row" style="gap:14px;flex-wrap:nowrap;padding:12px">
        ${q.card.img ? `<img class="thumb" src="${esc(q.card.img)}" alt="">` : ''}
        <span class="stack" style="gap:2px;min-width:0"><span style="font:16.5px/1.5 var(--serif)">${i + 1}. ${esc(q.head)}</span>
        <span class="small muted">「${esc(q.card.title)}」 카드에서</span></span></li>`).join('')}</ol>
      <button type="button" class="btn" data-act="start" style="align-self:flex-start;min-height:52px;font-size:17px;padding:12px 28px">첫 질문 보기</button>
      <p class="small muted">보내기 전까지는 이 기기에만 남아요. 이름을 밝힐지는 마지막에 고르시면 돼요. 사이트에는 승인한 고침과 고르신 이름(또는 분야)만 올라가요.</p>
    </div>`;
  }

  function vQ() {
    const q = Q[S.i], a = S.ans[q.id] || {};
    const choice = a.kind === 'pick' ? `p${a.pick}` : a.kind === 'own' ? 'own' : '';
    const opts = q.opts.map((o, i) => ({ v: `p${i}`, label: o.label })).concat([{ v: 'own', label: '제 생각은 달라요 · 말로 답할게요' }]);
    const last = S.i === Q.length - 1;
    return `<div class="stack">
      <div class="row" style="justify-content:space-between"><button type="button" class="link" data-act="home">← 처음</button><span class="prog">질문 ${S.i + 1} / ${Q.length}</span></div>
      <div class="row" style="gap:12px;flex-wrap:nowrap">${q.card.img ? `<img class="thumb" src="${esc(q.card.img)}" alt="">` : ''}
        <p class="small muted">「${esc(q.card.title)}」 카드에서 나온 질문이에요${q.recheck ? ' · 고친 문장 확인' : ''} · <a href="${esc(q.card.link)}" target="_blank" rel="noopener">카드 보기</a></p></div>
      <h1>${esc(q.head)}</h1>
      <div class="box sand"><h3>카드에 지금 적힌 말</h3><p class="quote">“${hl(q.now, q.mark)}”</p></div>
      <div><h3>자료가 말하는 것</h3>
        ${q.srcs.map(s => `<div class="src"><span>${s.u ? `<a href="${esc(s.u)}" target="_blank" rel="noopener noreferrer">${esc(s.who)}</a>` : esc(s.who)}</span><b>${esc(s.says)}</b></div>`).join('')}
        ${q.why ? `<p class="small muted" style="margin-top:10px">${esc(q.why)}</p>` : ''}</div>
      ${q.lines.length ? `<details class="more"><summary>이 카드의 문장 모두 보기</summary><ol>${q.lines.map(l => `<li>${esc(l)}</li>`).join('')}</ol></details>` : ''}
      <div class="stack s" role="group" aria-label="답 고르기">${opts.map(o => `<button type="button" class="opt" data-act="pick" data-v="${o.v}" aria-pressed="${choice === o.v}"><span class="dot" aria-hidden="true"></span><span>${esc(o.label)}</span></button>`).join('')}</div>
      ${choice === 'own' ? `<label class="f">말씀해 주세요<textarea data-field="note" placeholder="예: 둘 다 쓰이는데, 공식 문서 기준으로는 이쪽이 맞아요. 근거는 …">${esc(a.note || '')}</textarea></label>` : ''}
      ${choice && choice !== 'own' ? `<label class="f">한마디나 근거 <span class="o">(적지 않아도 돼요)</span><textarea data-field="note">${esc(a.note || '')}</textarea></label>` : ''}
      <button type="button" class="link" data-act="nm" aria-pressed="${a.kind === 'nm'}" style="align-self:flex-start;color:var(--ink2)">제 분야가 아니에요${a.kind === 'nm' ? ' (골랐어요)' : ''}</button>
      ${a.kind === 'nm' ? `<div class="box stack s"><p class="small">괜찮아요. 이 질문을 잘 아실 만한 분이 떠오르시면 알려 주세요.</p>
        <label class="f">추천하실 분 <span class="o">(적지 않아도 돼요)</span><input type="text" data-field="ref" value="${esc(a.ref || '')}" placeholder="예: ○○대학교 ○○○ 교수"></label></div>` : ''}
      <div class="row">${S.i > 0 ? '<button type="button" class="btn line" data-act="prev">이전 질문</button>' : ''}
        <button type="button" class="btn" data-act="next">${last ? '다 했어요' : '다음 질문'}</button></div>
    </div>`;
  }

  function radio(v, title, sub) {
    const on = S.credit === v;
    return `<label style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;padding:12px 14px;border-radius:12px;border:1.5px solid ${on ? 'var(--blue)' : 'var(--line)'};background:var(--card);cursor:pointer">
      <input type="radio" name="credit" value="${v}" data-act="credit" ${on ? 'checked' : ''} style="width:20px;height:20px;margin:0;accent-color:var(--blue)">
      <b>${esc(title)}</b>${sub ? `<span class="small muted">${esc(sub)}</span>` : ''}</label>`;
  }

  function vEnd() {
    const field = D.fieldLabel ? `‘${D.fieldLabel} 전공자 한 분’` : '‘전공자 한 분’';
    return `<div class="stack">
      <button type="button" class="link" data-act="back" style="align-self:flex-start">← 질문으로 돌아가기</button>
      <h1>고맙습니다. 보내기 전에 두 가지만 골라 주세요</h1>
      <section class="box"><h3>남기신 답</h3>${Q.map((q, i) => `<p style="padding:8px 0;border-bottom:1px dashed var(--line);font-size:15px"><b>${i + 1}. ${esc(q.short)}</b> → ${esc(ansLabel(q))}</p>`).join('')}</section>
      <fieldset class="stack s" style="border:0;padding:0;margin:0">
        <legend style="font:700 20px/1.4 var(--serif);margin-bottom:10px">1. 이름을 어떻게 남길까요?</legend>
        ${radio('field', '분야만 밝힐게요', field)}
        ${radio('name', '이름과 소속을 밝힐게요', '')}
        ${S.credit === 'name' ? `<div class="row" style="padding-left:30px;align-items:flex-start">
          <label class="f" style="flex:1 1 200px">이름<input type="text" data-field="name" value="${esc(S.name)}" autocomplete="name"></label>
          <label class="f" style="flex:1 1 200px">소속·전공 <span class="o">(적지 않아도 돼요)</span><input type="text" data-field="org" value="${esc(S.org)}"></label></div>` : ''}
        ${radio('anon', '이름 없이 할게요', '‘전공자 한 분’')}
      </fieldset>
      <div class="stack s">
        <label class="row" style="gap:10px;font-size:16px;cursor:pointer;flex-wrap:nowrap"><input type="checkbox" data-act="notify" ${S.notify ? 'checked' : ''} style="flex:none;width:20px;height:20px;margin:0;accent-color:var(--blue)"><span><b>2.</b> 고친 뒤에 고친 카드를 메일로 한 번 보내 주세요</span></label>
        ${S.notify ? `<label class="f" style="padding-left:30px">메일 주소<input type="email" data-field="email" value="${esc(S.email)}" autocomplete="email"></label>` : ''}
      </div>
      <p class="box sand small">답하신 질문만 ‘확인해 주신 분’으로 적어요. 카드 전체를 확인하셨다는 뜻으로 적지 않아요. 메일 주소와 남기신 말씀은 사이트에 올리지 않아요.</p>
      ${err ? `<p class="err" role="alert">${esc(err)}</p>` : ''}
      <button type="button" class="btn" data-act="send" ${sending ? 'disabled' : ''} style="align-self:flex-start;min-height:52px;padding:12px 28px">${sending ? '보내는 중…' : '보내기'}</button>
    </div>`;
  }

  function vSent() {
    return `<div class="stack" style="align-items:center;text-align:center;padding:36px 0">
      <h1>고맙습니다</h1>
      <p class="lead" style="max-width:540px">남겨 주신 답은 만든 이가 출처와 함께 확인한 뒤 카드에 반영해요. 해석이 걸린 문장은 다른 전통에 계신 분께 한 번 더 여쭌 뒤에 고쳐요.</p>
      ${S.notify && S.email ? `<p class="muted">고치면 ${esc(S.email)}로 알려 드릴게요.</p>` : ''}
      <a class="btn line" href="/">처음 만나는 기독교 문화 둘러보기</a></div>`;
  }

  function render() {
    const v = S.view;
    app.innerHTML = v === 'q' ? vQ()
      : v === 'end' ? vEnd()
      : v === 'sent' ? vSent()
      : v === 'already' ? msg('이미 답을 보내 주셨어요', '고맙습니다. 더 하실 말씀이 있으시면 링크를 받으신 메일에 답장해 주세요.')
      : v === 'none' ? msg('지금은 여쭐 질문이 없어요', '그사이 다른 분의 답으로 문장이 고쳐졌어요. 마음 써 주셔서 고맙습니다.')
      : vHome();
  }

  async function send() {
    err = '';
    const answers = Q.filter(q => isAnswered(S.ans[q.id])).map(q => {
      const a = S.ans[q.id];
      return { qid: q.id, kind: a.kind, pick: a.kind === 'pick' ? a.pick : null, note: a.note || '', ref: a.ref || '' };
    });
    if (!answers.length) err = '보낼 답이 없어요. 질문 하나에라도 답해 주세요.';
    else if (S.credit === 'name' && !S.name.trim()) err = '이름을 밝히시려면 이름을 적어 주세요.';
    else if (S.notify && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(S.email.trim())) err = '고친 뒤 알려 드릴 메일 주소를 적어 주세요. 알림이 필요 없으시면 2번 칸의 표시를 지워 주세요.';
    if (err) { render(); return; }
    sending = true; render();
    try {
      await api('answer', { k, answers, credit: S.credit, name: S.name, org: S.org, notify: S.notify, email: S.email.trim() });
      try { localStorage.removeItem(KEY); } catch (e) {}
      S.view = 'sent';
      sending = false; render(); top();
    } catch (e) {
      sending = false; err = e.message; render();
    }
  }

  app.addEventListener('click', e => {
    const b = e.target.closest('[data-act]');
    if (!b || !app.contains(b)) return;
    const act = b.dataset.act;
    if (act === 'pick' || act === 'nm') {
      const q = Q[S.i], a = S.ans[q.id] || {};
      if (act === 'nm') S.ans[q.id] = a.kind === 'nm' ? {} : { kind: 'nm', ref: a.ref || '' };
      else {
        const v = b.dataset.v, cur = a.kind === 'pick' ? `p${a.pick}` : a.kind === 'own' ? 'own' : '';
        S.ans[q.id] = cur === v ? { note: a.note || '' } : v === 'own' ? { kind: 'own', note: a.note || '' } : { kind: 'pick', pick: Number(v.slice(1)), note: a.note || '' };
      }
      save(); render(); return;
    }
    if (act === 'credit') { S.credit = b.value; save(); render(); return; }
    if (act === 'notify') { S.notify = b.checked; save(); render(); return; }
    if (act === 'send') { send(); return; }
    if (act === 'start') { S.view = 'q'; S.i = 0; }
    else if (act === 'home') S.view = 'home';
    else if (act === 'prev') S.i = Math.max(0, S.i - 1);
    else if (act === 'next') { if (S.i >= Q.length - 1) S.view = 'end'; else S.i += 1; }
    else if (act === 'back') { S.view = 'q'; S.i = Q.length - 1; }
    else return;
    err = '';
    save(); render(); top();
  });

  app.addEventListener('input', e => {
    const f = e.target.dataset && e.target.dataset.field;
    if (!f) return;
    if (f === 'note' || f === 'ref') {
      const q = Q[S.i];
      S.ans[q.id] = Object.assign(S.ans[q.id] || {}, { [f]: e.target.value });
    } else S[f] = e.target.value;
    save();
  });

  (async () => {
    if (!k) { app.innerHTML = msg('링크를 열 수 없어요', '받으신 메일의 링크를 그대로 눌러 열어 주세요.'); return; }
    try {
      D = await api('invite', { k });
      Q = D.questions.filter(q => !q.gone);
      restore();
      if (D.sent) S.view = 'already';
      else if (!Q.length) S.view = 'none';
      if (S.i >= Q.length) S.i = 0;
      render();
    } catch (e) {
      app.innerHTML = msg('링크를 열 수 없어요', e.message);
    }
  })();
})();
