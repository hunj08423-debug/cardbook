// 해석이 걸린 문장을 고칠 때, 다른 전통의 검수자가 두 번째로 보는 화면(review/second.html#k=...)
(() => {
  'use strict';
  const app = document.getElementById('app');
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const k = (location.hash.match(/k=([a-z0-9]+)/i) || [])[1] || '';
  let D = null, err = '', busy = false;
  const F = { name: '', trad: '', note: '' };

  async function api(path, body) {
    const r = await fetch('/api/review/' + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    let j = {};
    try { j = await r.json(); } catch (e) {}
    if (!r.ok || !j.ok) throw new Error(j.error || '잠시 문제가 생겼어요. 조금 뒤 다시 해 주세요.');
    return j;
  }
  function hl(text, mark, cls) {
    const t = String(text || ''), m = String(mark || '');
    if (!m || t.indexOf(m) < 0) return esc(t);
    return t.split(m).map(esc).join(`<mark${cls ? ` class="${cls}"` : ''}>${esc(m)}</mark>`);
  }
  const msg = (title, text) => `<div class="stack" style="align-items:center;text-align:center;padding:36px 0">
    <h1>${esc(title)}</h1><p class="lead" style="max-width:520px">${esc(text)}</p>
    <a class="btn line" href="/">처음 만나는 기독교 문화 둘러보기</a></div>`;

  function render() {
    const d = D;
    app.innerHTML = `<div class="stack">
      <p class="kicker">다른 전통의 검수자께 드리는 부탁</p>
      <h1>이 문장, 이렇게 고쳐도 될까요?</h1>
      <p class="lead">‘처음 만나는 기독교 문화’는 교회 교육 자원봉사자 한 사람이 AI의 도움을 받아 쓰는 기독교 문화 안내서예요. 전공자 한 분의 답을 바탕으로 카드 문장을 고치려고 해요. 해석이 걸린 문장이라 다른 전통에 계신 분께 한 번 더 여쭤요.</p>
      <div class="row" style="gap:12px;flex-wrap:nowrap">${d.img ? `<img class="thumb" src="${esc(d.img)}" alt="">` : ''}
        <p class="small muted">「${esc(d.title)}」 카드 · ${esc(d.short)} · <a href="${esc(d.link)}" target="_blank" rel="noopener">카드 보기</a></p></div>
      <h2>${esc(d.head)}</h2>
      <div class="box sand"><h3>지금 문장</h3><p class="quote">${d.now ? hl(d.now, d.from) : esc(d.from)}</p></div>
      <div class="box blue"><h3>고친 문장</h3><p class="quote">${d.after ? hl(d.after, d.to, 'to') : esc(d.to)}</p></div>
      ${d.gone ? '<p class="small muted">사이트에 올라간 카드에서 이 문장을 아직 찾지 못했어요. 그사이 문장이 바뀌었을 수 있어요.</p>' : ''}
      <div class="stack s"><h3>들어온 답</h3><p><b>${esc(d.answer)}</b> · ${esc(d.who)}</p>${d.note ? `<p class="quote">“${esc(d.note)}”</p>` : ''}</div>
      <div><h3>자료가 말하는 것</h3>
        ${d.srcs.map(s => `<div class="src"><span>${s.u ? `<a href="${esc(s.u)}" target="_blank" rel="noopener noreferrer">${esc(s.who)}</a>` : esc(s.who)}</span><b>${esc(s.says)}</b></div>`).join('')}
        ${d.why ? `<p class="small muted" style="margin-top:10px">${esc(d.why)}</p>` : ''}</div>
      <div class="row" style="align-items:flex-start">
        <label class="f" style="flex:1 1 200px">이름 <span class="o">(적지 않아도 돼요)</span><input type="text" data-f="name" value="${esc(F.name)}" autocomplete="name"></label>
        <label class="f" style="flex:1 1 200px">전통·교파 <span class="o">(예: 정교회, 가톨릭, 개신교)</span><input type="text" data-f="trad" value="${esc(F.trad)}"></label></div>
      <label class="f">한마디 <span class="o">(반영하지 않기를 권하실 때 이유를 적어 주시면 큰 도움이 돼요)</span><textarea data-f="note">${esc(F.note)}</textarea></label>
      ${err ? `<p class="err" role="alert">${esc(err)}</p>` : ''}
      <div class="row"><button type="button" class="btn" data-act="yes" ${busy ? 'disabled' : ''}>이렇게 고치는 데 동의해요</button>
        <button type="button" class="btn plain" data-act="no" ${busy ? 'disabled' : ''}>반영하지 않는 게 좋겠어요</button></div>
      <p class="small muted">동의하시면 카드에 곧바로 반영되고, 카드 아래 ‘전공자 검수’ 칸에 적어 주신 이름(또는 ‘다른 전통의 검수자 한 분’)으로 남아요. 적어 주신 한마디는 사이트에 올리지 않아요.</p>
    </div>`;
  }

  app.addEventListener('input', e => { const f = e.target.dataset && e.target.dataset.f; if (f) F[f] = e.target.value; });
  app.addEventListener('click', async e => {
    const b = e.target.closest('[data-act]');
    if (!b || busy) return;
    const ok = b.dataset.act === 'yes';
    busy = true; err = ''; render();
    try {
      await api('second/decide', { k, ok, name: F.name, trad: F.trad, note: F.note });
      app.innerHTML = ok
        ? msg('고맙습니다', '동의해 주신 대로 카드에 반영했어요. 몇 분 뒤 사이트에 보여요.')
        : msg('고맙습니다', '반영하지 않고, 남겨 주신 말씀과 함께 만든 이에게 돌려보냈어요.');
    } catch (x) {
      busy = false; err = x.message; render();
    }
  });

  (async () => {
    if (!k) { app.innerHTML = msg('링크를 열 수 없어요', '받으신 메일의 링크를 그대로 눌러 열어 주세요.'); return; }
    try { D = await api('second/view', { k }); render(); }
    catch (e) { app.innerHTML = msg('링크를 열 수 없어요', e.message); }
  })();
})();
