/*
 * 의견 보내기 · feedback.js (2026-12-02, 1판)
 *
 * 사이트 어디서나 '틀린 곳·의견 보내기' 양식을 띄워서, 보내는 분의 메일 앱으로 보내게 해요.
 * - 사이트는 적은 내용을 저장하지 않아요. 메일은 보내는 분의 메일 앱에서 나가요.
 * - 메일 앱이 열리지 않으면 '내용 복사하기'를 누른 뒤 받는 곳으로 붙여 보내면 돼요.
 *
 * 붙이는 법
 *   1) </body> 바로 앞에:  <script src="feedback.js?v=1" defer></script>
 *   2) 단추로 열기:  <button type="button" data-feedback data-fb-area="카드북" data-fb-page="슈톨렌" data-fb-part="뒷이야기 2">틀린 곳·의견 보내기</button>
 *      스크립트로 열기:  CCFeedback.open({area: '모바일 숏츠', page: '실로암 터널', part: '자막 6', kind: ['틀린 사실'], ver: '시안 12-02'})
 *
 * 고칠 때
 *   - 받는 곳은 TO 하나만 바꾸면 돼요. 사이트에서 window.CC_FEEDBACK = {to: '...'} 로 덮어쓸 수도 있어요.
 *   - 분야(AREAS)·종류(KINDS)를 바꾸면 '의견 받기 체계' 문서의 꼬리표 표도 같이 고쳐요(메일 정리 필터가 제목의 꼬리표를 봐요).
 *   - 양식을 크게 바꾸면 FORM_VER 를 올려요.
 */
