// 전공자 검수 서버: christculture.net/api/review/...
//
//  전공자   POST invite          초대 링크로 질문 받기
//           POST answer          답 보내기
//  두 번째  POST second/view     두 번째 승인 링크 열기
//  검수자   POST second/decide   승인하거나 반영하지 않기
//  운영자   POST admin/login · admin/logout
//           GET  admin/state     대기함, 초대 링크, 질문 목록
//           POST admin/preview   지금 GitHub의 카드 문장으로 고친 모습 미리 보기
//           POST admin/act       승인·두 번째 승인 부탁·확인함 남기기·보류·반영하지 않기·되돌리기 …
//           POST admin/invite · admin/invite/revoke · admin/question · admin/check
//           POST admin/questions/import   질문 넣기(먼저 확인만 해 볼 수도 있어요)
//           GET  admin/questions/export   질문 모두 내려받기(백업)
//  한 장면  hj/...  ·  admin/hj/...   휴대폰 영상(site/m) 검수 — 자세한 것은 hj.js
//  장면 카드 sc/... · admin/sc/...   성경 장면 카드(site/bible/scenes) 검수 — 자세한 것은 sc.js (2026-12-10 · 지훈님 07:40 · Claude)
//
// 질문, 답, 개인 정보(이름·메일)는 Cloudflare D1(REVIEW_DB)에만 두고, 공개 저장소에는 승인한 결과만 올려요.
import { Stop, json, nowIso, kstDate, clip, oneLine, randCode } from './util.js';
import { REVIEWS, replaceText, revertText, countIn, sentencesWith, addLine, removeLine } from './text.js';
import { readFile, commitChanges, branchOf, ghRaw, ghError, commitUrl } from './github.js';
import { isAdmin, makeCookie, clearCookie, sha256hex, sameText } from './auth.js';

import { FIELDS } from './fields.js';
import { handleHj, handleHjAdmin, ensureHj } from './hj.js';
import { handleSc, handleScAdmin, ensureSc } from './sc.js'; // 2026-12-10 · 장면 카드 검수(지훈님 07:40 '검수 기능을 지난번처럼 틀로') · Claude
export { FIELDS };

