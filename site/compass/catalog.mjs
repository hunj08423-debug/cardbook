// 홈페이지의 공개 목록과 각 장의 본문을 조합한다. 검수 대기 자료는 읽지 않는다.
// 지도에 이미 자리 잡은 묶음의 위치만 고정한다. 새 묶음은 홈페이지 차례대로 뒤에 붙는다.
const layout = {
  christmas: ["advent","markets","lights","custom","craft","creche","silent","eve","xmastable","easteuro","winterread","bethlehem","madonna","nightart","epiphany","orthcal"],
  easter: ["passion","shrove","holyweek","eastereve","eastereggs"],
  art: ["hands","renaissance","baroque","glasslight","asiaart","earlyart"],
  word: ["books","keepers","oldbibles","illum","letters","bookhalls","libraries","printed","words","newbibles","biblebooks","digs","science"],
  abbey: ["houses","pilgrims","marian","saints","rome","cathedrals","stoneforest","monks","abbey"],
  east: ["orthodox","athos","balkan","rus","northsaints","orthsong","icons","iconbuy","holyland","egypt","eastmed","armenia","georgia","ethiopia"],
  reform: ["luther","geneva","conscience","dissent","newworld","moravian","wesley"],
  song: ["hymns","spirituals","oratorio","newsound"],
  story: ["classics","storybooks","eastlit"],
  care: ["rescue","care","witness"],
  korea: ["koreanbible","kbible2","koreaheart","koreanlove","koreacath","koreachapel","kchurch","koreashrine","kmuseum","ksong"]
};
const validID = id => typeof id === 'string' && /^[a-z0-9][a-z0-9-]*$/.test(id);
const webURL = url => /^https?:\/\//i.test(url || '') ? url : '';
const string = value => typeof value === 'string' ? value : '';

export function personalPhotos(list) {
  const result = new Map();
  for (const row of list.split(/\r?\n/)) {
    const [name, credit='', url=''] = row.split('|').map(s => s.trim());
    if (!name || name.startsWith('#')) continue;
    const file = /\.(jpe?g|png|webp|gif)$/i.test(name) ? name : name+'.jpg';
    const id = file.replace(/\.[^.]+$/, '');
    if (!validID(id)) continue;
    result.set(id, {file, cr:credit || '사진 출처를 아직 적지 않았어요', cru:webURL(url), alt:credit.split(' · ')[0]});
  }
  return result;
}

