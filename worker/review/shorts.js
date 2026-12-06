// 한 장면(site/m/play.html)의 SHORTS 자료를 읽고, 자막 한 줄을 고치는 일
//
// play.html 안의 `const SHORTS = [ ... ]`는 자바스크립트 글이에요. 이 파일은 그 글을 실행하지 않고 낱낱이 읽어서
// 편(id)마다 자막(beats[].t)과 근거 목록의 자막 글(basis[].q)이 파일의 어디에 있는지 찾아요.
// 고칠 때는 그 글자열 두 곳만 바꾸고, 바꾼 뒤 다시 읽어 봐서 모양이 그대로인지 확인해요.
import { Stop } from './util.js';

export const PLAY = 'site/m/play.html';

const BROKEN = () => new Stop('play.html의 SHORTS 목록을 읽지 못했어요. 파일 모양이 바뀌었는지 확인해 주세요.', 500, 'shorts');
const GONE = () => new Stop('그사이 자막이 바뀌었어요. 새로 고침해서 지금 자막으로 다시 해 주세요.', 409, 'gone');

// ---------- 글자 맞추기 ----------
// 자막에는 줄바꿈을 막는 빈칸(U+00A0)이나 보이지 않는 글자(U+2060 등)가 섞여 있어요. 비교할 때는 그런 글자를 무시해요.
const INVIS = /[⁠​-‍﻿­]/g;
export const norm = s => String(s == null ? '' : s).replace(INVIS, '').replace(/[\s ]+/g, ' ').trim();
const reEsc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export function looseRe(mark) {
  const chars = [...norm(mark)];
  if (!chars.length) return null;
  return new RegExp(chars.map(c => (c === ' ' ? '[\\s\\u00a0]+' : reEsc(c))).join('[\\u2060\\u200b-\\u200d\\ufeff\\u00ad]*'), 'g');
}
// text 안에서 mark(빈칸·보이지 않는 글자는 느슨하게)가 있는 자리들 [시작, 끝]
export function looseFind(text, mark) {
  const re = looseRe(mark);
  if (!re) return [];
  const out = [];
  let m;
  while ((m = re.exec(String(text))) && out.length < 20) {
    out.push([m.index, m.index + m[0].length]);
    if (!m[0].length) re.lastIndex++;
  }
  return out;
}
const looseReplace = (text, mark, to) => {
  const spans = looseFind(text, mark);
  let out = '', last = 0;
  for (const [a, b] of spans) { out += text.slice(last, a) + to; last = b; }
  return { out: out + text.slice(last), n: spans.length };
};

// ---------- 자바스크립트 글 읽기 ----------
function decodeJs(body) {
  if (!body.includes('\\')) return body;
  let out = '';
  for (let i = 0; i < body.length; i++) {
    const c = body[i];
    if (c !== '\\') { out += c; continue; }
    const d = body[++i];
    if (d === 'n') out += '\n';
    else if (d === 'r') out += '\r';
    else if (d === 't') out += '\t';
    else if (d === 'b') out += '\b';
    else if (d === 'f') out += '\f';
    else if (d === 'v') out += '\v';
    else if (d === '0') out += '\0';
    else if (d === 'x') { out += String.fromCharCode(parseInt(body.substr(i + 1, 2), 16)); i += 2; }
    else if (d === 'u' && body[i + 1] === '{') { const e = body.indexOf('}', i); out += String.fromCodePoint(parseInt(body.slice(i + 2, e), 16)); i = e; }
    else if (d === 'u') { out += String.fromCharCode(parseInt(body.substr(i + 1, 4), 16)); i += 4; }
    else if (d === '\r') { if (body[i + 1] === '\n') i++; }
    else if (d === '\n' || d === ' ' || d === ' ') { /* 줄 잇기 */ }
    else out += d;
  }
  return out;
}

// 글자열을 파일에 적는 모양으로(따옴표는 원래 것 그대로)
export function encodeJs(v, q) {
  let s = '';
  for (const ch of String(v)) {
    if (ch === '\\') s += '\\\\';
    else if (ch === q) s += '\\' + q;
    else if (ch === '\n') s += '\\n';
    else if (ch === '\r') s += '\\r';
    else if (ch === ' ') s += '\\u2028';
    else if (ch === ' ') s += '\\u2029';
    else s += ch;
  }
  // 글 안에 </script 같은 것이 있어도 HTML이 깨지지 않게
  return q + s.replace(/<(?=[\/!])/g, '\\x3c') + q;
}

