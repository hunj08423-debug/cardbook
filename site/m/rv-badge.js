// 한 장면 진열장(index.html): 검수자 링크로 들어온 기기에서만 맨 위에 ‘검수자 모드’ 줄을 보여 줘요.
(() => {
  'use strict';
  let on = false;
  try { on = localStorage.getItem('hj-rv') === '1'; } catch (e) { on = false; }
  if (!on) return;
  if (!document.querySelector('link[href^="rv.css"]')) {
    const l = document.createElement('link');
    l.rel = 'stylesheet'; l.href = 'rv.css?v=1';
    document.head.appendChild(l);
  }
  fetch('/api/review/hj/me', { credentials: 'same-origin', cache: 'no-store', headers: { 'x-review': '1' } })
    .then(r => r.json().catch(() => ({})).then(j => ({ r, j })))
    .then(({ r, j }) => {
      if (r.status === 401) { try { localStorage.removeItem('hj-rv'); } catch (e) { /* 그만 */ } return; }
      if (!j || !j.ok) return;
      const sum = o => Object.values(o || {}).reduce((a, b) => a + b, 0);
      const n = sum(j.open), a = sum(j.asks);
      const bar = document.createElement('a');
      bar.className = 'rv-bar';
      bar.href = 'rv.html';
      bar.innerHTML = `<b>검수자 모드</b><span>${n ? `여쭙는 질문 ${n}개` : '내 검수 보기'}${a ? ` · 운영자가 여쭌 것 ${a}개` : ''}</span><i aria-hidden="true">→</i>`;
      const box = document.getElementById('scroll') || document.body;
      box.insertBefore(bar, box.firstChild);
    })
    .catch(() => { /* 검수 서버에 닿지 않으면 그냥 넘어가요 */ });
})();
