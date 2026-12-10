// 장면 카드(성경 장면 카드, christculture.net/bible/scenes/) 검수
// 2026-12-10 · 지훈님 07:40 '검수 문제는 역시나 검수 기능을 지난번처럼 틀로 만들어 놓읍시다' · Claude
// 한 장면 검수(hj.js)를 그대로 본떠 만들었어요. 다른 점만 적으면:
//  - 편(short) 대신 장면 카드 한 장(예: gen-001-3), 문장(beat) 대신 카드의 문장 하나(0부터, scenes.js의 sceneBeats 차례)
//  - 고치는 파일은 site/bible/data/scenes/<장>.json, 공개 기록은 site/data/reviews.json 의 scenes 칸
//  - 장이 1,189개까지 늘어도 가볍게: 목록은 index.json만 읽고, 문장은 필요한 장 파일만 읽어요
//  - 표는 sc_ 로 시작해요(한 장면의 sc_ 표와 따로). 검수자 쿠키도 따로(sc_rv)
//
//  누구나    GET  sc/state?id=      장면 카드 한 장의 공개 검토 상태(근거 확인, 검수로 고친 기록). 1분 동안 저장해 두고 내줘요.
//  링크      POST sc/link · sc/join   검수자 링크 열기 · 검수자 모드 시작(이 기기에 쿠키)
//  검수자    GET  sc/me · sc/short?id=   POST sc/answer · sc/reply · sc/comment · sc/plus · sc/check · sc/settings · sc/leave
//  운영자    GET  admin/sc/state · admin/sc/questions/export
//            POST admin/sc/decide · undo · person · person/revoke · person/clear · check · question · questions/import
import { Stop, json, nowIso, kstDate, clip, oneLine, randCode } from './util.js';
import { FIELDS } from './fields.js';
import { REVIEWS, addSceneLine, removeSceneLine } from './text.js';
import { readFile, commitChanges, branchOf, commitUrl } from './github.js';
import { sha256hex } from './auth.js';
import { looseFind, norm } from './shorts.js';
import { SCENES_DIR, SCENES_WEB, chapterOfScene, sceneFile, indexSummary, chapterSummary, applySentence, revertSentence } from './scenes.js';