const SPACE = new Set([' ', '\t', '\n', '\r', ' ', '﻿', ' ', ' ', '\v', '\f']);
const PUNC = '{}[](),:;';
function lexer(src, pos) {
  const n = src.length;
  let i = pos;
  return () => {
    for (;;) {
      if (i >= n) return { k: 'eof', a: n, b: n };
      const c = src[i];
      if (SPACE.has(c)) { i++; continue; }
      if (c === '/' && src[i + 1] === '/') { const e = src.indexOf('\n', i); i = e < 0 ? n : e + 1; continue; }
      if (c === '/' && src[i + 1] === '*') { const e = src.indexOf('*/', i + 2); i = e < 0 ? n : e + 2; continue; }
      break;
    }
    const a = i, c = src[i];
    if (c === "'" || c === '"' || c === '`') {
      let j = i + 1;
      while (j < n && src[j] !== c) { if (src[j] === '\\') j++; j++; }
      if (j >= n) throw BROKEN();
      i = j + 1;
      const body = src.slice(a + 1, j);
      if (c === '`' && body.includes('${')) return { k: 'w', a, b: i, v: src.slice(a, i) };
      return { k: 's', a, b: i, q: c, v: decodeJs(body) };
    }
    if (PUNC.includes(c)) { i++; return { k: 'p', c, a, b: i }; }
    let j = i;
    while (j < n && !SPACE.has(src[j]) && !PUNC.includes(src[j]) && src[j] !== "'" && src[j] !== '"' && src[j] !== '`') j++;
    if (j === i) j = i + 1;
    i = j;
    return { k: 'w', a, b: j, v: src.slice(a, j) };
  };
}

function parseArrayAt(src, at) {
  const next = lexer(src, at);
  let tok = next();
  const take = () => { const t = tok; tok = next(); return t; };
  const isP = (t, c) => t.k === 'p' && t.c === c;
  const isEnd = t => t.k === 'eof' || isP(t, ',') || isP(t, ']') || isP(t, '}');
  function value() {
    const t = tok;
    if (isP(t, '[')) {
      take();
      const items = [];
      while (!isP(tok, ']')) {
        if (tok.k === 'eof') throw BROKEN();
        items.push(value());
        if (isP(tok, ',')) take(); else if (!isP(tok, ']')) throw BROKEN();
      }
      return { k: 'arr', a: t.a, b: take().b, items };
    }
    if (isP(t, '{')) {
      take();
      const props = [];
      while (!isP(tok, '}')) {
        const kt = take();
        if (kt.k === 'eof' || kt.k === 'p') throw BROKEN();
        if (isP(tok, ':')) { take(); props.push({ key: kt.v, v: value() }); }
        else props.push({ key: kt.v, v: { k: 'x', a: kt.a, b: kt.b } });
        if (isP(tok, ',')) take(); else if (!isP(tok, '}')) throw BROKEN();
      }
      return { k: 'obj', a: t.a, b: take().b, props };
    }
    const first = take();
    if (first.k === 'eof') throw BROKEN();
    if (first.k === 's' && isEnd(tok)) return first;
    let depth = 0, last = first;
    if (first.k === 'p' && '([{'.includes(first.c)) depth++;
    while (depth > 0 || !isEnd(tok)) {
      if (tok.k === 'eof') throw BROKEN();
      if (tok.k === 'p' && '([{'.includes(tok.c)) depth++;
      if (tok.k === 'p' && ')]}'.includes(tok.c)) depth--;
      last = take();
    }
    return { k: 'x', a: first.a, b: last.b };
  }
  return value();
}

const prop = (o, key) => {
  if (!o || o.k !== 'obj') return undefined;
  const p = o.props.find(x => x.key === key);
  return p ? p.v : undefined;
};
const str = n => (n && n.k === 's' ? n.v : '');

