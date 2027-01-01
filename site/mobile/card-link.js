/* Runs only in a same-origin card frame opened by the mobile book. The
   existing chapter loader, both readers, progress and source links stay live. */
(() => {
  'use strict';
  const frame = window.frameElement;
  if (!frame?.hasAttribute('data-cc-edition')) return;
  const book = parent.Edition?.connect(frame);
  if (!book || book.subpage || location.hash !== '#c-' + book.id) return;

  function boot() {
    const panel = document.getElementById('panel');
    if (!panel || typeof window.save !== 'function') return;
    const find = selector => panel.querySelector(selector);
    const scroller = () => find('.rc-scroll') || panel;
    const step = () => !find('#story')?.hidden
      ? Array.from(panel.querySelectorAll('.st-dots i')).findIndex(i => i.classList.contains('on')) : -1;
    const active = () => frame.isConnected && parent.Edition?.connect(frame) === book;
    const sizes = ['1rem','1.125rem','1.31rem'];
    const applySize = () => document.documentElement.style.setProperty('--read-size', sizes[P.font] || sizes[1]);
    let pending = book.prior, anchor = null, restoring = false, cancelPosition = () => {};

    // The stock scripts and the mobile shell share the same book-v1 store.
    // Keep the live parent current too, including when storage is unavailable.
    const saveOriginal = window.save;
    if (book.progress) {
      // A blocked store leaves the child with an empty reading record.
      // Recover already-collected cards from the current tab in that case.
      P.got = {...book.progress.got, ...P.got};
      P.seen = {...book.progress.seen, ...P.seen};
      P.ord = [...new Set([...(book.progress.ord || []), ...P.ord])];
      if (Array.isArray(book.progress.saved)) P.saved = [...book.progress.saved];
      if (sizes[book.progress.font]) P.font = book.progress.font;
      if (typeof book.progress.kid === 'boolean') P.kid = book.progress.kid;
    }
    if (!sizes[P.font]) P.font = 1;
    applySize();
    window.save = function () {
      if (!active()) return;
      saveOriginal();
      book.onProgress(P);
    };
    window.leaveSheet = () => {
      window.closeLightbox?.();
      if (active()) book.exit();
    };
    if (book.walk && window.CuratedPassport) window.CuratedPassport.walkNext = () => book.advance();

    window.captureCard = () => ({
      step: step(), scroll: scroller().scrollTop, anchor,
      open: Array.from(panel.querySelectorAll('details')).flatMap((el,i) => el.open ? [i] : []),
      notes: Array.from(panel.querySelectorAll('.st-note-b')).flatMap((el,i) => el.getAttribute('aria-expanded') === 'true' ? [i] : [])
    });

    // Images, region notes and related links can be inserted after the first
    // render. Restore the selected row until the user starts interacting.
    function restore(state) {
      cancelPosition();
      if (!state) return;
      restoring = true;
      if (state.step >= 0) {
        if (find('#story')?.hidden) find('#stGo')?.click();
        const count = panel.querySelectorAll('.st-dots i').length;
        for (let i = 0; i < Math.min(state.step, count - 1); i++) find('#stNext')?.click();
        panel.querySelectorAll('.st-note-b').forEach((b,i) => {
          if (state.notes?.includes(i) && b.getAttribute('aria-expanded') !== 'true') b.click();
        });
      }
      panel.querySelectorAll('details').forEach((el,i) => { if (state.open?.includes(i)) el.open = true; });
      restoring = false;
      const scroll = scroller();
      const adjust = () => {
        if (!active()) return;
        let y = state.scroll || 0;
        const ref = state.anchor;
        if (ref) {
          const node = Array.from(panel.querySelectorAll('a[href],button[data-go],#ccCardKid'))
            .find(n => (n.dataset.go || n.href || n.id) === ref.key);
          if (node) y = scroll.scrollTop + node.getBoundingClientRect().top - ref.top;
        }
        scroll.scrollTo({top:y,behavior:'instant'});
      };
      const observer = 'ResizeObserver' in window ? new ResizeObserver(adjust) : null;
      for (const n of panel.querySelectorAll('.sh-fig,.rc-hero,.sh-body,#story')) observer?.observe(n);
      const events = ['pointerdown','touchstart','wheel','keydown'];
      const done = () => {
        clearTimeout(timeout);
        observer?.disconnect();
        for (const type of events) document.removeEventListener(type, done, true);
      };
      const timeout = setTimeout(done, 5500);
      for (const type of events) document.addEventListener(type, done, {capture:true,passive:true});
      cancelPosition = done;
      adjust();
    }

    function photo(image, rich) {
      if (!image) return;
      const standard = new URL('/img/c/' + encodeURIComponent(book.id) + '.webp', location.href).href;
      function loaded() {
        if (!image.naturalWidth || !image.naturalHeight || rich) return;
        image.style.setProperty('--photo-ratio', String(image.naturalWidth/image.naturalHeight));
        // Native zoomAt depends on intrinsic dimensions. Align the focus again
        // when a restored scene is painted before its photo arrives.
        const card = CHD[IX.cards[book.id].ch]?.cards[book.id];
        const focus = card?.scenes?.[step()]?.f;
        if (focus && image.isConnected) {
          const view = zoomAt(image,focus);
          image.style.transformOrigin = view.o;
          image.style.setProperty('--fz', view.z);
        }
      }
      function failed() {
        if (!image.isConnected || image.hidden) return;
        if (image.src !== standard) {
          // Never label a replacement image with the custom photo's credit.
          const card = book.book?.cards?.[book.id], credit = card?.standard?.credit;
          const caption = find('.sh-cap');
          if (caption && credit?.[0]) {
            caption.textContent = credit[0] + ' ';
            if (/^https?:\/\//.test(credit[1])) {
              const link = document.createElement('a');
              link.href = credit[1];
              link.textContent = '사진 정보';
              link.target = '_blank';
              link.rel = 'noopener noreferrer';
              caption.append(link);
            }
            image.alt = card.t;
            image.src = standard;
            return;
          }
        }
        image.hidden = true;
        const zoom = find('#shZoom');
        if (zoom) zoom.hidden = true;
        const description = document.createElement('span');
        description.className = 'cc-photo-desc';
        description.textContent = image.alt || find('#shTitle')?.textContent || '사진';
        image.parentElement.append(description);
        if (rich && !find('.rc-wings')) image.parentElement.disabled = true;
      }
      image.fetchPriority = 'high';
      image.addEventListener('load', loaded);
      image.addEventListener('error', failed);
      if (image.complete) image.naturalWidth ? loaded() : failed();
    }

    function enhance() {
      const crumbs = find('.crumbs');
      if (!crumbs || crumbs.querySelector('.sheet-actions') || !find('#stGo') || !active()) return;
      const rich = panel.classList.contains('rc-panel');
      const title = document.createElement('span');
      title.append(...Array.from(crumbs.childNodes));
      crumbs.append(title);
      crumbs.insertAdjacentHTML('beforeend',
        '<span class="sheet-actions"><button type="button" id="ccCardFont" aria-label="글자 크기 조절">가<small>가</small></button>' +
        book.bookmark() + '</span>');
      find('#ccCardFont').onclick = () => {
        P.font = (P.font + 1) % sizes.length;
        applySize();
        save();
        toast('글자 크기 · ' + ['보통','크게','아주 크게'][P.font]);
      };
      if (rich) {
        find('.rc-close').onclick = window.leaveSheet;
        const deep = find('.rc-deep');
        if (deep) {
          deep.removeAttribute('target');
          deep.removeAttribute('title');
        }
      } else {
        find('#stText')?.setAttribute('aria-live', 'polite');
        find('.acts').insertAdjacentHTML('beforeend',
          '<button type="button" id="ccCardKid" aria-pressed="' + !!P.kid + '">아이와 함께 <i></i></button>');
        find('#ccCardKid').onclick = async e => {
          pending = window.captureCard();
          pending.anchor = {key:'ccCardKid',top:e.currentTarget.getBoundingClientRect().top};
          P.kid = !P.kid;
          document.getElementById('kid').setAttribute('aria-pressed', String(P.kid));
          save();
          try { localStorage.setItem('deep-kid', JSON.stringify(P.kid)); } catch {}
          await openSheet({v:'card',a:book.id});
          find('#ccCardKid')?.focus({preventScroll:true});
          toast(P.kid ? '아이와 읽는 문장으로 바꿨어요.' : '일반 문장으로 바꿨어요.');
        };
      }
      photo(find('#shImg'), rich);
      const current = pending;
      pending = null;
      restore(current);
      P.last = book.id;
      P.guided = true;
      P.part = step();
      save();
      book.ready();
    }

    // All routes go through the outer book so back/forward has just one entry
    // for each page. External source links retain their original destinations.
    document.addEventListener('click', e => {
      if (e.defaultPrevented || !active()) return;
      const pin = e.target.closest('.sheet-actions [data-bookmark]');
      if (pin) {
        e.preventDefault();
        const yes = book.toggle();
        P.saved = [...book.progress.saved];
        pin.outerHTML = book.bookmark();
        find('.sheet-actions [data-bookmark]')?.focus({preventScroll:true});
        toast(yes ? '책갈피에 저장했어요.' : '책갈피를 뺐어요.');
        return;
      }
      const link = e.target.closest('a[href],button[data-go]');
      if (!link || link.hasAttribute('download') || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      const target = link.dataset.go || link.href;
      const url = new URL(target,location.href);
      if (url.origin !== location.origin) {
        if (/^https?:$/.test(url.protocol)) { link.target='_blank';link.rel='noopener noreferrer'; }
        return;
      }
      e.stopImmediatePropagation();
      e.preventDefault();
      anchor = {key:target,top:link.getBoundingClientRect().top};
      book.follow(url.hash.startsWith('#hub?') && url.pathname === location.pathname ? url.hash : url.href);
      anchor = null;
    }, true);
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && document.querySelector('#pasBackdrop:not([hidden])')) {
        e.stopImmediatePropagation();
        window.CuratedPassport?.close();
      }
    }, true);
    panel.addEventListener('click', e => {
      if (restoring || !active() || !e.target.closest('#stGo,#stPrev,#stNext,[data-edition]')) return;
      P.part = step();
      if (e.target.closest('[data-edition]')) {
        try { localStorage.setItem('deep-kid', JSON.stringify(P.kid)); } catch {}
      }
      save();
    });
    // The enhanced reader already handles its own gestures.
    let touch = null;
    panel.addEventListener('touchstart', e => {
      touch = null;
      if (panel.classList.contains('rc-panel') || find('#story')?.hidden || e.touches.length !== 1 ||
          e.target.closest('button,a,input,summary') || !e.target.closest('.story,.sh-frame')) return;
      touch = e.touches[0];
    }, {passive:true});
    panel.addEventListener('touchcancel', () => {touch = null;}, {passive:true});
    panel.addEventListener('touchend', e => {
      if (!touch || e.touches.length || !e.changedTouches.length) return;
      const dx = e.changedTouches[0].clientX - touch.clientX, dy = e.changedTouches[0].clientY - touch.clientY;
      touch = null;
      if (Math.abs(dx) <= 62 || Math.abs(dx) < 2*Math.abs(dy)) return;
      if (dx > 0) find('#stPrev')?.click();
      else if (step() < panel.querySelectorAll('.st-dots i').length - 1) find('#stNext')?.click();
    }, {passive:true});
    new MutationObserver(enhance).observe(panel, {childList:true});
    enhance();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, {once:true});
  else boot();
})();