(function () {
  'use strict';
  if (window.CCFeedback) return;

  var CFG = window.CC_FEEDBACK || {};
  var TO = CFG.to || 'askjihun@gmail.com';
  var FORM_VER = '의견 양식 1판';

  /* 분야: 제목 꼬리표 [분야] 로 메일을 나눠요. where = '어느 부분' 칸 안내 */
  var AREAS = [
    {k: '카드북', site: '처음 만나는 기독교 문화 · christculture.net', where: '카드의 어느 부분인가요?', ph: '예: 앞면 이야기, 뒷이야기 2, 더 깊이, 사진 설명', ex: '예: 앞면 이야기의 연도가 다른 자료와 달라요. → 근거 칸에 자료 이름과 쪽'},
    {k: '전시관', site: '고고과학관 · 사람관 · 쉼관', where: '전시의 어느 부분인가요?', ph: '예: 실로암 터널 전시, 둘째 그림 설명', ex: '예: 둘째 그림 설명의 소장처가 실제와 달라요. → 근거 칸에 소장처 누리집 주소'},
    {k: '모바일 숏츠', site: '한 장면', where: '몇 번째 자막인가요?', ph: '예: 6번째 자막, 끝 화면, 소리', ex: '예: 여섯째 자막의 숫자가 원 논문과 달라요. → 근거 칸에 논문 이름과 쪽'},
    {k: '질문과 대화', site: '그림과 질문 노트', where: '어느 장면·질문인가요?', ph: '예: 장면 3, AI 답의 둘째 문단', ex: '예: AI 답이 교단마다 다르게 보는 점을 빠뜨렸어요. 아이에게 이렇게 말하면 오해할 수 있어요.'},
    {k: '절기와 그림', site: '그림과 질문 노트', where: '어느 절기·그림·활동인가요?', ph: '예: 대림절 둘째 주, 촛불 활동 사진', ex: '예: 이 절기의 풍습은 교단·나라마다 달라요. 우리 교회에서는 이렇게 해요.'},
    {k: '그림으로 읽는 성경', site: 'VCS 해설 한국어 번역', where: '어느 전시·문단인가요?', ph: '예: 수태고지, 셋째 문단', ex: '예: 셋째 문단의 번역이 원문과 뜻이 달라요. → 원문 문장을 함께 적어 주세요.'},
    {k: '성경 본문 여정', site: '별과 모닥불 사이', where: '어느 책·장·장면인가요?', ph: '예: 누가복음 2장, 목자 장면', ex: '예: 장면 설명의 지명이 다른 곳이에요. → 근거 칸에 자료 이름'},
    {k: '그 밖에', site: '', where: '어느 쪽·부분인가요?', ph: '예: 첫 화면, 메뉴', ex: '예: 휴대폰에서 단추가 겹쳐서 눌리지 않아요. 어떤 휴대폰인지도 적어 주시면 좋아요.'}
  ];
  var KINDS = ['틀린 사실', '출처·근거', '번역·표현', '그림·영상·소리', '저작권·이용 조건', '오해나 상처를 줄 수 있는 표현', '고장·쓰기 불편', '그 밖의 의견'];
  var ROLES = ['밝히지 않음', '일반 독자', '교회학교 교사·봉사자', '목회자·사역자', '관련 분야 전공자·연구자', '그 밖에'];

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]; }); }
  function $(s, r) { return (r || document).querySelector(s); }
  function areaOf(k) { for (var i = 0; i < AREAS.length; i++) if (AREAS[i].k === k) return AREAS[i]; return AREAS[AREAS.length - 1]; }
  function stamp() { var d = new Date(), p = function (n) { return (n < 10 ? '0' : '') + n; }; return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes()); }

  var CSS =
    '.ccfb{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:flex-end;justify-content:center;background:rgba(0,0,0,.5);font:15px/1.6 "IBM Plex Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif;color:#f4eedf}' +
    '.ccfb[hidden]{display:none}' +
    '.ccfb-in{width:100%;max-width:560px;max-height:92%;overflow:auto;padding:18px 18px 22px;border-radius:20px 20px 0 0;background:#151a2b;box-shadow:0 -10px 40px rgba(0,0,0,.5);-webkit-overflow-scrolling:touch}' +
    '@media (min-width:700px){.ccfb{align-items:center}.ccfb-in{border-radius:18px;max-height:88%}}' +
    '.ccfb h2{margin:2px 0 4px;font:700 20px/1.35 "Gowun Batang",serif}' +
    '.ccfb .ccfb-sub{margin:0 0 6px;color:#c9c2b2;font-size:13.5px}' +
    '.ccfb .ccfb-x{float:right;min-height:40px;border:0;border-radius:999px;padding:8px 14px;background:rgba(244,238,223,.1);color:inherit;font-family:inherit;font-weight:600;font-size:13.5px;cursor:pointer}' +
    '.ccfb label,.ccfb .ccfb-lab{display:block;margin:14px 0 6px;font-weight:600;font-size:14px}' +
    '.ccfb .ccfb-opt{font-weight:400;color:#a9a293;font-size:12.5px}' +
    '.ccfb input[type=text],.ccfb select,.ccfb textarea{width:100%;box-sizing:border-box;min-height:44px;padding:10px 12px;border-radius:10px;border:1px solid rgba(244,238,223,.25);background:#0f1322;color:#f4eedf;font-family:inherit;font-size:16px;line-height:1.5}' +
    '.ccfb textarea{min-height:120px;resize:vertical}' +
    '.ccfb .ccfb-row{display:flex;gap:8px}.ccfb .ccfb-row>*{flex:1}' +
    '.ccfb .ccfb-chips{display:flex;flex-wrap:wrap;gap:8px}' +
    '.ccfb .ccfb-chips button{min-height:38px;padding:7px 12px;border-radius:999px;border:1px solid rgba(244,238,223,.3);background:transparent;color:inherit;font-family:inherit;font-weight:500;font-size:13.5px;cursor:pointer}' +
    '.ccfb .ccfb-chips button[aria-pressed=true]{background:#d6b46a;border-color:#d6b46a;color:#22180a;font-weight:700}' +
    '.ccfb .ccfb-ex{margin:6px 0 0;font-size:12.5px;color:#a9a293}' +
    '.ccfb .ccfb-radios{display:flex;flex-wrap:wrap;gap:14px;font-size:14px}.ccfb .ccfb-radios label{display:flex;align-items:center;gap:6px;margin:0;font-weight:400}' +
    '.ccfb .ccfb-go{display:flex;flex-wrap:wrap;gap:10px;margin-top:18px}' +
    '.ccfb .ccfb-go a,.ccfb .ccfb-go button{min-height:46px;display:inline-flex;align-items:center;justify-content:center;padding:10px 18px;border-radius:999px;border:1px solid rgba(244,238,223,.34);background:transparent;color:inherit;font-family:inherit;font-weight:600;font-size:15px;text-decoration:none;cursor:pointer}' +
    '.ccfb .ccfb-go .ccfb-main{background:#d6b46a;border-color:#d6b46a;color:#22180a}' +
    '.ccfb .ccfb-note{margin:12px 0 0;font-size:12.5px;line-height:1.65;color:#a9a293}' +
    '.ccfb .ccfb-note b{color:#f4eedf}' +
    '.ccfb .ccfb-err{margin:10px 0 0;color:#ffb4a8;font-size:13.5px}' +
    '.ccfb .ccfb-done{margin:12px 0 0;padding:10px 12px;border-radius:10px;background:rgba(214,180,106,.15);font-size:13.5px}' +
    '.ccfb textarea.ccfb-copy{position:absolute;left:-9999px;top:0;width:1px;height:1px;opacity:0}';

  var root = null, ctx = {};
  function build() {
    if (root) return root;
    var st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    root = document.createElement('div'); root.className = 'ccfb'; root.hidden = true;
    root.innerHTML =
      '<div class="ccfb-in" role="dialog" aria-modal="true" aria-labelledby="ccfbT">' +
        '<button type="button" class="ccfb-x" data-x>닫기</button>' +
        '<h2 id="ccfbT">틀린 곳·의견 보내기</h2>' +
        '<p class="ccfb-sub">고칠 곳을 알려 주시면 근거를 확인해서 고치고, 고친 기록도 남길게요.</p>' +
        '<div class="ccfb-row"><div><label for="ccfbA">분야</label><select id="ccfbA">' + AREAS.map(function (a) { return '<option>' + esc(a.k) + '</option>'; }).join('') + '</select></div></div>' +
        '<label for="ccfbP">쪽 이름</label><input type="text" id="ccfbP" autocomplete="off">' +
        '<label for="ccfbW" id="ccfbWl">어느 부분인가요?</label><input type="text" id="ccfbW" autocomplete="off">' +
        '<span class="ccfb-lab">무엇을 알려 주시나요? <span class="ccfb-opt">여러 개 골라도 돼요</span></span><div class="ccfb-chips" id="ccfbK">' + KINDS.map(function (k) { return '<button type="button" aria-pressed="false">' + esc(k) + '</button>'; }).join('') + '</div>' +
        '<label for="ccfbC">내용</label><textarea id="ccfbC" placeholder="무엇이 어떻게 다른지 적어 주세요. 고친 문장을 제안해 주셔도 좋아요."></textarea>' +
        '<p class="ccfb-ex" id="ccfbX"></p>' +
        '<label for="ccfbS">근거가 되는 자료 <span class="ccfb-opt">(있으면) 책·논문·누리집 주소</span></label><textarea id="ccfbS" style="min-height:70px"></textarea>' +
        '<span class="ccfb-lab">보내는 분 <span class="ccfb-opt">(적지 않아도 돼요)</span></span>' +
        '<div class="ccfb-row"><input type="text" id="ccfbN" placeholder="이름 또는 별명" autocomplete="name"><select id="ccfbR">' + ROLES.map(function (r) { return '<option>' + esc(r) + '</option>'; }).join('') + '</select></div>' +
        '<input type="text" id="ccfbF" placeholder="전공·소속 (전공자·연구자이시면)" style="margin-top:8px" autocomplete="organization">' +
        '<span class="ccfb-lab">고친 기록에 알려 주신 분 이름을 밝혀도 될까요?</span>' +
        '<div class="ccfb-radios"><label><input type="radio" name="ccfbOk" value="밝히지 말아 주세요" checked> 밝히지 말아 주세요</label><label><input type="radio" name="ccfbOk" value="밝혀도 돼요"> 밝혀도 돼요</label></div>' +
        '<p class="ccfb-err" id="ccfbE" hidden></p>' +
        '<div class="ccfb-go"><a class="ccfb-main" id="ccfbM" href="#">메일로 보내기</a><button type="button" id="ccfbY">내용 복사하기</button></div>' +
        '<p class="ccfb-done" id="ccfbD" hidden></p>' +
        '<p class="ccfb-note">받는 곳: <b>' + esc(TO) + '</b> (의견 전용 메일)<br>메일 앱이 열리지 않으면 \'내용 복사하기\'를 누른 뒤 이 주소로 붙여 보내 주세요.<br>사이트는 적으신 내용을 저장하지 않아요. 보내 주신 이름과 메일 주소는 의견을 확인하고 답장하는 데만 써요.</p>' +
      '</div>';
    document.body.appendChild(root);
    root.addEventListener('click', function (e) { if (e.target === root || e.target.hasAttribute('data-x')) close(); });
    $('#ccfbA', root).addEventListener('change', syncArea);
    $('#ccfbK', root).addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) b.setAttribute('aria-pressed', String(b.getAttribute('aria-pressed') !== 'true')); });
    $('#ccfbM', root).addEventListener('click', function (e) { var m = compose(); if (!m) { e.preventDefault(); return; } if (m.href.length > 6000) { e.preventDefault(); copy(m); note('내용이 길어서 메일 앱에 다 담기지 않을 수 있어요. 내용을 복사했어요. ' + TO + ' 로 붙여 보내 주세요.'); return; } this.href = m.href; note('메일 앱이 열렸으면 보내기만 누르면 돼요. 열리지 않았으면 \'내용 복사하기\'를 눌러 주세요.'); });
    $('#ccfbY', root).addEventListener('click', function () { var m = compose(); if (!m) return; copy(m); });
    document.addEventListener('keydown', function (e) { if (!root.hidden && e.key === 'Escape') close(); });
    return root;
  }
  function syncArea() { var a = areaOf($('#ccfbA', root).value); $('#ccfbWl', root).textContent = a.where; $('#ccfbW', root).placeholder = a.ph; $('#ccfbX', root).textContent = a.ex || ''; }
  function note(t) { var d = $('#ccfbD', root); d.textContent = t; d.hidden = false; }
  function fail(t) { var e = $('#ccfbE', root); e.textContent = t; e.hidden = !t; }
  function val(id) { return ($(id, root).value || '').trim(); }

  function compose() {
    var content = val('#ccfbC');
    if (!content) { fail('내용 칸을 채워 주세요.'); $('#ccfbC', root).focus(); return null; }
    fail('');
    var area = val('#ccfbA'), page = val('#ccfbP'), part = val('#ccfbW');
    var kinds = [].slice.call(root.querySelectorAll('#ccfbK button[aria-pressed=true]')).map(function (b) { return b.textContent; });
    var name = val('#ccfbN'), role = val('#ccfbR'), aff = val('#ccfbF');
    var ok = (root.querySelector('input[name=ccfbOk]:checked') || {}).value || '밝히지 말아 주세요';
    var a = areaOf(area);
    var subject = ('[의견] [' + area + '] ' + (page || a.site || '') + (part ? ' · ' + part : '') + ' · ' + (kinds.length ? kinds.join('/') : '의견')).slice(0, 140);
    var who = [name || '(이름 안 적음)', role === '밝히지 않음' ? '' : role, aff].filter(Boolean).join(' / ');
    var body = [
      FORM_VER,
      '■ 분야: ' + area + (a.site ? ' (' + a.site + ')' : ''),
      '■ 쪽: ' + (page || '-'),
      '■ 어느 부분: ' + (part || '-'),
      '■ 종류: ' + (kinds.length ? kinds.join(', ') : '-'),
      '■ 내용:',
      content,
      '■ 근거 자료:',
      val('#ccfbS') || '-',
      '■ 보내는 분: ' + who,
      '■ 이름 밝히기: ' + ok,
      '■ 쪽 주소: ' + (ctx.url || location.href),
      '■ 판: ' + (ctx.ver || '-'),
      '■ 보낸 때: ' + stamp()
    ].join('\n');
    return {subject: subject, body: body, href: 'mailto:' + TO + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body)};
  }
  function copy(m) {
    var text = '받는 곳: ' + TO + '\n제목: ' + m.subject + '\n\n' + m.body;
    var done = function () { note('복사했어요. 메일을 새로 써서 받는 곳(' + TO + ')에 보내고, 본문에 붙여 넣어 주세요.'); };
    var legacy = function () {
      var t = document.createElement('textarea'); t.className = 'ccfb-copy'; t.value = text; root.appendChild(t); t.select();
      var ok = false; try { ok = document.execCommand('copy'); } catch (e) {}
      t.remove(); if (ok) done(); else note('복사하지 못했어요. 이 창의 글을 길게 눌러 직접 복사해 주세요.');
    };
    try { if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(done, legacy); else legacy(); } catch (e) { legacy(); }
  }
  function open(o) {
    o = o || {}; ctx = o; build();
    var sel = $('#ccfbA', root); sel.value = areaOf(o.area || '그 밖에').k; syncArea();
    $('#ccfbP', root).value = o.page || ''; $('#ccfbW', root).value = o.part || '';
    [].forEach.call(root.querySelectorAll('#ccfbK button'), function (b) { b.setAttribute('aria-pressed', String((o.kind || []).indexOf(b.textContent) >= 0)); });
    if (o.role) $('#ccfbR', root).value = o.role;
    $('#ccfbD', root).hidden = true; fail('');
    root.hidden = false; $('.ccfb-in', root).scrollTop = 0;
    setTimeout(function () { $('#ccfbC', root).focus({preventScroll: true}); }, 50);
    if (typeof o.onOpen === 'function') o.onOpen();
  }
  function close() { if (!root || root.hidden) return; root.hidden = true; if (typeof ctx.onClose === 'function') ctx.onClose(); }

  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-feedback]');
    if (!b) return; e.preventDefault();
    open({area: b.getAttribute('data-fb-area'), page: b.getAttribute('data-fb-page'), part: b.getAttribute('data-fb-part'), ver: b.getAttribute('data-fb-ver')});
  });
  window.CCFeedback = {open: open, close: close, to: TO, areas: AREAS.map(function (a) { return a.k; }), kinds: KINDS.slice()};
})();
