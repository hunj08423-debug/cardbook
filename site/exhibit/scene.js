/* 고고과학관 '장면과 그림' 쪽들이 같이 쓰는 움직임 (2026-12-01)
   - 맨 위 AI 영상: 움직임 줄이기를 켠 분께는 저절로 틀지 않아요.
   - 실물 사진: 못 불러오면 원본 링크를 보여 줘요.
   - '더 깊이' 단추: <template id="…">의 내용을 눌러서 여는 창(dialog#qd)에 담아요.
   - 사진 크게 보기(2026-12-01): 실물 사진을 누르면 잘리지 않은 온전한 사진을 화면 가득 보여 줘요.
     큰 사진(img의 data-full)은 원본보다 키우지 않아요. 원본이 가로 1920px보다 크면 1920px 판, 작으면 원본이에요.
     '위키미디어에서 원본 보기'는 파일 페이지(data-page)로 가요. ← → 키나 옆으로 쓸기로 앞뒤 사진, Esc로 닫아요. */
(function () {
  'use strict';
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  var vid = document.getElementById('clipVid');
  if (vid) {
    vid.controls = true;
    if (!reduce) { vid.autoplay = true; var p = vid.play(); if (p && p.catch) p.catch(function () {}); }
  }

  Array.prototype.forEach.call(document.querySelectorAll('.find img'), function (im) {
    var fail = function () { var f = im.closest('.find'); if (f) f.classList.add('broken'); };
    if (im.complete && im.naturalWidth === 0 && im.getAttribute('src')) fail();
    im.addEventListener('error', fail);
  });

  var finds = Array.prototype.filter.call(document.querySelectorAll('.find'), function (f) { return f.querySelector('.ph img'); });
  if (finds.length && window.HTMLDialogElement) {
    var ICON = '<svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true" focusable="false"><path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    var lb = document.createElement('dialog');
    lb.className = 'lb';
    lb.setAttribute('aria-label', '사진 크게 보기');
    lb.innerHTML =
      '<figure class="lb-fig"><img class="lb-img" alt="">' +
      '<figcaption class="lb-cap"><b class="lb-t"></b><span class="lb-cr"></span>' +
      '<a class="lb-orig" target="_blank" rel="noopener">위키미디어에서 원본 보기 ↗</a></figcaption></figure>' +
      '<button type="button" class="lb-btn lb-x" aria-label="닫기">✕</button>' +
      '<button type="button" class="lb-btn lb-prev" aria-label="앞 사진">‹</button>' +
      '<button type="button" class="lb-btn lb-next" aria-label="다음 사진">›</button>' +
      '<span class="lb-n" aria-live="polite"></span>';
    document.body.appendChild(lb);
    var lbImg = lb.querySelector('.lb-img'), lbT = lb.querySelector('.lb-t'), lbCr = lb.querySelector('.lb-cr'),
        lbO = lb.querySelector('.lb-orig'), lbN = lb.querySelector('.lb-n'),
        lbPrev = lb.querySelector('.lb-prev'), lbNext = lb.querySelector('.lb-next'),
        cur = -1, opener = null, token = 0;
    var live = function () { return finds.filter(function (f) { return !f.classList.contains('broken'); }); };
    var show = function (i) {
      var list = live();
      if (!list.length) return;
      cur = (i + list.length) % list.length;
      var f = list[cur], im = f.querySelector('.ph img');
      var t = f.querySelector('figcaption b'), cr = f.querySelector('figcaption .cr'), alt = f.querySelector('.miss a');
      var small = im.currentSrc || im.src, full = im.getAttribute('data-full') || small;
      var page = im.getAttribute('data-page') || (alt ? alt.href : '');
      var my = ++token;
      lbImg.src = small;
      lbImg.alt = im.alt || '';
      lb.classList.toggle('loading', full !== small);
      if (full !== small) {
        var big = new Image();
        big.onload = function () { if (my === token) { lbImg.src = full; lb.classList.remove('loading'); } };
        big.onerror = function () { if (my === token) lb.classList.remove('loading'); };
        big.src = full;
      }
      lbT.textContent = t ? t.textContent : '';
      lbCr.textContent = cr ? cr.textContent : '';
      if (page) { lbO.href = page; lbO.hidden = false; } else { lbO.removeAttribute('href'); lbO.hidden = true; }
      lbPrev.hidden = lbNext.hidden = list.length < 2;
      lbN.textContent = list.length > 1 ? (cur + 1) + ' / ' + list.length : '';
    };
    var openLb = function (f) {
      var i = live().indexOf(f);
      if (i < 0) return;
      opener = f.querySelector('.ph');
      show(i);
      lb.showModal();
      document.documentElement.classList.add('lb-on');
      lb.querySelector('.lb-x').focus();
    };
    var closeLb = function () { lb.close(); };
    lb.addEventListener('close', function () {
      token++;
      document.documentElement.classList.remove('lb-on');
      lbImg.removeAttribute('src');
      if (opener) opener.focus();
    });
    lb.addEventListener('click', function (e) { if (e.target === lb || e.target.classList.contains('lb-fig')) closeLb(); });
    lb.querySelector('.lb-x').addEventListener('click', closeLb);
    lbPrev.addEventListener('click', function () { show(cur - 1); });
    lbNext.addEventListener('click', function () { show(cur + 1); });
    lb.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft') { e.preventDefault(); show(cur - 1); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); show(cur + 1); }
    });
    var sx = null;
    lb.addEventListener('touchstart', function (e) { sx = e.touches.length === 1 ? e.touches[0].clientX : null; }, { passive: true });
    lb.addEventListener('touchend', function (e) {
      if (sx === null) return;
      var dx = e.changedTouches[0].clientX - sx;
      sx = null;
      if (Math.abs(dx) > 60 && live().length > 1) show(cur + (dx < 0 ? 1 : -1));
    }, { passive: true });
    finds.forEach(function (f) {
      var ph = f.querySelector('.ph'), t = f.querySelector('figcaption b');
      ph.setAttribute('role', 'button');
      ph.setAttribute('tabindex', '0');
      ph.setAttribute('aria-label', '사진 크게 보기' + (t ? ': ' + t.textContent : ''));
      var z = document.createElement('span');
      z.className = 'zoom';
      z.innerHTML = ICON;
      ph.appendChild(z);
      ph.addEventListener('click', function (e) {
        if (f.classList.contains('broken') || e.target.closest('.miss')) return;
        openLb(f);
      });
      ph.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (!f.classList.contains('broken')) openLb(f); }
      });
    });
  }

  var qd = document.getElementById('qd');
  if (!qd) return;
  var qdT = document.getElementById('qdT'), qdK = document.getElementById('qdK'), qdB = document.getElementById('qdB'), lastBtn = null;
  function openQ(btn) {
    var tpl = document.getElementById(btn.getAttribute('data-q'));
    if (!tpl) return;
    lastBtn = btn;
    qdK.textContent = btn.querySelector('small').textContent;
    qdT.textContent = btn.querySelector('b').textContent;
    qdB.innerHTML = '';
    qdB.appendChild(tpl.content.cloneNode(true));
    if (qd.showModal) qd.showModal(); else qd.setAttribute('open', '');
    qd.scrollTop = 0;
  }
  function closeQ() { if (qd.close) qd.close(); else qd.removeAttribute('open'); }
  Array.prototype.forEach.call(document.querySelectorAll('.q[data-q]'), function (b) { b.addEventListener('click', function () { openQ(b); }); });
  var x = document.getElementById('qdX'); if (x) x.addEventListener('click', closeQ);
  qd.addEventListener('click', function (e) { if (e.target === qd) closeQ(); });
  qd.addEventListener('close', function () { if (lastBtn) lastBtn.focus(); });
})();
