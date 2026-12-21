/* 화면에서 우발적인 저장과 복사를 줄입니다. 원본 접근 권한이나 개별 이용 조건을 바꾸지 않습니다. */
(() => {
  'use strict';
  const doc = document;
  if (doc.documentElement.hasAttribute('data-media-view')) return;
  doc.documentElement.setAttribute('data-media-view', '1');
  const media = 'img, picture, video, audio, svg image, [data-view-media]';
  const allow = 'input, textarea, select, [contenteditable]:not([contenteditable="false"]), [data-allow-copy], a[download]';
  const protectedText = [
    '[data-view-text]', '.vd-lead', '.vd-note', '.vd-rows', '.vd-marks', '.vd-sg',
    '.reviewBody', '.criterionText', '.shs > p', '.shs > .info', '.pk-text > .pk-sn', '.pk-text > .pk-warn',
    '.vx-text', '.vx-sent', '.vx-lb-text', '.vx-comp-text .vx-text'
  ].join(',');
  const style = doc.createElement('link');
  style.rel = 'stylesheet';
  style.href = new URL('view-media.css?v=1', doc.currentScript.src).href;
  (doc.head || doc.documentElement).appendChild(style);

  let notice, timer;
  function advise(event) {
    if (!event.cancelable || event.defaultPrevented) return;
    event.preventDefault();
    const host = doc.querySelector('dialog[open]') || doc.fullscreenElement || doc.body;
    if (!host) return;
    if (!notice) {
      notice = doc.createElement('div');
      notice.className = 'media-view-note';
      notice.setAttribute('role','status');
      notice.setAttribute('dir','auto');
    }
    if (notice.parentNode !== host) host.appendChild(notice);
    notice.textContent = /^en\b/i.test(doc.documentElement.lang)
      ? 'Please share the page link. Check the source and terms before reusing the material.'
      : '페이지 링크로 공유해 주세요. 자료를 다시 쓰려면 출처와 이용 조건을 확인해 주세요.';
    clearTimeout(timer);
    timer = setTimeout(() => notice.remove(), 3000);
  }

  // 확대, 출처 링크, 재생 조작, 학습용 드래그, 직접 쓴 글은 그대로 둡니다.
  function mediaTarget(el) {
    if (!(el instanceof Element) || el.closest(allow)) return false;
    if (el.closest(media)) return true;
    if (el.closest('a, button, [role=button]')) return false;
    return el.matches('[role=img], .ns-cin-canvas, .f-img, .qxs-img, .vx-photo, .rcover') &&
      (el.querySelector(media) || getComputedStyle(el).backgroundImage.includes('url('));
  }
  doc.addEventListener('contextmenu', e => {
    if (mediaTarget(e.target)) advise(e);
  }, true);
  doc.addEventListener('dragstart', e => {
    const el = e.target;
    if (!(el instanceof Element) || el.closest(allow + ', [draggable=true]')) return;
    if (mediaTarget(el) || (el.matches('a') && el.querySelector(media) && !el.textContent.trim())) {
      e.preventDefault();
    } else if (!el.closest('a') && selectedReview()) {
      e.preventDefault();
    }
  }, true);

  // 선택을 허용해 읽기와 화면 낭독을 방해하지 않고, 서평과 번역문을 포함한 복사만 다룹니다.
  function selectedReview() {
    const selected = window.getSelection();
    if (!selected || selected.isCollapsed || !selected.rangeCount) return false;
    for (let i = 0; i < selected.rangeCount; i++) {
      const range = selected.getRangeAt(i);
      const node = range.commonAncestorContainer;
      const root = node.nodeType === 1 ? node : node.parentElement;
      if (!root || root.closest(allow + ', a')) continue;
      if (root.closest(protectedText)) return true;
      for (const part of root.querySelectorAll(protectedText)) {
        if (range.intersectsNode(part) && part.getClientRects().length) return true;
      }
    }
    return false;
  }
  doc.addEventListener('copy', e => {
    if (e.target instanceof Element && e.target.closest(allow)) return;
    if (selectedReview()) advise(e);
  }, true);

  // 지원하는 브라우저에만 내려받기 메뉴의 생략을 요청합니다. 다른 플레이어 옵션은 보존합니다.
  function configure(el) {
    if (el.closest('[data-allow-copy]') || el.srcObject) return;
    if (el.controlsList && !el.controlsList.contains('nodownload')) el.controlsList.add('nodownload');
  }
  function scan(node) {
    if (node.nodeType !== 1) return;
    if (node.matches('video,audio')) configure(node);
    else node.querySelectorAll('video,audio').forEach(configure);
  }
  scan(doc.documentElement);
  new MutationObserver(changes => {
    for (const change of changes) change.addedNodes.forEach(scan);
  }).observe(doc.documentElement, {childList:true, subtree:true});
})();
