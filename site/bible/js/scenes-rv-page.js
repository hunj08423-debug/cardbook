// 성경 장면 카드 검수자 첫 화면(christculture.net/bible/scenes/rv.html)
// 2026-12-10 · 지훈님 '검수 문제는 검수 기능을 지난번처럼 틀로 만들어 놓읍시다' · Claude
// 한 장면 검수자 첫 화면(site/m/rv-page.js)을 그대로 본떴어요. 다른 점: 서버 /api/review/sc/, 이 기기 표시 'sc-rv',
// 영상의 한 줄 대신 카드의 문장, 영상 대신 카드(index.html?rv=1#GEN.1.3).
// 검수자 링크(#k=…)로 들어오면 검수자 모드를 시작하고, 그다음부터는 ‘내 검수’를 보여 줘요.
(() => {
  'use strict';
  const app = document.getElementById('app');
  const API = '/api/review/sc/';
  // 장면 번호 'gen-001-3' → 카드 쪽 주소의 '#GEN.1.3'
  const hashOf = id => { const m = /^([0-9a-z]{2,3})-(\d{3})-(\d{1,2})$/.exec(String(id || '')); return m ? `#${m[1].toUpperCase()}.${Number(m[2])}.${Number(m[3])}` : ''; };
  const cardUrl = (id, beat) => `index.html?rv=1${beat != null ? `&amp;b=${Number(beat)}` : ''}${hashOf(id)}`;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const when = iso => { const d = new Date(iso); return isNaN(d) ? '' : `${d.getMonth() + 1}월 ${d.getDate()}일`; };
  const S = { k: '', link: null, me: null, f: { credit: 'field', name: '', org: '', email: '', notify: false }, edit: false, busy: false, err: '' };

  async function call(path, body) {
    const post = body !== undefined;
    const r = await fetch(API + path, {
      method: post ? 'POST' : 'GET', credentials: 'same-origin', cache: 'no-store',
      headers: post ? { 'x-review': '1', 'content-type': 'application/json' } : { 'x-review': '1' },
      body: post ? JSON.stringify(body) : undefined
    });
    let j = {};
    try { j = await r.json(); } catch (e) { j = {}; }
    if (!r.ok || !j.ok) {
      const err = new Error(j.error || '문제가 생겼어요. 잠시 뒤 다시 해 주세요.');
      err.code = j.code || '';
      throw err;
    }
    return j;
  }
  const mark = on => { try { if (on) localStorage.setItem('sc-rv', '1'); else localStorage.removeItem('sc-rv'); } catch (e) { /* 그만 */ } };

  // ---------- 이름 밝히는 방식 ----------
  function credForm(fieldLabel) {
    const f = S.f;
    const opts = [
      ['field', '전공만 밝히기', `공개 기록에 ‘${fieldLabel || ''} 전공자 한 분’으로 적혀요`],
      ['name', '이름과 소속 밝히기', '예: ‘홍길동(○○대학교) 님’'],
      ['anon', '밝히지 않기', '‘전공자 한 분’으로만 적혀요']
    ];
    return opts.map(([v, l, s]) => `<button type="button" class="rv-opt" data-a="credit" data-v="${v}" aria-pressed="${f.credit === v}"><span class="dot"></span><span>${l}<br><span class="rvp-muted rvp-small">${esc(s)}</span></span></button>`).join('')
      + (f.credit === 'name' ? `<label class="rv-f" for="f-name">이름</label><input type="text" id="f-name" data-f="name" value="${esc(f.name)}" autocomplete="name">`
        + `<label class="rv-f" for="f-org">소속 <span>(적지 않아도 돼요)</span></label><input type="text" id="f-org" data-f="org" value="${esc(f.org)}" autocomplete="organization">` : '')
      + `<label class="rv-cb"><input type="checkbox" data-f="notify" ${f.notify ? 'checked' : ''}><span>반영 결과를 메일로도 받을게요</span></label>`
      + (f.notify ? `<label class="rv-f" for="f-email">메일 주소</label><input type="email" id="f-email" data-f="email" value="${esc(f.email)}" autocomplete="email">` : '')
      + '<p class="rv-note">이름과 메일은 운영자만 봐요. 공개 기록에는 고르신 방식대로만 적혀요. 나중에 ‘내 검수’에서 바꿀 수 있어요.</p>';
  }
  const formOk = () => (S.f.credit !== 'name' || S.f.name.trim()) && (!S.f.notify || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(S.f.email.trim()));
  const errBox = () => (S.err ? `<p class="rv-err" role="alert">${esc(S.err)}</p>` : '');

  // ---------- 링크로 들어왔을 때 ----------
  function joinView() {
    const L = S.link;
    const how = `<div class="rvp-box"><b>이렇게 해요</b><ul class="how">
      <li>카드를 읽으시다가 <b>문장을 누르면</b> 그 문장의 근거와 검수 칸이 열려요. 카드 머리의 <b>검수</b> 단추로도 열려요.</li>
      <li>근거가 맞으면 <b>근거가 맞아요</b>를 눌러 주세요. 누르는 대로 바로 공개 기록에 남아요.</li>
      <li>고칠 곳이 있으면 <b>고칠 곳이 있어요</b>로 의견을 남겨 주세요. 사실을 고치자는 의견에는 근거(논문 이름과 쪽, 기관 자료 주소 등)를 함께 적어 주세요. 운영자가 근거를 확인한 뒤 반영해요.</li>
      <li>여쭙는 질문이 있는 문장에는 <b>점선 밑줄</b>이 그어져 있어요. 다른 분들의 답은 내 답을 보낸 뒤에 보여요.</li></ul></div>`;
    const test = L.test ? '<p class="rvp-box gold rvp-small">시험용 링크예요. 여기서 남긴 것은 공개 기록에 남지 않아요.</p>' : '';
    if (L.joined && !S.edit) {
      app.innerHTML = `<p class="kick">성경 장면 카드 · 검수자 링크</p><h1>${L.greet ? `${esc(L.greet)}, 다시 오셨네요` : '다시 오셨네요'}</h1>
        <p class="lead">이 링크로 이미 검수자 모드를 시작하셨어요. 이 기기에서도 이어서 하실 수 있어요.</p>${test}${errBox()}
        <div class="row"><button type="button" class="rv-btn main" data-a="keep" ${S.busy ? 'disabled' : ''}>이 기기에서도 이어서 하기</button>
        <button type="button" class="rv-btn plain" data-a="edit">이름 밝히는 방식도 다시 고르기</button></div>${how}`;
      return;
    }
    app.innerHTML = `<p class="kick">성경 장면 카드 · 검수자 링크</p><h1>${L.greet ? `${esc(L.greet)}, 반가워요` : '반가워요'}</h1>
      <p class="lead">‘성경 장면 카드’는 성경 장면마다 그와 이어지는 사본·유물·이웃 나라의 기록을 보여 주는 카드예요. 카드의 문장마다 근거(논문, 유물, 기관 자료)를 붙여 두었는데, 전공하신 분의 눈으로 한 번 봐 주시면 큰 도움이 돼요.</p>
      ${test}${how}<h2>공개 기록에 어떻게 적을까요?</h2>${credForm(L.fieldLabel)}${errBox()}
      <div class="row"><button type="button" class="rv-btn main" data-a="join" ${formOk() && !S.busy ? '' : 'disabled'}>검수자 모드 시작하기</button></div>
      <p class="rv-note">이 기기(브라우저)에 검수자 표시를 남겨요. 다른 기기에서도 같은 링크로 들어오시면 이어서 하실 수 있어요.</p>`;
  }

  // ---------- 내 검수 ----------
  function homeView() {
    const m = S.me, me = m.me;
    const n = Object.values(m.open || {}).reduce((a, b) => a + b, 0), asks = Object.values(m.asks || {}).reduce((a, b) => a + b, 0);
    const first = (m.shorts || []).find(s => s.open || s.asks);
    let h = `<p class="kick">성경 장면 카드 · 내 검수</p><h1>${me.greet ? `${esc(me.greet)}, 고맙습니다` : '고맙습니다'}</h1>
      <p class="lead">${n ? `여쭙는 질문 ${n}개가 남았어요.` : '여쭙는 질문에 모두 답하셨어요.'}${asks ? ` 운영자가 여쭌 것이 ${asks}개 있어요.` : ''}</p>
      <div class="row">${first ? `<a class="rv-btn main" href="${cardUrl(first.id)}">${n ? '질문부터 보기' : '여쭌 것 보러 가기'}</a>` : ''}
      <a class="rv-btn plain" href="index.html">카드 보러 가기</a></div>`;
    if (me.test) h += '<p class="rvp-box gold rvp-small">시험용 링크예요. 여기서 남긴 것은 공개 기록에 남지 않아요.</p>';
    if (S.err) h += errBox();
    if ((m.shorts || []).length) {
      h += '<h2>여쭙는 장면</h2><div class="rvp-grid">' + m.shorts.map(s => {
        const k = s.open + s.asks;
        return `<a class="rvp-tile" href="${cardUrl(s.id)}"><span><small>${esc(s.kick || '')}</small>${esc(s.title)}<small>${s.open ? `질문 ${s.open}개` : s.asks ? `여쭌 것 ${s.asks}개` : '답을 모두 보냈어요'}</small></span>${k ? `<span class="bdg">${k}</span>` : ''}</a>`;
      }).join('') + '</div>';
    }
    h += '<h2>내가 남긴 것</h2>';
    const items = m.mine || [];
    if (!items.length) h += '<p class="rvp-muted rvp-small">아직 남긴 것이 없어요. 카드를 읽으시다가 문장을 눌러 보세요.</p>';
    else {
      h += '<div class="rvp-box">' + items.map(x => `<div class="rvp-item"><p class="h"><span class="k">${esc(x.label)}</span>${esc(x.title)} · 문장 ${x.beat + 1}<span>· ${when(x.at)}</span></p>
        <p class="w">${esc(x.what)}</p><div class="rv-row"><span class="rv-st t-${esc(x.tone)}">${esc(x.status)}</span>
        ${x.asked ? `<a class="rv-btn small" href="${cardUrl(x.short, x.beat)}">답하러 가기</a>` : ''}</div>
        ${x.msg ? `<p class="m">${x.asked ? '운영자가 여쭌 말' : '운영자가 보낸 말'}: “${esc(x.msg)}”</p>` : ''}</div>`).join('') + '</div>';
    }
    h += '<h2>공개 기록에 적히는 이름</h2>';
    if (!S.edit) {
      h += `<p>지금은 <b>‘${esc(me.who)}’</b>로 적혀요.${me.notify ? ` 반영 결과는 ${esc(me.email)}로도 알려 드려요.` : ''}</p>
        <div class="row"><button type="button" class="rv-btn plain" data-a="edit">바꾸기</button></div>`;
    } else {
      h += credForm(me.fieldLabel) + `<div class="row"><button type="button" class="rv-btn main" data-a="save" ${formOk() && !S.busy ? '' : 'disabled'}>저장</button>
        <button type="button" class="rv-btn plain" data-a="unedit">그만두기</button></div>`;
    }
    h += `<h2>이 기기</h2><p class="rvp-small rvp-muted">검수자 모드를 끄면 이 기기에서는 카드의 ‘검수’ 단추가 사라져요. 받으신 링크로 언제든 다시 켤 수 있어요.</p>
      <div class="row"><button type="button" class="rv-btn plain" data-a="leave">이 기기에서 검수자 모드 끄기</button></div>`;
    app.innerHTML = h;
  }

  function noSession(text) {
    app.innerHTML = `<p class="kick">성경 장면 카드 · 검수자</p><h1>검수자 링크로 들어와 주세요</h1>
      <p class="lead">${esc(text || '이 기기에서는 검수자 모드가 꺼져 있어요. 메일로 받으신 검수자 링크를 다시 눌러 주시면 이어서 하실 수 있어요.')}</p>
      <div class="row"><a class="rv-btn plain" href="index.html">성경 장면 카드 보러 가기</a></div>`;
  }

  function render() {
    if (S.me) homeView();
    else if (S.link) joinView();
  }

  async function loadMe() {
    try {
      S.me = await call('me');
      mark(true);
      const me = S.me.me;
      S.f = { credit: me.credit || 'field', name: me.name || '', org: me.org || '', email: me.email || '', notify: !!me.notify };
      render();
    } catch (e) {
      if (e.code === 'rv-login') { mark(false); noSession(); } else app.innerHTML = `<p class="rv-err" role="alert">${esc(e.message)}</p>`;
    }
  }

  app.addEventListener('click', async e => {
    const b = e.target.closest('[data-a]');
    if (!b || b.disabled) return;
    const a = b.dataset.a;
    if (a === 'credit') { S.f.credit = b.dataset.v; render(); return; }
    if (a === 'edit') { S.edit = true; S.err = ''; render(); return; }
    if (a === 'unedit') { S.edit = false; S.err = ''; render(); return; }
    S.busy = true; S.err = '';
    render();
    try {
      if (a === 'join' || a === 'keep') {
        await call('join', a === 'keep' ? { k: S.k, keep: true } : { k: S.k, ...S.f });
        mark(true);
        history.replaceState(null, '', location.pathname);
        S.link = null; S.edit = false;
        await loadMe();
      } else if (a === 'save') {
        await call('settings', S.f);
        S.edit = false;
        await loadMe();
      } else if (a === 'leave') {
        await call('leave', {});
        mark(false);
        S.me = null;
        noSession('이 기기에서 검수자 모드를 껐어요. 받으신 링크로 언제든 다시 켤 수 있어요.');
      }
    } catch (err) {
      S.err = err.message;
    }
    S.busy = false;
    if (S.me || S.link) render();
  });

  function onField(e) {
    const t = e.target, f = t.dataset && t.dataset.f;
    if (!f) return;
    S.f[f] = t.type === 'checkbox' ? t.checked : t.value;
    if (t.type === 'checkbox') { render(); const el = app.querySelector(`[data-f="${f}"]`); if (el) el.focus(); return; }
    const go = app.querySelector('[data-a="join"],[data-a="save"]');
    if (go) go.disabled = !formOk() || S.busy;
  }
  app.addEventListener('input', onField);
  app.addEventListener('change', e => { if (e.target.type === 'checkbox') onField(e); });

  (async () => {
    const m = location.hash.match(/(?:^#|&)k=([a-z0-9]{10,64})/);
    if (!m) { loadMe(); return; }
    S.k = m[1];
    try {
      S.link = await call('link', { k: S.k });
      if (S.link.joined) S.f.credit = S.link.credit || 'field';
      render();
    } catch (e) {
      noSession(e.message);
    }
  })();
})();
