/* The reader still owns its manuscript, media, full-screen film and progress.
   A standalone reading uses just the mobile presentation. */
(() => {
  'use strict';
  if (document.querySelector('link[data-cc-deep-skin]')) return;
  const html = document.documentElement;
  html.classList.add('cc-mobile');
  html.dataset.theme = html.dataset.bookTheme || 'light';
  const frame = window.frameElement;
  const host = frame?.hasAttribute('data-cc-edition') && parent.Edition?.connect(frame);
  const cover = document.querySelector('#lcard .lc-in > img');
  if (cover && +cover.getAttribute('width') > +cover.getAttribute('height') * 1.15) {
    cover.closest('.cardcol')?.classList.add('cc-wide');
  }
  const skin = document.createElement('link');
  skin.rel = 'stylesheet';
  skin.href = '/mobile/deep-skin.css';
  skin.dataset.ccDeepSkin = '';
  const styled = new Promise(resolve => {
    skin.onload = skin.onerror = resolve;
  });
  // The source document links the base stylesheet inside the body.
  document.body.append(skin);

  // Keep the original discovery points. Only move their labels if crowded
  // or close to the edge. Full-screen cinematic callouts stay under deep3.
  function fitLabels(box) {
    const W = box.clientWidth, H = box.clientHeight;
    if (!W || !H) return;
    const clamp = (v, max) => Math.max(3, Math.min(max - 3, v));
    const placed = [];
    const items = [...box.querySelectorAll('button.rv-tag')].map(tag => ({
      tag, x: tag.offsetLeft, y: tag.offsetTop, w: tag.offsetWidth, h: tag.offsetHeight
    }));
    for (const {tag, x, y, w, h} of items) {
      let best, min = Infinity;
      for (const dy of [-h-8, 8, -h/2, -2*h-12, h+12]) {
        for (const dx of [-w/2, 5, -w-5]) {
          const l = clamp(x + dx, W - w), t = clamp(y + dy, H - h);
          const r = l + w, b = t + h;
          const hits = placed.filter(p => p.l < r+5 && l < p.r+5 && p.t < b+5 && t < p.b+5).length;
          const covered = items.filter(p => p.x >= l && p.x <= r && p.y >= t && p.y <= b).length;
          const score = hits*10000 + covered*250 + Math.hypot(l+w/2-x, t+h/2-y);
          if (score < min) { min = score; best = {l,t,r,b}; }
        }
      }
      placed.push(best);
      tag.style.transform = 'translate('+(best.l-x)+'px,'+(best.t-y)+'px)';
    }
  }
  styled.then(() => {
    for (const box of document.querySelectorAll('main .rv-box')) {
      if (!box.querySelector('button.rv-tag')) continue;
      const arrange = () => fitLabels(box);
      arrange();
      if (window.ResizeObserver) new ResizeObserver(arrange).observe(box);
      document.fonts?.ready.then(arrange);
    }
  });
  if (!host || typeof DATA === 'undefined' || DATA.id !== host.id) return;

  const title = document.querySelector('.intro h1');
  if (title) {
    const pin = document.createElement('span');
    pin.className = 'deep-pin';
    pin.innerHTML = host.bookmark();
    pin.addEventListener('click', event => {
      if (!event.target.closest('button[data-bookmark]')) return;
      host.toggle();
      pin.innerHTML = host.bookmark();
      pin.querySelector('button')?.focus({preventScroll:true});
    });
    title.classList.add('cc-title');
    title.append(pin);
  }

  // Let the source handle its picture viewer, question popups, download
  // links and gestures. Only the surrounding book pushes history entries.
  document.addEventListener('click', event => {
    if (event.defaultPrevented || event.button || event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return;
    const a = event.target.closest('a[href]');
    if (!a || a.matches('.zoom,.see-go,[download],[data-cs-step]')) return;
    const target = new URL(a.getAttribute('href'), document.baseURI);
    if (!/^https?:$/.test(target.protocol)) return;
    if (target.origin !== location.origin) {
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      return;
    }
    if (a.target && a.target !== '_self') return;
    if (target.pathname === location.pathname && target.search === location.search && target.hash) {
      const destination = document.getElementById(target.hash.slice(1));
      if (destination) {
        event.preventDefault();
        destination.scrollIntoView({block:'start'});
      }
      return;
    }
    event.preventDefault();
    host.follow(target.href);
  });

  const update = () => {
    if (frame.isConnected) host.onRecord(P, document.body.classList.contains('kid'));
  };
  if (typeof save === 'function' && typeof P !== 'undefined') {
    const originalSave = save;
    save = function() { originalSave(); update(); };
    document.getElementById('resetBtn')?.addEventListener('click', () => {
      if (typeof resetArm !== 'undefined' && resetArm) host.resetReading();
    }, true);
    document.getElementById('kid')?.addEventListener('click', update);
    update();
  }
  window.captureCard = () => ({
    scroll: window.scrollY,
    open: [...document.querySelectorAll('details')].flatMap((el,index) => el.open ? [index] : []),
    back: document.getElementById('flip')?.classList.contains('on')
  });
  const prior = host.prior;
  if (prior?.back) document.getElementById('flipBtn')?.click();
  if (Array.isArray(prior?.open)) document.querySelectorAll('details').forEach((el,i) => el.open = prior.open.includes(i));
  let shown = false;
  function show() {
    if (shown || !frame.isConnected) return;
    shown = true;
    if (prior?.scroll) {
      scrollTo({top:prior.scroll, behavior:'instant'});
      const first = window.scrollY;
      document.fonts?.ready.then(() => {
        if (frame.isConnected && Math.abs(window.scrollY - first) < 5) scrollTo({top:prior.scroll, behavior:'instant'});
      });
    }
    host.ready();
  }
  const slow = setTimeout(show, 2300);
  styled.then(() => { clearTimeout(slow); show(); });
})();
