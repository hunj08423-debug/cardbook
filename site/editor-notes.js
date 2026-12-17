// 만든 이의 한마디 (편집자 코멘트) · editor-notes.js
// 2026-12-14 · 홍지훈 요청 · 명동대성당에 다녀온 뒤 "편집자 코멘트 같은 기능 넣어주실 수 있나요?
//   직접 가보고 느껴본 경험담을 짧게 나마 쓰는 것보다 좋은 건 없을테니까요"
// - 카드의 '알고 보면' 바로 아래(생각해 보기 위)에, 만든 이가 직접 가 보고·먹어 보고·들어 보고 느낀 것을 짧게 보여 줘요.
// - 글은 site/data/editor-notes.json 한 곳에 카드 번호(id)마다 적어요. 카드 글(data/ch-*.json)은 건드리지 않아요
//   (검수·다듬기 작업이 카드 파일을 계속 고치고 있어서, 서로 부딪히지 않게 따로 둠).
// - 출처를 확인한 카드 본문과 섞이지 않게, 날짜와 '직접 보고 느낀 것' 표시를 달아 따로 보여 줘요.
// - 한마디가 있는 카드는 제목 아래에 작은 표(칩)가 붙고, 누르면 한마디로 내려가요.
// - 아이와 함께 볼 때는 kid 줄이 있으면 그 줄을, 없으면 같은 글을 보여 줘요.
// - 한마디가 없는 카드에는 아무것도 나오지 않아요(검수 칸 review/card.js 와 같은 방식).
(() => {
  'use strict';
  const LABEL = '만든 이의 한마디';   // 이름을 '편집자 코멘트'로 바꾸려면 이 한 줄만 고치면 돼요
  let P = null;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ymd = d => String(d || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const dayLong = d => { const m = ymd(d); return m ? `${+m[1]}년 ${+m[2]}월 ${+m[3]}일` : esc(d); };
  const dayShort = d => { const m = ymd(d); return m ? `${+m[2]}월 ${+m[3]}일` : esc(d); };
  // 빈 줄은 문단, 한 줄 바꿈은 줄바꿈으로
  const paras = t => String(t || '').trim().split(/\n\s*\n/).filter(Boolean)
    .map(x => `<p class="ed-p">${esc(x.trim()).replace(/\n/g, '<br>')}</p>`).join('');
  const root = new URL('./', document.currentScript.src);
  const load = () => P || (P = fetch(new URL('data/editor-notes.json', root), { cache: 'no-cache' })
    .then(r => (r.ok ? r.json() : {}))
    .catch(() => ({})));

  if (!document.getElementById('ed-style')) {
    const st = document.createElement('style');
    st.id = 'ed-style';
    // 카드 본문과 구별되는 '쪽지' 느낌: 금빛 왼쪽 띠 · 사이트의 색 변수를 그대로 써서 어두운 화면에서도 맞아요
    st.textContent = '.ed-box{margin:18px 0 8px;padding:16px 18px 12px;border:1px solid var(--rule);border-left:4px solid var(--gold);border-radius:12px;background:var(--leaf)}'
      + '.ed-box .ed-k{margin:0;display:flex;align-items:center;gap:6px;font:700 14px/1.5 var(--sans);color:var(--gold-lo)}'
      + ':root[data-theme="dark"] .ed-box .ed-k{color:var(--gold)}'
      + '@media (prefers-color-scheme:dark){:root:not([data-theme="light"]) .ed-box .ed-k{color:var(--gold)}}'
      + '.ed-box .ed-k svg{flex:none}'
      + '.ed-box .ed-meta{margin:2px 0 10px;font:13px/1.6 var(--sans);color:var(--ink3)}'
      + '.ed-box .ed-p{margin:0 0 10px;font:16.5px/1.85 var(--serif);color:var(--ink)}'
      + '.ed-box .ed-fig{margin:4px 0 10px}'
      + '.ed-box .ed-fig img{display:block;width:100%;height:auto;border-radius:10px;background:var(--rule)}'
      + '.ed-box .ed-fig figcaption{margin-top:6px;font:12.5px/1.5 var(--sans);color:var(--ink3)}'
      + '.ed-box .ed-n{margin:6px 0 0;padding-top:8px;border-top:1px dashed var(--rule);font:12.5px/1.6 var(--sans);color:var(--ink3)}'
      + '.ed-box .ed-more{margin:4px 0 0}'
      + '.ed-box .ed-more summary{min-height:42px;display:flex;align-items:center;list-style:none;font:600 14px/1.5 var(--sans);color:var(--ink2);cursor:pointer}'
      + '.ed-box .ed-more summary::-webkit-details-marker{display:none}'
      // 펼칠 수 있다는 표시(›, 펼치면 ⌄)
      + '.ed-box .ed-more summary::before{content:"";flex:none;width:7px;height:7px;margin:0 12px 0 3px;border-right:2px solid currentColor;border-bottom:2px solid currentColor;transform:rotate(-45deg);transition:transform .15s}'
      + '.ed-box .ed-more[open] summary::before{transform:rotate(45deg)}'
      + '.ed-box .ed-old{padding-top:4px;border-top:1px solid var(--rule)}'
      + '.ed-chip{display:inline-flex;align-items:center;gap:6px;margin:10px 0 0;min-height:36px;padding:6px 12px;border:1px solid var(--rule);border-radius:999px;background:var(--leaf);color:var(--ink2);font:500 13px/1.4 var(--sans);cursor:pointer}'
      + '.ed-chip b{color:var(--gold-lo);font-weight:700}'
      + ':root[data-theme="dark"] .ed-chip b{color:var(--gold)}'
      + '@media (prefers-color-scheme:dark){:root:not([data-theme="light"]) .ed-chip b{color:var(--gold)}}';
    document.head.appendChild(st);
  }

  const PEN = '<svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>';

  function one(n, kid) {
    const text = kid && n.kid ? n.kid : n.text;
    const photo = n.photo ? `<figure class="ed-fig"><img src="${esc(new URL(n.photo,root).href)}" alt="${esc(n.alt || '')}" loading="lazy"><figcaption>${esc(n.cap || ('사진: 만든 이가 직접 찍음' + (n.date ? ' · ' + dayShort(n.date) : '')))}</figcaption></figure>` : '';
    const how = n.how || (n.date ? '직접 다녀와서' : '');
    return `<p class="ed-meta">${n.date ? dayLong(n.date) : ''}${n.date && how ? ' · ' : ''}${esc(how)}</p>${paras(text)}${photo}`;
  }

  window.editorNote = async (id, box, opt) => {
    if (!box) return;
    const data = await load();
    const list = ((data && data.notes && data.notes[id]) || [])
      .filter(n => n && (n.text || n.kid))
      .slice().sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
    // 글쓰기 창에서 연 같은 출처의 카드에서만, 저장 전인 한 편을 맨 앞에 보여 줍니다.
    let draft = null;
    if (window.parent !== window && new URLSearchParams(location.search).get('note-preview') === '1') {
      try { draft = window.parent.cardbookDraft?.(id); } catch { /* 외부 창은 무시 */ }
      if (draft?.text) list.unshift({text: draft.text, kid: draft.kid, date: draft.date, how: draft.how});
    }
    const body = box.closest('.sh-body');
    const oldChip = body && body.querySelector('.ed-chip'); if (oldChip) oldChip.remove();
    if (!list.length || !box.isConnected) { box.innerHTML = ''; return; }
    const kid = !!(opt && opt.kid);
    const rest = list.slice(1);
    box.innerHTML = `<section class="ed-box" id="edNote" aria-label="${esc(LABEL)}">
      <p class="ed-k">${PEN}${esc(LABEL)}</p>
      ${one(list[0], kid)}
      ${rest.length ? `<details class="ed-more"><summary>다른 날의 한마디 ${rest.length}개</summary><div class="ed-old">${rest.map(n => one(n, kid)).join('')}</div></details>` : ''}
      <p class="ed-n">만든 이가 직접 겪고 느낀 것을 적은 개인의 글이에요. 출처를 단 카드 본문과는 따로 봐 주세요.</p>
    </section>`;
    if (draft?.text) {
      box.querySelector('.ed-k').textContent = LABEL + ' · 미리 보기';
      requestAnimationFrame(() => box.scrollIntoView({block: 'center'}));
    }
    // 제목 아래 작은 표: 누르면 한마디로 내려가요
    const by = body && (body.querySelector('.sh-by') || body.querySelector('#shTitle'));
    if (by) {
      const chip = document.createElement('button');
      chip.type = 'button'; chip.className = 'ed-chip';
      chip.innerHTML = `${PEN}<b>${esc(LABEL)}</b>${list[0].date ? ' · ' + dayShort(list[0].date) : ''}`;
      chip.onclick = () => { const t = document.getElementById('edNote'); if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
      by.insertAdjacentElement('afterend', chip);
    }
  };

  // 이 파일이 카드보다 늦게 불렸으면(주소로 카드를 바로 열었을 때) 열린 카드에 채워 줘요
  const slot = document.getElementById('edSlot');
  const m = decodeURIComponent(location.hash.slice(1)).match(/^c-(.+)$/);
  const kidBtn = document.getElementById('kid');
  if (slot && m && !slot.innerHTML) window.editorNote(m[1], slot, { kid: !!kidBtn && kidBtn.getAttribute('aria-pressed') === 'true' });
})();