// play.html 글 전체 → 편 목록
export function parseShorts(src) {
  const m = /const\s+SHORTS\s*=\s*\[/.exec(src);
  if (!m) throw BROKEN();
  const arr = parseArrayAt(src, m.index + m[0].length - 1);
  if (arr.k !== 'arr') throw BROKEN();
  const out = [];
  for (const o of arr.items) {
    if (o.k !== 'obj') continue;
    const id = str(prop(o, 'id'));
    if (!id) continue;
    const media = {};
    const mo = prop(o, 'media');
    if (mo && mo.k === 'obj') {
      for (const p of mo.props) media[p.key] = { type: str(prop(p.v, 'type')), src: str(prop(p.v, 'src')), poster: str(prop(p.v, 'poster')) };
    }
    const bn = prop(o, 'beats');
    const beats = (bn && bn.k === 'arr' ? bn.items : []).map(b => {
      const t = prop(b, 't'), g = prop(b, 'g');
      const gv = g && g.k === 'x' ? Number(src.slice(g.a, g.b)) : NaN;
      return {
        t: str(t), tok: t && t.k === 's' ? t : null, g: Number.isFinite(gv) ? gv : null, m: str(prop(b, 'm')),
        verse: !!prop(b, 'verse') && src.slice(prop(b, 'verse').a, prop(b, 'verse').b) === 'true',
        ask: !!prop(b, 'q') && src.slice(prop(b, 'q').a, prop(b, 'q').b) === 'true',
        ref: str(prop(b, 'ref'))
      };
    });
    const sn = prop(o, 'basis');
    const basis = (sn && sn.k === 'arr' ? sn.items : []).map(x => {
      const g = prop(x, 'g'), q = prop(x, 'q');
      const gv = g && g.k === 'x' ? Number(src.slice(g.a, g.b)) : NaN;
      return { g: Number.isFinite(gv) ? gv : null, q: str(q), tok: q && q.k === 's' ? q : null };
    });
    out.push({ id, title: str(prop(o, 'title')), kick: str(prop(o, 'kick')), node: o, media, beats, basis });
  }
  return out;
}

const thumbOf = s => {
  const b = s.beats[0];
  const md = b && s.media[b.m];
  if (!md) return '';
  return md.type === 'img' ? md.src : md.poster || '';
};

// 화면에 보여 줄 만큼만(제목, 첫 컷 그림, 자막)
export function shortsSummary(src) {
  return parseShorts(src).map(s => ({
    id: s.id, title: s.title, kick: s.kick, thumb: thumbOf(s),
    beats: s.beats.map(b => ({ t: b.t, g: b.g, verse: b.verse, ask: b.ask, ref: b.ref }))
  }));
}

function findBeat(src, id, beat) {
  const list = parseShorts(src);
  const s = list.find(x => x.id === id);
  if (!s) throw new Stop(`play.html에서 ‘${id}’ 편을 찾지 못했어요.`, 404, 'gone');
  const b = s.beats[beat];
  if (!b || !b.tok) throw new Stop(`‘${s.title}’ 편에서 자막 ${beat + 1}을 찾지 못했어요.`, 404, 'gone');
  const bs = b.g != null ? s.basis.find(x => x.g === b.g && x.tok) : null;
  return { list, s, b, bs };
}

// 다른 글자열(요약, 알고 보면, 근거 설명 …)에 옛 말이 남아 있는지: 운영자에게 알려 주려고
function leftovers(src, s, skip, mark) {
  if (!mark) return [];
  const out = [];
  const walk = (n, path) => {
    if (!n) return;
    if (n.k === 's') {
      if (!skip.has(n.a) && looseFind(n.v, mark).length) out.push({ where: path, text: n.v.length > 140 ? n.v.slice(0, 140) + '…' : n.v });
      return;
    }
    if (n.k === 'arr') n.items.forEach((x, i) => walk(x, `${path}[${i}]`));
    if (n.k === 'obj') n.props.forEach(p => walk(p.v, path ? `${path}.${p.key}` : p.key));
  };
  walk(s.node, '');
  return out.slice(0, 12);
}

const WHERE = { sum: '요약', line: '한 줄', facts: '알고 보면', basis: '근거', ai: 'AI 설명', sources: '자료', links: '링크', cred: '출처 표기', review: '검토 상태' };
export const whereText = w => {
  const m = /^(\w+)(?:\[(\d+)\])?(?:\.(\w+))?/.exec(w || '');
  if (!m) return w;
  return `${WHERE[m[1]] || m[1]}${m[2] != null ? ` ${Number(m[2]) + 1}` : ''}${m[3] === 't' && m[1] === 'basis' ? ' 설명' : ''}`;
};

// 자막 하나를 고쳐요.
//  edit = { kind: 'mark', mark, to }  : 자막 안의 mark(느슨하게 맞춤)를 to로
//  edit = { kind: 'full', from, to }  : 자막 전체를 to로(from은 운영자가 본 지금 자막)
// 근거 목록(basis)의 같은 자막 글도 함께 고쳐요. 되돌릴 때 쓰는 짝(pairs)을 함께 돌려줘요.
export function applyCaption(src, id, beat, edit) {
  const { list, s, b, bs } = findBeat(src, id, beat);
  const cur = b.t;
  let next;
  if (edit.kind === 'mark') {
    const r = looseReplace(cur, edit.mark, edit.to);
    if (!r.n) throw new Stop(`자막 ${beat + 1}에서 고칠 말(‘${norm(edit.mark)}’)을 찾지 못했어요. 그사이 자막이 바뀌었을 수 있어요.`, 409, 'gone');
    next = r.out;
  } else {
    if (norm(cur) !== norm(edit.from)) throw GONE();
    next = String(edit.to);
  }
  if (!norm(next)) throw new Stop('고칠 자막이 비어 있어요.');
  if (next === cur) throw new Stop('고칠 자막이 지금 자막과 같아요.');
  const edits = [{ a: b.tok.a, b: b.tok.b, text: encodeJs(next, b.tok.q) }];
  const pairs = [{ at: 'beat', before: cur, after: next }];
  let basisNote = '';
  if (bs) {
    let q2 = null;
    if (edit.kind === 'mark') {
      const r = looseReplace(bs.q, edit.mark, edit.to);
      if (r.n) q2 = r.out;
    } else {
      const head = looseFind(bs.q, cur).find(x => x[0] === 0);
      if (head) q2 = norm(next) + bs.q.slice(head[1]);
    }
    if (q2 != null && q2 !== bs.q) {
      edits.push({ a: bs.tok.a, b: bs.tok.b, text: encodeJs(q2, bs.tok.q) });
      pairs.push({ at: 'basis', g: b.g, before: bs.q, after: q2 });
    } else if (q2 == null) basisNote = '근거 목록(자세히)의 자막 글은 모양이 달라서 그대로 두었어요.';
  }
  edits.sort((x, y) => x.a - y.a);
  let out = '', last = 0;
  for (const e of edits) { out += src.slice(last, e.a) + e.text; last = e.b; }
  out += src.slice(last);
  // 고친 뒤 다시 읽어 봐요: 편 수, 자막 수가 같고, 고친 자막이 그대로 들어갔는지
  const again = parseShorts(out);
  const s2 = again.find(x => x.id === id);
  if (again.length !== list.length || !s2 || s2.beats.length !== s.beats.length || s2.beats[beat].t !== next) {
    throw new Stop('고친 뒤 play.html 모양이 깨질 것 같아서 멈췄어요.', 500, 'broken');
  }
  const skip = new Set([b.tok.a, ...(bs && bs.tok ? [bs.tok.a] : [])]);
  const left = edit.kind === 'mark' ? leftovers(src, s, skip, edit.mark).map(x => ({ where: whereText(x.where), text: x.text })) : [];
  return { out, pairs, from: cur, to: next, left, basisNote, title: s.title, g: b.g };
}

// 반영했던 것을 되돌려요: 지금 글자열이 ‘바꾼 뒤 글’과 같을 때만 ‘바꾸기 전 글’로 돌려놓아요.
export function revertCaption(src, id, beat, pairs) {
  const { list, s, b } = findBeat(src, id, beat);
  const edits = [];
  for (const p of pairs || []) {
    if (p.at === 'beat') {
      if (b.t !== p.after) throw new Stop('그사이 이 자막이 다시 바뀌어서 저절로 되돌릴 수 없어요. play.html을 직접 확인해 주세요.', 409, 'gone');
      edits.push({ a: b.tok.a, b: b.tok.b, text: encodeJs(p.before, b.tok.q) });
    } else if (p.at === 'basis') {
      const bs = s.basis.find(x => x.g === p.g && x.tok);
      if (!bs || bs.q !== p.after) continue; // 근거 목록은 그사이 손으로 고쳤으면 그대로 둬요
      edits.push({ a: bs.tok.a, b: bs.tok.b, text: encodeJs(p.before, bs.tok.q) });
    }
  }
  if (!edits.length) throw new Stop('되돌릴 곳을 찾지 못했어요.', 409, 'gone');
  edits.sort((x, y) => x.a - y.a);
  let out = '', last = 0;
  for (const e of edits) { out += src.slice(last, e.a) + e.text; last = e.b; }
  out += src.slice(last);
  const again = parseShorts(out);
  if (again.length !== list.length) throw new Stop('되돌린 뒤 play.html 모양이 깨질 것 같아서 멈췄어요.', 500, 'broken');
  return out;
}
