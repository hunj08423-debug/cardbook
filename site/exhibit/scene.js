/* 고고과학관 '장면과 그림' 쪽들이 같이 쓰는 움직임 (2026-12-01)
   - 맨 위 AI 영상: 움직임 줄이기를 켠 분께는 저절로 틀지 않아요.
   - 실물 사진: 못 불러오면 원본 링크를 보여 줘요.
   - '더 깊이' 단추: <template id="…">의 내용을 눌러서 여는 창(dialog#qd)에 담아요. */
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