// ---------- 데이터베이스 ----------
const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS sc_people (id INTEGER PRIMARY KEY AUTOINCREMENT, code TEXT NOT NULL UNIQUE, label TEXT NOT NULL, greet TEXT, field TEXT,
    shorts TEXT NOT NULL DEFAULT '["*"]', test INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL, joined_at TEXT, seen_at TEXT,
    credit TEXT, name TEXT, org TEXT, email TEXT, notify INTEGER NOT NULL DEFAULT 0, revoked INTEGER NOT NULL DEFAULT 0)`,
  `CREATE TABLE IF NOT EXISTS sc_sessions (token TEXT PRIMARY KEY, person INTEGER NOT NULL, created_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS sc_questions (id TEXT PRIMARY KEY, short TEXT NOT NULL, def TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'open', created_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS sc_answers (id INTEGER PRIMARY KEY AUTOINCREMENT, qid TEXT NOT NULL, person INTEGER NOT NULL, pick INTEGER NOT NULL,
    note TEXT, src TEXT, nosrc INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL, UNIQUE (qid, person))`,
  `CREATE TABLE IF NOT EXISTS sc_replies (id INTEGER PRIMARY KEY AUTOINCREMENT, bkey TEXT NOT NULL, person INTEGER NOT NULL, text TEXT NOT NULL, created_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS sc_comments (id INTEGER PRIMARY KEY AUTOINCREMENT, short TEXT NOT NULL, beat INTEGER NOT NULL, t TEXT, person INTEGER NOT NULL,
    text TEXT NOT NULL, src TEXT, decision INTEGER, created_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS sc_plus (comment INTEGER NOT NULL, person INTEGER NOT NULL, created_at TEXT NOT NULL, PRIMARY KEY (comment, person))`,
  `CREATE TABLE IF NOT EXISTS sc_checks (id INTEGER PRIMARY KEY AUTOINCREMENT, short TEXT NOT NULL, beat INTEGER NOT NULL, t TEXT, person INTEGER NOT NULL,
    removed INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL, UNIQUE (short, beat, person))`,
  `CREATE TABLE IF NOT EXISTS sc_decisions (id INTEGER PRIMARY KEY AUTOINCREMENT, bkey TEXT NOT NULL, short TEXT NOT NULL, beat INTEGER NOT NULL,
    mode TEXT NOT NULL, grp TEXT, from_text TEXT, to_text TEXT, msg TEXT, srcs TEXT, wording INTEGER NOT NULL DEFAULT 0, status TEXT NOT NULL,
    commit_sha TEXT, pairs TEXT, line TEXT, created_at TEXT NOT NULL, decided_at TEXT)`,
  `CREATE INDEX IF NOT EXISTS sc_answers_qid ON sc_answers(qid)`,
  `CREATE INDEX IF NOT EXISTS sc_comments_short ON sc_comments(short, beat)`,
  `CREATE INDEX IF NOT EXISTS sc_checks_short ON sc_checks(short)`,
  `CREATE INDEX IF NOT EXISTS sc_decisions_bkey ON sc_decisions(bkey)`
];
const MIGRATIONS = [];
let ready = false;
export async function ensureSc(db) {
  if (ready) return;
  await db.batch(SCHEMA.map(s => db.prepare(s)));
  for (const m of MIGRATIONS) {
    try { await db.prepare(m).run(); } catch (e) { /* 이미 있는 칸 */ }
  }
  ready = true;
}

const DAY = 86400e3;
const CAP = 3; // 질문마다 받는 답(질문에 cap을 적으면 그 수)
const all = async (stmt) => (await stmt.all()).results || [];
const parse = (t, d) => { try { return t ? JSON.parse(t) : d; } catch { return d; } };
const uniq = arr => [...new Set(arr.filter(Boolean))];

// ---------- 장면 카드 파일(배포된 사이트) ----------
// 목록은 index.json 하나만 읽고, 문장은 필요한 장 파일만 읽어요(무료 Workers의 짧은 계산 시간 안에 들게).
let SUM = { at: 0, data: null };
const CH = new Map(); // 장 key → { at, list }
async function assetText(env, url, path) {
  let u = new URL(path, url.origin);
  for (let i = 0; i < 3; i++) {
    const r = await env.ASSETS.fetch(new Request(u));
    if (r.status >= 300 && r.status < 400 && r.headers.get('location')) { u = new URL(r.headers.get('location'), u); continue; }
    return r.ok ? r.text() : null;
  }
  return null;
}
async function deployed(env, url) {
  if (SUM.data && Date.now() - SUM.at < 60e3) return SUM.data;
  const t = await assetText(env, url, SCENES_WEB + 'index.json');
  if (t == null) throw new Stop('장면 카드 목록(bible/data/scenes/index.json)을 읽지 못했어요.', 500);
  const list = indexSummary(t);
  SUM = { at: Date.now(), data: { list, byId: new Map(list.map(s => [s.id, s])) } };
  return SUM.data;
}
// 장면 id들의 문장까지(그 장 파일만 읽어요)
async function withBeats(env, url, ids) {
  const dep = await deployed(env, url);
  const out = new Map();
  for (const key of uniq([...ids].map(x => chapterOfScene(x)))) {
    const c = CH.get(key);
    let list = c && Date.now() - c.at < 60e3 ? c.list : null;
    if (!list) {
      const one = dep.list.find(s => s.chapter === key);
      if (!one) continue;
      const t = await assetText(env, url, SCENES_WEB + (one.file || key + '.json'));
      if (t == null) continue;
      try { list = chapterSummary(t); } catch (e) { continue; }
      CH.set(key, { at: Date.now(), list });
    }
    for (const s of list) out.set(s.id, s);
  }
  return out;
}
async function deployedLines(env, url) {
  const t = await assetText(env, url, '/data/reviews.json');
  const o = parse(t, {});
  return (o && o.scenes && typeof o.scenes === 'object') ? o.scenes : {};
}

// ---------- 검수자(쿠키) ----------
const COOKIE = 'sc_rv';
const AGE = 180 * 86400;
const setCookie = token => `${COOKIE}=${token}; Path=/api/review/; HttpOnly; Secure; SameSite=Strict; Max-Age=${AGE}`;
const dropCookie = () => `${COOKIE}=; Path=/api/review/; HttpOnly; Secure; SameSite=Strict; Max-Age=0`;
function tokenOf(request) {
  const m = (request.headers.get('cookie') || '').match(/(?:^|;\s*)sc_rv=([a-z0-9]{20,80})/);
  return m ? m[1] : '';
}
async function personOf(db, request) {
  const t = tokenOf(request);
  if (!t) return null;
  const row = await db.prepare('SELECT p.* FROM sc_sessions s JOIN sc_people p ON p.id = s.person WHERE s.token = ?').bind(await sha256hex(t)).first();
  return row && !row.revoked ? row : null;
}
async function needPerson(db, request) {
  const p = await personOf(db, request);
  if (!p) throw new Stop('검수자 링크로 다시 들어와 주세요. 링크가 닫혔을 수도 있어요.', 401, 'rv-login');
  return p;
}

// 공개 기록에 적는 이름: 고른 방식대로만
export function whoOf(p) {
  if (!p) return '전공자 한 분';
  if (p.credit === 'name' && p.name) return `${p.name}${p.org ? `(${p.org})` : ''} 님`;
  if (p.credit === 'anon') return '전공자 한 분';
  return `${FIELDS[p.field] || ''} 전공자 한 분`.trim();
}
// 여러 분: ‘고고학 전공자 두 분과 홍길동 님’
const KNUM = ['', '한', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉', '열'];
function whoJoin(list) {
  const count = new Map();
  for (const w of list) count.set(w, (count.get(w) || 0) + 1);
  const parts = [...count].map(([w, k]) => (k > 1 && w.endsWith(' 한 분') ? w.replace(/ 한 분$/, ` ${KNUM[k] || k} 분`) : w));
  if (!parts.length) return '전공자';
  if (parts.length === 1) return parts[0];
  if (parts.length === 2) return `${parts[0]}과 ${parts[1]}`;
  return `${parts[0]} 등 ${list.length}분`;
}
const shortsOf = p => parse(p.shorts, ['*']);
function canSee(p, q) {
  const l = shortsOf(p);
  if (!l.includes('*') && !l.includes(q.short)) return false;
  return !(q.fields && q.fields.length && !q.fields.includes(p.field));
}
async function recent(db, table, person) {
  const r = await db.prepare(`SELECT COUNT(*) AS n FROM ${table} WHERE person = ? AND created_at > ?`).bind(person, new Date(Date.now() - DAY).toISOString()).first();
  return r ? r.n : 0;
}

// ---------- 질문·답·결정 읽기 ----------
async function loadQs(db, short) {
  const rows = await all(short ? db.prepare('SELECT * FROM sc_questions WHERE short = ?').bind(short) : db.prepare('SELECT * FROM sc_questions'));
  return rows.map(r => { const d = parse(r.def, null); return d ? { ...d, status: r.status, created: r.created_at } : null; }).filter(Boolean);
}
const capOf = q => Math.min(10, Math.max(1, Number(q.cap) || CAP));
const optLabel = (q, a) => (a.pick >= 0 ? (q.opts[a.pick] ? q.opts[a.pick].label : '(없어진 선택지)') : '말로 한 답');
const gkey = a => (a.pick >= 0 ? `p${a.pick}` : `own:${a.id}`);
// 같은 답끼리 묶어요. 많은 쪽이 먼저, 같으면 근거를 적은 답이 많은 쪽이 먼저예요.
function groupsOf(q, answers) {
  const map = new Map();
  for (const a of answers) {
    const k = gkey(a);
    if (!map.has(k)) map.set(k, { key: k, pick: a.pick, label: optLabel(q, a), keep: a.pick >= 0 && !!(q.opts[a.pick] || {}).keep, to: a.pick >= 0 ? (q.opts[a.pick] || {}).to || '' : '', list: [] });
    map.get(k).list.push(a);
  }
  const gs = [...map.values()];
  for (const g of gs) {
    g.list.sort((x, y) => (y.src ? 1 : 0) - (x.src ? 1 : 0));
    g.srcN = g.list.filter(x => x.src).length;
  }
  gs.sort((x, y) => (y.list.length - x.list.length) || (y.srcN - x.srcN));
  return gs;
}
// bkey마다 가장 최근 결정
async function decisions(db, where, ...args) {
  const st = db.prepare(`SELECT * FROM sc_decisions ${where} ORDER BY id`);
  return all(args.length ? st.bind(...args) : st);
}
const isOpenDec = d => d && ['asked', 'replied'].includes(d.status);
const isFinal = d => d && ['done', 'declined'].includes(d.status);

// 검수자에게 보이는 상태 글
function myStatus(dec, myKey) {
  if (!dec || dec.status === 'busy') return ['운영자가 살펴보는 중', 'wait'];
  if (dec.status === 'asked') return ['운영자가 근거를 여쭸어요', 'ask'];
  if (dec.status === 'replied') return ['덧붙인 말을 운영자가 살펴보는 중', 'wait'];
  if (dec.status === 'declined') return ['반영하지 않음', 'gray'];
  if (dec.mode === 'keep') return [myKey && dec.grp === myKey ? '내 답대로 ‘확인함’을 남김' : '‘확인함’으로 정해짐', 'green'];
  if (dec.mode === 'both') return ['두 가지를 함께 적음', 'green'];
  if (dec.wording) return ['표현을 다듬어 반영됨', 'green'];
  if (!myKey || !dec.grp) return ['반영됨', 'green'];
  return [dec.grp === myKey ? '내 답대로 반영됨' : '다른 답으로 반영됨', 'green'];
}

// ---------- 공개 상태 ----------
const stateKey = (url, id) => new Request(`${url.origin}/api/review/sc/state?id=${encodeURIComponent(id)}`);
async function purge(url, ids) {
  if (typeof caches === 'undefined' || !caches.default) return;
  for (const id of uniq(ids)) {
    try { await caches.default.delete(stateKey(url, id)); } catch (e) { /* 저장해 둔 것이 없으면 그만 */ }
  }
}
async function pubChecks(db, id) {
  const rows = await all(db.prepare(`SELECT c.beat, p.credit, p.name, p.org, p.field FROM sc_checks c JOIN sc_people p ON p.id = c.person
    WHERE c.short = ? AND c.removed = 0 AND p.test = 0 ORDER BY c.id`).bind(id));
  const out = {};
  for (const r of rows) (out[r.beat] = out[r.beat] || []).push(whoOf(r));
  return out;
}
async function pubOf(env, db, url, id) {
  const lines = await deployedLines(env, url);
  const c = lines[id];
  return { ok: true, id, checks: await pubChecks(db, id), lines: c && Array.isArray(c.lines) ? c.lines : [] };
}
async function publicState(env, db, url, ctx) {
  const id = oneLine(url.searchParams.get('id'), 60);
  if (!/^[a-z0-9-]{2,60}$/.test(id)) throw new Stop('장면 id가 맞지 않아요.', 400);
  const key = stateKey(url, id);
  const cache = typeof caches !== 'undefined' && caches.default ? caches.default : null;
  if (cache) {
    const hit = await cache.match(key);
    if (hit) return hit;
  }
  const res = json(await pubOf(env, db, url, id), 200, { 'cache-control': 'public, max-age=60' });
  if (cache && ctx && ctx.waitUntil) ctx.waitUntil(cache.put(key, res.clone()));
  return res;
}

// ---------- 받는 곳(검수자·누구나) ----------
export async function handleSc(path, request, env, ctx, url, db, body) {
  if (path === 'state' && request.method === 'GET') return publicState(env, db, url, ctx);
  if (request.headers.get('x-review') !== '1') throw new Stop('잘못된 요청이에요.', 400);
  if (request.method === 'POST' && path === 'link') return json(await linkView(db, body));
  if (request.method === 'POST' && path === 'join') return joinPerson(db, body, url);
  const p = await needPerson(db, request);
  if (request.method === 'GET') {
    if (path === 'me') return json(await meView(env, db, url, p));
    if (path === 'short') return json(await shortView(env, db, url, p, oneLine(url.searchParams.get('id'), 60)));
  }
  if (request.method === 'POST') {
    if (path === 'answer') return json(await answer(env, db, url, p, body));
    if (path === 'reply') return json(await reply(env, db, url, p, body));
    if (path === 'comment') return json(await comment(env, db, url, p, body));
    if (path === 'plus') return json(await plus(env, db, url, p, body));
    if (path === 'check') return json(await check(env, db, url, p, body));
    if (path === 'settings') return json(await settings(db, url, p, body));
    if (path === 'leave') {
      await db.prepare('DELETE FROM sc_sessions WHERE token = ?').bind(await sha256hex(tokenOf(request))).run();
      return json({ ok: true }, 200, { 'set-cookie': dropCookie() });
    }
  }
  throw new Stop('없는 주소예요.', 404);
}

async function personByCode(db, k) {
  const code = clip(k, 64);
  const p = code ? await db.prepare('SELECT * FROM sc_people WHERE code = ?').bind(code).first() : null;
  if (!p || p.revoked) throw new Stop('링크가 맞지 않거나 닫혔어요. 링크를 보내 드린 분께 여쭤 주세요.', 404, 'link');
  return p;
}

async function linkView(db, body) {
  const p = await personByCode(db, body.k);
  return { ok: true, greet: p.greet || '', field: p.field || '', fieldLabel: FIELDS[p.field] || '', joined: !!p.joined_at, test: !!p.test,
    credit: p.joined_at ? p.credit || 'field' : '' };
}

function cleanCredit(body) {
  const credit = ['field', 'name', 'anon'].includes(body.credit) ? body.credit : 'field';
  const name = oneLine(body.name, 60), org = oneLine(body.org, 80), email = oneLine(body.email, 200), notify = !!body.notify;
  if (credit === 'name' && !name) throw new Stop('이름을 밝히시려면 이름을 적어 주세요.');
  if (notify && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Stop('결과를 받으실 메일 주소를 확인해 주세요.');
  return { credit, name: credit === 'name' ? name : null, org: credit === 'name' ? org || null : null, email: notify ? email : null, notify: notify ? 1 : 0 };
}

async function checkShorts(db, person) {
  return (await all(db.prepare('SELECT DISTINCT short FROM sc_checks WHERE person = ?').bind(person))).map(r => r.short);
}

async function joinPerson(db, body, url) {
  const p = await personByCode(db, body.k);
  const stmts = [];
  if (!(body.keep && p.joined_at)) {
    const c = cleanCredit(body);
    stmts.push(db.prepare('UPDATE sc_people SET credit = ?, name = ?, org = ?, email = ?, notify = ?, joined_at = COALESCE(joined_at, ?) WHERE id = ?')
      .bind(c.credit, c.name, c.org, c.email, c.notify, nowIso(), p.id));
  }
  const token = randCode(36);
  stmts.push(db.prepare('INSERT INTO sc_sessions (token, person, created_at) VALUES (?, ?, ?)').bind(await sha256hex(token), p.id, nowIso()));
  await db.batch(stmts);
  await purge(url, await checkShorts(db, p.id));
  return json({ ok: true }, 200, { 'set-cookie': setCookie(token) });
}

async function settings(db, url, p, body) {
  const c = cleanCredit(body);
  await db.prepare('UPDATE sc_people SET credit = ?, name = ?, org = ?, email = ?, notify = ? WHERE id = ?')
    .bind(c.credit, c.name, c.org, c.email, c.notify, p.id).run();
  await purge(url, await checkShorts(db, p.id));
  return { ok: true };
}

function meOf(p) {
  return { greet: p.greet || '', who: whoOf(p), field: p.field || '', fieldLabel: FIELDS[p.field] || '', credit: p.credit || 'field',
    name: p.name || '', org: p.org || '', email: p.email || '', notify: !!p.notify, test: !!p.test };
}

// 내 검수: 장면 카드마다 여쭙는 질문 수, 내가 남긴 것
async function meView(env, db, url, p) {
  const dep = await deployed(env, url);
  const qs = await loadQs(db);
  const counts = new Map((await all(db.prepare('SELECT qid, COUNT(*) AS n FROM sc_answers GROUP BY qid'))).map(r => [r.qid, r.n]));
  const myAns = await all(db.prepare('SELECT * FROM sc_answers WHERE person = ? ORDER BY id').bind(p.id));
  const mineQ = new Map(myAns.map(a => [a.qid, a]));
  const decs = await decisions(db, '');
  const lastDec = new Map();
  for (const d of decs) lastDec.set(d.bkey, d);
  const open = {}, asks = {}, qbeats = {};
  for (const q of qs) {
    if (!dep.byId.has(q.short)) continue;
    const mine = mineQ.get(q.id);
    if (!mine && canSee(p, q) && q.status === 'open' && (counts.get(q.id) || 0) < capOf(q)) {
      open[q.short] = (open[q.short] || 0) + 1;
      (qbeats[q.short] = qbeats[q.short] || []).push(q.beat);
    }
    const d = lastDec.get(`q:${q.id}`);
    if (mine && d && d.status === 'asked') asks[q.short] = (asks[q.short] || 0) + 1;
  }
  const qById = new Map(qs.map(q => [q.id, q]));
  const title = id => (dep.byId.get(id) || {}).title || id;
  const items = [];
  for (const a of myAns) {
    const q = qById.get(a.qid);
    if (!q) continue;
    const d = lastDec.get(`q:${q.id}`), st = myStatus(d, gkey(a));
    items.push({
      kind: 'answer', label: '질문에 답함', short: q.short, title: title(q.short), beat: q.beat, at: a.created_at,
      what: `${q.name} → ${optLabel(q, a)}${a.src ? ` · 근거: ${a.src}` : a.nosrc ? ' · 근거 없이 보냄' : ''}`,
      status: st[0], tone: st[1], msg: d && d.msg && d.status !== 'busy' ? d.msg : '', asked: !!d && d.status === 'asked'
    });
  }
  const myCm = await all(db.prepare('SELECT * FROM sc_comments WHERE person = ? ORDER BY id').bind(p.id));
  const decById = new Map(decs.map(d => [d.id, d]));
  const askedC = new Set();
  const cStatus = c => {
    const d = c.decision ? decById.get(c.decision) : null;
    if (d) return d;
    const o = lastDec.get(`c:${c.short}:${c.beat}`);
    return isOpenDec(o) ? o : null;
  };
  for (const c of myCm) {
    const d = cStatus(c), st = myStatus(d, '');
    items.push({
      kind: 'comment', label: '문장에 의견', short: c.short, title: title(c.short), beat: c.beat, at: c.created_at,
      what: `“${c.text}”${c.src ? ` · 근거: ${c.src}` : ''}`, status: st[0], tone: st[1],
      msg: d && d.msg && d.status !== 'busy' ? d.msg : '', asked: !!d && d.status === 'asked'
    });
    const bk = `c:${c.short}:${c.beat}`;
    if (!c.decision && d && d.status === 'asked' && !askedC.has(bk)) { askedC.add(bk); asks[c.short] = (asks[c.short] || 0) + 1; }
  }
  const myPlus = await all(db.prepare('SELECT c.*, x.created_at AS plus_at FROM sc_plus x JOIN sc_comments c ON c.id = x.comment WHERE x.person = ?').bind(p.id));
  for (const c of myPlus) {
    const d = cStatus(c), st = myStatus(d, '');
    items.push({ kind: 'plus', label: '같은 생각', short: c.short, title: title(c.short), beat: c.beat, at: c.plus_at,
      what: `“${c.text}”에 같은 생각이라고 보탰어요`, status: st[0], tone: st[1], msg: d && d.msg && d.status !== 'busy' ? d.msg : '', asked: false });
  }
  const myCk = await all(db.prepare('SELECT * FROM sc_checks WHERE person = ?').bind(p.id));
  for (const k of myCk) {
    items.push({ kind: 'check', label: '근거 확인', short: k.short, title: title(k.short), beat: k.beat, at: k.created_at,
      what: '근거가 맞다고 확인했어요', status: k.removed ? '운영자가 기록에서 뺌' : p.test ? '시험이라 공개 기록에 남지 않아요' : '바로 기록됨',
      tone: k.removed ? 'gray' : 'green', msg: '', asked: false });
  }
  items.sort((x, y) => String(y.at).localeCompare(String(x.at)));
  const myShorts = shortsOf(p).includes('*') ? dep.list.filter(s => open[s.id] || qs.some(q => q.short === s.id && canSee(p, q))).map(s => s.id) : shortsOf(p);
  await db.prepare('UPDATE sc_people SET seen_at = ? WHERE id = ?').bind(nowIso(), p.id).run();
  return {
    ok: true, me: meOf(p), open, asks, qbeats,
    shorts: myShorts.filter(id => dep.byId.has(id)).map(id => { const s = dep.byId.get(id); return { id, title: s.title, kick: s.kick, thumb: s.thumb, open: open[id] || 0, asks: asks[id] || 0 }; }),
    mine: items.slice(0, 120)
  };
}

// 장면 카드 한 장의 검수 칸
async function shortView(env, db, url, p, id) {
  const dep = await deployed(env, url);
  const s = dep.byId.get(id);
  if (!s) throw new Stop('그 장면 카드를 찾지 못했어요.', 404);
  const qs = await loadQs(db, id);
  const ans = qs.length ? await all(db.prepare(`SELECT a.*, p.credit, p.name, p.org, p.field, p.test FROM sc_answers a JOIN sc_people p ON p.id = a.person
    WHERE a.qid IN (${qs.map(() => '?').join(',')}) ORDER BY a.id`).bind(...qs.map(q => q.id))) : [];
  const decs = await decisions(db, 'WHERE short = ?', id);
  const lastDec = new Map();
  for (const d of decs) lastDec.set(d.bkey, d);
  const reps = await all(db.prepare("SELECT * FROM sc_replies WHERE person = ? AND (bkey LIKE ? OR bkey LIKE ?) ORDER BY id").bind(p.id, 'q:%', `c:${id}:%`));
  const questions = [];
  for (const q of qs) {
    const list = ans.filter(a => a.qid === q.id).map(a => ({ ...a, who: whoOf(a) + (a.test ? ' (시험)' : '') }));
    const mine = list.find(a => a.person === p.id);
    const n = list.length, cap = capOf(q);
    if (!mine && !(canSee(p, q) && q.status === 'open' && n < cap)) continue;
    const d = lastDec.get(`q:${q.id}`);
    const view = {
      id: q.id, beat: q.beat, name: q.name, head: q.head, mark: q.mark, why: q.why || '', srcs: q.srcs || [],
      opts: (q.opts || []).map(o => ({ label: o.label, keep: !!o.keep })), cap, n, full: n >= cap, my: null, groups: [], dec: null, reps: []
    };
    if (mine) {
      const st = myStatus(d, gkey(mine));
      view.my = { pick: mine.pick, label: optLabel(q, mine), note: mine.note || '', src: mine.src || '', nosrc: !!mine.nosrc, at: mine.created_at };
      view.dec = { status: st[0], tone: st[1], asked: !!d && d.status === 'asked', msg: d && d.msg && d.status !== 'busy' ? d.msg : '', final: isFinal(d) };
      view.groups = groupsOf(q, list).map(g => ({
        label: g.label, n: g.list.length, mine: g.list.some(a => a.person === p.id),
        list: g.list.filter(a => a.person !== p.id).map(a => ({ who: a.who, src: a.src || '', nosrc: !!a.nosrc, note: a.note || '' }))
      }));
      view.reps = reps.filter(r => r.bkey === `q:${q.id}`).map(r => ({ text: r.text, at: r.created_at }));
    }
    questions.push(view);
  }
  // 문장 의견: 아직 정하지 않은 것은 모두, 내 것은 정한 것도
  const cms = await all(db.prepare(`SELECT c.*, p.credit, p.name, p.org, p.field, p.test,
      (SELECT COUNT(*) FROM sc_plus x WHERE x.comment = c.id) AS plus_n,
      (SELECT COUNT(*) FROM sc_plus x WHERE x.comment = c.id AND x.person = ?) AS my_plus
    FROM sc_comments c JOIN sc_people p ON p.id = c.person WHERE c.short = ? AND (c.decision IS NULL OR c.person = ?) ORDER BY c.id`).bind(p.id, id, p.id));
  const decById = new Map(decs.map(d => [d.id, d]));
  const comments = {};
  for (const c of cms) {
    const d = c.decision ? decById.get(c.decision) : (isOpenDec(lastDec.get(`c:${id}:${c.beat}`)) ? lastDec.get(`c:${id}:${c.beat}`) : null);
    const st = myStatus(d, '');
    (comments[c.beat] = comments[c.beat] || []).push({
      id: c.id, who: whoOf(c) + (c.test ? ' (시험)' : ''), mine: c.person === p.id, text: c.text, src: c.src || '', at: c.created_at,
      plusN: c.plus_n, myPlus: !!c.my_plus, open: !c.decision, status: st[0], tone: st[1], msg: d && d.msg ? d.msg : ''
    });
  }
  // 문장 의견에 운영자가 여쭌 것(내 의견이 그 묶음에 있을 때)
  const cAsks = {};
  for (const [k, d] of lastDec) {
    if (!k.startsWith(`c:${id}:`) || !isOpenDec(d)) continue;
    const beat = Number(k.split(':')[2]);
    if ((comments[beat] || []).some(c => c.mine && c.open)) {
      cAsks[beat] = { msg: d.msg || '', asked: d.status === 'asked', reps: reps.filter(r => r.bkey === k && r.created_at >= d.created_at).map(r => ({ text: r.text, at: r.created_at })) };
    }
  }
  const myChecks = await all(db.prepare('SELECT beat, removed FROM sc_checks WHERE short = ? AND person = ?').bind(id, p.id));
  const pub = await pubOf(env, db, url, id);
  return {
    ok: true, id, me: meOf(p), questions, comments, cAsks,
    myChecks: myChecks.map(k => ({ beat: k.beat, removed: !!k.removed })),
    pub: { checks: pub.checks, lines: pub.lines }
  };
}

const viewAfter = (env, db, url, p, id) => shortView(env, db, url, p, id).then(v => ({ ok: true, view: v }));

async function answer(env, db, url, p, body) {
  const qid = oneLine(body.qid, 80);
  const row = await db.prepare('SELECT * FROM sc_questions WHERE id = ?').bind(qid).first();
  const q = row ? { ...parse(row.def, {}), status: row.status } : null;
  if (!q || !q.opts) throw new Stop('그 질문을 찾지 못했어요.', 404);
  if (!canSee(p, q)) throw new Stop('이 링크로는 답할 수 없는 질문이에요.', 403);
  if (q.status !== 'open') throw new Stop('이 질문은 이미 정해졌어요. 새로 고침해 주세요.', 409, 'closed');
  if (await db.prepare('SELECT id FROM sc_answers WHERE qid = ? AND person = ?').bind(qid, p.id).first()) throw new Stop('이 질문에는 이미 답을 보내 주셨어요.', 409, 'sent');
  const own = body.own === true;
  const pick = own ? -1 : Number(body.pick);
  if (!own && !(Number.isInteger(pick) && pick >= 0 && pick < q.opts.length)) throw new Stop('답을 하나 골라 주세요.');
  const note = clip(body.note, 1500), src = oneLine(body.src, 300), nosrc = !!body.nosrc && !src;
  if (own && !note) throw new Stop('말로 답하실 때는 한두 줄 적어 주세요.');
  const keep = !own && !!q.opts[pick].keep;
  if (!keep && !src && !nosrc) throw new Stop('고치자는 답에는 근거를 적어 주세요. 자료가 당장 없으면 ‘지금은 자료가 없어요’를 골라 주세요.');
  const r = await db.prepare(`INSERT OR IGNORE INTO sc_answers (qid, person, pick, note, src, nosrc, created_at)
      SELECT ?, ?, ?, ?, ?, ?, ? WHERE (SELECT COUNT(*) FROM sc_answers WHERE qid = ?) < ?`)
    .bind(qid, p.id, pick, note || null, src || null, nosrc ? 1 : 0, nowIso(), qid, capOf(q)).run();
  if (!r.meta || !r.meta.changes) {
    const mine = await db.prepare('SELECT id FROM sc_answers WHERE qid = ? AND person = ?').bind(qid, p.id).first();
    throw new Stop(mine ? '이 질문에는 이미 답을 보내 주셨어요.' : '받는 답이 그사이 다 모였어요. 고맙습니다.', 409, mine ? 'sent' : 'full');
  }
  return viewAfter(env, db, url, p, q.short);
}

// bkey: 'q:<질문 id>' 또는 'c:<장면 id>:<문장 번호(0부터)>'
function parseKey(k) {
  const s = String(k || '');
  let m = /^q:([a-z0-9][a-z0-9-]{2,79})$/.exec(s);
  if (m) return { type: 'q', qid: m[1], key: s };
  m = /^c:([a-z0-9-]{2,60}):(\d{1,3})$/.exec(s);
  if (m) return { type: 'c', short: m[1], beat: Number(m[2]), key: s };
  throw new Stop('묶음 이름이 맞지 않아요.', 400);
}

async function openDecOf(db, key) {
  const d = await db.prepare('SELECT * FROM sc_decisions WHERE bkey = ? ORDER BY id DESC LIMIT 1').bind(key).first();
  return isOpenDec(d) ? d : null;
}

async function reply(env, db, url, p, body) {
  const k = parseKey(body.key);
  const text = clip(body.text, 1500);
  if (!text) throw new Stop('덧붙일 말을 적어 주세요.');
  if ((await recent(db, 'sc_replies', p.id)) >= 40) throw new Stop('오늘은 덧붙이기를 많이 하셨어요. 내일 이어서 해 주세요.', 429);
  let short;
  if (k.type === 'q') {
    const a = await db.prepare('SELECT a.id, q.short FROM sc_answers a JOIN sc_questions q ON q.id = a.qid WHERE a.qid = ? AND a.person = ?').bind(k.qid, p.id).first();
    if (!a) throw new Stop('답을 보낸 질문에만 덧붙일 수 있어요.', 403);
    short = a.short;
  } else {
    const c = await db.prepare('SELECT id FROM sc_comments WHERE short = ? AND beat = ? AND person = ? AND decision IS NULL').bind(k.short, k.beat, p.id).first();
    if (!c) throw new Stop('의견을 남긴 문장에만 덧붙일 수 있어요.', 403);
    short = k.short;
  }
  const d = await openDecOf(db, k.key);
  const stmts = [db.prepare('INSERT INTO sc_replies (bkey, person, text, created_at) VALUES (?, ?, ?, ?)').bind(k.key, p.id, text, nowIso())];
  if (d && d.status === 'asked') stmts.push(db.prepare("UPDATE sc_decisions SET status = 'replied' WHERE id = ? AND status = 'asked'").bind(d.id));
  await db.batch(stmts);
  return viewAfter(env, db, url, p, short);
}

async function beatOf(env, url, short, beat) {
  const id = String(short || '');
  const s = (await withBeats(env, url, [id])).get(id);
  const b = s && Number.isInteger(beat) ? s.beats[beat] : null;
  if (!b) throw new Stop('그 문장을 찾지 못했어요. 새로 고침해 주세요.', 404);
  return { s, b };
}

async function comment(env, db, url, p, body) {
  const beat = Number(body.beat);
  const { s, b } = await beatOf(env, url, body.short, beat);
  const text = clip(body.text, 1500), src = oneLine(body.src, 300);
  if (!text) throw new Stop('어떻게 고치면 좋을지 적어 주세요.');
  if ((await recent(db, 'sc_comments', p.id)) >= 40) throw new Stop('오늘은 의견을 많이 남기셨어요. 내일 이어서 해 주세요.', 429);
  const stmts = [db.prepare('INSERT INTO sc_comments (short, beat, t, person, text, src, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .bind(s.id, beat, b.t, p.id, text, src || null, nowIso())];
  const d = await openDecOf(db, `c:${s.id}:${beat}`);
  if (d && d.status === 'asked') stmts.push(db.prepare("UPDATE sc_decisions SET status = 'replied' WHERE id = ? AND status = 'asked'").bind(d.id));
  await db.batch(stmts);
  return viewAfter(env, db, url, p, s.id);
}

async function plus(env, db, url, p, body) {
  const c = await db.prepare('SELECT * FROM sc_comments WHERE id = ?').bind(Number(body.comment) || 0).first();
  if (!c) throw new Stop('그 의견을 찾지 못했어요.', 404);
  if (c.person === p.id) throw new Stop('내 의견에는 보탤 수 없어요.');
  if (body.on) {
    if (c.decision) throw new Stop('이미 정해진 의견이에요.', 409);
    await db.prepare('INSERT OR IGNORE INTO sc_plus (comment, person, created_at) VALUES (?, ?, ?)').bind(c.id, p.id, nowIso()).run();
  } else {
    await db.prepare('DELETE FROM sc_plus WHERE comment = ? AND person = ?').bind(c.id, p.id).run();
  }
  return viewAfter(env, db, url, p, c.short);
}

async function check(env, db, url, p, body) {
  const beat = Number(body.beat);
  const { s, b } = await beatOf(env, url, body.short, beat);
  if (b.g == null) throw new Stop('이 문장에는 따로 근거가 없어요.');
  if (body.on) {
    await db.prepare('INSERT OR IGNORE INTO sc_checks (short, beat, t, person, created_at) VALUES (?, ?, ?, ?, ?)').bind(s.id, beat, b.t, p.id, nowIso()).run();
  } else {
    await db.prepare('DELETE FROM sc_checks WHERE short = ? AND beat = ? AND person = ?').bind(s.id, beat, p.id).run();
  }
  await purge(url, [s.id]);
  return viewAfter(env, db, url, p, s.id);
}

// ---------- 운영자 ----------
export async function handleScAdmin(path, request, env, ctx, url, db, body) {
  if (request.method === 'GET') {
    if (path === 'state') return json(await adminState(env, db, url));
    if (path === 'questions/export') return json(await exportQs(db));
  }
  if (request.method === 'POST') {
    if (path === 'decide') return json(await decide(env, db, url, body));
    if (path === 'undo') return json(await undo(env, db, url, body));
    if (path === 'person') return json(await makePerson(db, body, url));
    if (path === 'person/revoke') return json(await revokePerson(db, url, body));
    if (path === 'person/clear') return json(await clearPerson(db, url, body));
    if (path === 'check') return json(await setCheck(db, url, body));
    if (path === 'question') {
      await db.prepare('UPDATE sc_questions SET status = ? WHERE id = ? AND status IN (\'open\', \'closed\')').bind(body.open ? 'open' : 'closed', oneLine(body.id, 80)).run();
      return json({ ok: true });
    }
    if (path === 'questions/import') return json(await importQs(env, db, url, body));
  }
  throw new Stop('없는 주소예요.', 404);
}

const linkOf = (url, code) => `${url.origin}/bible/scenes/rv.html#k=${code}`;

async function adminState(env, db, url) {
  const dep = await deployed(env, url);
  const people = await all(db.prepare('SELECT * FROM sc_people ORDER BY id DESC'));
  const pById = new Map(people.map(x => [x.id, x]));
  const who = id => { const x = pById.get(id); return x ? whoOf(x) + (x.test ? ' (시험)' : '') : '(지운 링크)'; };
  const priv = id => { const x = pById.get(id); return x ? { plabel: x.label, email: x.notify ? x.email || '' : '', test: !!x.test } : { plabel: '', email: '', test: false }; };
  const qs = await loadQs(db);
  const ans = await all(db.prepare('SELECT * FROM sc_answers ORDER BY id'));
  const decs = await decisions(db, '');
  const reps = await all(db.prepare('SELECT * FROM sc_replies ORDER BY id'));
  const cms = await all(db.prepare('SELECT * FROM sc_comments ORDER BY id'));
  const pl = await all(db.prepare('SELECT * FROM sc_plus'));
  const plusOf = new Map();
  for (const x of pl) (plusOf.get(x.comment) || plusOf.set(x.comment, []).get(x.comment)).push(x.person);
  const lastDec = new Map();
  for (const d of decs) lastDec.set(d.bkey, d);
  const decOut = d => d && {
    id: d.id, mode: d.mode, status: d.status, grp: d.grp || '', msg: d.msg || '', srcs: parse(d.srcs, []), wording: !!d.wording,
    from: d.from_text || '', to: d.to_text || '', line: parse(d.line, null), commit: d.commit_sha ? commitUrl(env, d.commit_sha) : '',
    created: d.created_at, decided: d.decided_at || ''
  };
  const bm = await withBeats(env, url, uniq([...qs.map(q => q.short), ...cms.map(c => c.short)]));
  const capText = (s, beat) => { const x = bm.get(s); return x && x.beats[beat] ? x.beats[beat].t : ''; };
  const bundles = [];
  for (const q of qs) {
    const list = ans.filter(a => a.qid === q.id).map(a => ({ id: a.id, person: a.person, who: who(a.person), ...priv(a.person), pick: a.pick, label: optLabel(q, a),
      note: a.note || '', src: a.src || '', nosrc: !!a.nosrc, at: a.created_at }));
    const key = `q:${q.id}`, d = lastDec.get(key);
    const gs = groupsOf(q, list.map(a => ({ ...a }))).map(g => ({ key: g.key, label: g.label, keep: g.keep, to: g.to, srcN: g.srcN, n: g.list.length,
      ids: g.list.map(a => a.id), test: g.list.every(a => a.test) }));
    bundles.push({
      key, type: 'q', short: q.short, beat: q.beat, q: { ...q }, answers: list, groups: gs, dec: decOut(d), now: capText(q.short, q.beat),
      replies: reps.filter(r => r.bkey === key).map(r => ({ who: who(r.person), text: r.text, at: r.created_at })),
      last: list.length ? list[list.length - 1].at : q.created, emails: uniq(list.map(a => a.email))
    });
  }
  const openC = new Map();
  for (const c of cms) {
    const k = c.decision ? `c:${c.short}:${c.beat}#${c.decision}` : `c:${c.short}:${c.beat}`;
    (openC.get(k) || openC.set(k, []).get(k)).push(c);
  }
  const decById = new Map(decs.map(d => [d.id, d]));
  for (const [k, list] of openC) {
    const [base, did] = k.split('#');
    const c0 = list[0];
    const d = did ? decById.get(Number(did)) : (isOpenDec(lastDec.get(base)) ? lastDec.get(base) : null);
    const rows = list.map(c => ({ id: c.id, person: c.person, who: who(c.person), ...priv(c.person), text: c.text, src: c.src || '', t: c.t || '', at: c.created_at,
      plus: (plusOf.get(c.id) || []).length, plusWho: (plusOf.get(c.id) || []).map(who) }));
    bundles.push({
      key: base, id: k, type: 'c', short: c0.short, beat: c0.beat, comments: rows, dec: decOut(d), now: capText(c0.short, c0.beat),
      upto: Math.max(...list.map(c => c.id)), test: list.every(c => (pById.get(c.person) || {}).test),
      replies: reps.filter(r => r.bkey === base && r.created_at >= list[0].created_at && (!did || !d || !d.decided_at || r.created_at <= d.decided_at))
        .map(r => ({ who: who(r.person), text: r.text, at: r.created_at })),
      last: list[list.length - 1].created_at,
      emails: uniq(list.flatMap(c => [c.person, ...(plusOf.get(c.id) || [])]).map(id => priv(id).email))
    });
  }
  const checks = await all(db.prepare('SELECT * FROM sc_checks ORDER BY id DESC LIMIT 1000'));
  const counts = id => ({
    answers: ans.filter(a => a.person === id).length, comments: cms.filter(c => c.person === id).length, checks: checks.filter(c => c.person === id).length
  });
  return {
    ok: true, fields: FIELDS, setup: { token: !!env.GITHUB_TOKEN, branch: branchOf(env) },
    shorts: dep.list.map(s => ({ ...s, beats: (bm.get(s.id) || {}).beats || [] })),
    people: people.map(x => ({
      id: x.id, label: x.label, greet: x.greet || '', field: x.field || '', fieldLabel: FIELDS[x.field] || '', shorts: shortsOf(x), test: !!x.test,
      created: x.created_at, joined: x.joined_at || '', seen: x.seen_at || '', revoked: !!x.revoked, link: linkOf(url, x.code),
      who: whoOf(x), credit: x.credit || '', name: x.name || '', org: x.org || '', email: x.email || '', notify: !!x.notify, counts: counts(x.id)
    })),
    questions: qs.map(q => ({ id: q.id, short: q.short, beat: q.beat, name: q.name, head: q.head, status: q.status, cap: capOf(q), fields: q.fields || [],
      n: ans.filter(a => a.qid === q.id).length, created: q.created })),
    bundles,
    checks: checks.map(c => ({ id: c.id, short: c.short, beat: c.beat, who: who(c.person), plabel: priv(c.person).plabel, test: priv(c.person).test, at: c.created_at, removed: !!c.removed }))
  };
}

async function makePerson(db, body, url) {
  const label = oneLine(body.label, 100);
  if (!label) throw new Stop('누구에게 보내는 링크인지 적어 주세요(운영자만 봐요).');
  const field = FIELDS[body.field] ? body.field : 'arch';
  let shorts = (Array.isArray(body.shorts) ? body.shorts : ['*']).map(x => oneLine(x, 60)).filter(x => x === '*' || /^[a-z0-9-]{2,60}$/.test(x));
  if (!shorts.length || shorts.includes('*')) shorts = ['*'];
  const code = randCode(20);
  await db.prepare('INSERT INTO sc_people (code, label, greet, field, shorts, test, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .bind(code, label, oneLine(body.greet, 100) || null, field, JSON.stringify(shorts.slice(0, 60)), body.test ? 1 : 0, nowIso()).run();
  return { ok: true, link: linkOf(url, code) };
}

async function revokePerson(db, url, body) {
  const id = Number(body.id) || 0;
  const stmts = [db.prepare('UPDATE sc_people SET revoked = ? WHERE id = ?').bind(body.back ? 0 : 1, id)];
  if (!body.back) stmts.push(db.prepare('DELETE FROM sc_sessions WHERE person = ?').bind(id));
  await db.batch(stmts);
  return { ok: true };
}

// 시험용 링크로 남긴 것을 모두 지워요(진짜 검수자 링크에는 쓸 수 없어요).
async function clearPerson(db, url, body) {
  const p = await db.prepare('SELECT * FROM sc_people WHERE id = ?').bind(Number(body.id) || 0).first();
  if (!p) throw new Stop('그 링크를 찾지 못했어요.', 404);
  if (!p.test) throw new Stop('시험용 링크의 기록만 지울 수 있어요.', 403);
  const shorts = await checkShorts(db, p.id);
  await db.batch([
    db.prepare('DELETE FROM sc_answers WHERE person = ?').bind(p.id),
    db.prepare('DELETE FROM sc_replies WHERE person = ?').bind(p.id),
    db.prepare('DELETE FROM sc_plus WHERE person = ?').bind(p.id),
    db.prepare('DELETE FROM sc_plus WHERE comment IN (SELECT id FROM sc_comments WHERE person = ? AND decision IS NULL)').bind(p.id),
    db.prepare('DELETE FROM sc_comments WHERE person = ? AND decision IS NULL').bind(p.id),
    db.prepare('DELETE FROM sc_checks WHERE person = ?').bind(p.id)
  ]);
  await purge(url, shorts);
  return { ok: true };
}

async function setCheck(db, url, body) {
  const c = await db.prepare('SELECT * FROM sc_checks WHERE id = ?').bind(Number(body.id) || 0).first();
  if (!c) throw new Stop('그 확인을 찾지 못했어요.', 404);
  await db.prepare('UPDATE sc_checks SET removed = ? WHERE id = ?').bind(body.removed ? 1 : 0, c.id).run();
  await purge(url, [c.short]);
  return { ok: true };
}

// ---------- 묶음 정하기 ----------
const SRCNEED = '근거가 있어야 문장의 사실을 고칠 수 있어요. 답한 분께 근거를 여쭙거나, 운영자가 찾은 근거를 적어 주세요.';

async function decide(env, db, url, body) {
  const k = parseKey(body.key);
  const mode = String(body.mode || '');
  if (!['fix', 'both', 'ask', 'decline'].includes(mode)) throw new Stop('정하는 방식을 골라 주세요.');
  const msg = clip(body.msg, 600);
  if (!msg) throw new Stop('답한 분들께 보낼 한 줄을 적어 주세요.');
  const opSrc = oneLine(body.src, 300);
  const dep = await deployed(env, url);

  // --- 묶음 읽기
  let short, beat, q = null, list = [], groups = [], upto = 0, people = new Map();
  if (k.type === 'q') {
    const row = await db.prepare('SELECT * FROM sc_questions WHERE id = ?').bind(k.qid).first();
    if (!row) throw new Stop('그 질문을 찾지 못했어요.', 404);
    q = { ...parse(row.def, {}), status: row.status };
    short = q.short; beat = q.beat;
    if (q.status !== 'open') throw new Stop('이 질문은 이미 정했어요. 새로 고침해 주세요.', 409, 'closed');
    list = await all(db.prepare('SELECT a.*, p.credit, p.name, p.org, p.field, p.test FROM sc_answers a JOIN sc_people p ON p.id = a.person WHERE a.qid = ? ORDER BY a.id').bind(k.qid));
    groups = groupsOf(q, list);
  } else {
    short = k.short; beat = k.beat;
    upto = Number(body.upto) || 2147483647; // 운영자가 본 의견까지만(그 뒤에 온 의견은 다음 묶음으로)
    list = await all(db.prepare(`SELECT c.*, p.credit, p.name, p.org, p.field, p.test FROM sc_comments c JOIN sc_people p ON p.id = c.person
      WHERE c.short = ? AND c.beat = ? AND c.decision IS NULL AND c.id <= ? ORDER BY c.id`).bind(short, beat, upto));
    if (!list.length) throw new Stop('정할 의견이 없어요. 이미 정했을 수 있어요. 새로 고침해 주세요.', 409);
    const plusRows = await all(db.prepare(`SELECT x.comment, p.credit, p.name, p.org, p.field, p.test FROM sc_plus x JOIN sc_people p ON p.id = x.person
      WHERE x.comment IN (${list.map(() => '?').join(',')})`).bind(...list.map(c => c.id)));
    for (const r of plusRows) people.set(`plus${r.comment}-${whoOf(r)}`, r);
  }
  const s = (await withBeats(env, url, [short])).get(short) || dep.byId.get(short);
  const title = s ? s.title : short;
  const open = await openDecOf(db, k.key);

  // --- 더 여쭙기: 파일은 그대로, 답한 분들의 ‘내 검수’에 여쭌 말이 떠요
  if (mode === 'ask') {
    if (open) await db.prepare("UPDATE sc_decisions SET msg = ?, status = 'asked', created_at = ? WHERE id = ?").bind(msg, nowIso(), open.id).run();
    else await db.prepare("INSERT INTO sc_decisions (bkey, short, beat, mode, msg, status, created_at) VALUES (?, ?, ?, 'ask', ?, 'asked', ?)")
      .bind(k.key, short, beat, msg, nowIso()).run();
    return { ok: true };
  }

  // --- 무엇을 어떻게 고칠지
  let kind = '', edit = null, grp = '', srcs = [], wording = false, whoList = [];
  const real = x => !x.test;
  if (mode === 'decline') {
    kind = 'decline';
  } else if (k.type === 'q') {
    if (mode === 'both') {
      if (groups.length < 2) throw new Stop('답이 갈린 질문에서만 두 가지를 함께 적을 수 있어요.');
      const to = oneLine(body.to, 300) || q.both || '';
      if (!to) throw new Stop('함께 적을 말을 적어 주세요.');
      srcs = uniq([...(q.bothSrcs || []), ...list.map(a => a.src), opSrc]);
      if (!srcs.length) throw new Stop(SRCNEED);
      if (!list.some(real)) throw new Stop('시험용 답만으로는 문장을 고칠 수 없어요.');
      kind = 'both'; edit = { kind: 'mark', mark: q.mark, to }; whoList = list.filter(real).map(whoOf);
    } else {
      const g = groups.find(x => x.key === String(body.group || ''));
      if (!g) throw new Stop('따를 답을 골라 주세요.');
      grp = g.key;
      whoList = g.list.filter(real).map(whoOf);
      if (!whoList.length) throw new Stop('시험용 답만으로는 문장을 고치거나 ‘확인함’을 남길 수 없어요.');
      if (g.keep) kind = 'confirm';
      else {
        const to = oneLine(body.to, 300) || g.to || '';
        if (!to) throw new Stop('고칠 말을 적어 주세요.');
        if (norm(to) === norm(q.mark)) throw new Stop('고칠 말이 지금 말과 같아요.');
        srcs = uniq([...g.list.map(a => a.src), opSrc]);
        if (!srcs.length) throw new Stop(SRCNEED);
        kind = 'edit'; edit = { kind: 'mark', mark: q.mark, to };
      }
    }
  } else {
    if (mode !== 'fix') throw new Stop('문장 의견은 ‘고칠 문장 쓰기’, ‘더 여쭙기’, ‘반영하지 않기’ 가운데 골라 주세요.');
    const to = clip(body.to, 400).replace(/\s*\n\s*/g, ' ');
    const from = clip(body.from, 400);
    if (!to) throw new Stop('고칠 문장을 적어 주세요.');
    wording = !!body.wording;
    srcs = wording ? [] : uniq([...list.map(c => c.src), opSrc]);
    if (!wording && !srcs.length) throw new Stop(`${SRCNEED} 표현만 다듬는 거라면 ‘표현만 다듬어요’를 골라 주세요.`);
    const realC = list.filter(real);
    if (!realC.length) throw new Stop('시험용 의견만으로는 문장을 고칠 수 없어요.');
    whoList = uniq(realC.map(whoOf).concat([...people.values()].filter(real).map(whoOf)));
    kind = wording ? 'wording' : 'edit'; edit = { kind: 'full', from, to };
  }

  // --- 미리 보기(파일은 그대로)
  if (body.dry) {
    if (!edit) return { ok: true, preview: null };
    const raw = await readScene(env, short);
    const r = applySentence(raw, short, beat, edit);
    return { ok: true, preview: { from: r.from, to: r.to, left: r.left, basisNote: r.basisNote } };
  }

  // --- 잠그기(두 창에서 함께 눌러도 한 번만)
  let decId;
  if (k.type === 'q') {
    const r = await db.prepare("UPDATE sc_questions SET status = 'busy' WHERE id = ? AND status = 'open'").bind(k.qid).run();
    if (!r.meta || !r.meta.changes) throw new Stop('다른 창에서 이미 정했거나 정하는 중이에요. 새로 고침해 주세요.', 409, 'busy');
  }
  if (open) {
    await db.prepare("UPDATE sc_decisions SET status = 'busy' WHERE id = ?").bind(open.id).run();
    decId = open.id;
  } else {
    const r = await db.prepare("INSERT INTO sc_decisions (bkey, short, beat, mode, status, created_at) VALUES (?, ?, ?, ?, 'busy', ?)")
      .bind(k.key, short, beat, mode, nowIso()).run();
    decId = r.meta.last_row_id;
  }
  if (k.type === 'c') {
    const r = await db.prepare('UPDATE sc_comments SET decision = ? WHERE short = ? AND beat = ? AND decision IS NULL AND id <= ?').bind(decId, short, beat, upto).run();
    if (!r.meta || !r.meta.changes) {
      await rollback(db, k, decId, open);
      throw new Stop('다른 창에서 이미 정했어요. 새로 고침해 주세요.', 409, 'busy');
    }
  }

  // --- 반영하기
  let sha = null, pairs = null, line = null, from = '', to = '';
  try {
    if (kind !== 'decline') {
      const no = beat + 1;
      const head = `문장 ${no}`;
      const by = whoJoin(whoList);
      const split = k.type === 'q' && groups.length > 1;
      let text;
      if (kind === 'confirm') text = `${head}: ${by}이 지금 문장이 맞다고 확인해 주셨어요.`;
      else if (kind === 'both') text = `${head}: ‘${norm(q.mark)}’ → ‘${edit.to}’. 전공자 ${list.filter(real).length}분의 의견이 갈려서 두 가지를 함께 적었어요.`;
      else if (k.type === 'q') text = `${head}: ‘${norm(q.mark)}’ → ‘${edit.to}’. ${by}의 답을 따라 고쳤어요.${split ? ' 같은 질문에 다른 답도 있었어요.' : ''}`;
      else if (wording) text = `${head}: ${by}의 의견을 받아 사실은 그대로 두고 표현만 다듬었어요.`;
      else text = `${head}: ${by}의 의견을 받아 고쳤어요.`;
      line = { id: decId, date: kstDate(), beat, g: s && s.beats[beat] ? s.beats[beat].g : null, kind, what: head, who: uniq(whoList), srcs, text };
      const changes = [];
      if (edit) {
        changes.push({
          path: sceneFile(short),
          edit: raw => {
            if (raw == null) throw new Stop(`GitHub에서 ${sceneFile(short)}을 찾지 못했어요.`, 404);
            const r = applySentence(raw, short, beat, edit);
            pairs = r.pairs; from = r.from; to = r.to;
            line.from = r.from; line.to = r.to;
            return r.out;
          }
        });
      }
      changes.push({ path: REVIEWS, edit: raw => addSceneLine(raw, short, line) });
      const res = await commitChanges(env, changes, `장면 카드 검수 ${kind === 'confirm' ? '기록' : '반영'}: ${title} · 문장 ${no} (${k.key})`);
      sha = res.sha;
    }
  } catch (e) {
    await rollback(db, k, decId, open);
    throw e;
  }
  const status = kind === 'decline' ? 'declined' : 'done';
  const finalMode = kind === 'confirm' ? 'keep' : mode;
  const stmts = [
    db.prepare(`UPDATE sc_decisions SET mode = ?, grp = ?, from_text = ?, to_text = ?, msg = ?, srcs = ?, wording = ?, status = ?, commit_sha = ?, pairs = ?, line = ?,
      decided_at = ? WHERE id = ?`).bind(finalMode, grp || null, from || null, to || null, msg, JSON.stringify(srcs), wording ? 1 : 0, status, sha,
      pairs ? JSON.stringify(pairs) : null, line ? JSON.stringify(line) : null, nowIso(), decId)
  ];
  if (k.type === 'q') stmts.push(db.prepare("UPDATE sc_questions SET status = 'closed' WHERE id = ?").bind(k.qid));
  await db.batch(stmts);
  await purge(url, [short]);
  return { ok: true, commit: sha ? commitUrl(env, sha) : '' };
}

async function rollback(db, k, decId, open) {
  const stmts = [];
  if (k.type === 'q') stmts.push(db.prepare("UPDATE sc_questions SET status = 'open' WHERE id = ? AND status = 'busy'").bind(k.qid));
  else stmts.push(db.prepare('UPDATE sc_comments SET decision = NULL WHERE decision = ?').bind(decId));
  if (open) stmts.push(db.prepare('UPDATE sc_decisions SET status = ? WHERE id = ?').bind(open.status, open.id));
  else stmts.push(db.prepare('DELETE FROM sc_decisions WHERE id = ?').bind(decId));
  await db.batch(stmts);
}

async function readScene(env, id) {
  if (!env.GITHUB_TOKEN) throw new Stop('GitHub 열쇠(GITHUB_TOKEN)가 아직 없어서 미리 볼 수 없어요.', 503, 'no-token');
  const raw = await readFile(env, sceneFile(id), branchOf(env));
  if (raw == null) throw new Stop(`GitHub에서 ${sceneFile(id)}을 찾지 못했어요.`, 404);
  return raw;
}

async function undo(env, db, url, body) {
  const d = await db.prepare('SELECT * FROM sc_decisions WHERE id = ?').bind(Number(body.id) || 0).first();
  if (!d || !isFinal(d)) throw new Stop('되돌릴 결정을 찾지 못했어요. 새로 고침해 주세요.', 404);
  const k = parseKey(d.bkey);
  if (d.commit_sha) {
    if (d.pairs) {
      const later = await db.prepare("SELECT id FROM sc_decisions WHERE short = ? AND beat = ? AND status = 'done' AND pairs IS NOT NULL AND id > ?")
        .bind(d.short, d.beat, d.id).first();
      if (later) throw new Stop('같은 문장을 뒤에 다시 고친 결정이 있어요. 그것부터 되돌려 주세요.', 409);
    }
    const r = await db.prepare("UPDATE sc_decisions SET status = 'busy' WHERE id = ? AND status = ?").bind(d.id, d.status).run();
    if (!r.meta || !r.meta.changes) throw new Stop('다른 창에서 처리하는 중이에요. 새로 고침해 주세요.', 409);
    try {
      const pairs = parse(d.pairs, null);
      const changes = [];
      if (pairs) changes.push({ path: sceneFile(d.short), edit: raw => { if (raw == null) throw new Stop(`GitHub에서 ${sceneFile(d.short)}을 찾지 못했어요.`, 404); return revertSentence(raw, d.short, d.beat, pairs); } });
      changes.push({ path: REVIEWS, edit: raw => removeSceneLine(raw, d.short, d.id) });
      await commitChanges(env, changes, `장면 카드 검수 되돌림: ${d.short} · 문장 ${d.beat + 1} (${d.bkey})`);
    } catch (e) {
      await db.prepare('UPDATE sc_decisions SET status = ? WHERE id = ?').bind(d.status, d.id).run();
      throw e;
    }
  }
  const stmts = [db.prepare('DELETE FROM sc_decisions WHERE id = ?').bind(d.id)];
  if (k.type === 'q') stmts.push(db.prepare("UPDATE sc_questions SET status = 'open' WHERE id = ?").bind(k.qid));
  else stmts.push(db.prepare('UPDATE sc_comments SET decision = NULL WHERE decision = ?').bind(d.id));
  await db.batch(stmts);
  await purge(url, [d.short]);
  return { ok: true };
}

// ---------- 질문 넣기 ----------
const ID_RE = /^[a-z0-9][a-z0-9-]{2,79}$/;
function cleanQ(q) {
  const s = (v, n) => oneLine(v, n);
  return {
    id: s(q.id, 80), short: s(q.short, 60), beat: Number(q.beat), name: s(q.name, 80), head: s(q.head, 300), mark: s(q.mark, 200),
    fields: (Array.isArray(q.fields) ? q.fields : []).map(String).filter(f => FIELDS[f]).slice(0, 8),
    srcs: (Array.isArray(q.srcs) ? q.srcs : []).slice(0, 12)
      .map(x => ({ who: s(x && x.who, 200), says: s(x && x.says, 300), u: /^https?:\/\//.test(String((x && x.u) || '')) ? s(x.u, 500) : '' }))
      .filter(x => x.who),
    why: clip(q.why, 1200),
    opts: (Array.isArray(q.opts) ? q.opts : []).slice(0, 6).map(o => (o && o.keep ? { label: s(o.label, 160), keep: true } : { label: s(o && o.label, 160), to: s(o && o.to, 300) })),
    both: s(q.both, 300), bothSrcs: (Array.isArray(q.bothSrcs) ? q.bothSrcs : []).map(x => s(x, 300)).filter(Boolean).slice(0, 8),
    cap: Math.min(10, Math.max(1, Number(q.cap) || CAP)),
    ...(q.closed ? { closed: true } : {})
  };
}

async function importQs(env, db, url, body) {
  const list = body.questions;
  if (!Array.isArray(list) || !list.length) throw new Stop('넣을 질문을 읽지 못했어요.');
  if (list.length > 100) throw new Stop('한 번에 100개까지 넣을 수 있어요.');
  // 질문이 가리키는 장 파일만 읽어요(GitHub가 먼저, 열쇠가 없으면 배포된 사이트)
  let from = 'GitHub';
  const sum = new Map();
  for (const key of uniq(list.map(r => chapterOfScene(r && r.short)))) {
    let raw = null;
    if (env.GITHUB_TOKEN) { try { raw = await readFile(env, SCENES_DIR + key + '.json', branchOf(env)); } catch (e) { raw = null; } }
    if (raw == null) { raw = await assetText(env, url, SCENES_WEB + key + '.json'); from = '배포된 사이트'; }
    if (raw == null) continue;
    try { for (const x of chapterSummary(raw)) sum.set(x.id, x); } catch (e) { /* 아래에서 '찾지 못했어요'로 알려요 */ }
  }
  const old = new Map((await loadQs(db)).map(q => [q.id, q]));
  const counts = new Map((await all(db.prepare('SELECT qid, COUNT(*) AS n FROM sc_answers GROUP BY qid'))).map(r => [r.qid, r.n]));
  const report = [], clean = [], seen = new Set();
  for (const r of list) {
    if (!r || typeof r !== 'object' || Array.isArray(r)) { report.push({ id: '(모양이 틀림)', ok: false, errors: ['질문 하나의 모양({ … })이 아니에요.'] }); continue; }
    const q = cleanQ(r), e = [], notes = [];
    if (!ID_RE.test(String(r.id || ''))) e.push('id는 영어 소문자·숫자·-로 3~80자여야 해요.');
    if (seen.has(q.id)) e.push('같은 id가 목록에 두 번 있어요.');
    seen.add(q.id);
    const s = sum.get(q.short);
    if (!s) e.push(`short(장면 id, 예: gen-001-3) ‘${q.short}’를 장면 카드 파일에서 찾지 못했어요.`);
    const b = s && Number.isInteger(q.beat) ? s.beats[q.beat] : null;
    if (s && !b) e.push(`beat(문장 번호, 0부터)가 맞지 않아요. 이 카드는 문장이 ${s.beats.length}개예요.`);
    if (!q.name || !q.head) e.push('name(짧은 이름)과 head(질문)가 있어야 해요.');
    if (!q.mark) e.push('mark(여쭐 말)가 없어요.');
    const n = b && q.mark ? looseFind(b.t, q.mark).length : 0;
    const was = old.get(q.id);
    if (b && q.mark && !n) {
      if (was && was.status === 'closed') notes.push('이미 정해서 문장에 이 말이 없어요. 질문 글만 바꿔요.');
      else e.push(`문장 ${q.beat + 1}에서 mark를 찾지 못했어요. 지금 문장: ${b.t}`);
    }
    if (n > 1) notes.push(`mark가 문장에 ${n}번 나와요. 고칠 때 모두 함께 바뀌어요.`);
    if (!q.opts.length) e.push('opts(선택지)가 하나 이상 있어야 해요.');
    q.opts.forEach((o, i) => {
      if (!o.label) e.push(`선택지 ${i + 1}번에 label이 없어요.`);
      else if (!o.keep && !o.to) e.push(`선택지 ${i + 1}번에 to(바꿀 말)나 keep이 있어야 해요.`);
    });
    if (q.both && !q.bothSrcs.length) notes.push('both(함께 적을 말)에 bothSrcs(근거)가 없어요. 함께 적을 때 근거를 따로 적어야 해요.');
    clean.push(q);
    report.push({ id: q.id || '(id 없음)', short: q.short, title: s ? s.title : '', beat: q.beat, name: q.name, now: b ? b.t : '', ok: !e.length, errors: e, notes,
      exists: !!was, answers: counts.get(q.id) || 0 });
  }
  const valid = report.every(x => x.ok);
  if (body.save) {
    if (!valid) throw new Stop('고칠 곳이 있는 질문이 있어서 하나도 넣지 않았어요. 먼저 ‘확인해 보기’의 안내대로 고쳐 주세요.');
    const at = nowIso();
    await db.batch(clean.map(q => db.prepare(`INSERT INTO sc_questions (id, short, def, status, created_at) VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET short = excluded.short, def = excluded.def,
        status = CASE WHEN excluded.status = 'closed' THEN 'closed' ELSE sc_questions.status END`)
      .bind(q.id, q.short, JSON.stringify(q), q.closed ? 'closed' : 'open', at)));
  }
  return { ok: true, valid, saved: !!body.save && valid, from, report };
}

async function exportQs(db) {
  const qs = await loadQs(db);
  return {
    ok: true, about: '장면 카드 검수 질문 백업이에요. 장면 카드 운영자 화면의 ‘질문 넣기’로 다시 넣을 수 있어요.',
    questions: qs.map(q => { const { status, created, ...d } = q; return status === 'closed' ? { ...d, closed: true } : d; })
  };
}
