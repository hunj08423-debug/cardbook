'use strict';
// 같은 갈래에 속하는 사진만 한 자리에 둔다. 화면 폭이 달라져도 순서는 바뀌지 않는다.
const illustrated=[
 ['nat-latour','lig-parol','mk-vienna'],
 ['eg-pysanka','pas-supper','sh-pretzel'],
 ['hand-adam','gl-chartres','art-monreale'],
 ['il-kells','book-berry','il-winchester'],
 ['house-chapelle','abb-michel','cat-notredame'],
 ['rus-basil','orth-trinity','ath-meteora'],
 ['new-mayflower','lu-bible','lu-wittenberg'],
 ['or-matthew','spir-lift','or-messiah'],
 ['lit-dante','lit-miserables','el-yundongju'],
 ['res-tenboom','ms-macau','sci-hoteldieu'],
 ['kc-jeondong','kb2-common','kp-ganghwa']
];
const pocket=matchMedia('(max-width: 760px), (max-aspect-ratio: 9/10), (max-height: 515px) and (pointer:coarse)');
let samples,changeLeaf=()=>{},pointAt=()=>{},selectTown=()=>{};
function waypoints(){
  if(!samples)samples=cardsByGroup.map((row,i)=>{
    const leads=(illustrated[(groups[i].원래번호||i+1)-1]||[]).map(id=>byId.get(id)).filter(c=>c&&row.includes(c)&&c.사진);
    const light=row.filter(c=>c.작은사진);
    if(light.length>=3) return [...new Set([...leads.filter(c=>c.작은사진),...light])].slice(0,3);
    return [...new Set([...leads,...row.filter(c=>c.사진),...row])].slice(0,3);
  });
  return samples;
}
function compassStart(){
  const pick=byId.has(dateCard)?dateCard:(waypoints()[3]||waypoints()[0])[0].아이디;
  return {page:'bearing',pick,leaf:byId.get(pick).갈래>7?1:0};
}
function shoreState(id){
  const c=byId.get(id),n=c.갈래;
  const town=villages[n-1].findIndex(v=>v.cards.includes(c));
  return {page:'shore',n,town,pick:id};
}
function openShore(id,source){
  const target=shoreState(id);
  if(view.page==='bearing'){
    view.pick=id;view.leaf=target.n>7?1:0;
    pointAt(id);
  }
  theme='map';
  openView(target,source);
}
function printSmall(c){
  if(SOURCE.version) return photo(c.작은사진?{...c,사진:c.작은사진}:c);
  return photo(c.사진&&!window.FRESH_CARDS?{...c,사진:'작은사진/'+c.아이디+'.webp'}:c);
}
function compassHome(){
  return `<section class="north" aria-label="열한 갈래 그림 나침반">
    <div class="horizon">
      <div class="meridian" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
      <div class="fanField"></div>
    </div>
    <div class="indication">
      <button class="pole" data-do="north" aria-label="그림 나침반 첫 화면으로" title="그림 나침반 첫 화면으로">${compass()}<i></i></button>
      <button class="nowShowing" data-open="${esc(view.pick)}"></button>
      <div class="suggestTools">${simple('halt','멈춤','pause')}${simple('suggest','다음 그림','next')}</div>
    </div>
    <div class="leafBar">
      ${simple('leafStart','앞쪽 그림','back')}
      <button class="showWays" aria-haspopup="dialog" aria-controls="waySheet" aria-expanded="false">
        ${icon('spark')}전체 ${groups.length}갈래 보기${icon('arrow')}
      </button>
      ${simple('leafEnd','뒤쪽 그림','arrow')}
      <span class="leafPosition" role="status"></span>
    </div>
    <dialog class="waySheet" id="waySheet" aria-labelledby="sheetTitle">
      <div class="sheetHeading">
        <button class="sheetNorth" data-do="north" aria-label="그림 나침반 첫 화면으로">${compass()}</button>
        <h2 id="sheetTitle">전체 ${groups.length}갈래</h2>
        <button class="foldWays" aria-label="갈래 목록 닫기" autofocus>${icon('close')}</button>
      </div>
      <nav class="allWays" aria-label="열한 갈래 지도">${groups.map((g,i)=>
        `<button data-do="route:${i+1}"><i aria-hidden="true">${String(i+1).padStart(2,'0')}</i><span>${esc(g.이름)}</span></button>`).join('')}</nav>
    </dialog>
  </section>`;
}
function setupCompass(){
  const state=view, zone=el('main .north'), field=el('.fanField',zone), prompt=el('.nowShowing',zone);
  const halt=el('[data-do=halt]',zone), needle=el('.pole i',zone);
  const sheet=el('.waySheet',zone),showAll=el('.showWays',zone);
  const fold=()=>{if(sheet.open)sheet.close();showAll.setAttribute('aria-expanded','false')};
  showAll.addEventListener('click',()=>{
    if(sheet.open)return;
    showAll.setAttribute('aria-expanded','true');
    sheet.showModal();
    sheet.scrollTop=0;
    motion(sheet,[{opacity:.6,transform:'translateY(12px)'},{opacity:1,transform:'none'}],170);
  });
  el('.foldWays',sheet).addEventListener('click',fold);
  sheet.addEventListener('close',()=>showAll.setAttribute('aria-expanded','false'));
  sheet.addEventListener('click',e=>{
    if(e.target!==sheet)return;
    const r=sheet.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)fold();
  });
  let idle,angle=0,initial,skipTap=0;
  function arm(){
    clearTimeout(idle);
    halt.hidden=reduced.matches;
    halt.setAttribute('aria-label',paused?'재생':'멈춤');
    halt.title=paused?'재생':'멈춤';halt.innerHTML=icon(paused?'play':'pause');
    if(!paused&&!reduced.matches&&!document.hidden&&!pocket.matches){
      idle=setTimeout(()=>{
        if(field.matches(':focus-within')||el('.sample:hover',field)||prompt.matches(':hover,:focus'))arm();
        else suggest();
      },12000);
    }
  }
  function point(id){
    const c=byId.get(id);if(!c)return;
    state.pick=id;
    for(const group of els('.bouquet',field)){
      const on=+group.dataset.lane===c.갈래;
      group.classList.toggle('currentLane',on);
      for(const b of els('.sample',group)){
        const yes=b.dataset.id===id;
        b.classList.toggle('chosen',yes);
      }
    }
    for(const b of els('.allWays button',zone)){
      const current=b.dataset.do==='route:'+c.갈래;
      b.classList.toggle('currentLane',current);
      b.setAttribute('aria-current',current?'true':'false');
    }
    const next=(c.갈래-1)*360/groups.length;
    angle+=((next-angle)%360+540)%360-180;
    needle.style.transform=`rotate(${angle}deg)`;
    if(!pocket.matches){
      prompt.innerHTML=`<span><strong>${esc(c.제목)}</strong><span>${esc(c.물음)}</span></span><b>카드 열기 ${icon('arrow')}</b>`;
      prompt.classList.toggle('longer',c.물음.length>54||c.제목.length>16);
      prompt.dataset.open=id;
    }
  }
  function draw(){
    fold();
    const phone=pocket.matches;
    zone.dataset.format=phone?'여유롭게':'넓게 펼치기';
    zone.classList.toggle('roomy',phone);
    const start=phone&&state.leaf?7:0,end=phone&&!state.leaf?Math.min(7,groups.length):groups.length;
    field.classList.toggle('lastLeaf',!!state.leaf);
    field.innerHTML=waypoints().slice(start,end).map((row,i)=>{
      const n=i+start+1,g=groups[n-1];
      const highlighted=byId.get(state.pick);
      const showHere=highlighted?.갈래===n&&highlighted.사진;
      const face=showHere&&(phone||!row.includes(highlighted))?highlighted:row[0];
      const display=phone ?[face]:[row[1],face,row[2]].filter(Boolean);
      const curve=phone?(state.leaf?[0,0,0,0]:[1,-1,-2,0,2,1,-1]):[-2,1,1,-2,-1,1,-1,-2,1,1,-2];
      const pictures=display.map(c=>{
        const name=esc(g.이름);
        const content=phone?`<span class="printFace">${printSmall(c)}</span><span class="sampleCaption">${name}</span>`:printSmall(c);
        return `<button class="sample${c===face?' primary':''}" data-id="${c.아이디}" data-do="shore:${c.아이디}" aria-label="${name} 지도 · ${esc(c.제목)}">${content}</button>`;
      }).join('');
      return `<div class="bouquet" data-lane="${n}" style="--curve:${curve[i]};--enamel:${g.색}">
        <div class="pictures">${pictures}</div>
        ${phone?'':`<button class="wayTitle" data-do="route:${n}"><i></i>${esc(g.이름)} ${icon('arrow')}</button>`}
      </div>`;
    }).join('');
    el('.leafPosition',zone).textContent=`${start+1}–${end} / ${groups.length} 갈래`;
    el('[data-do=leafStart]',zone).disabled=!state.leaf;
    el('[data-do=leafEnd]',zone).disabled=!!state.leaf||groups.length<=7;
    point(state.pick);arm();
  }
  function suggest(){
    const list=els('.sample',field);
    const i=list.findIndex(b=>b.dataset.id===state.pick);
    point(list[(i+1)%list.length].dataset.id);arm();
  }
  pointAt=point;
  changeLeaf=cmd=>{
    if(cmd==='halt'){paused=!paused;arm();return}
    if(cmd==='suggest'){suggest();return}
    if(!pocket.matches)return;
    const leaf=Number(cmd==='leafEnd');
    if(state.leaf===leaf||groups.length<=7)return;
    state.leaf=leaf;state.pick=waypoints()[leaf?7:0][0].아이디;
    draw();
    motion(field,[{opacity:.56},{opacity:1}],160);
    inform(el('.leafPosition',zone).textContent);
    if(!syncing&&document.body.classList.contains('byKeys'))el('.sample',field)?.focus({preventScroll:true});
  };
  field.addEventListener('pointermove',e=>{
    const b=e.target.closest('.sample');
    if(b&&!pocket.matches&&e.pointerType==='mouse'&&(e.movementX||e.movementY)&&b.dataset.id!==state.pick)point(b.dataset.id);
  });
  field.addEventListener('focusin',e=>{
    const b=e.target.closest('.sample');
    if(b&&document.body.classList.contains('byKeys'))point(b.dataset.id);
  });
  field.addEventListener('pointerdown',e=>{
    if(!pocket.matches||e.button!==0)return;
    initial={x:e.clientX,y:e.clientY,id:e.pointerId};skipTap=0;
  });
  field.addEventListener('pointermove',e=>{
    if(e.pointerId===initial?.id&&Math.abs(e.clientX-initial.x)>12)field.setPointerCapture(e.pointerId);
  });
  field.addEventListener('pointerup',e=>{
    if(e.pointerId!==initial?.id)return;
    const x=e.clientX-initial.x,y=e.clientY-initial.y;initial=null;
    if(Math.abs(x)>32&&Math.abs(x)>Math.abs(y)){
      skipTap=performance.now()+300;changeLeaf(x<0?'leafEnd':'leafStart');
    }
  });
  field.addEventListener('pointercancel',()=>initial=null);
  field.addEventListener('click',e=>{if(e.detail&&performance.now()<skipTap)e.stopPropagation()},true);
  pocket.addEventListener('change',draw);reduced.addEventListener('change',arm);
  document.addEventListener('visibilitychange',arm);
  cancelGesture=()=>{
    fold();clearTimeout(idle);pocket.removeEventListener('change',draw);reduced.removeEventListener('change',arm);
    document.removeEventListener('visibilitychange',arm);
    pointAt=changeLeaf=()=>{};
  };
  draw();
}
function compassAction(op,arg,source){
  if(op==='north'){
    if(view.page==='classroom'&&document.fullscreenElement)document.exitFullscreen().catch(()=>{});
    const old=view;
    theme='map';stack=[];view=compassStart();
    // 나침반은 첫 쪽으로, 이전 단추는 선택한 그림과 지도의 위치로 돌아간다.
    if(view.leaf){view.leaf=0;view.pick=(waypoints()[3]||waypoints()[0])[0].아이디}
    render({old});
    return true;
  }
  if(view.page==='bearing'){
    if(op==='shore'&&byId.has(arg))openShore(arg,source);
    else if(op==='route'&&groups[+arg-1])openShore(byId.get(view.pick)?.갈래===+arg?view.pick:waypoints()[+arg-1][0].아이디,source);
    else if(['leafStart','leafEnd','halt','suggest'].includes(op))changeLeaf(op);
    else return false;
    return true;
  }
  if(view.page==='shore'){
    if(op==='village'&&villages[view.n-1][+arg])selectTown(+arg);
    else if(op==='inspect'&&byId.get(arg)?.갈래===view.n)selectTown(view.town,arg);
    else return false;
    return true;
  }
  return false;
}
function compassKey(e){
  if(view.page!=='bearing'||e.ctrlKey||e.altKey||e.metaKey)return false;
  if(e.key==='Escape'){e.preventDefault();if(view.leaf)changeLeaf('leafStart');return true}
  const moves={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
  const dir=moves[e.key];if(!dir)return false;
  e.preventDefault();
  const list=els('main .sample');
  const current=list.find(b=>b===document.activeElement)||list.find(b=>b.dataset.id===view.pick)||list[0];
  const a=current.getBoundingClientRect();
  let best=Infinity,found;
  for(const b of list){
    const r=b.getBoundingClientRect(),x=r.x+r.width/2-a.x-a.width/2,y=r.y+r.height/2-a.y-a.height/2;
    const dot=dir[0]*x+dir[1]*y,cross=Math.abs(dir[1]*x-dir[0]*y);
    if(dot<15||dot<cross*.42)continue;
    const score=dot+cross*1.65;
    if(score<best){best=score;found=b}
  }
  if(found)found.focus({preventScroll:true});
  else if(pocket.matches)changeLeaf((dir[0]||dir[1])>0?'leafEnd':'leafStart');
  return true;
}

// 묶음 지도는 그대로 두고 선택한 그림과 가까운 카드만 갱신한다.
function shorePage(){
  const g=groups[view.n-1];
  return `<section class="shore" aria-label="${esc(g.이름)} 지도">
    <div class="course">
      <button data-do="back" class="stepBack" aria-label="${stack.at(-1)?.page==='bearing'?'그림 나침반으로 돌아가기':'이전'}">${icon('back')}<span>${stack.at(-1)?.page==='bearing'?'나침반':'이전'}</span></button>
      <h1>${esc(g.이름)}<small>${cardsByGroup[view.n-1].length}장</small></h1>
      ${btn('class','함께 보기','present','startSet')}
    </div>
    <div class="landscape inlet"><div class="pageScroll">${villageMap(view.n,villages[view.n-1])}</div></div>
    <div class="chosenArt">
      <button class="featuredArt"></button>
      <div class="nearby">
        <h2></h2><div class="roll"><button class="prevRoll" aria-label="앞쪽 카드">${icon('back')}</button><div class="siblings"></div><button class="nextRoll" aria-label="뒤쪽 카드">${icon('arrow')}</button></div>
      </div>
    </div>
  </section>`;
}
function setupShore(){
  const stage=el('main .shore'), map=el('.regionMap',stage), water=map.parentNode;
  const sets=villages[view.n-1],towns=els('.hamlet',map);
  const preview=el('.featuredArt',stage),siblings=el('.siblings',stage);
  let activeTown;
  const strip=el('.roll',stage),previous=el('.prevRoll',stage),following=el('.nextRoll',stage);
  function edges(){
    const overflow=siblings.scrollWidth-siblings.clientWidth;
    previous.disabled=siblings.scrollLeft<1;
    following.disabled=siblings.scrollLeft>overflow-1;
  }
  function sizeStrip(){
    const buttons=els('button',siblings);
    const occupied=buttons.reduce((total,b)=>total+b.offsetWidth,0)+Math.max(0,buttons.length-1)*parseFloat(getComputedStyle(siblings).columnGap)+10;
    strip.classList.toggle('hasMore',occupied>strip.clientWidth+1);
    edges();
  }
  function slide(sign){
    siblings.scrollBy({left:sign*Math.max(50,siblings.clientWidth-58),behavior:reduced.matches?'instant':'smooth'});
  }
  previous.addEventListener('click',()=>slide(-1));
  following.addEventListener('click',()=>slide(1));
  siblings.addEventListener('scroll',edges,{passive:true});
  function locateScroll(){
    const frame=water.parentElement;
    const height=water.scrollHeight;
    const fraction=water.clientHeight/height;
    frame.classList.toggle('further',fraction<.998);
    frame.style.setProperty('--from',water.scrollTop/height*100+'%');
    frame.style.setProperty('--piece',fraction*100+'%');
  }
  water.addEventListener('scroll',locateScroll,{passive:true});
  function mark(index,id,initial=false){
    const row=sets[index];
    const card=row.cards.find(c=>c.아이디===id)||row.cards.find(c=>c.사진)||row.cards[0];
    if(!initial&&((index===view.town&&!id)||view.pick===card.아이디))return;
    view.pick=card.아이디;view.town=index;
    for(const [i,b] of towns.entries()){
      const on=index===i;
      b.setAttribute('aria-pressed',String(on));
      const picture=on?card:sets[i].cards.find(c=>c.사진)||sets[i].cards[0];
      const gate=el('.gateway',b);
      if(gate.dataset.id!==picture.아이디){
        el('.photo',gate).outerHTML=printSmall(picture);
        gate.dataset.id=picture.아이디;
      }
    }
    preview.dataset.open=card.아이디;
    preview.innerHTML=`<span class="plate">${photo(card)}</span><span class="legend">
      <strong>${esc(card.제목)}</strong><span>${esc(card.물음)}</span>
      <b>카드 열기 ${icon('arrow')}</b></span>`;
    preview.classList.toggle('long',card.물음.length>51||card.제목.length>16);
    if(activeTown!==row){
      activeTown=row;
      el('.nearby h2',stage).innerHTML=`${icon('spark')}${esc(row.name)} <small>${row.cards.length}장</small>`;
      siblings.innerHTML=row.cards.map(c=>`<button data-do="inspect:${c.아이디}" title="${esc(c.제목)}" aria-label="${esc(c.제목)}">${printSmall(c)}</button>`).join('');
    }
    sizeStrip();
    for(const b of els('button',siblings)){
      const current=b.dataset.do==='inspect:'+card.아이디;
      b.setAttribute('aria-pressed',String(current));
      if(current){
        const left=b.getBoundingClientRect().left-siblings.getBoundingClientRect().left+siblings.scrollLeft;
        if(left<siblings.scrollLeft||left+b.offsetWidth>siblings.scrollLeft+siblings.clientWidth)siblings.scrollLeft=left+b.offsetWidth*.5-siblings.clientWidth*.5;
      }
    }
    if(!initial){motion(preview,[{opacity:.66},{opacity:1}],165);inform(row.name+' · '+card.제목)}
  }
  function locate(){
    positionTowns();
    const b=towns[view.town];
    if(!b)return;
    const r=b.getBoundingClientRect(),s=water.getBoundingClientRect();
    if(r.top<s.top||r.bottom>s.bottom)water.scrollTop+=r.top-s.top+(r.height-s.height)/2;
    locateScroll();sizeStrip();
  }
  selectTown=(n,id)=>mark(n,id);
  mark(view.town,view.pick,true);locate();
  const watch=new ResizeObserver(()=>locate());watch.observe(water);watch.observe(strip);
  cancelGesture=()=>{watch.disconnect();selectTown=()=>{}};
}
