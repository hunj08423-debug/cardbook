// 카드 파일 속 문장을 바꾸고, 검수 기록(site/data/reviews.json)을 고쳐 쓰는 일
import { Stop } from './util.js';

export const REVIEWS = 'site/data/reviews.json';

// 파일 종류에 맞게 글을 적힌 모양 그대로 바꿔요(JSON이면 따옴표 같은 글자를 \"처럼, HTML이면 &를 &amp;처럼).
function encFor(file, s) {
  if (file.endsWith('.json')) return JSON.stringify(String(s)).slice(1, -1);
  if (file.endsWith('.html')) return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return String(s);
}

export function countIn(file, raw, text) {
  const f = encFor(file, text);
  return f ? raw.split(f).length - 1 : 0;
}

const GONE = () => new Stop('카드 파일에서 고칠 문장을 찾지 못했어요. 그사이 문장이 바뀌었을 수 있어요.', 409, 'gone');
const MANY = n => new Stop(`고칠 문장이 카드 파일에 ${n}군데 있어서 어디를 고칠지 정할 수 없어요.`, 409, 'many');
const BROKEN = () => new Stop('고친 뒤 카드 파일 형식이 깨질 것 같아서 멈췄어요.', 500, 'broken');

// JSON 파일 속 글자열(따옴표로 묶인 글)을 하나씩 훑어, test를 통과한 것의 자리와 값을 돌려줘요.
function scanStrings(raw, test) {
  const out = [];
  const n = raw.length;
  let i = 0;
  while (i < n) {
    if (raw.charCodeAt(i) !== 34) { i++; continue; }
    let j = i + 1;
    while (j < n) {
      const c = raw.charCodeAt(j);
      if (c === 92) { j += 2; continue; }
      if (c === 34) break;
      j++;
    }
    const lit = raw.slice(i, j + 1);
    if (test(lit)) {
      try { out.push({ a: i, b: j + 1, value: JSON.parse(lit) }); } catch {}
    }
    i = j + 1;
  }
  return out;
}

// from을 to로 바꿔요. 한 군데에만 있어야 하고(all이면 모두), 바꾼 뒤 JSON이 깨지면 멈춰요.
// JSON 파일은 from이 든 글자열(문장 전체) 안에서만 바꾸고, 되돌릴 때 쓰려고 [바꾸기 전 문장, 바꾼 뒤 문장] 짝을 함께 돌려줘요.
export function replaceText(file, raw, from, to, all) {
  if (file.endsWith('.json')) {
    const f = encFor(file, from);
    const spans = f ? scanStrings(raw, lit => lit.includes(f)).filter(s => typeof s.value === 'string' && s.value.includes(from)) : [];
    const n = spans.reduce((k, s) => k + s.value.split(from).length - 1, 0);
    if (n === 0) throw GONE();
    if (n > 1 && !all) throw MANY(n);
    let out = '', last = 0;
    const pairs = [];
    for (const s of spans) {
      const nv = s.value.split(from).join(to);
      out += raw.slice(last, s.a) + JSON.stringify(nv);
      last = s.b;
      pairs.push([s.value, nv]);
    }
    out += raw.slice(last);
    try { JSON.parse(out); } catch { throw BROKEN(); }
    return { out, pairs };
  }
  const f = encFor(file, from), t = encFor(file, to);
  const n = f ? raw.split(f).length - 1 : 0;
  if (n === 0) throw GONE();
  if (n > 1 && !all) throw MANY(n);
  return { out: raw.split(f).join(t), pairs: [[from, to]] };
}

// 반영했던 것을 되돌려요. JSON이면 ‘바꾼 뒤 문장’과 똑같은 글자열을 찾아 ‘바꾸기 전 문장’으로 돌려놓아요.
export function revertText(file, raw, pairs, all) {
  if (!file.endsWith('.json')) {
    let out = raw;
    for (const [before, after] of pairs) out = replaceText(file, out, after, before, all).out;
    return out;
  }
  const want = new Map();
  for (const [before, after] of pairs) {
    const w = want.get(after) || { before, k: 0 };
    w.k += 1;
    want.set(after, w);
  }
  const edits = [];
  for (const [after, w] of want) {
    const head = encFor(file, after).slice(0, 40);
    const spans = scanStrings(raw, lit => lit.includes(head)).filter(s => s.value === after);
    if (spans.length !== w.k) throw new Stop('그사이 이 문장이 다시 바뀌어서 저절로 되돌릴 수 없어요. 카드 파일을 직접 확인해 주세요.', 409, 'gone');
    for (const s of spans) edits.push({ a: s.a, b: s.b, text: JSON.stringify(w.before) });
  }
  edits.sort((x, y) => x.a - y.a);
  let out = '', last = 0;
  for (const e of edits) { out += raw.slice(last, e.a) + e.text; last = e.b; }
  out += raw.slice(last);
  try { JSON.parse(out); } catch { throw BROKEN(); }
  return out;
}

