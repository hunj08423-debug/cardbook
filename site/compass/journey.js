'use strict';
// 카드 원문은 SOURCE에만 둔다. 화면 상태는 이 탭에서 탐험하는 동안만 유지한다.
const villages=SOURCE.갈래.map(g=>{
  const byName=new Map();
  for(const c of SOURCE.카드)if(c.갈래===g.번호){
    const key=c.묶음ID||c.묶음;
    if(!byName.has(key))byName.set(key,[]);
    byName.get(key).push(c);
  }
  return [...byName.values()].map(cards=>({name:cards[0].묶음,cards}));
});
const walked=[];
function visitCard(id,via){
  if(walked.at(-1)?.id===id)return;
  walked.push({id,via});
  record(byId.get(id).갈래);
}
function updateHeader(){
  const log=view.page!=='journal', home=view.page==='home';
  el('header').hidden=theme==='book'&&home||view.page==='classroom';
  el('.historyOpen').hidden=!log;
  el('.toGallery').hidden=true;
  el('.toBook').hidden=view.page==='journal';
  el('.historyOpen').innerHTML=icon('route')+'<span>지나온 길</span>'+(walked.length?'<b>'+walked.length+'</b>':'');
  el('.teach').hidden=!home;
  el('.atlasTitle').hidden=true;
  document.body.classList.toggle('has-path',!!log&&view.page!=='gallery');
  document.body.classList.toggle('teaching',view.page==='classroom');
}
function connection(from,to){
  const c=byId.get(from),edge=c?.['이어진 카드'].find(l=>l.아이디===to);
  return edge?{id:from,text:edge.물음}:null;
}
function threadText(via){
  if(!via||!byId.has(via.id))return '';
  return `<div class="arrival">${icon('route')}<div><strong>${esc(byId.get(via.id).제목)}</strong>${via.text?' <span>'+esc(via.text)+'</span>':''}</div></div>`;
}
function startCard(id,source){
  if(view.page==='bearing')view.pick=id;
  if(view.page==='gallery'){
    const spot=cardsFor(view.group).findIndex(c=>c.아이디===id);
    if(spot>=0)view.offset=spot;
  }
  const via=view.page==='detail'?connection(view.id,id):null;
  visitCard(id,via);
  trail=walked.map(w=>byId.get(w.id).갈래).filter((n,i,a)=>!i||a[i-1]!==n);
  openView({page:'detail',id,via},source);
}
function journalPage(){return lessonPlan()}
function district(n,place){
  const g=groups[n-1],sets=villages[n-1],local=sets[place];
  const list=local?local.cards:cardsByGroup[n-1],flat=!!local||(view.layout||theme)==='book';
  const title=local?local.name:g.이름;
  const options=local?`<button data-do="parent" class="upward">${icon('map')}${esc(g.이름)}</button>`:
    `<div class="layouts"><button data-do="regions" aria-pressed="${!flat}">${icon('map')}묶음 지도</button><button data-do="flat" aria-pressed="${flat}">${icon('list')}전체 ${list.length}장</button></div>`;
  return `<section class="inside district${flat?'':' landscape'}">
    ${bar(`<h1>${esc(title)}${local?'<small>'+list.length+'장</small>':''}</h1>`)}
    <div class="villageTools">${options}${btn('class','함께 보기','present','startSet')}</div>
    <div class="pageScroll">${flat?`<div class="collection ${local?'local':list.length<=16?'compact':''}">${list.map(tile).join('')}</div>`:villageMap(n,sets)}</div>
  </section>`;
}
// 지도의 해안선과 길은 실제 묶음 수와 화면 크기로 계산한다.
function villageMap(n,sets){
  const count=sets.length;
  return `<div class="regionMap" data-count="${count}" style="--tint:${groups[n-1].색}">
    <svg class="ground" preserveAspectRatio="none" aria-hidden="true"></svg>
    ${sets.map(({name,cards},i)=>{
      const rep=cards.find(x=>x.사진)||cards[0];
      return `<button data-do="village:${i}" aria-label="${esc(name)}, ${cards.length}장" class="hamlet">
        <span class="gateway">${view.page==='shore'?printSmall(rep):photo(rep)}<span class="gem">${icon('spark')}</span></span>
        <span class="hamletName">${esc(name)}</span></button>`;
    }).join('')}
  </div>`;
}
function positionTowns(){
  const map=el('main .regionMap');
  if(!map)return;
  const towns=els('.hamlet',map),len=towns.length,box=map.parentElement;
  const w=box.clientWidth,h=box.clientHeight;
  if(!w||!h)return;
  const harbor=view.page==='shore';
  const cols=harbor?Math.min(len,w<500?(len<7?2:3):w<740?(len<=4?2:3):len<5?len:len<=8?Math.ceil(len/2):len<=12?4:Math.ceil(len/3)):Math.min(len,w<590?2:w<850?3:len===5&&w<1150?3:w<1150?4:len===5?5:len>12?Math.min(6,Math.ceil(len/3)):len<=8?Math.ceil(len/2):Math.ceil(len/3));
  const rows=Math.ceil(len/cols),phone=w<590;
  const minRow=harbor?(phone?126:Math.min(151,Math.max(109,w*.126))):phone?189:Math.min(228,Math.max(153,w*.115));
  const height=Math.max(rows*minRow+32,Math.min(h,rows*Math.max(minRow,w*.33)));
  map.style.marginTop=Math.max(0,(h-height)*.5)+'px';
  const border=harbor?Math.min(36,Math.max(13,height*.043)):Math.max(19,Math.min(49,height*.075));
  const cellH=(height-2*border)/rows;
  const size=Math.round(harbor?Math.max(44,Math.min((cellH-(phone?61:54))*.86,w/cols*.62,171)):Math.min(cellH*.56,w/cols*.61,h*.33,226));
  map.style.height=height+'px';map.style.setProperty('--gate',size+'px');
  map.style.setProperty('--label',Math.max(15,Math.min(harbor?21:25,w/cols*.084,cellH*.116))+'px');
  const pts=[];
  for(let i=0;i<len;i++){
    const row=Math.floor(i/cols),last=Math.min(cols,len-row*cols);
    const step=harbor?w*(phone?.945:.895)/Math.max(last,cols-1):phone?w/2.13:(w*.83/Math.max(last,cols-1)),col=i%cols;
    const shift=(col-(last-1)/2)*step*(row%2?-1:1);
    const x=w/2+shift+(!phone&&last>1?Math.sin(row*3+1)*w*.017:0);
    const y=border+cellH*(row+.5)+(col%2?.044:-.044)*cellH;
    const b=towns[i];b.style.left=x+'px';b.style.top=y+'px';
    b.style.width=Math.min(step*.98,410)+'px';
    pts.push([x,y]);
  }
  for(let i=0;i<len;i++){
    const b=towns[i];pts[i][1]+=(b.querySelector('.gateway').offsetHeight-b.offsetHeight)*.5;
  }
  const svg=el('.ground',map);svg.setAttribute('viewBox',`0 0 ${w} ${height}`);
  const f=x=>x.toFixed(1),pair=(x,y)=>f(x)+' '+f(y);
  let d='';
  pts.forEach(([x,y],i)=>{
    if(i===0)d='M'+pair(x,y);
    else{
      const [a,b]=pts[i-1],jump=i%cols===0;
      const s=(Math.floor(i/cols)%2?1:-1)*Math.min(w*.086,cellH*.68);
      d+=jump?`C${pair(a+s,b+cellH*.24)} ${pair(x+s,y-cellH*.21)} ${pair(x,y)}`:`C${pair((x+a)/2,b-cellH*.27)} ${pair((x+a)/2,y+cellH*.19)} ${pair(x,y)}`;
    }
  });
  const coast=(offset)=>{
    let outline='';
    const seed=view.n;
    for(let i=0;i<240;i++){
      const t=2*Math.PI*i/240,c=Math.cos(t),s=Math.sin(t);
      const irregular=(rows===1?.907:.968)+(rows===1?.056:.028)*Math.sin(9*t+seed)+.011*Math.cos(25*t+seed)+.008*Math.cos(55*t)+.005*Math.sin(87*t);
      const u=q=>Math.sign(q)*Math.pow(Math.abs(q),rows===1?.78:.53);
      outline+=(i?'L':'M')+pair(w/2+(w*.48+offset)*u(c)*irregular,height/2+(height*.484+offset)*u(s)*irregular);
    }
    return outline+'Z';
  };
  const shore=coast(0);
  const lines=[9,17,27,40,56].map(o=>`<path d="${coast(o)}" stroke="#79b7cd" opacity="${.35-o/200}"/>`).join('');
  let engravings='';
  for(let i=0;i<Math.min(190,w*height/4600);i++){
    const x=(i*277.4+38)%w,y=(i*i*103.13+11)%height;
    if(pts.some(([a,b])=>Math.abs(x-a)<size*.63&&Math.abs(y-b)<size*.84))continue;
    const trees=i%3===0;
    engravings+=`<path transform="translate(${pair(x,y)}) scale(${.67+i%6*.1})" d="${trees?'M-9 4l3-8 3 8h-6M-6 4v3M-2 2l4-11 4 11h-8M2 2v4M7 4l2-6 2 6h-4':'M-12 3Q-9 0-6 3T0 3T6 3T12 3m-20 4q3-3 6 0t6 0'}"/>`;
  }
  const hills=Array.from({length:Math.ceil(w/235)},(_,i)=>{
    const x=w*(i+.55)/Math.ceil(w/235),y=(i%2?.81:.2)*height;
    if(x<w*.14||x>w*.86||pts.some(([a,b])=>Math.abs(x-a)<size*.9&&Math.abs(y-b)<size*.95))return '';
    return '<g transform="translate('+pair(x,y)+') scale('+(.72+(i%4)*.15)+')"><path d="M-48 3L-26-21 -17-13M-36 6L-4-34 9-17 17-21 42 4M-33 4L-4-34 -16-10 -17-14 -26-5M-12-23L-5-21 -3-26 4-21M22 7L40-15 50-1M-33 11H19m-31 5h43" stroke="#fed993" opacity=".47" stroke-width="1.5"/></g>';
  }).join('');
  svg.innerHTML=`<defs>
   <linearGradient id="land" x2=".18" y2="1">
    <stop stop-color="#2f6474"/><stop offset=".5" stop-color="#154456"/><stop offset="1" stop-color="#12334e"/>
   </linearGradient>
   <pattern id="townWeave" width="5" height="5" patternUnits="userSpaceOnUse"><path d="M0 1H5M1 0V5" stroke="#efdb95" stroke-width=".35" opacity=".18"/></pattern>
  </defs>
  <g fill="none" stroke-linejoin="round">${lines}
    <path d="${shore}" fill="#071a37" transform="translate(0 5)" stroke="#a68350" stroke-width="2"/>
    <path d="${shore}" fill="url(#land)" stroke="#e9cc8b" stroke-width="1.6"/>
    <path d="${shore}" fill="url(#townWeave)"/>
    <path d="${coast(-6)}" stroke="#efdfaa" stroke-opacity=".46" stroke-dasharray="2 4"/>
    <g stroke="#a2dccc" opacity=".29">${engravings}</g>${hills}
    <path class="goldPath" d="${d}" stroke="#f1ce82" stroke-dasharray="4 7" stroke-width="2" stroke-linecap="round"/>
  </g>`;
}

