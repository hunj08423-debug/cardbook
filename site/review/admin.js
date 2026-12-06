// 운영자 화면: christculture.net/review/admin.html
// 들어온 답을 살펴보고 승인하면, 검수 서버가 GitHub의 카드 파일과 검수 기록(site/data/reviews.json)을 커밋 하나로 고쳐요.
(() => {
  'use strict';
  const app = document.getElementById('app');
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ORIGIN = location.origin;
  const OPEN = ['wait', 'need2', 'sent2', 'busy'];
  const STL = { wait: '기다림', need2: '승인 1/2', sent2: '두 번째 승인 기다림', busy: '처리하는 중', done: '반영됨', recorded: '확인함 남김', hold: '보류', declined: '반영하지 않음', listed: '목록에 넣음', closed: '분야 아님' };
  const KIND = { edit: ['고칠 제안', ''], own: ['말로 한 답', ''], confirm: ['그대로 맞아요', 'green'], refer: ['추천받은 분', 'gray'], nm: ['분야 아님', 'gray'] };
  const DECLINE = '답해 주셔서 고맙습니다. 이번에는 자료를 더 찾아본 뒤 정하려고 카드 문장은 그대로 두었어요. 말씀해 주신 근거는 잘 적어 두었어요.';

  let ST = null; // 서버에서 받은 대기함
  const V = { tab: 'wait', sel: null, to: {}, prev: {}, dec: {}, msg: {}, sure: '', busy: false, flash: null,
    inv: { label: '', greet: '', field: 'history', qids: [] }, made: null, checks: null,
    q: { text: '', checked: '', report: null, saved: false } };

  // ---------- 서버와 주고받기 ----------
  async function api(path, body) {
    const opt = body === undefined
      ? { method: 'GET', headers: { 'x-review': '1' } }
      : { method: 'POST', headers: { 'x-review': '1', 'content-type': 'application/json' }, body: JSON.stringify(body) };
    const r = await fetch('/api/review/admin/' + path, { credentials: 'same-origin', ...opt });
    let j = {};
    try { j = await r.json(); } catch (e) {}
    if (r.status === 401 && j.code === 'login') { ST = null; login(); throw new Error('login'); }
    if (!r.ok || !j.ok) throw new Error(j.error || '문제가 생겼어요. 잠시 뒤 다시 해 주세요.');
    return j;
  }
  async function reload() {
    ST = await api('state');
    document.getElementById('reload').hidden = false;
    document.getElementById('logout').hidden = false;
  }

  // ---------- 작은 도구 ----------
  function hl(text, mark, cls) {
    const t = String(text || ''), m = String(mark || '');
    if (!m || t.indexOf(m) < 0) return esc(t);
    return t.split(m).map(esc).join(`<mark${cls ? ` class="${cls}"` : ''}>${esc(m)}</mark>`);
  }
  function when(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    if (isNaN(d)) return '';
    return `${d.getMonth() + 1}월 ${d.getDate()}일 ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  }
  const mailto = (to, subject, body) => `mailto:${to || ''}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body.replace(/\n/g, '\r\n'))}`;
  const cardUrl = i => `${ORIGIN}${i.link}`;
  const editable = i => (i.type === 'edit' || i.type === 'own') && (i.status === 'wait' || i.status === 'need2');

  // ---------- 화면 ----------
  function login(message) {
    document.getElementById('reload').hidden = true;
    document.getElementById('logout').hidden = true;
    app.innerHTML = `<form class="box stack" id="login" style="max-width:440px;margin:36px auto">
      <h1 style="font-size:26px">운영자 로그인</h1>
      <label class="f">비밀번호<input type="password" id="pw" autocomplete="current-password" required></label>
      ${message ? `<p class="err" role="alert">${esc(message)}</p>` : ''}
      <button class="btn" type="submit">로그인</button>
      <p class="small muted">비밀번호는 Cloudflare에 넣어 둔 비밀값 ADMIN_PASSWORD예요. 한 번 로그인하면 14일 동안 유지돼요.</p>
    </form>`;
    const pw = document.getElementById('pw');
    if (pw) pw.focus();
  }

  let flashTimer = 0;
  function render() {
    if (!ST) return;
    clearTimeout(flashTimer);
    if (V.flash && V.flash.kind === 'green') {
      const f = V.flash;
      flashTimer = setTimeout(() => {
        if (V.flash !== f) return;
        V.flash = null;
        const el = app.querySelector('.flash');
        if (el) el.remove(); // 다시 그리지 않아서, 쓰고 있던 칸이 그대로예요
      }, 5000);
    }
    const wait = ST.items.filter(i => OPEN.includes(i.status)).sort((a, b) => String(a.created).localeCompare(String(b.created)));
    const done = ST.items.filter(i => !OPEN.includes(i.status)).sort((a, b) => String(b.decided || b.created).localeCompare(String(a.decided || a.created)));
    const tabs = [['wait', `기다리는 것 ${wait.length}`], ['done', `처리한 것 ${done.length}`], ['invite', '초대 링크'], ['questions', '질문'], ['check', '연결 확인']];
    let body;
    if (V.tab === 'wait') body = vItems(wait);
    else if (V.tab === 'done') body = vItems(done);
    else if (V.tab === 'invite') body = vInvite();
    else if (V.tab === 'questions') body = vQuestions();
    else body = vCheck();
    app.innerHTML = `<div class="stack">
      ${V.flash ? `<div class="flash box ${V.flash.kind}" role="${V.flash.kind === 'red' ? 'alert' : 'status'}">${esc(V.flash.text)}</div>` : ''}
      ${!ST.setup.token ? '<p class="box orange small">GitHub 열쇠(GITHUB_TOKEN)가 아직 없어서, 승인해도 카드에 반영할 수 없어요. 저장소의 REVIEW.md 설정 3단계를 해 주세요.</p>' : ''}
      <div class="row" role="group" aria-label="화면 고르기">${tabs.map(t => `<button type="button" class="btn small ${V.tab === t[0] ? '' : 'plain'}" data-act="tab" data-v="${t[0]}" aria-pressed="${V.tab === t[0]}">${esc(t[1])}</button>`).join('')}</div>
      ${body}</div>`;
    const cur = ST.items.find(i => i.id === V.sel);
    if ((V.tab === 'wait' || V.tab === 'done') && cur && editable(cur) && !V.prev[cur.id]) loadPreview(cur.id);
  }

  function vItems(list) {
    if (!list.length) {
      return `<p class="box">${V.tab === 'wait' ? '기다리는 답이 없어요. ‘초대 링크’에서 전공자께 보낼 링크를 만들 수 있어요.' : '아직 처리한 답이 없어요.'}</p>`;
    }
    if (!list.some(i => i.id === V.sel)) V.sel = list[0].id;
    const cur = list.find(i => i.id === V.sel);
    return `<div class="cols">
      <div class="stack s" id="list" role="group" aria-label="답 고르기">${list.map(vRow).join('')}</div>
      <section class="box detail stack" id="detail" aria-label="고른 답">${vDetail(cur)}</section>
    </div>`;
  }

  function vRow(i) {
    const k = KIND[i.type] || ['', ''];
    return `<button type="button" class="item" data-act="sel" data-id="${i.id}" aria-pressed="${i.id === V.sel}">
      <span class="row" style="gap:6px">${i.conflict ? '<span class="tag orange">답이 갈림</span>' : `<span class="tag ${k[1]}">${k[0]}</span>`}${i.recheck ? '<span class="tag gray">고친 문장 확인</span>' : ''}
        <span class="t">${esc(i.title)}</span><span style="flex:1 1 auto"></span><span class="small muted">${esc(STL[i.status] || i.status)}</span></span>
      <span class="small">${esc(i.short)} · <b>${esc(i.answer)}</b></span>
      <span class="small muted">${i.id}번 · ${esc(i.private.label || i.who)} · ${when(i.created)}</span>
    </button>`;
  }

  const B = (act, id, label, cls = '') => `<button type="button" class="btn ${cls}" data-act="${act}" data-id="${id}" ${V.busy ? 'disabled' : ''}>${label}</button>`;

  function vDetail(i) {
    const k = KIND[i.type] || ['', ''];
    let h = `<div class="row" style="gap:8px"><span class="tag ${k[1]}">${k[0]}</span>${i.conflict ? '<span class="tag orange">답이 갈림</span>' : ''}${i.recheck ? '<span class="tag gray">고친 문장 확인</span>' : ''}
      <span class="small muted">「${esc(i.title)}」 · ${esc(i.short)}</span><span style="flex:1 1 auto"></span><span class="pill">${esc(STL[i.status] || i.status)}</span></div>
      <h2>${esc(i.head)}</h2>`;

    const priv = [i.private.label, i.private.name && `${i.private.name}${i.private.org ? ` · ${i.private.org}` : ''}`, i.private.email].filter(Boolean).join(' · ');
    h += `<div class="stack s"><h3>들어온 답 (${i.id}번 · ${when(i.created)})</h3>
      <p style="font-size:17px"><b>${esc(i.answer)}</b> · ${esc(i.who)}</p>
      ${i.note ? `<p class="quote">“${esc(i.note)}”</p>` : ''}
      <p class="ro">보낸 분(운영자만 봐요): ${esc(priv || '적은 것 없음')}${i.notify ? ' · 고친 뒤 알림을 바라셨어요' : ''}</p></div>`;

    if (i.others.length) {
      h += `<div class="box ${i.conflict ? 'orange' : ''} stack s"><h3>${i.conflict ? '이 질문에 다른 답도 있어요' : '같은 답을 한 분이 더 있어요'}</h3>
        ${i.others.map(o => `<p class="small">${o.id}번 · <b>${esc(o.answer)}</b> · ${esc(o.who)} · ${esc(STL[o.status] || o.status)}</p>`).join('')}
        ${i.conflict && editable(i) ? '<p class="small">답이 갈리면 한쪽으로 정하지 않고, 아래 ‘고칠 말’을 ‘1490년 또는 1491년(자료마다 달라요)’처럼 고쳐 쓴 뒤 반영할 수 있어요.</p>' : ''}</div>`;
    }
    if (i.warn) h += `<div class="row" style="gap:10px;align-items:flex-start;flex-wrap:nowrap"><span class="tag orange">확인할 점</span><span class="small">${esc(i.warn)}</span></div>`;
    if (i.message) h += `<div class="box sand small">${esc(i.message)}</div>`;

    if (editable(i)) h += vEdit(i);

    const rule = i.type === 'confirm' ? '그대로 맞다는 답이에요. 문장은 그대로 두고, 카드 아래 ‘전공자 검수’ 칸에 ‘확인함’만 남겨요.'
      : i.type === 'refer' ? '추천받은 분께는 동의 없이 연락하지 않아요. 답해 주신 분께 먼저 소개를 부탁드려요.'
      : i.type === 'nm' ? '이 질문은 분야가 아니라고 하셨어요.'
      : i.lane === 'read' ? '해석이 걸린 문장이에요. 다른 전통의 검수자가 두 번째로 승인해야 반영돼요(답하신 분이 첫 번째예요).'
      : '사실 고치기예요. 승인하면 곧바로 카드에 반영돼요.';
    if (OPEN.includes(i.status)) h += `<p class="box sand small">${esc(rule)}</p>`;

    h += vActions(i);

    h += `<details class="more"><summary>자료와 질문 배경</summary><div class="stack s" style="padding-bottom:12px">
      ${(i.srcs || []).map(s => `<div class="src"><span>${s.u ? `<a href="${esc(s.u)}" target="_blank" rel="noopener noreferrer">${esc(s.who)}</a>` : esc(s.who)}</span><b>${esc(s.says)}</b></div>`).join('')}
      ${i.why ? `<p class="small muted">${esc(i.why)}</p>` : ''}
      <p class="small muted">고칠 자리: ${esc(i.file)} · ‘${esc(i.target)}’${i.all ? ' (여러 곳 함께)' : ''} · <a href="${esc(i.link)}" target="_blank" rel="noopener">카드 보기</a></p></div></details>`;
    if (i.log && i.log.length) {
      h += `<details class="more"><summary>지난 일</summary><ol style="font:14px/1.6 var(--sans)">${i.log.map(l => `<li>${when(l.at)} · ${esc(l.what)}${l.who === 'second' ? ' (두 번째 검수자)' : ''}</li>`).join('')}</ol></details>`;
    }
    h += '<button type="button" class="link" data-act="tolist" style="align-self:flex-start">목록 보기</button>';
    return h;
  }

  function afterHtml(pv, to) {
    if (!pv || !to) return '';
    return `<h3>이렇게 바뀌어요</h3>${pv.before.map(s => `<p class="box quote" style="background:var(--paper)">${hl(s.split(pv.from).join(to), to, 'to')}</p>`).join('')}`;
  }

  function vEdit(i) {
    const to = V.to[i.id] != null ? V.to[i.id] : i.to;
    const p = V.prev[i.id];
    let now;
    if (!p || p.loading) now = '<p class="small muted">GitHub에서 지금 카드 문장을 불러오는 중이에요…</p>';
    else if (p.error) now = `<p class="err">${esc(p.error)}</p>`;
    else {
      const d = p.data;
      now = d.before.map(s => `<p class="box quote" style="background:var(--paper)">${hl(s, d.from)}</p>`).join('')
        + (d.n === 0 ? '<p class="err">카드에서 이 말을 찾지 못했어요. 그사이 고쳐졌을 수 있어요. 이대로는 반영할 수 없어요.</p>'
          : d.n > 1 && !d.all ? `<p class="err">이 말이 ${d.n}군데 있어서 반영할 수 없어요. 질문의 target을 더 길게 적어야 해요.</p>`
          : d.n > 1 ? `<p class="small muted">이 말이 ${d.n}군데 있고, 모두 함께 고쳐요.</p>` : '');
    }
    return `<div class="stack s"><h3>지금 카드 문장 (GitHub)</h3>${now}
      <label class="f">고칠 말 <span class="o">(칠한 ‘${esc(i.from)}’ 자리에 들어가요. 고쳐 써도 돼요)</span><textarea data-to="${i.id}" rows="2">${esc(to)}</textarea></label>
      <div class="stack s" id="after-${i.id}">${p && p.data ? afterHtml(p.data, to) : ''}</div></div>`;
  }

  function vActions(i) {
    const s = i.status, t = i.type, read = i.lane === 'read';
    const parts = [];
    let main = '';
    if (s === 'wait' && (t === 'edit' || t === 'own') && !read) main = B('approve', i.id, t === 'own' ? '고쳐 쓴 말로 반영' : '승인하고 반영');
    else if ((s === 'need2' && t === 'edit') || (s === 'wait' && t === 'own' && read)) main = B('ask2', i.id, '두 번째 승인 부탁하기');
    else if (s === 'wait' && t === 'confirm') main = B('record', i.id, '‘확인함’ 남기기', 'green');
    else if (s === 'wait' && t === 'refer') main = B('list', i.id, '추천받은 분 목록에 넣기');
    if (['wait', 'need2'].includes(s) && t !== 'nm') {
      if (V.dec[i.id]) {
        parts.push(`<div class="stack s"><label class="f">답해 주신 분께 보낼 말<textarea data-dec="${i.id}">${esc(V.msg[i.id] != null ? V.msg[i.id] : DECLINE)}</textarea></label>
          <div class="row">${B('decline', i.id, '반영하지 않기로 하기')}<button type="button" class="btn plain" data-act="undec" data-id="${i.id}">취소</button></div></div>`);
      } else {
        parts.push(`<div class="row">${main}${B('hold', i.id, '보류', 'plain')}<button type="button" class="btn plain" data-act="dec" data-id="${i.id}">반영하지 않기</button></div>`);
      }
    }
    if (s === 'sent2') {
      const subj = '[처음 만나는 기독교 문화] 고칠 문장 하나를 함께 봐 주실 수 있을까요?';
      const body = `안녕하세요.\n\n기독교 문화를 처음 만나는 분들을 위한 안내서 「처음 만나는 기독교 문화」(christculture.net)를 만들고 있어요. 전공자 한 분의 답을 바탕으로 카드 문장 하나를 고치려고 하는데, 해석이 걸린 문장이라 다른 전통에 계신 분께 한 번 더 여쭙고 싶어요.\n\n「${i.title}」 카드 · ${i.short}\n지금: ${i.from}\n고칠 말: ${i.to}\n\n아래 링크에서 1분이면 보실 수 있어요.\n${i.second}\n\n고맙습니다.`;
      parts.push(`<div class="box blue stack s"><p>다른 전통의 검수자께 보낼 링크예요. 받은 분이 동의하면 곧바로 카드에 반영돼요.</p>
        <p class="sent quote" style="font-size:15.5px"><del>${esc(i.from)}</del> → <ins>${esc(i.to)}</ins></p>
        <input type="text" readonly value="${esc(i.second)}" aria-label="두 번째 승인 링크" onclick="this.select()">
        <div class="row"><button type="button" class="btn small" data-act="copy" data-text="${esc(i.second)}">링크 복사</button>
          <a class="btn small line" href="${esc(mailto('', subj, body))}">메일 초안 열기</a>
          ${B('withdraw2', i.id, '부탁 거두기', 'small plain')}${B('hold', i.id, '보류', 'small plain')}</div></div>`);
    }
    if (s === 'busy') parts.push(`<div class="box orange stack s"><p>처리하는 중이에요. 몇 분이 지나도 이대로면 ‘다시 살펴보기’를 눌러 주세요.</p><div class="row">${B('reopen', i.id, '다시 살펴보기', 'plain')}</div></div>`);
    if (s === 'done' || s === 'recorded') {
      const done = s === 'done';
      parts.push(`<div class="box green stack s"><p style="font-weight:600;color:var(--green)">${done ? '반영했어요. GitHub에 올렸고, 1~2분 뒤 사이트에 보여요.' : '‘확인함’을 남겼어요. 문장은 그대로예요.'}</p>
        ${done ? `<p class="sent quote"><del>${esc(i.from)}</del> → <ins>${esc(i.to)}</ins></p>` : ''}
        ${i.secondBy ? `<p class="small">두 번째 승인: ${esc(i.secondBy)}</p>` : ''}
        ${done ? '<p class="small">고친 문장은 ‘고친 문장 확인’ 질문이 되어, 다음에 만드는 초대 링크에 넣을 수 있어요.</p>' : ''}
        <div class="row">${i.commit ? `<a class="btn small line" href="${esc(i.commit)}" target="_blank" rel="noopener">GitHub에서 보기</a>` : ''}
          <a class="btn small line" href="${esc(i.link)}" target="_blank" rel="noopener">카드 보기</a></div>
        ${vNotify(i)}${vUndo(i)}</div>`);
    }
    if (['hold', 'declined', 'listed', 'closed'].includes(s)) {
      const say = s === 'hold' ? '보류해 두었어요. 사이트에는 반영하지 않았어요.'
        : s === 'declined' ? '반영하지 않기로 했어요.'
        : s === 'listed' ? `추천받은 분 목록에 넣었어요: ${i.ref}. 연락하기 전에 답해 주신 분께 먼저 소개를 부탁드려요.`
        : '분야가 아니라고 하신 답이에요.';
      let mail = '';
      if (i.private.email && s === 'declined') {
        mail = `<a class="btn small green" href="${esc(mailto(i.private.email, '[처음 만나는 기독교 문화] 답해 주셔서 고맙습니다', `${i.message || DECLINE}\n\n카드 보기: ${cardUrl(i)}`))}">이유를 메일로 보내기(초안)</a>`;
      }
      if (i.private.email && s === 'listed') {
        mail = `<a class="btn small green" href="${esc(mailto(i.private.email, '[처음 만나는 기독교 문화] 추천해 주신 분께 여쭤도 될까요?', `추천해 주셔서 고맙습니다.\n\n「${i.title}」 카드의 질문을 ${i.ref}께도 여쭙고 싶어요. 혹시 먼저 소개해 주실 수 있을까요? 어렵다면 괜찮아요.\n\n고맙습니다.`))}">답해 주신 분께 소개 부탁하기(초안)</a>`;
      }
      parts.push(`<div class="box sand stack s"><p>${esc(say)}</p><div class="row">${mail}${s !== 'closed' ? B('reopen', i.id, '다시 살펴보기', 'small plain') : ''}</div></div>`);
    }
    return parts.join('');
  }

  function vNotify(i) {
    if (!i.private.email) return '<p class="small muted">메일 주소를 남기지 않으셔서 따로 알려 드릴 수 없어요.</p>';
    const done = i.status === 'done';
    const subj = done ? '[처음 만나는 기독교 문화] 말씀해 주신 곳을 고쳤어요' : '[처음 만나는 기독교 문화] 확인해 주셔서 고맙습니다';
    const body = done
      ? `안녕하세요.\n\n「${i.title}」 카드에서 여쭌 질문 “${i.head}”에 답해 주셔서 고맙습니다. 말씀해 주신 대로 카드를 고쳤어요.\n\n고치기 전: ${i.from}\n고친 뒤: ${i.to}\n\n카드 보기: ${cardUrl(i)}\n\n카드 아래 ‘전공자 검수’ 칸에 ${i.who}의 확인으로 남겨 두었어요.\n\n도와주셔서 정말 고맙습니다.`
      : `안녕하세요.\n\n「${i.title}」 카드에서 여쭌 질문 “${i.head}”에 답해 주셔서 고맙습니다. 지금 문장이 맞다고 확인해 주신 것을 카드 아래 ‘전공자 검수’ 칸에 ${i.who}의 확인으로 남겨 두었어요.\n\n카드 보기: ${cardUrl(i)}\n\n도와주셔서 정말 고맙습니다.`;
    return `<div class="row"><a class="btn small green" href="${esc(mailto(i.private.email, subj, body))}">${i.notified ? '알림 메일 다시 쓰기' : '답해 주신 분께 알리기(메일 초안)'}</a>
      ${i.notified ? '<span class="small">알림을 보냈다고 적어 두었어요.</span>' : B('notified', i.id, '보냈다고 적어 두기', 'small plain')}</div>`;
  }

  function vUndo(i) {
    if (V.sure === `undo-${i.id}`) {
      return `<div class="box orange stack s"><p class="small">정말 되돌릴까요? 한 번 더 누르면 GitHub에 되돌리는 커밋을 올리고, 카드 아래 검수 기록에서도 지워요.</p>
        <div class="row">${B('undo', i.id, '네, 되돌릴게요', 'dark small')}<button type="button" class="btn small plain" data-act="unsure">그만두기</button></div></div>`;
    }
    return `<div class="row"><button type="button" class="btn small plain" data-act="sure" data-v="undo-${i.id}">되돌리기</button></div>`;
  }

  function vInvite() {
    const qs = ST.questions.filter(q => q.status === 'open');
    const f = V.inv.field;
    const mine = qs.filter(q => q.fields.includes(f)), other = qs.filter(q => !q.fields.includes(f));
    const ck = q => `<label class="row" style="gap:10px;align-items:flex-start;flex-wrap:nowrap;padding:10px 12px;border:1px solid var(--line);border-radius:12px;background:var(--paper);cursor:pointer">
      <input type="checkbox" data-act="invq" value="${esc(q.id)}" ${V.inv.qids.includes(q.id) ? 'checked' : ''} style="flex:none;width:20px;height:20px;margin:3px 0 0;accent-color:var(--blue)">
      <span class="stack" style="gap:2px"><span><b>${esc(q.title)}</b> · ${esc(q.short)} ${q.recheck ? '<span class="tag gray">고친 문장 확인</span>' : ''} ${q.lane === 'read' ? '<span class="tag">해석</span>' : ''}</span>
      <span class="small muted">${esc(q.head)}</span></span></label>`;
    return `<div class="stack">
      <section class="box stack">
        <h2>전공자께 보낼 링크 만들기</h2>
        <label class="f">누구에게 보내나요? <span class="o">(운영자만 봐요. 예: 과신대 ○○○ 교수님)</span><input type="text" data-inv="label" value="${esc(V.inv.label)}"></label>
        <label class="f">부름말 <span class="o">(전공자 화면 맨 위에 나와요. 예: ○○○ 교수님. 비우면 ‘교회사 전공자께’처럼 나와요)</span><input type="text" data-inv="greet" value="${esc(V.inv.greet)}"></label>
        <label class="f">분야 <span class="o">(이름 대신 분야만 밝히시면 ‘교회사 전공자 한 분’처럼 적어요)</span><select data-inv="field">${Object.entries(ST.fields).map(([v, l]) => `<option value="${v}" ${v === f ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>
        <div class="stack s"><h3>여쭐 질문 (${V.inv.qids.length}개 골랐어요 · 세 개쯤이 좋아요)</h3>
          ${mine.map(ck).join('') || `<p class="small muted">${qs.length ? '이 분야에 열린 질문이 없어요.' : '열린 질문이 없어요. ‘질문’에서 먼저 질문을 넣어 주세요.'}</p>`}
          ${other.length ? `<details class="more"><summary>다른 분야 질문 ${other.length}개</summary><div class="stack s" style="padding-bottom:12px">${other.map(ck).join('')}</div></details>` : ''}</div>
        <button type="button" class="btn" data-act="mkinv" ${V.busy ? 'disabled' : ''} style="align-self:flex-start">링크 만들기</button>
        ${V.made ? vMade(V.made) : ''}
      </section>
      <section class="stack s"><h2>만든 링크</h2>${ST.invites.length ? ST.invites.map(vInvRow).join('') : '<p class="small muted">아직 만든 링크가 없어요.</p>'}</section>
    </div>`;
  }

  function inviteMail(v) {
    const n = v.qids.length;
    return `${v.greet ? `${v.greet}께` : '안녕하세요.'}\n\n기독교 문화를 처음 만나는 분들을 위한 안내서 「처음 만나는 기독교 문화」(christculture.net)를 만들고 있어요. 교회 교육 자원봉사자 한 사람이 AI의 도움을 받아 쓰고 있어서, 전공하신 분의 확인이 꼭 필요해요.\n\n카드마다 출처를 맞춰 보다가 혼자서는 풀 수 없었던 곳 ${n}군데를 골라 여쭙고 싶어요. 5분쯤이면 답하실 수 있고, 하나만 답하셔도 큰 도움이 돼요.\n\n${v.link}\n\n이름을 밝힐지는 답을 다 하신 뒤에 고르실 수 있어요. 고친 곳은 카드 아래 ‘전공자 검수’ 칸에 남고, 원하시면 고친 카드를 보내 드릴게요.\n\n고맙습니다.`;
  }

  function vMade(v) {
    return `<div class="box green stack s"><p style="font-weight:600;color:var(--green)">링크를 만들었어요. 이 링크를 가진 분만 질문을 볼 수 있어요.</p>
      <input type="text" readonly value="${esc(v.link)}" aria-label="초대 링크" onclick="this.select()">
      <div class="row"><button type="button" class="btn small" data-act="copy" data-text="${esc(v.link)}">링크 복사</button>
        <a class="btn small line" href="${esc(mailto('', '[처음 만나는 기독교 문화] 카드 문장 몇 곳을 여쭙고 싶어요', inviteMail(v)))}">메일 초안 열기</a></div></div>`;
  }

  function vInvRow(v) {
    const st = v.revoked ? '닫음' : v.sent ? `답을 보냄 · ${when(v.sent)}` : v.opened ? `열어 봄 · ${when(v.opened)}` : '아직 열어 보지 않음';
    return `<div class="box row" style="justify-content:space-between">
      <span class="stack" style="gap:2px"><b>${esc(v.label)}</b><span class="small muted">${esc(v.fieldLabel)} · 질문 ${v.qids.length}개 · ${when(v.created)} 만듦 · ${esc(st)}</span></span>
      <span class="row">${v.revoked ? '' : `<button type="button" class="btn small plain" data-act="copy" data-text="${esc(v.link)}">링크 복사</button>`}
        <button type="button" class="btn small plain" data-act="revoke" data-v="${esc(v.code)}" data-back="${v.revoked ? 1 : 0}">${v.revoked ? '다시 열기' : '닫기'}</button></span></div>`;
  }

  function vQuestions() {
    const row = q => `<div class="box row" style="justify-content:space-between">
      <span class="stack" style="gap:2px"><span><b>${esc(q.title)}</b> · ${esc(q.short)} ${q.recheck ? '<span class="tag gray">고친 문장 확인</span>' : ''} ${q.lane === 'read' ? '<span class="tag">해석</span>' : '<span class="tag green">사실</span>'}</span>
        <span class="small muted">${esc(q.head)} · ${esc(q.fields.map(x => ST.fields[x] || x).join(', '))} · 답 ${q.answers}개</span></span>
      <button type="button" class="btn small plain" data-act="qset" data-v="${esc(q.id)}" data-open="${q.status === 'open' ? 0 : 1}">${q.status === 'open' ? '닫기' : '다시 열기'}</button></div>`;
    const open = ST.questions.filter(q => q.status === 'open'), closed = ST.questions.filter(q => q.status !== 'open');
    const Q = V.q, rep = Q.report;
    const ready = rep && rep.valid && Q.checked === Q.text && !Q.saved;
    const repHtml = !rep ? '' : `<div class="stack s">
      <p style="font-weight:600;color:${rep.valid ? 'var(--green)' : '#8E2A21'}">${Q.saved ? `질문 ${rep.report.length}개를 넣었어요.` : rep.valid ? `질문 ${rep.report.length}개 모두 괜찮아요. ‘넣기’를 누르면 들어가요.` : '고칠 곳이 있어요. 하나라도 고칠 곳이 있으면 아무것도 넣지 않아요.'}</p>
      ${rep.report.map(r => `<div class="box ${r.ok ? 'green' : 'red'} stack s">
        <p><b>${esc(r.title || '')}${r.short ? ` · ${esc(r.short)}` : ''}</b> <span class="small muted">${esc(r.id)}${r.exists ? ' · 이미 있는 질문이라 글만 바꿔요' : ' · 새 질문'}${r.answers ? ` · 들어온 답 ${r.answers}개` : ''}</span></p>
        ${r.ok ? (r.notes && r.notes.length ? r.notes.map(x => `<p class="small">${esc(x)}</p>`).join('') : `<p class="small">카드에서 찾았어요${r.n > 1 ? ` (${r.n}군데, 모두 함께 고쳐요)` : ''}: “${esc(r.now)}”</p>`) : r.errors.map(x => `<p class="small err">${esc(x)}</p>`).join('')}</div>`).join('')}</div>`;
    return `<div class="stack">
      <section class="box stack">
        <h2>질문 넣기</h2>
        <p class="small">질문은 GitHub에 올리지 않고 이 데이터베이스에만 둬요. Claude가 만들어 드린 질문 파일(.json)을 고르거나 내용을 붙여 넣은 뒤 ‘확인해 보기’를 누르세요. 그 문장이 카드에 정말 있는지 먼저 확인해요. 같은 id로 다시 넣으면 그 질문의 글만 바뀌어요.</p>
        <label class="f">질문 파일 <span class="o">(cardbook 폴더의 _검수질문 폴더에 있어요)</span><input type="file" accept=".json,application/json" data-act="qfile"></label>
        <label class="f">또는 붙여 넣기<textarea data-q="text" rows="6" spellcheck="false" style="font:13.5px/1.5 ui-monospace,Consolas,monospace">${esc(Q.text)}</textarea></label>
        <div class="row">${B('qdry', 0, '확인해 보기', 'line')}<button type="button" class="btn" data-act="qsave" ${ready && !V.busy ? '' : 'disabled'}>넣기</button></div>
        ${repHtml}
      </section>
      <p class="box sand small">반영한 질문은 저절로 닫히고, 고친 문장은 ‘고친 문장 확인’ 질문이 돼요. 질문을 닫으면 새 초대 링크에 넣을 수 없어요.</p>
      <h2>열린 질문 ${open.length}개</h2>${open.map(row).join('') || '<p class="small muted">없어요. 위의 ‘질문 넣기’로 넣어 주세요.</p>'}
      <h2>닫힌 질문 ${closed.length}개</h2>${closed.map(row).join('') || '<p class="small muted">없어요.</p>'}
      <div class="row"><button type="button" class="btn small plain" data-act="qexport">질문 모두 내려받기(백업)</button></div></div>`;
  }

  function parseQuestions(text) {
    const j = JSON.parse(text);
    if (Array.isArray(j)) return j;
    if (j && Array.isArray(j.questions)) return j.questions;
    if (j && typeof j === 'object') return [j];
    throw new Error('bad');
  }

  function vCheck() {
    return `<div class="stack">
      <p>데이터베이스, GitHub 열쇠, 저장소 쓰기 권한이 잘 이어졌는지 살펴봐요. 카드 파일은 고치지 않아요.</p>
      <button type="button" class="btn" data-act="check" ${V.busy ? 'disabled' : ''} style="align-self:flex-start">연결 확인하기</button>
      ${V.checks ? `<div class="stack s">${V.checks.map(c => `<div class="box ${c.ok ? 'green' : 'red'} row" style="flex-wrap:nowrap;align-items:flex-start"><b style="flex:none">${c.ok ? '됐어요' : '안 돼요'}</b><span><b>${esc(c.what)}</b> · ${esc(c.say)}</span></div>`).join('')}</div>` : ''}
      <p class="small muted">저장소 ${esc(ST.setup.repo)} · 가지 ${esc(ST.setup.branch)}</p></div>`;
  }

  // ---------- 하는 일 ----------
  async function loadPreview(id) {
    V.prev[id] = { loading: true };
    try { V.prev[id] = { data: await api('preview', { id }) }; }
    catch (e) { V.prev[id] = { error: e.message === 'login' ? '' : e.message }; }
    if (ST) render();
  }

  const SAY = {
    approve: '반영했어요. GitHub에 올렸고, 1~2분 뒤 사이트에 보여요.',
    ask2: '두 번째 승인 링크를 만들었어요. 링크를 복사하거나 메일 초안을 열어 보내 주세요.',
    record: '‘확인함’을 남겼어요. 1~2분 뒤 카드 아래에 보여요.',
    list: '추천받은 분 목록에 넣었어요.',
    hold: '보류했어요.',
    decline: '반영하지 않기로 했어요.',
    reopen: '다시 기다리는 것으로 옮겼어요.',
    undo: '되돌렸어요. 1~2분 뒤 카드가 원래 문장으로 돌아가요.',
    withdraw2: '두 번째 승인 부탁을 거뒀어요.',
    notified: '알림을 보냈다고 적어 두었어요.'
  };

  async function act(id, what, extra) {
    V.busy = true; V.flash = null; render();
    try {
      await api('act', Object.assign({ id, act: what }, extra || {}));
      delete V.prev[id];
      V.sure = '';
      await reload();
      const it = ST.items.find(x => x.id === id);
      if (it) V.tab = OPEN.includes(it.status) ? 'wait' : 'done';
      V.sel = id;
      V.flash = { text: SAY[what] || '했어요.', kind: 'green' };
    } catch (e) {
      if (e.message === 'login') return;
      V.flash = { text: e.message, kind: 'red' };
      delete V.prev[id];
    }
    V.busy = false;
    render();
  }

  function copy(text) {
    const done = () => { V.flash = { text: '복사했어요.', kind: 'green' }; render(); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, () => { V.flash = { text: '복사하지 못했어요. 링크 칸을 눌러 직접 복사해 주세요.', kind: 'orange' }; render(); });
  }

  app.addEventListener('click', async e => {
    const b = e.target.closest('[data-act]');
    if (!b || !app.contains(b)) return;
    const a = b.dataset.act, id = Number(b.dataset.id) || 0;
    if (a === 'tab') { V.tab = b.dataset.v; V.flash = null; render(); return; }
    if (a === 'sel') {
      V.sel = id; V.flash = null; V.sure = ''; render();
      const d = document.getElementById('detail');
      if (d && window.innerWidth < 820) d.scrollIntoView({ block: 'start' });
      return;
    }
    if (a === 'tolist') { const l = document.getElementById('list'); if (l) l.scrollIntoView({ block: 'start' }); return; }
    if (a === 'copy') { copy(b.dataset.text || ''); return; }
    if (a === 'dec') { V.dec[id] = true; render(); return; }
    if (a === 'undec') { V.dec[id] = false; render(); return; }
    if (a === 'sure') { V.sure = b.dataset.v; render(); return; }
    if (a === 'unsure') { V.sure = ''; render(); return; }
    if (a === 'invq') {
      const q = b.value;
      V.inv.qids = b.checked ? [...new Set(V.inv.qids.concat(q))] : V.inv.qids.filter(x => x !== q);
      render(); return;
    }
    if (a === 'approve' || a === 'ask2') {
      const it = ST.items.find(x => x.id === id);
      const to = V.to[id] != null ? V.to[id] : (it ? it.to : '');
      act(id, a, { to });
      return;
    }
    if (a === 'decline') { act(id, 'decline', { message: V.msg[id] != null ? V.msg[id] : DECLINE }); V.dec[id] = false; return; }
    if (['record', 'list', 'hold', 'reopen', 'undo', 'withdraw2', 'notified'].includes(a)) { act(id, a); return; }
    if (a === 'mkinv') {
      V.busy = true; V.flash = null; render();
      try {
        const r = await api('invite', { label: V.inv.label, greet: V.inv.greet, field: V.inv.field, qids: V.inv.qids });
        V.made = { link: r.link, greet: V.inv.greet, qids: V.inv.qids.slice() };
        V.inv = { label: '', greet: '', field: V.inv.field, qids: [] };
        await reload();
      } catch (err) { if (err.message !== 'login') V.flash = { text: err.message, kind: 'red' }; }
      V.busy = false; render(); return;
    }
    if (a === 'revoke') {
      try { await api('invite/revoke', { code: b.dataset.v, back: b.dataset.back === '1' }); await reload(); }
      catch (err) { if (err.message !== 'login') V.flash = { text: err.message, kind: 'red' }; }
      render(); return;
    }
    if (a === 'qset') {
      try { await api('question', { id: b.dataset.v, open: b.dataset.open === '1' }); await reload(); }
      catch (err) { if (err.message !== 'login') V.flash = { text: err.message, kind: 'red' }; }
      render(); return;
    }
    if (a === 'qdry' || a === 'qsave') {
      let questions;
      try { questions = parseQuestions(V.q.text); }
      catch (err) { V.flash = { text: '질문 글을 읽지 못했어요. 파일을 다시 고르거나, 붙여 넣은 글이 끊기지 않았는지 봐 주세요.', kind: 'red' }; render(); return; }
      V.busy = true; V.flash = null; render();
      try {
        const r = await api('questions/import', { questions, save: a === 'qsave' });
        V.q.report = r; V.q.checked = V.q.text; V.q.saved = !!r.saved;
        if (r.saved) { await reload(); V.flash = { text: `질문 ${r.report.length}개를 넣었어요. ‘초대 링크’에서 고를 수 있어요.`, kind: 'green' }; }
      } catch (err) { if (err.message !== 'login') V.flash = { text: err.message, kind: 'red' }; }
      V.busy = false; render(); return;
    }
    if (a === 'qexport') {
      try {
        const r = await api('questions/export');
        const blob = new Blob([JSON.stringify({ about: r.about, questions: r.questions }, null, 1) + '\n'], { type: 'application/json' });
        const link = document.createElement('a');
        const d = new Date();
        link.href = URL.createObjectURL(blob);
        link.download = `검수질문-백업-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}.json`;
        document.body.appendChild(link); link.click(); link.remove();
        setTimeout(() => URL.revokeObjectURL(link.href), 4000);
      } catch (err) { if (err.message !== 'login') { V.flash = { text: err.message, kind: 'red' }; render(); } }
      return;
    }
    if (a === 'check') {
      V.busy = true; render();
      try { V.checks = (await api('check', {})).checks; }
      catch (err) { if (err.message !== 'login') V.flash = { text: err.message, kind: 'red' }; }
      V.busy = false; render(); return;
    }
  });

  app.addEventListener('change', e => {
    const t = e.target;
    if (!t.matches || !t.matches('input[type=file][data-act=qfile]') || !t.files || !t.files[0]) return;
    const fr = new FileReader();
    fr.onload = () => { V.q = { text: String(fr.result || ''), checked: '', report: null, saved: false }; render(); };
    fr.onerror = () => { V.flash = { text: '파일을 읽지 못했어요.', kind: 'red' }; render(); };
    fr.readAsText(t.files[0], 'utf-8');
  });

  app.addEventListener('input', e => {
    const t = e.target;
    if (t.dataset.q === 'text') { V.q.text = t.value; V.q.report = V.q.saved ? null : V.q.report; V.q.saved = false; const s = app.querySelector('[data-act=qsave]'); if (s) s.disabled = true; return; }
    if (t.dataset.to) {
      const id = Number(t.dataset.to);
      V.to[id] = t.value;
      const box = document.getElementById(`after-${id}`), p = V.prev[id];
      if (box && p && p.data) box.innerHTML = afterHtml(p.data, t.value.replace(/\s*\n\s*/g, ' ').trim());
      return;
    }
    if (t.dataset.dec) { V.msg[Number(t.dataset.dec)] = t.value; return; }
    if (t.dataset.inv) {
      V.inv[t.dataset.inv] = t.value;
      if (t.dataset.inv === 'field') render();
    }
  });

  app.addEventListener('submit', async e => {
    if (e.target.id !== 'login') return;
    e.preventDefault();
    const pw = document.getElementById('pw').value;
    try {
      const r = await fetch('/api/review/admin/login', { method: 'POST', headers: { 'content-type': 'application/json' }, credentials: 'same-origin', body: JSON.stringify({ password: pw }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.ok) { login(j.error || '로그인하지 못했어요.'); return; }
      await reload();
      render();
    } catch (err) { login(err.message === 'login' ? '' : err.message); }
  });

  document.getElementById('reload').addEventListener('click', async () => {
    V.prev = {}; V.flash = null;
    try { await reload(); render(); } catch (e) { if (e.message !== 'login') { V.flash = { text: e.message, kind: 'red' }; render(); } }
  });
  document.getElementById('logout').addEventListener('click', async () => {
    await fetch('/api/review/admin/logout', { method: 'POST', credentials: 'same-origin' }).catch(() => {});
    ST = null; login('로그아웃했어요.');
  });

  (async () => {
    try { await reload(); render(); }
    catch (e) {
      if (e.message === 'login') return;
      app.innerHTML = `<div class="box red stack s"><p><b>대기함을 열지 못했어요.</b></p><p>${esc(e.message)}</p></div>`;
    }
  })();
})();
