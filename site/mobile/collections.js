'use strict';
// Integrated catalogue, mobile routes and reader handoff. No HTML from the source is executed.
let deepGroup='',exGroup='',savedContent=null,refreshTask=null,pending=null,release=null,checked=0,problem=false;
let viewCleanup=null,contentStatus='',lastViewedPage='',detailMedia={};
const cacheLabels=new Map();
const isReader=hash=>/^(deep|exhibit|bible)-/.test(hash);
const isReading=hash=>/^(c-|s-|i-|diagram-)/.test(hash)||isReader(hash);
function detailFor(hash){
 const dash=hash.indexOf('-'), kind=hash.slice(0,dash), id=hash.slice(dash+1);
 if(kind==='deep'&&Object.hasOwn(IX.deep,id)){
  const path=IX.deep[id];
  return {id,kind,path,url:original+path,title:IX.deepInfo[id]?.title||C[id].t,desc:C[id].tag,back:'depths',label:'깊이 읽기',reader:window.DeepReader}
 }
 if(kind==='bible'){
  const it=IX.bible.find(v=>v.id===id);
  if(it)return {...it,kind,back:'bible',label:'성경 이야기관',hall:'bible',path:'stories/'+id+'/index.html',reader:window.BibleReader}
 }
 if(kind==='exhibit')for(const h of IX.halls){
  const it=h.items.find(v=>v.id===id);
  if(it)return {...it,kind,back:'hall-'+h.id,label:h.title,hall:h.id,path:it.url.slice(original.length),reader:window.HallReader}
 }
 return null
}
const archMarks={
 siloam:'M8 39V24a16 16 0 0 1 32 0v15M15 39V24a9 9 0 0 1 18 0v15M4 39q5-4 10 0t10 0t10 0t10 0M24 8v7M12 13l5 5M36 13l-5 5M8 25h7m18 0h7',
 euraquilo:'M4 29q6 9 9 9h22q5-3 9-11L4 29Zm20-1V6m0 1 14 15H24M21 9 8 24h13M4 42q4-3 8 0t8 0 8 0 8 0 8 0',
 scrolls:'M12 6h22a5 5 0 0 1 5 5v5h-7V9q2-5 5-2M8 34V11q0-5 5-5m19 10v21q0 5-5 5H9q-5 0-5-8h21q0 7 4 7M14 15h12m-12 6h12m-12 6h8',
 shekel:'M24 7v32m-9 2h18M7 15l17-4 17 4M11 14 4 29h14zM37 14l-7 15h14ZM4 29q7 10 14 0m12 0q7 10 14 0',
 olive:'M9 40Q23 14 38 7M16 30Q1 24 8 10q14 8 8 20ZM24 18Q24 4 38 7m-16 17q11-11 21-5-6 10-21 5ZM28 30c8-7 15 2 6 9s-15-1-6-9Zm-5-8 5 8',
 cistern:'M16 7h16M19 7v8Q5 20 9 31t10 10h10q9 0 10-12t-10-14V7M10 24q6 5 13 0t15 0M10 31q6 5 13 0t15 0',
 kinnor:'M13 7Q3 20 11 33q13 13 26 0Q45 20 35 7M10 13h28M16 13v21m5-21v24m6-24v24m5-24v21M15 41h18',
 caesarea:'M22 9h5l3 23H18zM17 14h14M24 5v4M6 8l9 4M33 12l9-4M5 36q5-3 10 0t10 0 10 0 8 0M5 42q5-3 10 0t10 0 10 0 8 0',
 papyrus:'M22 42Q19 23 8 19q1 12 14 19M22 36q2-17 18-19-1 15-18 19Zm0 0V14M12 12q10-14 20 0l-10 4zM9 42h29',
 wineskin:'M17 9h13M19 9v9C7 22 7 40 23 41s17-19 5-23V9M17 15h14M14 25q-3 9 7 12',
 millstone:'M6 22a18 9 0 1 0 36 0 18 9 0 1 0-36 0zm0 0v9a18 9 0 1 0 36 0v-9M19 22a5 2.5 0 1 0 10 0 5 2.5 0 1 0-10 0Zm14-1V7h4v14',
 murex:'M31 38c-9 11-28-2-24-14 1-9 12-10 18-14l6-6 1 7 7 1-3 5 5 5-7 2 4 6-9 2 2 6ZM19 33c-10-2-6-16 3-13 8 2 5 11 0 10q-5-1-1-5',
 flatbread:'M4 24a20 14 0 1 0 40 0 20 14 0 1 0-40 0ZM14 19h2m7-4h3m6 6h2m-14 4h3m-11 3h1m13 3h3m-12 1h1',
 boat:'M4 20q20 5 40 0-5 14-20 14T4 20Zm10-6 12 15M25 14l10 13M5 40q4-4 9 0t10 0 10 0 9 0',
 fleece:'M8 27q-5-8 3-11-1-7 8-6 6-7 11 1 11-2 9 8 8 8-1 11-1 10-10 5-6 7-11 0-9 2-9-8ZM15 23q0-6 6-5m4 10q4 4 7-2',
 silver:'M24 4C18 15 11 23 11 30a13 13 0 0 0 26 0C37 23 30 15 24 4ZM17 29q-1 6 6 8',
 incense:'M9 25h30l-6 12H15zM18 37v5m12-5v5M16 19q-6-4 0-8m8 8q-6-5 0-9t0-7m8 16q-6-4 0-8'
};
function detailThumb(hash,cls='entry-art'){
 const d=detailFor(hash);if(!d)return '';
 if(d.kind==='deep'){
  const cover=IX.deepInfo[d.id]?.cover;
  return cover?'<span class="'+cls+'" data-image="'+d.id+'"><img loading="lazy" decoding="async" src="'+E(cover)+'" alt="" style="object-position:50% 26%"></span>':pic(d.id,cls)
 }
 if(detailMedia[hash])return '<span data-cover class="'+cls+'"><img alt="" loading="lazy" decoding="async" src="'+E(detailMedia[hash])+'"></span>';
 if(hash==='exhibit-sinai')return '<span class="'+cls+'">'+photo('egy-sinai')+'</span>';
 const curve=archMarks[d.id],fallback=curve?'<svg width="48" height="48" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="'+curve+'"/></svg>':I(d.kind==='bible'?'book':'arch',32);
 return '<span class="'+cls+' drawn">'+fallback+'</span>'
}
function entryRow(code,label=''){
 const a=detailFor(code);
 if(!a)return '';
 const target=a.kind==='bible'?`href="/stories/${E(a.id)}/" data-original-story="${E(a.id)}"`:`href="#${code}"`;
 return `<a class="entry" ${target}>${detailThumb(code)}<span class="entrytext"><small>${E(label||a.ref||a.meta||a.label)}</small><strong>${E(a.title)}</strong><span>${E(a.desc)}</span></span></a>`
}
const depthIds=()=>IX.chapters.flatMap(ch=>chapterCards(ch)).filter(id=>IX.deep[id]);
const depthTile=id=>`<a href="#deep-${id}" class="tile d-tile">${detailThumb("deep-"+id,"picture")}<h3>${E(IX.deepInfo[id]?.title||C[id].t)}</h3><span class="meta">${E(IX.deepInfo[id]?.set||IX.sets[C[id].set].k)}</span></a>`;
function highlights(){
 const featured=['sh-pretzel','egy-sinai','hand-adam',S[picks[0]].card,'gl-chartres','bq-angelus','bet-giotto','book-berry','house-chapelle','book-sinaiticus',...depthIds()];
 const a=Array.from(new Set(featured)).filter(id=>IX.deep[id]).slice(0,5);
 return a.length?'<section class="block">'+section('깊이 읽기','depths',Object.keys(IX.deep).length+'편 모두 보기')+group(a.map(depthTile),'rail cards')+'</section>':''
}
function filters(list,selected,kind){
 return '<div class="selector" role="group" aria-label="목록 분류">'+list.map(([id,t,n])=>`<button type="button" data-${kind}="${id}" aria-pressed="${id===selected}">${E(t)} <span>${n}</span></button>`).join('')+'</div>'
}
function depthCatalogue(){
 const all=depthIds(),chs=IX.chapters.map(ch=>[ch.id,ch.t,all.filter(id=>C[id].ch===ch.id).length]).filter(a=>a[2]);
 const featured=['sh-pretzel','egy-sinai','hand-adam','book-sinaiticus','gl-chartres','bq-angelus'];
 const chosen=deepGroup?all.filter(id=>C[id].ch===deepGroup):[...new Set([...featured.filter(k=>all.includes(k)),...all])];
 const selection=filters([['','전체',all.length],...chs],deepGroup,'depth');
 return pageWrap(heading('깊이 읽기','카드 속 장면을 찬찬히 살펴보고, 직접 해 보고, 내 생각을 남겨 보세요.')+selection+
 group(chosen.slice(0,limit).map(depthTile),'grid depthgrid')+more(chosen.length-limit),'catalogue')
}
function hallPage(h){
 const bible=h.id==='bible',intro={bible:'성경 속 한 장면을 따라가며 궁금한 곳을 펼쳐 보세요.',people:'질문을 품고 살았던 사람들의 서재를 찾아갑니다.',arch:'옛사람들이 쓰던 도구와 생활의 원리를 직접 살펴보세요.',rest:'한 장의 그림과 광야의 하늘 앞에 잠시 머물러 보세요.'};
 const groups=h.id==='arch'?[['labs','손으로 해 보기'],['scenes','장면과 그림']]:bible?[['main','본편'],['side','곁이야기']]:[];
 const is=(a,k)=>!k||(bible?(a.side?'side':'main'):a.group)===k;
 const items=h.items.filter(a=>is(a,exGroup));
 const selection=groups.length?filters([['','전체',h.items.length],...groups.map(([id,t])=>[id,t,h.items.filter(a=>is(a,id)).length])],exGroup,'exgroup'):'';
 return pageWrap(`<a class="backlabel" href="#hub">${I('arch',17)} 전시관 둘러보기</a>`+heading(h.title,intro[h.id])+selection+
 group(items.slice(0,limit).map(a=>entryRow((bible?'bible-':'exhibit-')+a.id)),'entries')+more(items.length-limit),'catalogue '+h.id)
}
function showCatalog(type,value){
 if(type==='depth')deepGroup=value;else exGroup=value;
 limit=12;
 render({...screenState(),y:0})
}
function useBook(bundle){
 release=bundle;IX=bundle.book;C=IX.cards;S=IX.stories;ids=Object.keys(C);
 chapters=Object.fromEntries(IX.chapters.map(ch=>[ch.id,ch]));
 detailMedia={};
 for(const item of IX.bible)if(item.img)detailMedia['bible-'+item.id]=item.img;
 for(const group of IX.halls)for(const item of group.items)if(item.img)detailMedia['exhibit-'+item.id]=item.img;
 cache={};cacheLabels.clear();daily();buildIndex()
}
function syncLabel(){
 if(refreshTask)return '원본 확인 중';
 if(problem)return '이전 목록 사용 중';
 if(!release?.live)return '보관본';
 return '원본 목록 확인됨'
}
function timeLabel(t){
 return t?new Intl.DateTimeFormat('ko-KR',{month:'long',day:'numeric',hour:'2-digit',minute:'2-digit'}).format(t):''
}
function statusPanel(){
 const a=pending||release;
 const checkTime=a?.time?' · '+timeLabel(a.time):'';
 const s=problem?'PC 원본에 연결하지 못했어요. 읽을 수 있는 목록을 유지해요.':pending?'새 내용이 도착했어요. 다음 화면을 열 때 적용돼요.':'사이트를 열 때와 열어 둔 동안 5분마다 새 목록을 확인해요. 글은 읽는 도중에 바뀌지 않아요.';
 return `<div class="edition" aria-live="polite"><h2>PC 원본 연동</h2><p class="eyeline">${syncLabel()}${checkTime}</p><p>${s}</p>
 <p>PC와 모바일은 같은 원고를 읽어요. 컴퓨터에만 저장한 초안은 보이지 않아요. 독서 기록은 이 기기의 브라우저에 저장돼요.</p>
 <div class="actions"><button class="btn" data-action="sync" ${refreshTask?'disabled':''}>새 글 확인</button>${/^[a-f0-9]{40}$/.test(a?.ref)?external('https://github.com/hunj08423-debug/cardbook/tree/'+a.ref+'/site','확인한 원본','btn pale'):''}</div></div>`
}
function stamp(){
 $$('.source-label').forEach(el=>el.textContent=syncLabel());
 if($('#edition'))$('#edition').innerHTML=statusPanel()
}
function sync(force=false){
 if(refreshTask)return refreshTask;
 checked=Date.now();
 const ticket=seq;
 const operation=CardSource.checkNow(force).then(bundle=>{
  problem=false;
  const changed=bundle.changed||force;
  if(changed){
   pending=bundle;
   if(active&&!isReading(active)&&active!=='find'&&ticket===seq&&!sheet.open&&!lb.open&&!document.querySelector('#bi-contents[open]')){
    const state=screenState();
    if(active==='home'&&state.y===0)state.slide=slide;
    return render(state)
   }
  }else {release.live=true;release.time=bundle.time}
 }).catch(()=>{problem=true}).finally(()=>{
  refreshTask=null;stamp();
  if(force)toast(problem?'원본을 불러오지 못해 이전 목록을 유지했어요.':'PC 원본 목록을 다시 불러왔어요.')
 });
 refreshTask=operation;stamp();return operation
}
function detailTools(code,d){
 return `<div class="wrap detailtools"><a href="#${d.back}">${I(d.kind==='deep'?'book':'arch',18)}${E(d.label)}</a>${d.kind==='bible'?`<a href="/stories/${E(d.id)}/" data-original-story="${E(d.id)}">그림으로 보기</a>`:''}${bookmark(code)}</div>`
}
function missingDetail(d){
 return pageWrap(heading(d.title,d.desc)+'<p>이 자료의 새 형식을 아직 읽을 수 없어요. 원본에서 이어 보실 수 있어요.</p><div class="actions">'+external(d.url,'원본 열기','btn')+'<a class="btn pale" href="#'+d.back+'">목록 보기</a></div>','narrow')
}
async function openDetail(d,code){
 d.reader=await bundle(d.kind==='exhibit'?'hall':d.kind);
 const reader=CardSource.reader();
 const ctx={id:d.id,item:d,fetchText:reader,go,collect,P,save,pic,credit,E,I,toast,IX,kid:P.kid};
 const view=await d.reader.render(ctx);
 if(!view?.html)throw Error('article');
 return {html:detailTools(code,d)+'<div class="detail-root">'+view.html+'</div>',mount:view.mount,live:view.live}
}
function rememberDetail(code){
 if(!detailFor(code))return;
 P.recent=[code,...(P.recent||[]).filter(k=>k!==code)].slice(0,8);save()
}
function recentSection(){
 const list=(P.recent||[]).filter(v=>detailFor(v));
 return list.length?'<section class="block">'+section('최근에 펼친 글')+group(list.slice(0,4).map(k=>entryRow(k,detailFor(k).label)),'entries')+'</section>':''
}
function bookRow(k){
 if(isReader(k))return entryRow(k,detailFor(k)?.label);
 if(k.startsWith('s-'))return storyTile(k.slice(2));
 return `<a class="row" href="#${k}">${pic(k.slice(2))}<span><small>카드</small><strong>${E(C[k.slice(2)].t)}</strong></span></a>`
}
function paperNotice(){
 return contentStatus==='copy'?'<small class="copy-note">보관된 본문을 읽고 있어요. <a href="#sync">연결 확인</a></small>':''
}
function syncScreen(){
 return pageWrap(heading('콘텐츠 연결')+'<div id="edition">'+statusPanel()+'</div>'+aboutSync(),'narrow')
}
function aboutSync(){
 return '<div class="prose"><h2>어떤 내용이 바뀌나요?</h2><p>운영 사이트에 새 원고가 올라오면 모바일의 카드와 깊이 읽기도 같은 글과 그림을 보여 줘요. 이미 펼친 글은 다시 열면 새 내용으로 바뀌어요.</p></div>'
}