function classroomFrom(source){
  let set, name, initial=0;
  const current=byId.get(view.id);
  const last=stack.at(-1);
  if(view.page==='journal'){
    set=walked.slice();name=lessonTitle.trim()||'지나온 길';
  }else if(view.page==='home'){
    set=picks.map(id=>({id}));initial=index;name='한눈에 보기';
   }else if(view.page==='shore'){
    const c=byId.get(view.pick),lane=villages[view.n-1][view.town];
    set=lane.cards.map(x=>({id:x.아이디}));name=lane.name;initial=Math.max(0,lane.cards.indexOf(c));
  }else if(view.page==='group'){
    const b=villages[view.n-1][view.place];
    name=b?.name||groups[view.n-1].이름;
    set=(b?.cards||cardsByGroup[view.n-1]).map(c=>({id:c.아이디}));
  }else if(current){
    let cards=cardsByGroup[current.갈래-1];
    name=groups[current.갈래-1].이름;
    if(last?.page==='shore'&&last.n===current.갈래){
      const lane=villages[last.n-1][last.town];
      cards=lane.cards;name=lane.name;
    }else if(last?.page==='search'){
      cards=matching(last.q);name='카드 찾기';
    }else if(last?.page==='gallery'){
      cards=cardsFor(last.group);name=groupName(last.group);
    }else if(last?.page==='group'&&last.place!=null){
      const b=villages[last.n-1][last.place];
      if(b?.cards.includes(current)){cards=b.cards;name=b.name}
    }
    set=cards.map(c=>({id:c.아이디}));
    initial=set.findIndex(c=>c.id===view.id);
    if(initial<0){initial=0;set.unshift({id:view.id})}
    set[initial].via=view.via;
  }
  if(!set?.length)return;
  openView({page:'classroom',set,name,i:initial,face:'question'},source);
}
function classCaption(c,slide){
  if(view.face==='more'){
    const links=c['이어진 카드'].length?c['이어진 카드']:all.filter(o=>o!==c&&o.갈래===c.갈래&&(o.묶음ID||o.묶음)===(c.묶음ID||c.묶음)).map(o=>({아이디:o.아이디,물음:''}));
    return `<div class="classInfo" tabindex="0">${threadText(slide.via)}<p class="kicker">${esc(c.한마디)}</p>
      <h1>${esc(c.제목)}</h1><p>${esc(c.물음)}</p>
      ${link(c['본문 주소'],'이야기 펼치기','story')}
      ${links.length?`<section class="links"><h2>${icon('spark')} ${c['이어진 카드'].length?'이어진 카드':esc(c.묶음)}</h2>
      ${links.map(l=>{const child=byId.get(l.아이디);return `<button class="follow" data-do="choose:${esc(child.아이디)}">${photo(child,true)}<span>${l.물음?esc(l.물음)+'<small>'+esc(child.제목)+'</small>':esc(child.제목)}</span>${icon('arrow')}</button>`}).join('')}</section>`:''}
    </div>`;
  }
  return `<div class="lessonText">
    <button class="floret" data-do="north" aria-label="그림 나침반 첫 화면으로" title="그림 나침반 첫 화면으로">${compass()}</button>
    <h1>${esc(c.제목)}</h1><p class="ask">${esc(c['아이에게 묻는 말'])}</p>
    <span class="flourish" aria-hidden="true">${icon('spark')}</span>
  </div>`;
}
function classroom(){
  const {i,set,name,face}=view,slide=set[i],c=byId.get(slide.id);
  const imageOnly=face==='image',expanded=face==='more';
  return `<section tabindex="-1" class="lesson ${imageOnly?'imageOnly':''} ${expanded?'expanded':''}" aria-label="함께 보기">
    <div class="lessonTop">
      <strong><button class="lessonHome" data-do="north" aria-label="그림 나침반 첫 화면으로" title="그림 나침반 첫 화면으로">${compass()}</button>함께 보기</strong>
      <span class="setTitle">${esc(name)}</span>
      <div>${document.fullscreenEnabled||document.webkitFullscreenEnabled?`<button class="full" data-do="full" title="전체 화면" aria-label="전체 화면">${icon('full')}<span>${document.fullscreenElement?'화면 줄이기':'전체 화면'}</span></button>`:''}
        ${simple('back','함께 보기 닫기','close')}</div>
    </div>
    <div class="classCanvas">
      <figure>
        <button class="bigArt" data-do="picture" aria-label="${imageOnly?'질문 보기':'사진 크게 보기'}">
          ${photo(c)}<i></i><i></i><i></i><i></i>
        </button>${credit(c)}
      </figure>
      ${imageOnly?'':classCaption(c,slide)}
    </div>
    <div class="classControls">
      <button data-do="picture" aria-pressed="${imageOnly}">${icon(imageOnly?'talk':'pic')}${imageOnly?'질문 보기':'그림만 보기'}</button>
      <div class="pager">
        <button data-do="previousSlide" aria-label="이전 카드" ${i===0?'disabled':''}>${icon('back')}</button>
        <div><b>${i+1}</b><span> / ${set.length}</span></div>
        <button data-do="nextSlide" aria-label="다음 카드" ${i+1===set.length?'disabled':''}>${icon('arrow')}</button>
      </div>
      <button data-do="showInfo" aria-pressed="${expanded}">${icon(expanded?'talk':'book')}${expanded?'질문 보기':'카드 펼치기'}</button>
    </div>
  </section>`;
}
function classSetup(){
  if(view.face==='more')showLinks(0,false);
  const area=el('main .classCanvas');
  let touch;
  area.addEventListener('touchstart',e=>{
    touch=e.touches.length===1?e.touches[0]:null;
  },{passive:true});
  area.addEventListener('touchend',e=>{
    if(!touch)return;
    const end=e.changedTouches[0],dx=end.clientX-touch.clientX,dy=end.clientY-touch.clientY;
    touch=null;
    if(Math.abs(dx)>55&&Math.abs(dx)>Math.abs(dy)*1.8)act(dx<0?'nextSlide':'previousSlide');
  },{passive:true});
  classFit();
}
function classFit(){
  const canvas=el('main .classCanvas');
  if(!canvas)return;
  const figure=el('figure',canvas),cap=el('figcaption',canvas);
  cap.style.maxHeight=Math.max(44,Math.floor(figure.clientHeight*.49))+'px';
  const w=Math.floor(Math.min((figure.clientHeight-cap.offsetHeight-26)*.75,figure.clientWidth-24));
  el('.bigArt',canvas).style.width=Math.max(w,65)+'px';
  const ask=el('.ask',canvas);
  if(ask){
    ask.style.fontSize='';
    const box=ask.parentElement;let size=parseFloat(getComputedStyle(ask).fontSize);
    while(box.scrollHeight>box.clientHeight+2&&size>20){
      size-=1;ask.style.fontSize=size+'px';
    }
  }
}
function paintSlide(control,dir){
  const c=byId.get(view.set[view.i].id);
  main.innerHTML=classroom();classSetup();
  const b=el(`main .classControls [data-do="${control}"]:not([disabled])`)||el('main [data-do=showInfo]');
  if(!syncing&&document.body.classList.contains('byKeys'))b?.focus({preventScroll:true});
  if(dir)motion(el('.classCanvas'),[{opacity:.23,transform:`translateX(${dir*25}px)`},{opacity:1,transform:'none'}],360);
  else motion(el('.classInfo,.lessonText'),[{opacity:0},{opacity:1}],225);
  inform(c.제목+' '+(view.face==='question'?c['아이에게 묻는 말']:''));
}
function classCommand(op,arg,local){
  if(op==='relPage'){showLinks(+arg);return}
  if(op==='full'){
    if(!local)return;
    try{
      const result=document.fullscreenElement?document.exitFullscreen():(document.documentElement.requestFullscreen?.()||document.documentElement.webkitRequestFullscreen?.());
      result?.catch(()=>inform('브라우저에서 전체 화면을 사용할 수 없습니다.'));
    }catch{inform('브라우저에서 전체 화면을 사용할 수 없습니다.')}
    return;
  }
  if(op==='previousSlide'||op==='nextSlide'){
    const dir=op==='previousSlide'?-1:1;
    const at=view.i+dir;
    if(at<0||at>=view.set.length)return;
    view.i=at;
    if(view.face!=='image')view.face='question';
    paintSlide(op,dir);
  }else if(op==='showInfo'||op==='picture'){
    const face=op==='showInfo'?'more':'image';
    view.face=view.face===face?'question':face;
    paintSlide(op,0);
  }else if(op==='choose'&&byId.has(arg)){
    const prev=view.set[view.i].id,via=connection(prev,arg);
    visitCard(prev,view.set[view.i].via);visitCard(arg,via);
    if(view.set[view.i+1]?.id===arg)view.set[view.i+1]={id:arg,via};
    else view.set.splice(view.i+1,0,{id:arg,via});
    view.i++;view.face='question';paintSlide('showInfo',1);
  }
}
document.addEventListener('fullscreenchange',()=>{
  const text=el('main .full span');
  if(text){
    const label=document.fullscreenElement?'화면 줄이기':'전체 화면';
    text.textContent=label;text.parentElement.setAttribute('aria-label',label);
  }
  classFit();
});
function journeyAct(op,arg,source,local){
  if(view.page==='classroom'){
    if(op==='back'||op==='home'){
      if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});
      back();
    }else classCommand(op,arg,local);
    return true;
  }
  if(op==='class')classroomFrom(source);
  else if(op==='journal'&&view.page!=='journal')openView({page:'journal'},source);
  else if(op==='clearWalk'){
    walked.length=0;trail=[];home();
  }else if(op==='village'&&view.page==='group'&&villages[view.n-1][arg]){
    openView({page:'group',n:view.n,place:+arg},source);
  }else if(op==='parent')back();
  else if((op==='flat'||op==='regions')&&view.page==='group'){
    view.layout=op==='flat'?'book':'map';view.scroll=0;
    if(op==='regions'&&theme==='book')theme='map';
    render();
    if(!syncing)el(`main [data-do="${op}"]`)?.focus({preventScroll:true});
  }else return false;
  return true;
}
function intro(scene){
  undoState=null;lessonTitle='';pendingPlan=null;
  stack=[];view={page:'home'};bookTop=0;trail=[];walked.length=0;camera={z:1,x:0,y:0};
  theme=scene==='book'?'book':'map';index=0;paused=false;
  if(scene!=='book'&&scene!=='map')view=compassStart();
  if(scene==='load'){stack.push(view);view={page:'journal'}}
  if(scene==='kells'){stack.push(view);view={page:'detail',id:'il-kells'};visitCard(view.id)}
  if(['easter','island','region','pysankaMap'].includes(scene)){
    const id=scene==='region'?'rus-basil':scene==='pysankaMap'?'eg-pysanka':'pas-supper';
    view.pick=id;stack.push(view);view=shoreState(id);
  }
  if(['egg','pysanka','follow','class','journal'].includes(scene)){
    stack.push(view);view={page:'search',q:'달걀'};
    if(scene!=='egg'){ 
      stack.push(view);view={page:'detail',id:'eg-pysanka'};visitCard(view.id);
      if(scene==='follow'||scene==='journal'){
        stack.push(view);
        view={page:'detail',id:'sh-pretzel',via:connection('eg-pysanka','sh-pretzel')};
        visitCard(view.id,view.via);
        if(scene==='journal'){
          stack.push(view);view={page:'detail',id:'mon-cassino'};visitCard(view.id);
          trail=[2,5];stack.push(view);view={page:'journal'};
        }
      }else if(scene==='class'){
        const ids=['eg-pysanka','sh-pretzel','mon-cassino'];
        stack.push(view);
        view={page:'classroom',i:0,name:'이어진 카드',face:'question',
          set:ids.map((id,i)=>({id,via:connection(ids[i-1],id)}))};
      }
    }
  }
  render();
}