// ---------- 데이터베이스 ----------
const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS rv_questions (id TEXT PRIMARY KEY, def TEXT NOT NULL, origin TEXT NOT NULL DEFAULT 'seed', status TEXT NOT NULL DEFAULT 'open', created_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS rv_invites (code TEXT PRIMARY KEY, label TEXT NOT NULL, greet TEXT, field TEXT, qids TEXT NOT NULL, created_at TEXT NOT NULL, opened_at TEXT, sent_at TEXT, revoked INTEGER NOT NULL DEFAULT 0)`,
  `CREATE TABLE IF NOT EXISTS rv_answers (id INTEGER PRIMARY KEY AUTOINCREMENT, invite TEXT NOT NULL, qid TEXT NOT NULL, kind TEXT NOT NULL, pick INTEGER, note TEXT, ref TEXT, credit TEXT NOT NULL, name TEXT, org TEXT, email TEXT, notify INTEGER NOT NULL DEFAULT 0, field TEXT, status TEXT NOT NULL, to_text TEXT, second_code TEXT, second_by TEXT, second_trad TEXT, commit_sha TEXT, pairs TEXT, message TEXT, notified INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL, decided_at TEXT)`,
  `CREATE INDEX IF NOT EXISTS rv_answers_qid ON rv_answers(qid)`,
  `CREATE INDEX IF NOT EXISTS rv_answers_second ON rv_answers(second_code)`,
  `CREATE TABLE IF NOT EXISTS rv_log (id INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT NOT NULL, answer_id INTEGER, who TEXT, what TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS rv_fails (ip TEXT NOT NULL, at INTEGER NOT NULL)`
];
// 나중에 칸을 더할 때는 여기에 적어요(이미 있으면 그냥 넘어가요).
const MIGRATIONS = [
  'ALTER TABLE rv_answers ADD COLUMN pairs TEXT'
];
let schemaReady = false;
async function ensureSchema(db) {
  if (schemaReady) return;
  await db.batch(SCHEMA.map(s => db.prepare(s)));
  for (const m of MIGRATIONS) {
    try { await db.prepare(m).run(); } catch (e) { /* 이미 있는 칸 */ }
  }
  schemaReady = true;
}

const logStmt = (db, id, who, what) =>
  db.prepare('INSERT INTO rv_log (at, answer_id, who, what) VALUES (?, ?, ?, ?)').bind(nowIso(), id, who, what);

// 질문은 공개 저장소에 두지 않고 이 데이터베이스에만 둬요(운영자 화면의 ‘질문 넣기’로 넣어요).
async function loadQuestions(db) {
  const rows = (await db.prepare('SELECT id, def, origin, status, created_at FROM rv_questions').all()).results || [];
  const map = new Map();
  for (const r of rows) {
    try { map.set(r.id, { def: JSON.parse(r.def), origin: r.origin, status: r.status, created: r.created_at }); } catch {}
  }
  return map;
}

// ---------- 답을 읽는 법 ----------
function typeOf(a, d) {
  if (a.kind === 'pick') return d.opts[a.pick] && d.opts[a.pick].keep ? 'confirm' : 'edit';
  if (a.kind === 'own') return 'own';
  return a.ref ? 'refer' : 'nm';
}
function baseStatus(a, d) {
  const t = typeOf(a, d);
  if (t === 'nm') return 'closed';
  if (t === 'edit' && d.lane === 'read') return 'need2';
  return 'wait';
}
function answerText(a, d) {
  if (a.kind === 'pick') return d.opts[a.pick] ? d.opts[a.pick].label : '(없어진 선택지)';
  if (a.kind === 'own') return '말로 답함';
  return '제 분야가 아니에요' + (a.ref ? ` · 추천: ${a.ref}` : '');
}
// 공개 기록에 적는 이름: 답한 분이 고른 대로만
function whoText(a) {
  if (a.credit === 'name' && a.name) return `${a.name}${a.org ? `(${a.org})` : ''} 님`;
  if (a.credit === 'anon') return '전공자 한 분';
  return `${FIELDS[a.field] || ''} 전공자 한 분`.trim();
}
function secondText(name, trad) {
  return `${trad ? `${trad} 전통의` : '다른 전통의'} 검수자 ${name ? `${name} 님` : '한 분'}`;
}

// 한 질문(한 문장)에 반영된 답들의 차례: 뒤에 반영한 답은 앞에서 고친 문장을 다시 고쳐요.
function doneChain(all, qid) {
  return all.filter(x => x.qid === qid && x.status === 'done')
    .sort((x, y) => String(x.decided_at || '').localeCompare(String(y.decided_at || '')));
}
function currentFrom(a, d, all) {
  const ch = doneChain(all, a.qid).filter(x => x.id !== a.id);
  return ch.length ? ch[ch.length - 1].to_text : d.target.text;
}
function prevText(a, d, all) {
  const ch = doneChain(all, a.qid);
  const i = ch.findIndex(x => x.id === a.id);
  return i > 0 ? ch[i - 1].to_text : d.target.text;
}

async function getInvite(db, k) {
  const code = clip(k, 64);
  const inv = code ? await db.prepare('SELECT * FROM rv_invites WHERE code = ?').bind(code).first() : null;
  if (!inv || inv.revoked) throw new Stop('링크가 맞지 않거나 이미 닫혔어요. 링크를 보내 드린 분께 여쭤 주세요.', 404, 'invite');
  return inv;
}

async function loadAnswer(db, id, defs) {
  const a = await db.prepare('SELECT * FROM rv_answers WHERE id = ?').bind(Number(id) || 0).first();
  if (!a) throw new Stop('그 답을 찾지 못했어요. 새로 고침해 주세요.', 404);
  const q = defs.get(a.qid);
  if (!q) throw new Stop('이 답의 질문을 찾지 못했어요.', 404);
  const all = (await db.prepare('SELECT * FROM rv_answers WHERE qid = ?').bind(a.qid).all()).results || [];
  return { a, d: q.def, all };
}

// ---------- 카드 문장 읽기(배포된 사이트 파일에서) ----------
const assetPathOf = file => '/' + String(file).replace(/^site\//, '');
function loadAsset(env, url, path, cache) {
  if (!cache.has(path)) {
    cache.set(path, (async () => {
      const r = await env.ASSETS.fetch(new Request(new URL(path, url.origin)));
      return r.ok ? r.text() : null;
    })());
  }
  return cache.get(path);
}
async function cardContext(env, url, d, cache, text) {
  const out = { title: d.title, img: '', lines: [], now: '', gone: true, link: `/#c-${d.card}` };
  const raw = await loadAsset(env, url, assetPathOf(d.target.file), cache);
  if (raw == null) return out;
  const found = sentencesWith(d.target.file, raw, text || d.target.text, 1);
  if (found.length) { out.now = found[0]; out.gone = false; }
  if (d.target.file.endsWith('.json')) {
    try {
      const data = JSON.parse(raw);
      const c = data.cards && data.cards[d.card];
      if (c) {
        out.title = c.t || d.title;
        out.img = `/img/c/${d.card}.webp`; // 사이트가 카드 그림으로 쓰는 파일(index.html의 img 함수와 같아요)
        out.lines = [c.tag, ...(c.scenes || []).map(s => s.t), c.wow].filter(Boolean);
      }
    } catch {}
  }
  return out;
}

// ---------- 받는 곳 ----------
export async function handleReview(request, env, ctx, url) {
  try {
    const path = url.pathname.slice('/api/review/'.length).replace(/\/+$/, '');
    const db = env.REVIEW_DB;
    if (!db) throw new Stop('검수 데이터베이스(D1)가 아직 연결되지 않았어요. REVIEW.md의 설정 1단계를 확인해 주세요.', 503, 'no-db');
    if (!['GET', 'POST'].includes(request.method)) throw new Stop('받지 않는 방식이에요.', 405);
    const origin = request.headers.get('origin');
    if (request.method === 'POST' && origin && origin !== url.origin) throw new Stop('다른 곳에서 온 요청은 받지 않아요.', 403);
    await ensureSchema(db);
    let body = {};
    if (request.method === 'POST') {
      const t = await request.text();
      if (t.length > 65536) throw new Stop('보내신 글이 너무 길어요.', 413);
      try { body = t ? JSON.parse(t) : {}; } catch { throw new Stop('요청 형식이 맞지 않아요.', 400); }
      if (!body || typeof body !== 'object') body = {};
    }

    if (path === 'invite' && request.method === 'POST') return json(await inviteView(env, db, body, url));
    if (path === 'answer' && request.method === 'POST') return json(await submitAnswers(db, body));
    if (path === 'second/view' && request.method === 'POST') return json(await secondView(env, db, body, url));
    if (path === 'second/decide' && request.method === 'POST') return json(await secondDecide(env, db, body, url));
    if (path === 'admin/login' && request.method === 'POST') return await adminLogin(env, db, body, request);
    if (path.startsWith('hj/')) {
      await ensureHj(db);
      return await handleHj(path.slice(3), request, env, ctx, url, db, body);
    }
    if (path.startsWith('sc/')) {
      await ensureSc(db);
      return await handleSc(path.slice(3), request, env, ctx, url, db, body);
    }
    if (path === 'admin/logout' && request.method === 'POST') return json({ ok: true }, 200, { 'set-cookie': clearCookie() });

    if (path.startsWith('admin/')) {
      if (request.headers.get('x-review') !== '1') throw new Stop('잘못된 요청이에요.', 400);
      if (!(await isAdmin(request, env))) throw new Stop('운영자 로그인이 필요해요.', 401, 'login');
      if (path.startsWith('admin/hj/')) {
        await ensureHj(db);
        return await handleHjAdmin(path.slice(9), request, env, ctx, url, db, body);
      }
      if (path.startsWith('admin/sc/')) {
        await ensureSc(db);
        return await handleScAdmin(path.slice(9), request, env, ctx, url, db, body);
      }
      if (path === 'admin/state' && request.method === 'GET') return json(await adminState(env, db, url));
      if (request.method === 'POST') {
        if (path === 'admin/preview') return json(await adminPreview(env, db, body));
        if (path === 'admin/act') return json(await adminAct(env, db, body, url));
        if (path === 'admin/invite') return json(await createInvite(db, body, url));
        if (path === 'admin/invite/revoke') return json(await revokeInvite(db, body));
        if (path === 'admin/question') return json(await setQuestion(db, body));
        if (path === 'admin/check') return json(await connectionCheck(env, db));
        if (path === 'admin/questions/import') return json(await importQuestions(env, db, body, url));
      }
      if (path === 'admin/questions/export' && request.method === 'GET') return json(await exportQuestions(db));
    }
    throw new Stop('없는 주소예요.', 404);
  } catch (e) {
    if (e instanceof Stop) return json({ ok: false, error: e.message, code: e.code }, e.status);
    console.error('review error', e && e.stack ? e.stack : e);
    return json({ ok: false, error: '서버에서 문제가 생겼어요. 잠시 뒤 다시 해 주세요.' }, 500);
  }
}

// ---------- 전공자 ----------
async function inviteView(env, db, body, url) {
  const inv = await getInvite(db, body.k);
  const defs = await loadQuestions(db);
  const cache = new Map();
  const questions = [];
  for (const id of JSON.parse(inv.qids || '[]')) {
    const q = defs.get(id);
    if (!q) continue;
    const d = q.def;
    const c = await cardContext(env, url, d, cache);
    questions.push({
      id, short: d.short, head: d.head, lane: d.lane, why: d.why || '', recheck: !!d.recheck,
      srcs: (d.srcs || []).map(s => ({ who: s.who, says: s.says, u: s.u || '' })),
      opts: (d.opts || []).map(o => ({ label: o.label, keep: !!o.keep })),
      card: { id: d.card, title: c.title, img: c.img, link: c.link },
      now: c.now, mark: d.target.text, lines: c.lines,
      gone: c.gone || q.status === 'closed'
    });
  }
  if (!inv.opened_at) await db.prepare('UPDATE rv_invites SET opened_at = ? WHERE code = ?').bind(nowIso(), inv.code).run();
  return { ok: true, greet: inv.greet || '', field: inv.field || '', fieldLabel: FIELDS[inv.field] || '', sent: !!inv.sent_at, questions };
}

async function submitAnswers(db, body) {
  const inv = await getInvite(db, body.k);
  if (inv.sent_at) throw new Stop('이 링크로는 이미 답을 보내 주셨어요. 더 하실 말씀은 메일로 주시면 고맙겠어요.', 409, 'sent');
  const qids = JSON.parse(inv.qids || '[]');
  const defs = await loadQuestions(db);
  const credit = ['field', 'name', 'anon'].includes(body.credit) ? body.credit : 'field';
  const name = oneLine(body.name, 60), org = oneLine(body.org, 80);
  if (credit === 'name' && !name) throw new Stop('이름을 밝히시려면 이름을 적어 주세요.');
  const notify = !!body.notify;
  const email = oneLine(body.email, 200);
  if (notify && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Stop('고친 뒤 알려 드릴 메일 주소를 확인해 주세요.');
  const now = nowIso();
  const stmts = [];
  const seen = new Set();
  for (const x of Array.isArray(body.answers) ? body.answers.slice(0, 40) : []) {
    const qid = String(x && x.qid || '');
    if (!qids.includes(qid) || seen.has(qid)) continue;
    const q = defs.get(qid);
    if (!q) continue;
    const d = q.def;
    const note = clip(x.note, 3000), ref = oneLine(x.ref, 300);
    let pick = null, status = 'wait', to = null;
    if (x.kind === 'pick') {
      if (!Number.isInteger(x.pick) || x.pick < 0 || x.pick >= d.opts.length) continue;
      pick = x.pick;
      const o = d.opts[pick];
      if (!o.keep) { to = o.to; status = d.lane === 'read' ? 'need2' : 'wait'; }
    } else if (x.kind === 'own') {
      if (!note) continue;
    } else if (x.kind === 'nm') {
      status = ref ? 'wait' : 'closed';
    } else continue;
    seen.add(qid);
    stmts.push(db.prepare(
      `INSERT INTO rv_answers (invite, qid, kind, pick, note, ref, credit, name, org, email, notify, field, status, to_text, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(inv.code, qid, x.kind, pick, note || null, ref || null, credit,
      credit === 'name' ? name : null, credit === 'name' ? (org || null) : null,
      notify ? email : null, notify ? 1 : 0, inv.field || null, status, to, now));
  }
  if (!stmts.length) throw new Stop('보낼 답이 없어요. 질문 하나에라도 답해 주세요.');
  const r = await db.prepare('UPDATE rv_invites SET sent_at = ? WHERE code = ? AND sent_at IS NULL').bind(now, inv.code).run();
  if (!r.meta || !r.meta.changes) throw new Stop('이 링크로는 이미 답을 보내 주셨어요.', 409, 'sent');
  try {
    await db.batch(stmts);
  } catch (e) {
    await db.prepare('UPDATE rv_invites SET sent_at = NULL WHERE code = ?').bind(inv.code).run();
    throw e;
  }
  return { ok: true, n: stmts.length };
}

// ---------- 두 번째 승인 ----------
async function secondLookup(db, k) {
  const code = clip(k, 64);
  const a = code ? await db.prepare('SELECT * FROM rv_answers WHERE second_code = ?').bind(code).first() : null;
  if (!a || a.status !== 'sent2') throw new Stop('링크가 맞지 않거나 이미 처리되었어요. 고맙습니다.', 404, 'second');
  const defs = await loadQuestions(db);
  const q = defs.get(a.qid);
  if (!q) throw new Stop('질문을 찾지 못했어요.', 404);
  const all = (await db.prepare('SELECT * FROM rv_answers WHERE qid = ?').bind(a.qid).all()).results || [];
  return { a, d: q.def, all };
}

async function secondView(env, db, body, url) {
  const { a, d, all } = await secondLookup(db, body.k);
  const from = currentFrom(a, d, all);
  const c = await cardContext(env, url, d, new Map(), from);
  return {
    ok: true, title: c.title, img: c.img, link: c.link, short: d.short, head: d.head, why: d.why || '',
    srcs: (d.srcs || []).map(s => ({ who: s.who, says: s.says, u: s.u || '' })),
    now: c.now, from, to: a.to_text, gone: c.gone,
    after: c.now ? c.now.split(from).join(a.to_text) : '',
    who: whoText(a), answer: answerText(a, d), note: a.note || ''
  };
}

async function secondDecide(env, db, body) {
  const { a, d, all } = await secondLookup(db, body.k);
  const name = oneLine(body.name, 60), trad = oneLine(body.trad, 40), note = clip(body.note, 2000);
  if (body.ok === true) {
    const res = await withLock(db, a, () => applyEdit(env, a, d, all, a.to_text, { name, trad }));
    await afterApply(db, a, d, res, a.to_text, { name, trad }, 'second');
    return { ok: true, done: true };
  }
  await db.batch([
    db.prepare('UPDATE rv_answers SET status = ?, second_code = NULL, message = ? WHERE id = ?')
      .bind(baseStatus(a, d), `두 번째 검수자${name ? `(${name}${trad ? ` · ${trad}` : ''})` : ''} 의견: ${note || '반영하지 않는 게 좋겠다고 했어요.'}`, a.id),
    logStmt(db, a.id, 'second', '두 번째 검수자가 반영하지 않기를 권함')
  ]);
  return { ok: true, done: false };
}

// ---------- 반영하기 ----------
async function withLock(db, a, fn) {
  const r = await db.prepare("UPDATE rv_answers SET status = 'busy' WHERE id = ? AND status = ?").bind(a.id, a.status).run();
  if (!r.meta || !r.meta.changes) throw new Stop('다른 창에서 이미 처리했거나 처리하는 중이에요. 새로 고침해 주세요.', 409, 'busy');
  try {
    return await fn();
  } catch (e) {
    await db.prepare('UPDATE rv_answers SET status = ? WHERE id = ?').bind(a.status, a.id).run();
    throw e;
  }
}

async function applyEdit(env, a, d, all, to, second) {
  const from = currentFrom(a, d, all);
  if (!to) throw new Stop('고칠 문장을 적어 주세요.');
  if (from === to) throw new Stop('고칠 문장이 지금 문장과 같아요.');
  const who = whoText(a);
  const sec = second ? secondText(second.name, second.trad) : '';
  // 공개 기록에는 답한 분이 실제로 말한 만큼만 적어요. 운영자가 고쳐 쓴 문장이면 ‘답을 바탕으로’라고 적어요.
  const o = a.kind === 'pick' ? d.opts[a.pick] : null;
  const pos = x => (x.kind === 'pick' ? `p${x.pick}` : `own${x.id}`);
  const split = all.some(x => x.id !== a.id && x.kind !== 'nm' && !['declined', 'closed'].includes(x.status) && pos(x) !== pos(a));
  let say;
  if (o && o.to === to) say = `${who}${sec ? `과 ${sec}이` : '이'} 확인해 주셨어요.`;
  else if (o) say = `${who}의 답(‘${o.label}’)을 바탕으로 고쳤어요.${sec ? ` ${sec}도 확인해 주셨어요.` : ''}`;
  else say = `${who}의 말씀을 바탕으로 고쳤어요.${sec ? ` ${sec}도 확인해 주셨어요.` : ''}`;
  if (split) say += ' 같은 질문에 다른 답도 있었어요.';
  const line = {
    id: a.id, date: kstDate(), q: d.recheck ? d.parent : d.id, what: d.short, kind: 'edit', who, second: sec, from, to,
    text: `${d.short}: ‘${from}’ → ‘${to}’. ${say}`
  };
  let pairs = [];
  const res = await commitChanges(env, [
    {
      path: d.target.file,
      edit: raw => {
        if (raw == null) throw new Stop(`카드 파일을 찾지 못했어요: ${d.target.file}`, 404);
        const r = replaceText(d.target.file, raw, from, to, d.target.all);
        pairs = r.pairs;
        return r.out;
      }
    },
    { path: REVIEWS, edit: raw => addLine(raw, d.card, line) }
  ], `검수 반영: ${d.title} · ${d.short} (답 ${a.id}번)`);
  return { sha: res.sha, from, who, pairs };
}

// 반영한 뒤: 상태 바꾸기, 질문 닫기, ‘고친 문장 확인’ 질문 만들기
async function afterApply(db, a, d, res, to, second, by) {
  const re = {
    id: `re-${a.id}`, recheck: true, parent: d.recheck ? d.parent : d.id, card: d.card, title: d.title,
    fields: d.fields, lane: d.lane, short: `${d.short.replace(/ · 고친 문장$/, '')} · 고친 문장`,
    head: '이렇게 고쳤어요. 고친 문장도 괜찮을까요?',
    target: { ...d.target, text: to }, srcs: d.srcs,
    why: `${kstDate()}에 ${res.who}의 답을 바탕으로 고쳤어요. 고친 말이 정확하고 자연스러운지 한 번 더 여쭤요.`,
    opts: [{ label: '괜찮아요', keep: true }]
  };
  await db.batch([
    db.prepare(`UPDATE rv_answers SET status = 'done', to_text = ?, commit_sha = ?, pairs = ?, decided_at = ?, second_code = NULL,
                second_by = ?, second_trad = ? WHERE id = ?`)
      .bind(to, res.sha, JSON.stringify(res.pairs || []), nowIso(), second ? second.name || null : null, second ? second.trad || null : null, a.id),
    db.prepare("UPDATE rv_questions SET status = 'closed' WHERE id = ?").bind(d.id),
    db.prepare(`INSERT INTO rv_questions (id, def, origin, status, created_at) VALUES (?, ?, 'recheck', 'open', ?)
                ON CONFLICT(id) DO UPDATE SET def = excluded.def, status = 'open'`).bind(re.id, JSON.stringify(re), nowIso()),
    logStmt(db, a.id, by, `반영함: ‘${res.from}’ → ‘${to}’`)
  ]);
}

async function applyConfirm(env, a, d) {
  const who = whoText(a);
  const line = {
    id: a.id, date: kstDate(), q: d.recheck ? d.parent : d.id, what: d.short, kind: 'confirm', who, second: '',
    text: `${d.short}: ${who}이 지금 문장이 맞다고 확인해 주셨어요.`
  };
  const res = await commitChanges(env, [{ path: REVIEWS, edit: raw => addLine(raw, d.card, line) }],
    `검수 기록: ${d.title} · ${d.short} 확인 (답 ${a.id}번)`);
  return res.sha;
}

async function undoAnswer(env, db, a, d, all) {
  if (a.status === 'done') {
    const later = doneChain(all, a.qid).find(x => x.id !== a.id && String(x.decided_at || '') > String(a.decided_at || ''));
    if (later) throw new Stop(`같은 문장에 뒤에 반영한 답(${later.id}번)이 있어요. 그 답부터 되돌려 주세요.`, 409);
    const re = await db.prepare("SELECT id FROM rv_answers WHERE qid = ? AND status = 'done'").bind(`re-${a.id}`).first();
    if (re) throw new Stop(`이 문장을 다시 고친 답(${re.id}번, 고친 문장 확인)이 있어요. 그 답부터 되돌려 주세요.`, 409);
    const back = prevText(a, d, all);
    const res = await commitChanges(env, [
      {
        path: d.target.file,
        edit: raw => {
          if (raw == null) throw new Stop(`카드 파일을 찾지 못했어요: ${d.target.file}`, 404);
          let pairs = null;
          try { pairs = a.pairs ? JSON.parse(a.pairs) : null; } catch {}
          if (pairs && pairs.length) return revertText(d.target.file, raw, pairs, d.target.all);
          return replaceText(d.target.file, raw, a.to_text, back, d.target.all).out;
        }
      },
      { path: REVIEWS, edit: raw => removeLine(raw, d.card, a.id) }
    ], `검수 되돌림: ${d.title} · ${d.short} (답 ${a.id}번)`);
    return res.sha;
  }
  const res = await commitChanges(env, [{ path: REVIEWS, edit: raw => removeLine(raw, d.card, a.id) }],
    `검수 기록 되돌림: ${d.title} · ${d.short} (답 ${a.id}번)`);
  return res.sha;
}

// ---------- 운영자 ----------
async function adminLogin(env, db, body, request) {
  if (!env.ADMIN_PASSWORD) throw new Stop('운영자 비밀번호(ADMIN_PASSWORD)가 아직 설정되지 않았어요. REVIEW.md의 설정 2단계를 해 주세요.', 503, 'no-password');
  const ip = request.headers.get('cf-connecting-ip') || 'local';
  const since = Date.now() - 15 * 60e3;
  const n = await db.prepare('SELECT COUNT(*) AS n FROM rv_fails WHERE ip = ? AND at > ?').bind(ip, since).first();
  if (n && n.n >= 8) throw new Stop('비밀번호를 여러 번 틀려서 15분 동안 잠갔어요.', 429);
  const ok = sameText(await sha256hex(body.password || ''), await sha256hex(env.ADMIN_PASSWORD));
  if (!ok) {
    await db.prepare('INSERT INTO rv_fails (ip, at) VALUES (?, ?)').bind(ip, Date.now()).run();
    throw new Stop('비밀번호가 맞지 않아요.', 401, 'password');
  }
  await db.prepare('DELETE FROM rv_fails WHERE at < ?').bind(since).run();
  return json({ ok: true }, 200, { 'set-cookie': await makeCookie(env) });
}

const OPEN = ['wait', 'need2', 'sent2', 'busy'];

async function adminState(env, db, url) {
  const defs = await loadQuestions(db);
  const answers = (await db.prepare(
    'SELECT a.*, i.label AS inv_label FROM rv_answers a LEFT JOIN rv_invites i ON i.code = a.invite ORDER BY a.id DESC LIMIT 1000'
  ).all()).results || [];
  const logs = (await db.prepare('SELECT answer_id, at, who, what FROM rv_log ORDER BY id DESC LIMIT 3000').all()).results || [];
  const logOf = new Map();
  for (const l of logs) {
    if (!logOf.has(l.answer_id)) logOf.set(l.answer_id, []);
    logOf.get(l.answer_id).push({ at: l.at, who: l.who, what: l.what });
  }
  const byQ = new Map();
  for (const a of answers) {
    if (!byQ.has(a.qid)) byQ.set(a.qid, []);
    byQ.get(a.qid).push(a);
  }
  const items = [];
  for (const a of answers) {
    const q = defs.get(a.qid);
    if (!q) continue;
    const d = q.def, all = byQ.get(a.qid) || [], t = typeOf(a, d);
    const o = a.kind === 'pick' ? d.opts[a.pick] : null;
    const pos = x => (x.kind === 'pick' ? `p${x.pick}` : `own${x.id}`);
    const others = all.filter(x => x.id !== a.id && x.kind !== 'nm' && !['declined', 'closed'].includes(x.status))
      .map(x => ({ id: x.id, answer: answerText(x, d), who: whoText(x), status: x.status, differs: pos(x) !== pos(a) }));
    const from = a.status === 'done' ? prevText(a, d, all) : currentFrom(a, d, all);
    items.push({
      id: a.id, qid: a.qid, type: t, status: a.status, lane: d.lane || 'fact', recheck: !!d.recheck,
      title: d.title, card: d.card, link: `/#c-${d.card}`, short: d.short, head: d.head, why: d.why || '',
      srcs: d.srcs || [], answer: answerText(a, d), note: a.note || '', ref: a.ref || '', who: whoText(a),
      private: { label: a.inv_label || '', name: a.name || '', org: a.org || '', email: a.email || '', credit: a.credit },
      notify: !!a.notify, notified: !!a.notified,
      from, to: a.to_text || (t === 'own' ? from : ''), target: d.target.text, file: d.target.file, all: !!d.target.all,
      warn: o && o.warn ? o.warn : '', others, conflict: others.some(x => x.differs),
      second: a.second_code && a.status === 'sent2' ? `${url.origin}/review/second.html#k=${a.second_code}` : '',
      secondBy: a.status === 'done' && (a.second_by || a.second_trad) ? secondText(a.second_by, a.second_trad) : '',
      commit: a.commit_sha ? commitUrl(env, a.commit_sha) : '', message: a.message || '',
      created: a.created_at, decided: a.decided_at || '', log: (logOf.get(a.id) || []).slice(0, 12)
    });
  }
  const invites = ((await db.prepare('SELECT * FROM rv_invites ORDER BY created_at DESC LIMIT 300').all()).results || [])
    .map(v => ({
      code: v.code, label: v.label, greet: v.greet || '', field: v.field || '', fieldLabel: FIELDS[v.field] || '',
      qids: JSON.parse(v.qids || '[]'), created: v.created_at, opened: v.opened_at || '', sent: v.sent_at || '',
      revoked: !!v.revoked, link: `${url.origin}/review/#k=${v.code}`
    }));
  const count = new Map();
  for (const a of answers) count.set(a.qid, (count.get(a.qid) || 0) + 1);
  const questions = [...defs.entries()].map(([id, q]) => ({
    id, title: q.def.title, card: q.def.card, short: q.def.short, head: q.def.head, fields: q.def.fields || [],
    lane: q.def.lane || 'fact', status: q.status, recheck: !!q.def.recheck, created: q.created, answers: count.get(id) || 0
  })).sort((x, y) => (x.recheck === y.recheck ? String(x.created).localeCompare(String(y.created)) : x.recheck ? 1 : -1));
  return {
    ok: true, items, invites, questions, fields: FIELDS,
    setup: { token: !!env.GITHUB_TOKEN, repo: env.GITHUB_REPO || 'hunj08423-debug/cardbook', branch: branchOf(env) }
  };
}

async function adminPreview(env, db, body) {
  const defs = await loadQuestions(db);
  const { a, d, all } = await loadAnswer(db, body.id, defs);
  const from = currentFrom(a, d, all);
  const to = oneLine(body.to, 600) || a.to_text || '';
  const raw = await readFile(env, d.target.file, branchOf(env));
  if (raw == null) throw new Stop(`카드 파일을 찾지 못했어요: ${d.target.file}`, 404);
  const n = countIn(d.target.file, raw, from);
  const before = sentencesWith(d.target.file, raw, from);
  return { ok: true, from, to, n, all: !!d.target.all, before, after: to ? before.map(s => s.split(from).join(to)) : [] };
}

async function adminAct(env, db, body, url) {
  const defs = await loadQuestions(db);
  const { a, d, all } = await loadAnswer(db, body.id, defs);
  const t = typeOf(a, d), act = String(body.act || ''), base = baseStatus(a, d);
  const to = oneLine(body.to, 600);
  const read = d.lane === 'read';
  const need = (ok, msg) => { if (!ok) throw new Stop(msg || '지금 상태에서는 할 수 없는 일이에요. 새로 고침해 주세요.', 409); };

  if (act === 'approve') {
    need(['edit', 'own'].includes(t) && !read && a.status === 'wait', '이 답은 바로 반영할 수 없어요(해석이 걸린 문장은 두 번째 승인이 필요해요).');
    const text = to || a.to_text;
    const res = await withLock(db, a, () => applyEdit(env, a, d, all, text, null));
    await afterApply(db, a, d, res, text, null, 'admin');
    return { ok: true };
  }
  if (act === 'ask2') {
    need((t === 'edit' && a.status === 'need2') || (t === 'own' && read && a.status === 'wait'));
    const text = to || a.to_text;
    if (!text) throw new Stop('고칠 문장을 적어 주세요.');
    if (text === currentFrom(a, d, all)) throw new Stop('고칠 문장이 지금 문장과 같아요.');
    const code = randCode(22);
    await db.batch([
      db.prepare("UPDATE rv_answers SET status = 'sent2', to_text = ?, second_code = ? WHERE id = ? AND status = ?").bind(text, code, a.id, a.status),
      logStmt(db, a.id, 'admin', '두 번째 승인을 부탁함')
    ]);
    return { ok: true, link: `${url.origin}/review/second.html#k=${code}` };
  }
  if (act === 'withdraw2') {
    need(a.status === 'sent2');
    await db.batch([
      db.prepare('UPDATE rv_answers SET status = ?, second_code = NULL WHERE id = ?').bind(base, a.id),
      logStmt(db, a.id, 'admin', '두 번째 승인 부탁을 거둠')
    ]);
    return { ok: true };
  }
  if (act === 'record') {
    need(t === 'confirm' && a.status === 'wait');
    const sha = await withLock(db, a, () => applyConfirm(env, a, d));
    await db.batch([
      db.prepare("UPDATE rv_answers SET status = 'recorded', commit_sha = ?, decided_at = ? WHERE id = ?").bind(sha, nowIso(), a.id),
      logStmt(db, a.id, 'admin', '‘확인함’을 남김')
    ]);
    return { ok: true };
  }
  if (act === 'list') {
    need(t === 'refer' && a.status === 'wait');
    await db.batch([
      db.prepare("UPDATE rv_answers SET status = 'listed', decided_at = ? WHERE id = ?").bind(nowIso(), a.id),
      logStmt(db, a.id, 'admin', '추천받은 분 목록에 넣음')
    ]);
    return { ok: true };
  }
  if (act === 'hold' || act === 'decline') {
    need(['wait', 'need2', 'sent2'].includes(a.status));
    const msg = clip(body.message, 2000);
    await db.batch([
      db.prepare('UPDATE rv_answers SET status = ?, second_code = NULL, message = ?, decided_at = ? WHERE id = ?')
        .bind(act === 'hold' ? 'hold' : 'declined', act === 'decline' ? msg || null : a.message, nowIso(), a.id),
      logStmt(db, a.id, 'admin', act === 'hold' ? '보류함' : '반영하지 않기로 함')
    ]);
    return { ok: true };
  }
  if (act === 'reopen') {
    need(['hold', 'declined', 'listed', 'closed', 'busy'].includes(a.status));
    await db.batch([
      db.prepare('UPDATE rv_answers SET status = ?, decided_at = NULL WHERE id = ?').bind(base === 'closed' ? 'wait' : base, a.id),
      logStmt(db, a.id, 'admin', '다시 살펴보기로 함')
    ]);
    return { ok: true };
  }
  if (act === 'undo') {
    need(['done', 'recorded'].includes(a.status));
    const sha = await withLock(db, a, () => undoAnswer(env, db, a, d, all));
    const stmts = [
      db.prepare(`UPDATE rv_answers SET status = ?, commit_sha = NULL, pairs = NULL, decided_at = NULL, second_by = NULL, second_trad = NULL WHERE id = ?`).bind(base, a.id),
      logStmt(db, a.id, 'admin', `되돌림 (${sha.slice(0, 7)})`)
    ];
    if (a.status === 'done') {
      stmts.push(db.prepare("UPDATE rv_questions SET status = 'closed' WHERE id = ?").bind(`re-${a.id}`));
      const still = doneChain(all, a.qid).filter(x => x.id !== a.id).length;
      if (!still) stmts.push(db.prepare("UPDATE rv_questions SET status = 'open' WHERE id = ?").bind(d.id));
    }
    await db.batch(stmts);
    return { ok: true };
  }
  if (act === 'notified') {
    await db.batch([
      db.prepare('UPDATE rv_answers SET notified = 1 WHERE id = ?').bind(a.id),
      logStmt(db, a.id, 'admin', '답한 분께 알림을 보냄')
    ]);
    return { ok: true };
  }
  throw new Stop('모르는 일이에요.', 400);
}

async function createInvite(db, body, url) {
  const defs = await loadQuestions(db);
  const label = oneLine(body.label, 100);
  if (!label) throw new Stop('누구에게 보내는 링크인지 적어 주세요(운영자만 봐요).');
  const field = FIELDS[body.field] ? body.field : 'history';
  const qids = [...new Set((Array.isArray(body.qids) ? body.qids : []).map(String))].filter(id => defs.has(id)).slice(0, 12);
  if (!qids.length) throw new Stop('질문을 하나 이상 골라 주세요.');
  const code = randCode(18);
  await db.prepare('INSERT INTO rv_invites (code, label, greet, field, qids, created_at) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(code, label, oneLine(body.greet, 100) || null, field, JSON.stringify(qids), nowIso()).run();
  return { ok: true, code, link: `${url.origin}/review/#k=${code}` };
}

async function revokeInvite(db, body) {
  await db.prepare('UPDATE rv_invites SET revoked = ? WHERE code = ?').bind(body.back ? 0 : 1, clip(body.code, 64)).run();
  return { ok: true };
}

async function setQuestion(db, body) {
  const status = body.open ? 'open' : 'closed';
  await db.prepare('UPDATE rv_questions SET status = ? WHERE id = ?').bind(status, clip(body.id, 120)).run();
  return { ok: true };
}

// ---------- 질문 넣기 ----------
const ID_RE = /^[a-z0-9][a-z0-9-]{2,79}$/;

// 알려진 칸만 남기고, 칸마다 길이를 잘라요.
function cleanDef(q) {
  const s = (v, n) => oneLine(v, n);
  const tg = q && typeof q.target === 'object' && q.target ? q.target : {};
  return {
    id: s(q.id, 80), card: s(q.card, 80), title: s(q.title, 80),
    fields: (Array.isArray(q.fields) ? q.fields : []).map(String).filter(f => FIELDS[f]).slice(0, 8),
    lane: q.lane === 'read' ? 'read' : 'fact',
    short: s(q.short, 80), head: s(q.head, 300),
    target: { file: s(tg.file, 200), text: s(tg.text, 600), ...(tg.all ? { all: true } : {}) },
    srcs: (Array.isArray(q.srcs) ? q.srcs : []).slice(0, 12)
      .map(x => ({ who: s(x && x.who, 200), says: s(x && x.says, 300), u: /^https?:\/\//.test(String((x && x.u) || '')) ? s(x.u, 500) : '' }))
      .filter(x => x.who),
    why: clip(q.why, 1200),
    opts: (Array.isArray(q.opts) ? q.opts : []).slice(0, 6).map(o => (o && o.keep
      ? { label: s(o.label, 120), keep: true, ...(o.warn ? { warn: s(o.warn, 400) } : {}) }
      : { label: s(o && o.label, 120), to: s(o && o.to, 600), ...(o && o.warn ? { warn: s(o.warn, 400) } : {}) })),
    ...(q.closed ? { closed: true } : {})
  };
}

function defErrors(raw, d) {
  const e = [];
  if (!ID_RE.test(String(raw.id || ''))) e.push('id는 영어 소문자·숫자·-로 3~80자여야 해요.');
  else if (String(raw.id).startsWith('re-')) e.push('re-로 시작하는 id는 ‘고친 문장 확인’ 질문에만 써요.');
  if (!d.card) e.push('card(카드 id)가 없어요.');
  if (!d.fields.length) e.push(`fields(분야)는 ${Object.keys(FIELDS).join(', ')} 가운데 하나 이상이어야 해요.`);
  if (!['fact', 'read'].includes(raw.lane)) e.push('lane은 fact(사실 고치기) 또는 read(해석이 걸린 문장)여야 해요.');
  if (!d.short || !d.head) e.push('short(짧은 이름)와 head(질문)가 있어야 해요.');
  if (!/^site\/[A-Za-z0-9._\/-]+\.(json|html)$/.test(d.target.file) || d.target.file.includes('..')) e.push('target.file은 site/ 아래 .json이나 .html 파일이어야 해요.');
  if (!d.target.text) e.push('target.text(고칠 자리)가 없어요.');
  if (!d.opts.length) e.push('opts(선택지)가 하나 이상 있어야 해요.');
  d.opts.forEach((o, i) => {
    if (!o.label) e.push(`선택지 ${i + 1}번에 label이 없어요.`);
    else if (!o.keep && !o.to) e.push(`선택지 ${i + 1}번에 to(바꿀 글)나 keep이 있어야 해요.`);
  });
  return e;
}

// 넣기 전에 카드 파일(GitHub, 안 되면 배포된 사이트)에서 고칠 자리가 정말 있는지 확인해요. save가 참이고 모두 괜찮을 때만 넣어요.
async function importQuestions(env, db, body, url) {
  const list = body.questions;
  if (!Array.isArray(list) || !list.length) throw new Stop('넣을 질문을 읽지 못했어요.');
  if (list.length > 100) throw new Stop('한 번에 100개까지 넣을 수 있어요.');
  const defs = await loadQuestions(db);
  const counts = new Map(((await db.prepare('SELECT qid, COUNT(*) AS n FROM rv_answers GROUP BY qid').all()).results || []).map(r => [r.qid, r.n]));
  const cache = new Map(), files = new Map();
  const read = file => {
    if (!files.has(file)) {
      files.set(file, (async () => {
        if (env.GITHUB_TOKEN) {
          try { return await readFile(env, file, branchOf(env)); } catch (e) { /* 아래에서 배포된 사이트로 */ }
        }
        return loadAsset(env, url, assetPathOf(file), cache);
      })());
    }
    return files.get(file);
  };
  const report = [], clean = [], seen = new Set();
  for (const raw of list) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      report.push({ id: '(모양이 틀림)', ok: false, errors: ['질문 하나의 모양({ … })이 아니에요.'] });
      continue;
    }
    const d = cleanDef(raw);
    const errors = defErrors(raw, d);
    if (d.id && seen.has(d.id)) errors.push('같은 id가 목록에 두 번 있어요.');
    seen.add(d.id);
    let n = 0, now = '';
    const notes = [];
    const old = defs.get(d.id);
    if (!errors.length) {
      const text = await read(d.target.file);
      if (text == null) errors.push(`카드 파일을 찾지 못했어요: ${d.target.file}`);
      else {
        if (d.target.file.endsWith('.json')) {
          try {
            const data = JSON.parse(text);
            const c = data.cards && data.cards[d.card];
            if (data.cards && !c) errors.push(`이 파일에 ${d.card} 카드가 없어요.`);
            if (c && !d.title) d.title = oneLine(c.t, 80);
          } catch { errors.push('카드 파일을 읽지 못했어요.'); }
        }
        n = countIn(d.target.file, text, d.target.text);
        now = sentencesWith(d.target.file, text, d.target.text, 1)[0] || '';
        if (n === 0 && old && old.status === 'closed') notes.push('이미 반영해서 카드에 이 문장이 없어요. 질문 글만 바꿔요.');
        else if (n === 0) errors.push('카드 파일에서 target.text를 찾지 못했어요. 글자가 하나만 달라도 못 찾아요.');
        else if (n > 1 && !d.target.all) errors.push(`target.text가 카드 파일에 ${n}군데 있어요. 더 길게 적거나, 모두 함께 고칠 거면 "all": true를 더해 주세요.`);
      }
    }
    if (!d.title) d.title = d.card;
    clean.push(d);
    report.push({ id: d.id || '(id 없음)', title: d.title, short: d.short, ok: !errors.length, errors, notes, n, now, all: !!d.target.all, exists: !!old, answers: counts.get(d.id) || 0 });
  }
  const valid = report.every(r => r.ok);
  if (body.save) {
    if (!valid) throw new Stop('고칠 곳이 있는 질문이 있어서 하나도 넣지 않았어요. 먼저 ‘확인해 보기’의 안내대로 고쳐 주세요.');
    const at = nowIso();
    await db.batch(clean.map(d => db.prepare(
      `INSERT INTO rv_questions (id, def, origin, status, created_at) VALUES (?, ?, 'admin', ?, ?)
       ON CONFLICT(id) DO UPDATE SET def = excluded.def,
         status = CASE WHEN excluded.status = 'closed' THEN 'closed' ELSE rv_questions.status END`
    ).bind(d.id, JSON.stringify(d), d.closed ? 'closed' : 'open', at)));
  }
  return { ok: true, valid, saved: !!body.save && valid, report };
}

// 질문 모두 내려받기(백업). ‘고친 문장 확인’ 질문은 저절로 생기는 것이라 빼요.
async function exportQuestions(db) {
  const defs = await loadQuestions(db);
  const questions = [...defs.values()].filter(q => !q.def.recheck)
    .map(q => (q.status === 'closed' ? { ...q.def, closed: true } : q.def));
  return { ok: true, about: '전공자 검수 질문 백업이에요. 운영자 화면 ‘질문 넣기’로 다시 넣을 수 있어요.', questions };
}

// 연결 확인: 데이터베이스, 비밀값, GitHub 읽기·쓰기 권한(쓰기는 아무 데도 붙지 않는 조각 하나를 만들어 봐요)
async function connectionCheck(env, db) {
  const out = [{ ok: true, what: '데이터베이스(D1)', say: '연결됐어요.' }];
  if (!env.GITHUB_TOKEN) {
    out.push({ ok: false, what: 'GitHub 열쇠', say: 'GITHUB_TOKEN이 아직 없어요. REVIEW.md의 설정 3단계를 해 주세요.' });
    return { ok: true, checks: out };
  }
  const r = await ghRaw(env, 'GET', '');
  if (!r.ok) {
    out.push({ ok: false, what: 'GitHub 저장소', say: `저장소를 열지 못했어요(${r.status}). 열쇠가 cardbook 저장소를 볼 수 있게 만들어졌는지 확인해 주세요.` });
    return { ok: true, checks: out };
  }
  const repo = await r.json();
  out.push({ ok: true, what: 'GitHub 저장소', say: `${repo.full_name}을 열 수 있어요.` });
  const br = await ghRaw(env, 'GET', `/branches/${encodeURIComponent(branchOf(env))}`);
  out.push(br.ok ? { ok: true, what: '가지(branch)', say: `${branchOf(env)} 가지가 있어요.` } : { ok: false, what: '가지(branch)', say: `${branchOf(env)} 가지를 찾지 못했어요.` });
  const w = await ghRaw(env, 'POST', '/git/blobs', { content: `검수 서버 연결 확인 ${nowIso()}`, encoding: 'utf-8' });
  out.push(w.ok
    ? { ok: true, what: '쓰기 권한', say: '카드 파일을 고쳐 올릴 수 있어요.' }
    : { ok: false, what: '쓰기 권한', say: `쓰기가 막혀 있어요(${w.status}). 열쇠의 Contents 권한을 Read and write로 해 주세요.` });
  try {
    const f = await readFile(env, REVIEWS, branchOf(env));
    out.push({ ok: true, what: '검수 기록 파일', say: f == null ? '아직 없어요. 처음 승인할 때 만들어져요.' : 'site/data/reviews.json이 있어요.' });
  } catch (e) {
    out.push({ ok: false, what: '검수 기록 파일', say: e.message || '읽지 못했어요.' });
  }
  return { ok: true, checks: out };
}
