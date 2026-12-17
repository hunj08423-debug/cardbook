'use strict';
// 아이디 순서가 좌표 역할을 한다. 첫 펼침은 서로 다른 갈래의 실제 사진을 고른다.
const firstPhotos=['il-kells','rus-basil','eg-pysanka','hand-adam','house-chapelle','nat-latour','lit-dante','sh-pretzel','abb-michel','new-mayflower','orth-trinity','kc-jeondong','spir-lift','res-tenboom','pas-supper','adv-calendar','gl-chartres','art-furen'];
let lastSpread={page:'gallery',group:0,offset:0}, magnify=0;
const deckCache=new Map();
function cardsFor(n=0){
  if(deckCache.has(n))return deckCache.get(n);
  let deck;
  if(n)deck=cardsByGroup[n-1];
  else{
    deck=firstPhotos.map(id=>byId.get(id)).filter(Boolean);
    const used=new Set(deck);
    const lanes=cardsByGroup.map(row=>row.filter(c=>!used.has(c)));
    const length=Math.max(...lanes.map(l=>l.length));
    for(let i=0;i<length;i++)for(const lane of lanes)if(lane[i])deck.push(lane[i]);
  }
  deckCache.set(n,deck);
  return deck;
}
const groupName=n=>n?groups[n-1].이름:'모든 갈래';
function spreadPage(){
  const g=view.group||0;
  const rows=[0,...groups.map(x=>x.번호)];
  return `<section class="spreadView" aria-label="사진으로 한눈에 보기">
    <div class="album">
      <div class="albumHead">
        <h1 class="sr">${esc(groupName(g))}</h1>
        <label class="pickShelf"><select aria-label="갈래 고르기">${rows.map(n=>`<option value="${n}" ${n===g?'selected':''}>${esc(groupName(n))}${n?' · '+cardsFor(n).length+'장':''}</option>`).join('')}</select></label>
        <button class="mapJump" data-do="${g?'regionsFor:'+g:'ocean'}">${icon('map')}${g?'묶음 지도':'섬 지도'}</button>
        <div class="sizeSet">${simple('smaller','사진 작게','minus')}${simple('larger','사진 크게','plus')}</div>
      </div>
      <div class="printGrid"></div>
      <div class="albumFoot">
        <button data-do="prevPrint" aria-label="이전 사진들">${icon('back')}</button>
        <div class="turnRange"><span class="leafCount"></span><input type="range" min="1" value="1" aria-label="다른 쪽으로 이동"></div>
        <button data-do="nextPrint" aria-label="다른 그림 보기">다른 그림 ${icon('arrow')}</button>
      </div>
    </div>
  </section>`;
}
let wheelLock=0;
function paintSpread(direction=0){
  const box=el('main .printGrid');if(!box)return;
  const w=box.clientWidth,h=box.clientHeight,small=w<610;
  const deck=cardsFor(view.group);
  const baseC=small?(w<320?2:w<460?3:4):Math.max(4,Math.min(8,Math.round(w/218)));
  const cols=Math.max(2,baseC-magnify*(small?1:2));
  const rows=Math.max(1,Math.min(5,Math.floor(h/(small?149:145)),Math.floor(h/(small?181:322)+.25)-magnify));
  const cap=rows*cols;
  const total=deck.length;
  const offset=Math.max(0,Math.min(Math.floor((total-1)/cap),Math.floor((view.offset||0)/cap)))*cap;
  const part=deck.slice(offset,offset+cap);
  lastSpread={page:'gallery',offset,group:view.group};
  view.capacity=cap;view.first=offset;
  box.classList.toggle('mini',small&&cols>=4);
  box.style.setProperty('--ncols',cols);
  box.style.setProperty('--nrows',rows);
  box.style.setProperty('--font',Math.max(15,Math.min(23,w/cols*.12,h/rows*.094))+'px');
  box.innerHTML=part.map((c,i)=>`<button data-open="${esc(c.아이디)}" class="print" aria-label="${esc(c.제목)}">
    <span class="mount">${photo(c)}<span class="hintAsk" aria-hidden="true">${esc(c['아이에게 묻는 말'])}</span></span><span class="printName">${esc(c.제목)}</span></button>`).join('');
  const lineH=h/rows;
  const buttons=els('.print',box);
  for(const title of els('.printName',box)){
    if(title.offsetHeight>lineH*.36)title.style.wordBreak='normal';
  }
  const maxCaption=Math.max(...els('.printName',box).map(s=>s.offsetHeight));
  const width=Math.floor(Math.min(w/cols*.84,(lineH-maxCaption-Math.max(28,Math.min(48,lineH*.144)))*.75));
  box.style.setProperty('--plate',Math.max(44,width)+'px');
  box.classList.toggle('hints',width>=124);
  box.style.setProperty('--hint',Math.max(15,Math.min(width*.097,22))+'px');
  const unused=Math.max(0,lineH-maxCaption-width*4/3-Math.min(48,lineH*.144));
  box.style.setProperty('--space',Math.round(unused*.36)+'px');
  el('.leafCount',main).innerHTML=`<b>${offset+1}–${offset+part.length}</b> / ${total}장`;
  const slider=el('.turnRange input',main);
  slider.max=Math.ceil(total/cap);slider.value=Math.floor(offset/cap)+1;
  slider.style.setProperty('--fill',(slider.max>1?(slider.value-1)/(slider.max-1)*100:100)+'%');
  slider.disabled=total<=cap;
  slider.setAttribute('aria-valuetext',`${slider.value} / ${slider.max}쪽`);
  for(const [op,disabled] of [['prevPrint',offset===0],['nextPrint',offset+cap>=total],['larger',magnify>=1],['smaller',magnify<=-1]]){
    el(`main [data-do="${op}"]`).disabled=disabled;
  }
  if(direction)buttons.forEach((button,i)=>motion(button,[{opacity:.06,transform:`translateX(${direction*34}px) scale(.94)`},{opacity:1,transform:'none'}],320,Math.min(i,10)*16));
  if(direction)inform(groupName(view.group)+' '+el('.leafCount',main).innerText);
}
function swipeRows(box,forward,backward){
  let first;
  box.addEventListener('touchstart',e=>{first=e.touches.length===1?e.touches[0]:null},{passive:true});
  box.addEventListener('touchend',e=>{
    if(!first)return;
    const last=e.changedTouches[0],dx=last.clientX-first.clientX,dy=last.clientY-first.clientY;
    first=null;
    if(Math.abs(dx)>45&&Math.abs(dx)>Math.abs(dy)*1.6)act(dx<0?forward:backward);
  },{passive:true});
}
function setupSpread(){
  paintSpread();
  const box=el('main .printGrid');
  swipeRows(box,'nextPrint','prevPrint');
  box.addEventListener('wheel',e=>{
    if(e.ctrlKey||e.metaKey)return;
    const d=Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY;
    if(Math.abs(d)<6)return;
    e.preventDefault();if(performance.now()<wheelLock)return;
    wheelLock=performance.now()+420;act(d>0?'nextPrint':'prevPrint');
  },{passive:false});
}
function showSpread(group=0,offset=0,source=null){
  theme='map';
  if(view.page==='gallery'){
    view.group=group;view.offset=offset;view.returnTo=null;render();
    if(!syncing&&document.body.classList.contains('byKeys'))el('main .pickShelf select')?.focus({preventScroll:true});
  }else openView({page:'gallery',group,offset},source);
}
function spreadAct(op,arg,source){
  if(op==='shelf')showSpread(+arg,0,source);
  else if(op==='gallery'){
    if(view.page==='gallery')return true;
    const n=view.page==='group'?view.n:lastSpread.group;
    showSpread(n,n===lastSpread.group?lastSpread.offset:0,source);
  }else if(op==='regionsFor'){
    openView({page:'group',n:Number(arg),layout:'map'},source);
  }else if(op==='ocean'){
    theme='map';camera={z:1,x:0,y:0};openView({page:'home'},source);
  }else if(view.page==='gallery'&&['nextPrint','prevPrint','leaf','smaller','larger'].includes(op)){
    const old=view.first,cap=view.capacity;
    if(op==='smaller'||op==='larger'){
      magnify=Math.max(-1,Math.min(1,magnify+(op==='larger'?1:-1)));
      const first=Number(arg);view.offset=Number.isFinite(first)?first:old;
    }else if(op==='leaf')view.offset=Number(arg);
    else view.offset=Math.min(cardsFor(view.group).length-1,Math.max(0,old+(op==='nextPrint'?cap:-cap)));
    paintSpread(view.offset>=old?1:-1);
  }else if(op==='relPage'){
    showLinks(Number(arg));
  }else return false;
  return true;
}
function showLinks(offset,move=true){
  const box=el('main .links');if(!box)return;
  const items=els('.follow',box);
  if(!items.length)return;
  const short=box.clientWidth<550,cap=short?2:3;
  const first=Math.max(0,Math.floor(Math.min(offset ,items.length-1)/cap)*cap);
  view.related=first;
  box.classList.add('strip');box.style.setProperty('--rel',Math.min(items.length,cap));
  items.forEach((b,i)=>{
    b.hidden=i<first||i>=first+cap;
    if(!b.hidden&&move)motion(b,[{opacity:.2,transform:'translateY(6px)'},{opacity:1,transform:'none'}],230);
  });
  el('.relNav',box)?.remove();
  if(items.length>cap){
    el('h2',box).insertAdjacentHTML('beforeend',`<span class="relNav">
      <button data-do="relPage:${first-cap}" aria-label="이전 연결" ${first===0?'disabled':''}>${icon('back')}</button>
      <span>${first+1}–${Math.min(items.length,first+cap)} / ${items.length}</span>
      <button data-do="relPage:${first+cap}" aria-label="다음 연결" ${first+cap>=items.length?'disabled':''}>${icon('arrow')}</button></span>`);
  }
  if(move&&document.body.classList.contains('byKeys'))el('.relNav button:last-child:not(:disabled)',box)?.focus({preventScroll:true});
  if(move)inform(`이어진 카드 ${first+1}–${Math.min(items.length,first+cap)} / ${items.length}장`);
}
document.addEventListener('change',e=>{if(e.target.matches('.pickShelf select'))act('shelf:'+e.target.value)});
document.addEventListener('input',e=>{
  if(e.target.matches('.turnRange input'))act('leaf:'+((+e.target.value-1)*view.capacity));
});
