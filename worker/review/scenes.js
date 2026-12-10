// 장면 카드(site/bible/data/scenes/*.json)를 읽고, 문장 하나를 고치는 일
// 2026-12-10 · 지훈님 07:40 '검수 문제는 검수 기능을 지난번처럼 틀로 만들어 놓읍시다' · Claude
//
// 장 파일 하나에 장면 카드 여러 장이 들어 있어요(예: gen-001.json = 창세기 1장의 장면 1~7).
// 장면 id는 '<장 key>-<장면 번호>'예요(예: gen-001-3). 문장 번호(beat)는 sceneBeats()의 차례이고,
// 사이트의 site/bible/js/scenes.js(sceneBeats)와 차례가 꼭 같아야 해요. 한쪽을 고치면 다른 쪽도 함께 고쳐요.
// 고칠 때는 그 문장 하나만 바꾸고 JSON.stringify(자료, null, 1) + '\n' 으로 다시 써요(장 파일도 처음부터 이 꼴로 적어 둬요).
import { Stop } from './util.js';
import { looseFind, norm } from './shorts.js';

export const SCENES_DIR = 'site/bible/data/scenes/'; // GitHub 안의 자리
export const SCENES_WEB = '/bible/data/scenes/';     // 배포된 사이트의 주소

const GONE = () => new Stop('그사이 문장이 바뀌었어요. 새로 고침해서 지금 문장으로 다시 해 주세요.', 409, 'gone');
const BROKEN = () => new Stop('장면 카드 파일의 형식이 깨져 있어요. 파일을 먼저 확인해 주세요.', 500, 'scenes');

// 'gen-001-3' → 'gen-001'
export function chapterOfScene(id) {
  const m = /^([0-9a-z]{3}-\d{3})-\d{1,2}$/.exec(String(id || ''));
  return m ? m[1] : '';
}
export const sceneFile = id => SCENES_DIR + chapterOfScene(id) + '.json';

// 문장 차례 — site/bible/js/scenes.js 의 sceneBeats 와 같아요
export function sceneBeats(sc) {
  const out = [];
  const push = (arr, where, g) =>
    (Array.isArray(arr) ? arr : []).forEach((t, i) => out.push({ t: String(t), where: `${where}[${i}]`, g: Array.isArray(g) ? g : [] }));
  push(sc.lead && sc.lead.s, 'lead.s', sc.lead && sc.lead.g);
  const p = sc.pic || {};
  (p.keys || []).forEach((k, ki) => push(k.s, `pic.keys[${ki}].s`, p.g));
  push(p.cap, 'pic.cap', p.g);
  if (p.zoom) {
    (p.zoom.items || []).forEach((it, ii) => push(it.s, `pic.zoom.items[${ii}].s`, p.zoom.g));
    push(p.zoom.cap, 'pic.zoom.cap', p.zoom.g);
  }
  (sc.parts || []).forEach((pt, pi) => {
    if (pt.k === 'sec') (pt.blocks || []).forEach((b, bi) => push(b.s, `parts[${pi}].blocks[${bi}].s`, b.g));
    else if (Array.isArray(pt.s)) push(pt.s, `parts[${pi}].s`, pt.g);
  });
  return out;
}

const parseJson = t => { try { return JSON.parse(t); } catch (e) { throw BROKEN(); } };
const dump = doc => JSON.stringify(doc, null, 1) + '\n';

// index.json → 장면 목록(제목, 어느 장, 어느 파일)
export function indexSummary(text) {
  const o = parseJson(text);
  const list = [];
  for (const [ck, c] of Object.entries((o && o.chapters) || {})) {
    for (const s of (c && c.scenes) || []) {
      if (!s || !s.id) continue;
      list.push({ id: String(s.id), title: String(s.title || s.id), kick: `${c.label || ck} ${s.ref || ''}`.trim(), chapter: String(c.key || chapterOfScene(s.id)), file: String(c.file || ''), thumb: '' });
    }
  }
  return list;
}

// 장 파일 → 장면마다 문장(검수 칸·운영자 화면에 보여 줄 만큼)
export function chapterSummary(text) {
  const doc = parseJson(text);
  return ((doc && doc.scenes) || []).map(sc => ({
    id: String(sc.id), title: String(sc.title || ''), kick: String(sc.kick || ''),
    thumb: sc.pic && sc.pic.src ? '/bible/' + sc.pic.src : '',
    beats: sceneBeats(sc).map(b => ({ t: b.t, g: b.g.length ? b.g[0] : null, gs: b.g, where: b.where }))
  }));
}

