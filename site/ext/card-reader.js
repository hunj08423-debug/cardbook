/* 한국어 기본 카드. 화면용 자료가 없는 경우에는 원래 카드로 연다. */
window.CardReader = (() => {
  'use strict';
  const paths = new Map([
    ['ath-meteora', '/_read/c/data/reader/ath-meteora-86b1de21da77.json'],
    ['lig-wreath', '/_read/c/data/reader/lig-wreath-ee8eaba90eec.json'],
    ['art-opsolder', '/_read/c/data/reader/art-opsolder-cc10c70ff76f.json'],
    ['art-beaune', '/_read/c/data/reader/art-beaune-3efcb4810294.json'],
    ['art-ravenna', '/_read/c/data/reader/art-ravenna-d63a854deeb5.json'],
    ['sci2-pascal', '/_read/c/data/reader/sci2-pascal-f13a6ecc8253.json'],
    ['sci-meridian', '/_read/c/data/reader/sci-meridian-47541d42168b.json'],
    ['art2-dellarobbia', '/_read/c/data/reader/art2-dellarobbia-34e2d89e18a3.json'],
    ['poly-gideon', '/_read/c/data/reader/poly-gideon-a38e15034867.json'],
    ['poly-plantin', '/_read/c/data/reader/poly-plantin-b459d08ded17.json'],
    ['sci-salisburyclock', '/_read/c/data/reader/sci-salisburyclock-f4119f02738a.json'],
    ['art4-vermeer', '/_read/c/data/reader/art4-vermeer-78905df486a4.json'],
    ['sci2-santospirito', '/_read/c/data/reader/sci2-santospirito-ee2bc00d9468.json']
  ]);
  const pending = new Map();
  let detach = null;
  function load(id) {
    if (!paths.has(id) || MY[id]) return null;
    if (!pending.has(id)) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 4500);
      const req = fetch(paths.get(id), {signal: controller.signal})
        .then(r => { if (!r.ok) throw Error('reader'); return r.json(); })
        .then(d => {
          if (d.id !== id || !d.scenes?.length || !d.body?.[0]?.length || !d.body?.[1]?.length ||
              !d.question?.[1] || !d.thought?.[1] || !d.sources?.length) throw Error('edition');
          return d;
        })
        .catch(() => { pending.delete(id); return null; })
        .finally(() => clearTimeout(timer));
      pending.set(id, req);
    }
    return pending.get(id);
  }
  function dispose() { if (detach) detach(); detach = null; }
  function sourceLink(url, text) {
    if (!/^https:\/\//.test(url)) return esc(text);
    return `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(text)}</a>`;
  }
  // 장식은 선과 도형만 허용한다. 원격 문자열을 HTML로 삽입하지 않는다.
  function divider(xml) {
    const svg = new DOMParser().parseFromString(xml, 'image/svg+xml').documentElement;
    const allowed = ['viewBox','d','cx','cy','r','rx','ry','width','height','x','y','transform','aria-hidden','fill'];
    function convert(el) {
      if (!['svg','g','path','circle','ellipse','rect'].includes(el.tagName)) return '';
      const node = document.createElementNS('http://www.w3.org/2000/svg', el.tagName);
      for (const {name, value} of el.attributes) {
        if (allowed.includes(name) && (name !== 'fill' || /^(none|currentColor)$/.test(value))) node.setAttribute(name,value);
      }
      for (const child of el.children) node.append(convert(child));
      return node;
    }
    return convert(svg);
  }
  function mount(c, chd, d) {
    const id = c.id, ch = chOf(IX.cards[id].ch), set = IX.sets[c.set];
    const deep = IX.deep[id], item = chd.items[c.item], scenes = d.scenes;
    const link = (u,label) => `<a href="${esc(u)}">${esc(label)}</a>`;
    const svg = path => `<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${path}"/></svg>`;
    const caret = svg('M5 9l7 7 7-7');
    const book = svg('M12 6.7C9.6 4.9 6.1 4.5 2 5.1v13c4.1-.6 7.6-.2 10 1.6 2.4-1.8 5.9-2.2 10-1.6v-13c-4.1-.6-7.6-.2-10 1.6Zm0 0v13M5 9c1.5-.1 2.7 0 4 .5M5 12.3c1.5-.1 2.7 0 4 .5m6-3.3c1.3-.5 2.5-.6 4-.5m-4 3.8c1.3-.5 2.5-.6 4-.5');
    const title = d.title || c.t;
    const credit = d.author + ' · ' + d.licence;
    const links = d.sources.map(([label,note,url]) => `<li>${sourceLink(url,label)}${note ? ' · '+esc(note) : ''}</li>`).join('');
    let page = 0, opened = false, touch = null, observer;
    panel.classList.add('rc-panel');
    sheet.classList.add('rc-sheet');
    panel.innerHTML = `
      <div class="rc-toolbar">
        <button type="button" data-edition="0">일반판</button><i></i><button type="button" data-edition="1">아이판</button>
        <button type="button" class="rc-close" aria-label="카드 닫기" title="닫기">${svg('M5 5l14 14M5 19 19 5')}</button>
      </div>
      <div class="rc-scroll" tabindex="0" aria-label="카드 내용">
        <figure class="rc-hero" data-card="${id}">
          <div class="rc-picture">
            <button type="button" class="rc-frame" aria-label="${esc(title)} 사진 확대" aria-haspopup="dialog">
              <img src="${esc(img(id))}" alt="${esc(d.alt)}" id="shImg" draggable="false" width="1200" height="${d.height}">
            </button>
          </div>
          <figcaption>
            <a href="${esc(d.creditUrl)}" aria-label="${esc(credit)} 사진 정보" target="_blank" rel="noopener noreferrer">${esc(credit)}<span> · 사진 정보</span></a>
            <button type="button" id="stGo" aria-controls="story" aria-expanded="false">
              <svg aria-hidden="true" viewBox="0 0 24 24"><rect x="1.5" y="3" width="21" height="18" rx="3.5"/><path fill="currentColor" stroke="none" d="M9 7l8 5-8 5Z"/></svg>
              ${svg('M5 15l7-7 7 7')}<span></span>
            </button>
          </figcaption>
          <div id="story" hidden>
            <p id="stText" aria-live="polite" aria-atomic="true"></p>
            <nav aria-label="장면 이동"><button type="button" id="stPrev">이전</button><span class="st-dots" role="img"></span><button type="button" id="stNext">다음</button></nav>
          </div>
        </figure>
        <div class="sh-body rc-page">
          <p class="crumbs">${link('#ch-'+ch.id,ch.no+'장 '+ch.t)}${set.k && ch.t!==set.k ? ` <span aria-hidden="true">›</span> ${esc(set.k)}` : ''}</p>
          <h2 class="sh-t" id="shTitle">${esc(title)}</h2>
          <p class="sh-tag">${esc(d.tag)}</p><p class="sh-by">${esc(d.by)}</p>
          <h3 class="rc-question"></h3>
          <section class="rc-prose" aria-label="본문"></section>
          <aside class="rc-thought"><h3>생각해 보기</h3><p></p></aside>
          <div class="rc-mark" aria-hidden="true"></div>
          <div id="edSlot"></div><div id="gvSlot"></div>
          <details class="rc-foot">
            <summary>사진과 출처 ${caret}</summary>
            <p>${sourceLink(d.creditUrl,c.cr)} · ${sourceLink(d.licUrl,d.licence)}<br>장면에 따라 같은 이미지의 일부를 확대해 보여 줍니다.</p>
            <ul>${links}</ul>
            <div class="rc-geo"></div>
            ${item ? link('#i-'+c.item,'기존 안내와 자료 보기 →') : ''}
            <div class="sh-body rc-quote"><p class="line">“${esc(c.line)}”</p></div>
          </details>
          <section class="go-net-box rc-net" aria-label="이어 읽기" ${deep?'':'hidden'}>
            ${deep?`<a class="rc-deep" href="${esc(deep)}" target="_blank" rel="noopener" title="새 탭에서 깊이 있게 읽기">
              ${book}<span><strong>${esc(title)}</strong> <span>깊이 있게 읽기</span></span>${svg('M4 12h15m-6-6 6 6-6 6')}
            </a>`:''}
            <div class="rc-related"></div>
          </section>
          <p id="gotNote" class="got-note" hidden></p>
          <div id="rvSlot"></div>
        </div>
      </div>`;
    const find = s => panel.querySelector(s);
    const scroll = find('.rc-scroll'), hero = find('.rc-hero'), picture = find('.rc-frame');
    const toggle = find('#stGo'), next = find('#stNext'), prev = find('#stPrev');
    const note = find('#gotNote'), box = find('#story'), image = find('#shImg'), dots = find('.st-dots');
    const ratio = 1200/d.height;
    hero.style.setProperty('--ratio', ratio);
    find('.rc-related').dataset.order = d.related.join(' ');
    find('.rc-mark').append(divider(d.mark));
    find('.rc-close').onclick = leaveSheet;
    if (window.cardReview) window.cardReview(id, find('#rvSlot'));
    if (window.goVisit) window.goVisit(id, find('#gvSlot'));
    function align() {
      if (!opened || !hero.isConnected) return;
      const [x,y,z] = scenes[page];
      const side = matchMedia('(max-height:525px) and (orientation:landscape) and (min-width:580px)').matches;
      const aspect = ratio>2 && !side && z>1 ? Math.min(ratio,Math.max(1.36,hero.clientWidth/340)) : ratio;
      const room = scroll.clientHeight-box.offsetHeight-find('figcaption').offsetHeight-3;
      picture.style.setProperty('--aspect',aspect);
      picture.style.setProperty('--fit',Math.max(120,Math.floor(room*aspect))+'px');
      const offset = (pct,scale) => Math.max(100*(scale-z), Math.min(0,50*scale-pct*z));
      image.style.transform = `translate(${offset(x,1)}%,${offset(y,ratio/aspect)}%) scale(${z})`;
    }
    function refresh() {
      const got = !!stageOf(id);
      note.hidden = !got;
      if (got) note.innerHTML = gotLine(id);
      toggle.setAttribute('aria-expanded',String(opened));
      find('#stGo span').textContent = opened ? '이야기 접기' : got ? '이야기 다시 보기' : '이야기 펼치기';
    }
    function showScene(index) {
      page = index;
      find('#stText').textContent = scenes[page][P.kid?4:3];
      dots.innerHTML = scenes.map((_,i)=>i===page?'<i class="on"></i>':'<i></i>').join('');
      dots.setAttribute('aria-label',`${scenes.length}장면 중 ${page+1}번째`);
      prev.disabled = page===0;
      next.textContent = page<scenes.length-1 ? '다음' : stageOf(id) ? '처음으로' : '카드 책에 꽂기';
      align();
      scroll.scrollTop = 0;
    }
    function unfold(value) {
      opened = value;
      box.hidden = !opened;
      hero.classList.toggle('rc-open',opened);
      refresh();
      if (opened) { showScene(0); next.focus({preventScroll:true}); }
      else {
        image.style.transform = 'none';
        picture.style.removeProperty('--aspect');
        toggle.focus({preventScroll:true});
      }
    }
    function edition(kid) {
      for (const b of panel.querySelectorAll('[data-edition]')) b.setAttribute('aria-pressed', String(+b.dataset.edition===+kid));
      find('.rc-question').textContent = d.question[+kid];
      find('.rc-prose').innerHTML = para(d.body[+kid]);
      find('.rc-thought p').textContent = d.thought[+kid];
      if (window.editorNote) {
        find('#edSlot').replaceChildren();
        window.editorNote(id,find('#edSlot'),{kid});
      }
      if (opened) showScene(page);
    }
    for (const b of panel.querySelectorAll('[data-edition]')) b.onclick = () => {
      const kid = b.dataset.edition === '1';
      if (kid === !!P.kid) return;
      P.kid = kid;
      save();
      $('#kid').setAttribute('aria-pressed',String(kid));
      edition(kid);
      const keep = cur;
      cur = {v:null,a:null};
      show(keep.v || 'home',keep.a);
    };
    toggle.onclick = () => unfold(!opened);
    prev.onclick = () => { if (page>0) showScene(page-1); };
    next.onclick = () => {
      if (page < scenes.length-1) return showScene(page+1);
      if (stageOf(id)) return showScene(0);
      unfold(false);
      scroll.scrollTop = Math.max(0,hero.offsetHeight-scroll.clientHeight*.22);
      collect(id);
      refresh();
    };
    picture.onclick = () => openLightbox(image.currentSrc||image.src,d.alt,picture);
    hero.addEventListener('touchstart', e => { touch = opened && e.touches.length===1 ? e.touches[0] : null; }, {passive:true});
    hero.addEventListener('touchend', e => {
      if (!touch || !opened || !e.changedTouches.length) return;
      const dx = e.changedTouches[0].clientX-touch.clientX, dy = e.changedTouches[0].clientY-touch.clientY;
      touch = null;
      if (Math.abs(dx)<45 || Math.abs(dx)<Math.abs(dy)*1.4) return;
      const n = page + (dx<0?1:-1);
      if (n>=0 && n<scenes.length) showScene(n);
    }, {passive:true});
    function keys(e) {
      if (!opened || e.altKey || e.metaKey || e.ctrlKey || $('#lbx') || !$('#gfx').hidden || !hero.contains(e.target)) return;
      if (e.key==='ArrowLeft' && page>0) { e.preventDefault(); showScene(page-1); }
      if (e.key==='ArrowRight' && page<scenes.length-1) { e.preventDefault(); showScene(page+1); }
    }
    panel.addEventListener('keydown',keys);
    if ('ResizeObserver' in window) {
      observer = new ResizeObserver(align);
      [scroll,box,find('figcaption')].forEach(el=>observer.observe(el));
    } else window.addEventListener('resize',align);
    detach = () => {
      observer?.disconnect();
      window.removeEventListener('resize',align);
      panel.removeEventListener('keydown',keys);
      panel.classList.remove('rc-panel');
      sheet.classList.remove('rc-sheet');
    };
    edition(!!P.kid);
    refresh();
    if (autoStory === id) { autoStory = null; if (!stageOf(id)) unfold(true); }
  }
  return {load,mount,dispose};
})();