export async function loadCatalog({json, text, photo, warn=console.warn}) {
  const index = await json('index');
  const chapters = index.chapters.filter(ch => validID(ch.id));
  const [bodies, graph, dates, custom] = await Promise.all([
    Promise.all(chapters.map(ch => json('ch-'+ch.id))),
    json('hub-graph'), json('advent-windows'), text('img/my/list.txt')
  ]);
  const pictures = personalPhotos(custom);
  const groups = [], cards = [], live = new Map();
  const nodes = new Map(graph.nodes.map(n => [n.id,n]));
  const areas = new Map(graph.regions.map(r => [r.id,r.t]));
  for (const [i, ch] of chapters.entries()) {
    const body = bodies[i].cards;
    if (!body) throw Error('장 자료 없음 '+ch.id);
    const start = cards.length, number = groups.length+1;
    // 차례에 아직 적히지 않은 새 카드도 공개 색인과 본문 양쪽에 있어야 표시한다.
    const sets = new Set([...(layout[ch.id]||[]).filter(key=>ch.sets.includes(key)), ...ch.sets]);
    const ids = new Set([...[...sets].flatMap(k => index.sets[k]?.cards || []),
      ...Object.keys(index.cards).filter(id => index.cards[id].ch===ch.id)]);
    for (const id of ids) {
      const entry = index.cards[id];
      if (!validID(id) || !entry || entry.ch!==ch.id || live.has(id)) continue;
      const data = body[id];
      const set = index.sets[entry.set];
      if (!data || !set || set.ch!==ch.id || (data.id && data.id!==id)) {
        warn('목록과 본문 또는 묶음이 일치하지 않아 건너뜀 '+id);
        continue;
      }
      // 승인·되돌리기로 본문만 갱신되어도 옛 색인 문구가 덮어쓰지 않도록 한다.
      const c = {...entry, ...data}, n = nodes.get(id) || {};
      const title = string(c.t);
      if (!title) {warn('제목 없음 '+id);continue}
      const card = {
        아이디:id, 제목:title, 한마디:string(c.tag), 물음:string(c.q),
        '아이에게 묻는 말':string(c.kq), '곳과 때':string(c.by),
        갈래:number, 묶음:set.t, 묶음ID:entry.set,
        연도:n.year??null, 때:n.yearLabel||'', 지역:areas.get(n.region)||'', 장소:n.place_label||n.place||'',
        위도:n.lat??null, 경도:n.lon??null, 사진:null,
        '사진 설명':string(c.alt), '사진 출처':string(c.cr), '사진 출처 주소':webURL(c.cru),
        '본문 주소':'https://christculture.net/#c-'+id, '이어진 카드':[]
      };
      // 재배포가 제한된 사진은 수업 파일과 미리보기에서도 제외한다.
      const own = pictures.get(id);
      const restricted = cr => /무단.{0,12}(전재|배포)|재배포 금지|허락을 받아 씀|사이트에만/.test(cr);
      if (id!=='kch-underwood' && !restricted(c.cr) && !restricted(own?.cr) && c.compassPhoto!==false) {
        const image = await photo(id, own);
        if (image) {
          card.사진 = image.url;
          if (image.small) card.작은사진 = image.small;
          if (image.custom) {
            card['사진 설명'] = own.alt||title+' 사진';
            card['사진 출처'] = own.cr;
            card['사진 출처 주소'] = own.cru;
          }
        }
      }
      cards.push(card);
      live.set(id,card);
    }
    const count=cards.length-start;
    if (count) groups.push({번호:number,원래번호:ch.no,이름:ch.t,색:ch.color,소개:ch.intro,'카드 수':count,
      '대표 카드':live.get(ch.cover)?.갈래===number?ch.cover:cards[start].아이디});
  }
  if (!cards.length) throw Error('공개할 카드가 없습니다.');
  // 연결은 양쪽에 표시하고, 질문은 원문이 있는 방향에만 둔다.
  for (const {a,b,why} of graph.edges) {
    if (a===b || !live.has(a) || !live.has(b)) continue;
    for (const [from,to,question] of [[a,b,string(why)],[b,a,'']]) {
      const list=live.get(from)['이어진 카드'];
      const prev=list.find(item=>item.아이디===to);
      if (!prev) list.push({아이디:to,물음:question});
      else if (question) prev.물음=question;
    }
  }
  for (const c of cards) c['이어진 카드'].sort((a,b)=>
    Number(!!b.물음)-Number(!!a.물음) || (nodes.get(b.아이디)?.deg||0)-(nodes.get(a.아이디)?.deg||0)
    || a.아이디.localeCompare(b.아이디,'en'));
  return {
    version:1, 갈래:groups, 카드:cards,
    '날짜가 정해진 카드':dates.fixed.filter(d=>live.has(d.id)).map(d=>({날짜:d.date,카드:d.id,말:d.note})),
    '대림절에 먼저 보일 카드':dates.free.filter(id=>live.has(id))
  };
}

// 정적 미리보기에서도 같은 변환을 사용한다. 배포 전 생성된 목록이 없어도 별도 편집이 필요 없다.
export async function readSite() {
  const get=async path=>{
    const r=await fetch('../'+path,{cache:'no-cache'});
    if (!r.ok) throw Error(path+' '+r.status);
    return r;
  };
  return loadCatalog({
    json:async key=>(await get('data/'+key+'.json')).json(),
    text:async path=>(await get(path)).text(),
    photo:async (id,own)=>{
      if (own) {
        const url='../img/my/'+encodeURIComponent(own.file);
        if (await fetch(url,{method:'HEAD',cache:'no-cache'}).then(r=>r.ok,()=>false)) return {url,custom:true};
      }
      return {url:'../img/c/'+id+'.webp'};
    }
  });
}

// 영문판이 준비되면 동일 ID의 공개 카드에만 번역을 덧붙인다. 한국어 편집·삭제와 함께 반영한다.
export async function englishOverlay(base, json) {
  const index=await json('index');
  if (!index?.chapters || !index.cards) return null;
  const chapters=new Map(), details=new Map();
  for (const ch of index.chapters) {
    if (!validID(ch.id)) continue;
    chapters.set(ch.id,ch);
    const data=await json('ch-'+ch.id);
    if (data?.cards) details.set(ch.id,data.cards);
  }
  const result={};
  for (const c of base.카드) {
    const id=c.아이디, entry=index.cards[id];
    if (!entry || !details.get(entry.ch)?.[id]) continue;
    const body={...entry,...details.get(entry.ch)[id]};
    if (!string(body.t).trim() || !string(body.q).trim()) continue;
    result[id]={제목:body.t,물음:body.q,한마디:string(body.tag),'아이에게 묻는 말':string(body.kq)||body.q,
      '곳과 때':string(body.by),'사진 설명':string(body.alt)||body.t,
      '본문 주소':'https://christculture.net/en/#c-'+id,
      chapter:string(chapters.get(entry.ch)?.t),set:string(index.sets?.[entry.set]?.t)};
  }
  return Object.keys(result).length?result:null;
}