// 'parts[2].blocks[1].s[0]' 자리의 [배열, 번호]
function resolve(sc, where) {
  const toks = [];
  String(where).replace(/([A-Za-z]+)|\[(\d+)\]/g, (m, name, idx) => { toks.push(name != null ? name : Number(idx)); return m; });
  if (toks.length < 2 || typeof toks[toks.length - 1] !== 'number') throw BROKEN();
  let cur = sc;
  for (let i = 0; i < toks.length - 1; i++) {
    cur = cur == null ? undefined : cur[toks[i]];
    if (cur == null) throw GONE();
  }
  const last = toks[toks.length - 1];
  if (!Array.isArray(cur) || last >= cur.length) throw GONE();
  return [cur, last];
}

function findScene(doc, id) {
  const sc = ((doc && doc.scenes) || []).find(x => x && x.id === id);
  if (!sc) throw new Stop(`장면 카드 파일에서 ‘${id}’ 장면을 찾지 못했어요.`, 404, 'gone');
  return sc;
}

// 같은 카드의 다른 글(출처 설명, 그림 이용 조건 …)에 옛 말이 남아 있는지: 운영자에게 알려 주려고
function leftovers(sc, mark, skipWhere) {
  const out = [];
  const walk = (v, path) => {
    if (out.length >= 12) return;
    if (typeof v === 'string') {
      if (path !== skipWhere && looseFind(v, mark).length) out.push({ where: path, text: v.length > 140 ? v.slice(0, 140) + '…' : v });
      return;
    }
    if (Array.isArray(v)) v.forEach((x, i) => walk(x, `${path}[${i}]`));
    else if (v && typeof v === 'object') for (const k of Object.keys(v)) walk(v[k], path ? `${path}.${k}` : k);
  };
  walk(sc, '');
  return out;
}

// 문장 하나를 고쳐요.
//  edit = { kind: 'mark', mark, to }  : 문장 안의 mark(느슨하게 맞춤)를 to로
//  edit = { kind: 'full', from, to }  : 문장 전체를 to로(from은 운영자가 본 지금 문장)
export function applySentence(src, id, beat, edit) {
  const doc = parseJson(src);
  const sc = findScene(doc, id);
  const beats = sceneBeats(sc);
  const b = beats[beat];
  if (!b) throw new Stop(`‘${sc.title}’ 카드에서 문장 ${beat + 1}을 찾지 못했어요.`, 404, 'gone');
  const [arr, i] = resolve(sc, b.where);
  const cur = String(arr[i]);
  let next;
  if (edit.kind === 'mark') {
    const spans = looseFind(cur, edit.mark);
    if (!spans.length) throw new Stop(`문장 ${beat + 1}에서 고칠 말(‘${norm(edit.mark)}’)을 찾지 못했어요. 그사이 문장이 바뀌었을 수 있어요.`, 409, 'gone');
    let o = '', last = 0;
    for (const [a, z] of spans) { o += cur.slice(last, a) + edit.to; last = z; }
    next = o + cur.slice(last);
  } else {
    if (norm(cur) !== norm(edit.from)) throw GONE();
    next = String(edit.to);
  }
  if (!norm(next)) throw new Stop('고칠 문장이 비어 있어요.');
  if (next === cur) throw new Stop('고칠 문장이 지금 문장과 같아요.');
  arr[i] = next;
  const out = dump(doc);
  // 고친 뒤 다시 읽어 봐요: 장면 수·문장 수가 같고, 고친 문장이 그대로 들어갔는지
  const again = parseJson(out);
  const sc2 = (again.scenes || []).find(x => x && x.id === id);
  const b2 = sc2 ? sceneBeats(sc2) : [];
  if ((again.scenes || []).length !== (doc.scenes || []).length || b2.length !== beats.length || !b2[beat] || b2[beat].t !== next) {
    throw new Stop('고친 뒤 장면 카드 파일 모양이 깨질 것 같아서 멈췄어요.', 500, 'broken');
  }
  const left = edit.kind === 'mark' ? leftovers(sc, edit.mark, b.where) : [];
  return { out, pairs: [{ at: b.where, before: cur, after: next }], from: cur, to: next, left, basisNote: '', title: sc.title, g: b.g.length ? b.g[0] : null };
}

// 반영했던 것을 되돌려요: 지금 글이 ‘바꾼 뒤 글’과 같을 때만 ‘바꾸기 전 글’로 돌려놓아요.
export function revertSentence(src, id, beat, pairs) {
  const doc = parseJson(src);
  const sc = findScene(doc, id);
  let n = 0;
  for (const p of pairs || []) {
    const [arr, i] = resolve(sc, p.at);
    if (String(arr[i]) !== p.after) throw new Stop('그사이 이 문장이 다시 바뀌어서 저절로 되돌릴 수 없어요. 장면 카드 파일을 직접 확인해 주세요.', 409, 'gone');
    arr[i] = p.before; n++;
  }
  if (!n) throw new Stop('되돌릴 곳을 찾지 못했어요.', 409, 'gone');
  return dump(doc);
}
