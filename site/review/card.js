// 카드 자세히 보기 맨 아래에 ‘전공자 검수’ 칸을 보여 줘요(site/data/reviews.json을 읽어요).
// 검수 기록이 없는 카드에는 아무것도 나오지 않아요.
(() => {
  'use strict';
  let P = null;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const day = d => { const m = String(d || '').match(/^(\d{4})-(\d{2})-(\d{2})$/); return m ? `${+m[1]}.${+m[2]}.${+m[3]}` : esc(d); };
  const root = new URL('../', document.currentScript.src);
  const load = () => P || (P = fetch(new URL('data/reviews.json', root), { cache: 'no-cache' })
    .then(r => (r.ok ? r.json() : {}))
    .catch(() => ({})));

  if (!document.getElementById('rv-style')) {
    const st = document.createElement('style');
    st.id = 'rv-style';
    st.textContent = '.rv-box{margin:22px 0 0;border:1px solid rgba(0,0,0,.14);border-radius:12px;padding:0 14px}'
      + '.rv-box summary{min-height:46px;display:flex;align-items:center;gap:8px;font:600 15px/1.5 var(--sans,sans-serif);cursor:pointer}'
      + '.rv-box .rv-h{margin:6px 0 4px;font:600 13.5px/1.5 var(--sans,sans-serif);opacity:.75}'
      + '.rv-box ul{margin:0 0 10px;padding-left:20px;font:14.5px/1.7 var(--sans,sans-serif)}'
      + '.rv-box .rv-n{margin:0 0 12px;font:13px/1.6 var(--sans,sans-serif);opacity:.75}';
    document.head.appendChild(st);
  }

  window.cardReview = async (id, box) => {
    if (!box) return;
    const data = await load();
    const c = data && data.cards && data.cards[id];
    const lines = c && Array.isArray(c.lines) ? c.lines : [];
    if (!lines.length || !box.isConnected) { box.innerHTML = ''; return; }
    const asked = new Set(lines.map(x => x.q)).size;
    const edits = lines.filter(x => x.kind === 'edit').slice().reverse();
    box.innerHTML = `<details class="rv-box"><summary>전공자 검수 · 문장 ${asked}곳 확인</summary>
      <p class="rv-h">확인해 주신 분</p>
      <ul>${lines.map(x => `<li><b>${esc(x.what)}</b> · ${esc(x.who)}${x.second ? ` · ${esc(x.second)}` : ''}${x.kind === 'confirm' ? ' (지금 문장이 맞다고 확인)' : ''}</li>`).join('')}</ul>
      ${edits.length ? `<p class="rv-h">고친 기록</p><ul>${edits.map(x => `<li><b>${day(x.date)}</b> · ${esc(x.text)}</li>`).join('')}</ul>` : ''}
      <p class="rv-n">전공자께 여쭌 문장만 적었어요. 카드 전체를 확인받았다는 뜻은 아니에요.</p></details>`;
  };

  // 카드 주소로 바로 들어와서, 이 파일보다 카드가 먼저 그려졌을 때
  const m = location.hash.match(/^#c-([a-z0-9-]+)$/);
  const slot = document.getElementById('rvSlot');
  if (m && slot && !slot.innerHTML) window.cardReview(m[1], slot);
})();