// 고칠 말이 들어 있는 문장을 찾아요. JSON이면 그 말을 품은 글자열 전체, HTML이면 앞뒤 한 토막.
export function sentencesWith(file, raw, text, max = 4) {
  const f = encFor(file, text);
  const out = [];
  if (!f) return out;
  let i = raw.indexOf(f);
  while (i >= 0 && out.length < max) {
    if (file.endsWith('.json')) {
      let a = i;
      while (a > 0 && !(raw[a - 1] === '"' && raw[a - 2] !== '\\')) a--;
      let b = i + f.length;
      while (b < raw.length && !(raw[b] === '"' && raw[b - 1] !== '\\')) b++;
      try { out.push(JSON.parse('"' + raw.slice(a, b) + '"')); } catch { out.push(String(text)); }
    } else {
      const piece = raw.slice(Math.max(0, i - 300), i + f.length + 300)
        .replace(/<[^>]*>/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/\s+/g, ' ');
      const k = piece.indexOf(String(text));
      out.push(k >= 0 ? piece.slice(Math.max(0, k - 90), k + String(text).length + 90).trim() : String(text));
    }
    i = raw.indexOf(f, i + f.length);
  }
  return out;
}

// ---------- 검수 기록 파일 ----------
// { v: 1, about: '...', cards: { 카드id: { lines: [ {id, date, q, what, kind, who, second, from, to, text} ] } },
//   shorts: { 편id: { lines: [ {id, date, beat, g, kind, what, from, to, who, srcs, text} ] } },
//   scenes: { 장면id: { lines: [ 한 장면과 같은 모양 ] } } }   ← 2026-12-10 장면 카드 검수(sc.js)가 더함 · Claude
// kind: 'edit'(고침) | 'confirm'(지금 문장이 맞다고 확인) · 한 장면은 'both'(두 가지를 함께 적음) | 'wording'(표현만 다듬음)도 있어요

const ABOUT = '전공자 검수 기록이에요. 검수 서버(worker/review)가 승인할 때마다 고쳐 써요. 손으로 고칠 때는 이 모양을 지켜 주세요.';

function readReviews(raw) {
  let o = null;
  if (raw) {
    try { o = JSON.parse(raw); } catch { throw new Stop('검수 기록 파일(site/data/reviews.json)의 형식이 깨져 있어요. 먼저 그 파일을 고쳐 주세요.', 500, 'reviews-broken'); }
  }
  if (!o || typeof o !== 'object' || Array.isArray(o)) o = {};
  const out = { v: 1, about: ABOUT, cards: (o.cards && typeof o.cards === 'object') ? o.cards : {} };
  // 한 장면(휴대폰 영상) 검수 기록도 같은 파일에 둬요. 카드 쪽을 고칠 때 지워지지 않게 그대로 옮겨 적어요.
  if (o.shorts && typeof o.shorts === 'object' && !Array.isArray(o.shorts)) out.shorts = o.shorts;
  // 2026-12-10 · 지훈님 07:40 '검수 기능을 지난번처럼 틀로' · 장면 카드 검수 기록(scenes)도 같은 파일에 두고, 다른 쪽을 고칠 때 지워지지 않게 옮겨 적어요(Claude)
  if (o.scenes && typeof o.scenes === 'object' && !Array.isArray(o.scenes)) out.scenes = o.scenes;
  return out;
}

const dumpReviews = o => JSON.stringify(o, null, 1) + '\n';

export function addLine(raw, card, line) {
  const o = readReviews(raw);
  const c = o.cards[card] = o.cards[card] || { lines: [] };
  c.lines = (Array.isArray(c.lines) ? c.lines : []).filter(x => x.id !== line.id);
  c.lines.push(line);
  return dumpReviews(o);
}

export function removeLine(raw, card, id) {
  const o = readReviews(raw);
  const c = o.cards[card];
  if (c) {
    c.lines = (Array.isArray(c.lines) ? c.lines : []).filter(x => x.id !== id);
    if (!c.lines.length) delete o.cards[card];
  }
  return dumpReviews(o);
}

// 한 장면 기록(편마다)
export function addShortLine(raw, id, line) {
  const o = readReviews(raw);
  const all = o.shorts = o.shorts || {};
  const c = all[id] = all[id] || { lines: [] };
  c.lines = (Array.isArray(c.lines) ? c.lines : []).filter(x => x.id !== line.id);
  c.lines.push(line);
  return dumpReviews(o);
}

export function removeShortLine(raw, id, lineId) {
  const o = readReviews(raw);
  const c = o.shorts && o.shorts[id];
  if (c) {
    c.lines = (Array.isArray(c.lines) ? c.lines : []).filter(x => x.id !== lineId);
    if (!c.lines.length) delete o.shorts[id];
  }
  return dumpReviews(o);
}

// 장면 카드 기록(장면 카드 한 장마다) · 2026-12-10 · 지훈님 07:40 '검수 기능을 지난번처럼 틀로' · Claude
export function addSceneLine(raw, id, line) {
  const o = readReviews(raw);
  const all = o.scenes = o.scenes || {};
  const c = all[id] = all[id] || { lines: [] };
  c.lines = (Array.isArray(c.lines) ? c.lines : []).filter(x => x.id !== line.id);
  c.lines.push(line);
  return dumpReviews(o);
}

export function removeSceneLine(raw, id, lineId) {
  const o = readReviews(raw);
  const c = o.scenes && o.scenes[id];
  if (c) {
    c.lines = (Array.isArray(c.lines) ? c.lines : []).filter(x => x.id !== lineId);
    if (!c.lines.length) delete o.scenes[id];
  }
  return dumpReviews(o);
}
