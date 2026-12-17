'use strict';
const el=(s,p=document)=>p.querySelector(s), els=(s,p=document)=>Array.from(p.querySelectorAll(s));
const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const {icon,compass,isle}=engrave;
const main=el('main'), groups=SOURCE.갈래, all=SOURCE.카드, byId=new Map(all.map(c=>[c.아이디,c]));
const cardsByGroup=groups.map(g=>all.filter(c=>c.갈래===g.번호));
const norm=s=>s.normalize('NFC').toLowerCase().replace(/\s+/g,'');
const words=all.map(c=>({c,main:[c.제목,c.한마디,c.물음,c['사진 설명'],c.영문제목,c.한글제목].filter(Boolean).map(norm),other:[c['곳과 때'],c.장소,c.지역].filter(Boolean).map(norm)}));
function matching(q){
  let term=norm(q);
  if(!term)return [];
  const keys=term.includes('계란')?[term,term.replaceAll('계란','달걀')]:[term];
  const found=[],extra=[];
  for(const {c,main,other} of words){
    if(keys.some(k=>main.some(s=>s.includes(k))))found.push(c);
    else if(keys.some(k=>other.some(s=>s.includes(k))))extra.push(c);
  }
  return found.concat(extra);
}
const today=new Date(), md=[today.getMonth()+1,today.getDate()].map(n=>('0'+n).slice(-2)).join('-');
const dateCard=SOURCE['날짜가 정해진 카드'].find(o=>o.날짜===md)?.카드;
const picks=[...new Set([dateCard,'nat-latour','eg-pysanka','house-chapelle','hand-adam','abb-michel','eve-posadas','res-tenboom','sh-pretzel',...SOURCE['대림절에 먼저 보일 카드'],...all.map(c=>c.아이디)].filter(id=>byId.has(id)))];
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const phone=matchMedia('(max-width: 720px) and (orientation:portrait), (max-aspect-ratio: 4/5)');
// 화면 비교용 동기화는 같은 사이트의 비교판 안에서만 허용한다.
const embedded=window.parent!==window && location.origin!=='null' && (() => {
  try { return parent.location.origin===location.origin; } catch { return false; }
})();
const ease='cubic-bezier(.22,.76,.2,1)';
let syncing=false;
let theme=location.search.includes('book')?'book':'map', view={page:'home'},stack=[];
let index=0,paused=false,timer,trail=[],camera={z:1,x:0,y:0},bookTop=0;
let cancelGesture=()=>{};
el('.mark').innerHTML=compass();
el('.sky').innerHTML=engrave.sky();
els('[data-icon]').forEach(e=>e.innerHTML=icon(e.dataset.icon));
const btn=(op,label,symbol='',cls='')=>`<button class="${cls}" data-do="${op}">${symbol?icon(symbol):''}${esc(label)}</button>`;
const simple=(op,label,symbol)=>`<button data-do="${op}" aria-label="${label}" title="${label}">${icon(symbol)}</button>`;
const photo=(c,lazy=false)=>c.사진?`<img class="photo" src="${esc(c.사진)}" alt="${esc(c['사진 설명'])}" draggable="false" ${lazy?'loading="lazy"':''} width="480" height="640">`:`<span class="photo empty" role="img" aria-label="${esc(c.제목)}"></span>`;
function link(url,label,cls=''){
  return `<a class="${cls}" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)}${icon('out')}</a>`;
}
function credit(c){
  return `<figcaption>${c['사진 출처 주소']?link(c['사진 출처 주소'],c['사진 출처']):esc(c['사진 출처'])}</figcaption>`;
}
function motion(target,frames,duration=460,delay=0){
  if(reduced.matches||!target?.animate)return;
  return target.animate(frames,{duration,delay,fill:'backwards',easing:ease});
}
function send(action){
  if(embedded)parent.postMessage({type:'d-action',action},location.origin);
}
function inform(msg){el('.sr').textContent=msg}
function announceCard(){
  const c=byId.get(picks[index]);
  return `<button class="offer${c.물음.length>45||c.제목.length>14?' long':''}" data-open="${c.아이디}">
    ${photo(c)}<span><strong>${icon('spark')}${esc(c.제목)}</strong><span class="q">${esc(c.물음)}</span></span>
  </button>`;
}
function promptTools(){
  return `${reduced.matches?'':btn('pause',paused?'재생':'멈춤',paused?'play':'pause')}${btn('next','다음','next')}`;
}
function later(){
  clearTimeout(timer);
  if(theme!=='map'||view.page!=='home'||paused||document.hidden||reduced.matches||camera.z>1.08||embedded)return;
  timer=setTimeout(()=>{
    if(el('.offer')?.matches(':hover,:focus-within')||el('.islands')?.matches(':active'))later();
    else act('next');
  },12000);
}
function showNext(){
  index=(index+1)%picks.length;
  const node=el('.offer');if(!node)return;
  const focused=node.matches(':focus');
  node.outerHTML=announceCard();
  if(focused)el('.offer').focus({preventScroll:true});
  motion(el('.offer'),[{transform:'translateY(9px)',opacity:.12},{transform:'none',opacity:1}]);
  later();
}
// 섬 위치는 화면을 다시 열어도, 확대했다가 돌아와도 고정된다.
const wide=[[14,19,1],[38,17,1.01],[62,16,.99],[86,19,1],[50,49,1.27],[24,49,1.09],[76,49,1.08],[12.5,79,1.01],[36,81,1],[64,81,.97],[87.5,79,1.05]];
const tall=[[17,13,1],[50,10,1],[83,13,1],[26,36,1.12],[72,35,1.23],[17,60,1.03],[50,58,1.02],[83,60,1],[17,83,1],[50,85.4,1],[83,83,1]];
const plans=()=>phone.matches?tall:wide;
const pos=(p)=>`--x:${p[0]}%;--y:${p[1]}%;--s:${p[2]}`;
function pictureFor(id,i){
  const c=byId.get(id);
  const selected=c?.갈래===i+1&&c.사진?c:cardsByGroup[i]?.find(x=>x.사진);
  return esc(selected?.작은사진||selected?.사진||'');
}
const pictures=groups.map((g,i)=>isle(i%11));
function route(){
  const coords=plans(),history=trail.slice(-8);
  const p=history.map(n=>coords[n-1]).filter(Boolean);
  let d='';
  p.forEach(([x,y],i)=>{
    if(i===0){d='M'+x+' '+y;return}
    const [a,b]=p[i-1];d+=` Q${(x+a)/2+(y-b)*.13} ${(y+b)/2-(x-a)*.13} ${x} ${y}`;
  });
  return `<svg class="track" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path vector-effect="non-scaling-stroke" d="${d}" stroke="#ffdf90" stroke-width="2.3" stroke-dasharray="4 6" stroke-linecap="round" fill="none"/></svg>`;
}
function mapHome(){
  return `<section class="atlas" aria-label="열한 갈래">
    <div class="waters"><div class="islands">
      ${route()}
      ${groups.map((g,i)=>`<button class="island ${trail.at(-1)===i+1?'last':''}" style="${pos(plans()[i])}" data-group="${i+1}" aria-label="${esc(g.이름)}, ${g['카드 수']}장">${pictures[i]}<span>${esc(g.이름)}</span></button>`).join('')}
    </div></div>
    <div class="zoom" aria-label="지도 크기">${simple('minus','축소','minus')}${simple('fit','전체 지도','fit')}${simple('plus','확대','plus')}</div>
    <section class="invitation" aria-label="물음을 건네는 카드">
      ${announceCard()}<div class="tools">${promptTools()}</div>
    </section>
  </section>`;
}
function ribbon(){
  return `<button class="ribbon" data-do="north" aria-label="그림 나침반 첫 화면으로"><span class="silk">${compass()}</span><span class="flag">지도로 보기 ${icon('arrow')}</span></button>`;
}
function bookHome(){
  const lead=byId.get('cus-greccio')||all[0],second=byId.get(dateCard)||byId.get('egy-anthony')||all[1]||lead;
  return `<section class="bookPage">
    <div class="binding">
      ${ribbon()}
      <nav aria-label="책 메뉴">${btn('today','오늘')}${btn('toc','차례')}${btn('search','찾기','search')}${link('https://christculture.net/','기존 홈페이지')}</nav>
      <h1>처음 만나는<b>기독교 문화</b></h1>
      <div class="fleur">${icon('spark')}</div>
    </div>
    <div class="sheet">
      <div class="day"><b>${today.getDate()}</b><span>${today.getMonth()+1}월 ${'일월화수목금토'[today.getDay()]}요일<small>오늘 펼친 쪽</small></span><button data-do="map">${icon('map')} 지도로 보기</button></div>
      <div class="spread">
        <article><button class="painting" data-open="${lead.아이디}" aria-label="${esc(lead.제목)}">${photo(lead)}</button>
          <p class="meta">오늘의 이야기　<span>${esc(lead['곳과 때'])}</span></p>
          <h2>${esc(lead.제목)}</h2><p>${esc(lead.물음)}</p>
          <button data-open="${lead.아이디}" class="story">이야기 읽기 ${icon('arrow')}</button>
          ${credit(lead)}
        </article>
        <aside><h3>오늘의 카드</h3><button class="todayPhoto" data-open="${second.아이디}" aria-label="${esc(second.제목)}">${photo(second)}</button>
          <h3>${esc(second.제목)}</h3><p>${esc(second.물음)}</p>${link(second['본문 주소'],'이야기 펼치기','story')}${credit(second)}
        </aside>
      </div>
      <section class="contents"><h2 tabindex="-1">차례</h2>
        ${groups.map(g=>`<button data-group="${g.번호}"><span>${esc(g.이름)}</span><small>${g['카드 수']}장</small>${icon('arrow')}</button>`).join('')}
      </section>
    </div>
  </section>`;
}
function bar(middle=''){
  const home=theme==='book'?'책 첫 화면':'그림 나침반';
  return `<div class="bar">${btn('back',stack.length>1?'이전':home,'back')}${middle}${simple('home',home,'close')}</div>`;
}
function tile(c,idx){
  return `<button class="tile" data-open="${c.아이디}" aria-label="${esc(c.제목)}">${photo(c,idx>=10)}<span>${esc(c.제목)}</span></button>`;
}
function hits(q){
  const term=q.trim().normalize('NFC').toLowerCase();
  if(!term)return `<div class="emptyQuery"><button class="queryHome" data-do="north" aria-label="그림 나침반 첫 화면으로" title="그림 나침반 첫 화면으로">${compass()}</button>${btn('egg','‘달걀’ 찾기','search','story')}</div>`;
  const matches=matching(term);
  return `<h2 role="status">${matches.length?'카드 '+matches.length+'장':'찾은 카드가 없어요'}</h2><div class="collection ${matches.length<=2?'lit':''}">${matches.map(tile).join('')}</div>`;
}
function searchPage(q){
  return `<section class="inside searchPage">
    ${bar(`<label>${icon('search')}<input type="search" placeholder="카드 찾기" aria-label="카드 찾기" autocomplete="off" value="${esc(q)}"></label>`)}
    <div class="pageScroll">${hits(q)}</div>
  </section>`;
}
function search(q){
  view.q=q;
  const input=el('input');if(!input)return;
  if(input.value!==q)input.value=q;
  const box=el('.pageScroll');box.scrollTop=0; box.innerHTML=hits(q);
  popTiles();
}
function popTiles(){
  const list=els('.tile',main).slice(0,15);
  list.forEach((b,i)=>motion(b,[{opacity:.08,transform:'translateY(24px) scale(.78)'},{opacity:1,transform:'none'}],410,Math.min(i*32,190)));
}
function detailPage(c){
  const links=c['이어진 카드'].length?c['이어진 카드']:all.filter(o=>o!==c&&o.갈래===c.갈래&&(o.묶음ID||o.묶음)===(c.묶음ID||c.묶음)).map(o=>({아이디:o.아이디,물음:''}));
  const list=links.map(item=>{
    const child=byId.get(item.아이디);
    return `<button class="follow" data-open="${child.아이디}">${photo(child,true)}<span>${item.물음?esc(item.물음)+`<small>${esc(child.제목)}</small>`:esc(child.제목)}</span>${icon('arrow')}</button>`;
  }).join('');
  const tag=`<button class="tag" data-group="${c.갈래}">${esc(groups[c.갈래-1].이름)}${icon('arrow')}</button>`;
  return `<section class="inside">
    ${bar(tag)}
    <div class="pageScroll reading">
      <article class="detail">
        <figure>${photo(c)}${credit(c)}</figure>
        <div class="caption">${threadText(view.via)}
          <p class="kicker">${esc(c.한마디)}</p><h1>${esc(c.제목)}</h1>
          <p class="question">${esc(c.물음)}</p>
          <div class="detailActions">${link(c['본문 주소'],'이야기 펼치기','story')}${btn('class','함께 보기','present','startSet')}</div>
          ${c.한국어주소?link(c.한국어주소,'한국어 본문','languageLink'):c.영문주소?link(c.영문주소,'Read in English','languageLink'):''}
          <div class="cardUpdates"><div class="publicReview"></div><div class="publicNote"></div></div>
        </div>
        ${list?`<section class="links"><h2>${icon('spark')}${c['이어진 카드'].length?'이어진 카드':esc(c.묶음)}</h2>${list}</section>`:''}
        
      </article>
    </div>
  </section>`;
}
function threads(){showLinks(view.related||0,false)}

// 기기마다 좌표는 따로 계산하고 비교판에서는 선택한 카드만 서로 맞춘다.
function viewport(){return el('.pageScroll',main)||el('.bookPage',main)}
function remember(){
  const value=viewport()?.scrollTop||0;
  view.scroll=value;
  if(view.page==='home'&&theme==='book')bookTop=value;
}
function openView(next,source){
  remember();
  view.returnTo=source?.dataset.open||source?.dataset.group||source?.dataset.do;
  stack.push(view);
  view=next;
  render({source});
}
function back(){
  if(!stack.length){home();return}
  const old=view;
  view=stack.pop();
  if(['bearing','shore'].includes(view.page))theme='map';
  render({old,restore:true});
}
function home(){
  const old=view;
  if(theme==='map'){camera={z:1,x:0,y:0};if(view.page==='home'&&!walked.length)trail=[]}
  const top=stack.find(v=>v.page==='bearing');
  if(theme==='book'){bookTop=0;view={page:'home'};stack=top?[top]:[]}
  else{view=top||(view.page==='bearing'?view:compassStart());stack=[]}
  render({old});
}
function switchMode(next){
  if (next==='book' && location.protocol!=='file:') {
    const target=view.page==='detail'?('../#c-'+view.id):'../';
    if (walked.length) window.open(target,'_blank','noopener');
    else location.assign(target);
    return;
  }
  if(next===theme)return;
  if(next==='book'&&view.page!=='detail'){
    const top=stack.find(v=>v.page==='bearing')||(view.page==='bearing'?view:compassStart());
    theme='book';bookTop=0;stack=[top];view={page:'home'};render();return;
  }
  if(next==='map'&&view.page==='home'){theme='map';home();return}
  const oldTheme=theme;
  remember();
  if(view.page!=='home'){
    view[oldTheme+'Scroll']=view.scroll;
    view.scroll=view[next+'Scroll']||0;
  }
  if(next==='map'&&view.page==='detail'&&stack.at(-1)?.page!=='shore'){
    const base=stack.find(v=>v.page==='bearing')||compassStart();base.pick=view.id;
    stack=[base];view=shoreState(view.id);theme='map';render();return;
  }
  if(view.page==='group')delete view.layout;
  theme=next;
  render({switching:true,restore:true});
}
function fly(sourceRect,target,c,reverse=false){
  if(!sourceRect||!target||reduced.matches||!sourceRect.width)return;
  const targetRect=target.getBoundingClientRect();
  if(!targetRect.width||targetRect.bottom<=0||targetRect.top>innerHeight)return;
  const floating=document.createElement('div');
  floating.className='flying'+(!reverse&&theme==='map'?' refract':'');floating.setAttribute('aria-hidden','true');
  floating.innerHTML=photo(c);document.body.append(floating);
  const frame=r=>({transform:`translate(${r.x}px,${r.y}px) scale(${r.width/300},${r.height/400})`});
  const a=sourceRect,b=targetRect;
  const animate=motion(floating,[frame(a),{transform:`translate(${a.x*.5+b.x*.5}px,${Math.min(a.y,b.y)+Math.abs(b.y-a.y)*.5-36}px) scale(${(a.width+b.width)/559},${(a.height+b.height)/745})`,offset:.48},frame(b)],reverse?480:630);
  target.style.visibility='hidden';
  const finish=()=>{target.style.visibility='';floating.remove()};
  if(animate)animate.finished.then(finish,finish);else finish();
}
function render({source,old,switching,restore}={}){
  clearTimeout(timer);cancelGesture();Rose.stop();els('.flying').forEach(n=>n.remove());
  const fromRibbon=switching&&theme==='map'&&view.page==='home'?el('.silk svg',main)?.getBoundingClientRect():null;
  const page=view.page,book=theme==='book',cover=page==='home';
  const start=source?.querySelector('.photo')?.getBoundingClientRect();
  const prev=old?.page==='detail'?el('.detail figure .photo')?.getBoundingClientRect():null;
  const incomingGroup=source?.matches('.island,.hamlet')?source.getBoundingClientRect():null;
  const anchor=source?.getBoundingClientRect();
  els('.depart').forEach(n=>n.remove());
  const before=el('main > section');
  const previousPhoto=el('.detail figure .photo');
  if(!reduced.matches&&before&&page!=='classroom'&&!before.matches('.lesson')&&(switching||incomingGroup||page==='detail'||page==='shore'||restore||page==='search')){
    if(prev&&previousPhoto)previousPhoto.style.visibility='hidden';
    if(start?.width&&source&&page==='detail')el('.photo',source).style.visibility='hidden';
    before.inert=true;before.classList.add('depart');document.body.append(before);
    const out='none';
    if(incomingGroup)before.style.transformOrigin=`${anchor.x+anchor.width/2}px ${anchor.y+anchor.height/2-before.offsetTop}px`;
    const anim=motion(before,[{opacity:1,transform:'none'},{opacity:0,transform:out}],150);
    anim.finished.then(()=>before.remove(),()=>before.remove());
  }
  document.body.dataset.mode=theme;
  document.body.dataset.page=page;
  updateHeader();
  el('.toBook').dataset.do=book?'map':'book';el('.toBook').setAttribute('aria-label',book?'지도로 보기':'책으로 보기');
  el('.toBook').innerHTML=icon(book?'map':'book')+`<span>${book?'지도로 보기':'책으로 보기'}</span>`;
  el('.atlasTitle').innerHTML=icon('spark')+(book?'책으로 보기':'한눈에 보기')+icon('spark');
  const card=byId.get(view.id);
  main.innerHTML=cover?(book?bookHome():mapHome()):page==='bearing'?compassHome():page==='shore'?shorePage():page==='gallery'?spreadPage():page==='group'?district(view.n,view.place):
    page==='classroom'?classroom():page==='journal'?journalPage():page==='detail'?detailPage(card):searchPage(view.q);
  if(book&&cover){
    el('.bookPage').scrollTop=bookTop;
    
  }else if(cover)setupMap();
  else if(page==='gallery')setupSpread();
  else if(page==='bearing')setupCompass();
  else if(page==='shore')setupShore();
  else if(page==='detail'){
    threads();
    const updates=el('.cardUpdates',main);
    for (const task of [window.cardReview?.(card.아이디,el('.publicReview',updates)),window.editorNote?.(card.아이디,el('.publicNote',updates))]) {
      task?.then(()=>{if(updates.isConnected)threads()}).catch(console.warn);
    }
  }
  else if(page==='group')positionTowns(); 
  else if(page==='classroom')classSetup();
  if(!cover&&restore&&view.scroll&&el('.pageScroll',main))el('.pageScroll',main).scrollTop=view.scroll;
  const section=main.firstElementChild;
  if(page==='classroom'){
    motion(el('.classCanvas'),[{opacity:.2,transform:'scale(.96)'},{opacity:1,transform:'none'}],400);
  }else if(fromRibbon){
    Rose.unfold(section,fromRibbon,engrave.ids,phone.matches);
  }else if(switching){
    motion(section,[{opacity:0,transform:book?'translateY(-5%) scale(1.05)':'scale(.67)'},{opacity:1,transform:'none'}],700);
  }else if(incomingGroup){
    section.style.transformOrigin=`${anchor.x+anchor.width/2}px ${anchor.y+anchor.height/2-main.offsetTop}px`;
    motion(section,[{opacity:0,transform:'scale(.28)'},{opacity:1,transform:'none'}],660,60);
    popTiles();
  }else if(page==='search'||page==='group'){
    motion(section,[{opacity:0,transform:'scale(.92)'},{opacity:1,transform:'none'}],430);
  }else if(page==='detail'){
    motion(el('.caption'),[{opacity:0,transform:'translateX(26px)'},{opacity:1,transform:'none'}],460,150);
    els('.follow',main).slice(0,10).forEach((b,i)=>motion(b,[{opacity:0,transform:'translate(-19px, 0)'},{opacity:1,transform:'none'}],410,220+i*48));
  }else if(cover&&!book){
    els('.island').forEach((b,i)=>motion(b,[{opacity:0,scale:old?'1.36':'.86'},{opacity:1,scale:'1'}],520,old?0:20*i));
  }
  if(page==='shore'||page==='bearing')motion(section,[{opacity:.5},{opacity:1}],170);
  if(page==='detail'&&start)fly(start,el('.detail figure .photo'),card);
  else if(prev&&restore&&old?.id)fly(prev,el(`[data-open="${old.id}"] .photo`,main),byId.get(old.id),true);
  if(page==='journal'&&el('.undo'))el('.undo').hidden=!undoState;
  let focus=restore&&view.returnTo?els('button',main).find(b=>[b.dataset.group,b.dataset.open,b.dataset.do].includes(view.returnTo)):null;
  if(restore&&view.returnTo&&!focus&&view.page!=='bearing')focus=els('header button').find(b=>b.dataset.do===view.returnTo&&!b.hidden);
  if(page==='classroom')focus=el('main .lesson');
  if(page==='bearing'&&old&&(!focus||!focus.offsetWidth))focus=el('main .sample.chosen')||el('main .sample');
  if(page==='shore'&&!focus&&document.body.classList.contains('byKeys'))focus=el('main .featuredArt');
  if(!focus&&page==='gallery'&&old)focus=el('main .print');
  if(!focus&&page==='search')focus=el('input');
  if(!focus&&(old||source||switching||restore))focus=el('.bar button, .ribbon, .island',main);
  if(focus&&!syncing&&(!['shore','bearing'].includes(page)||document.body.classList.contains('byKeys')))focus.focus({preventScroll:true});
  inform(cover?(book?'책으로 보기':'한눈에 보기'):page==='bearing'?'그림 나침반':page==='gallery'?groupName(view.group):page==='classroom'?byId.get(view.set[view.i].id).제목:page==='journal'?'지나온 길':page==='detail'?card.제목:page==='search'?'카드 찾기':groups[view.n-1].이름);
  later();
}
function record(n){if(n&&trail.at(-1)!==n)trail.push(n)}
function act(command,source=null,local=true){
  if(command.startsWith('titlePath:')){lessonAct('titlePath',command.slice(10));return}
  if(command.startsWith('newPath:')){if(view.page==='journal')restorePlan(command.slice(8));return}
  if(local&&!['savePath','readPath','cancelPlan'].includes(command)&&!command.startsWith('acceptPlan:')){
    const move=view.page==='gallery'&&['nextPrint','prevPrint'].includes(command);
    if(move)send('leaf:'+Math.max(0,Math.min(cardsFor(view.group).length-1,view.first+(command==='nextPrint'?view.capacity:-view.capacity))));
    else send(command);
  }
  Rose.stop();
  const [op,arg]=command.split(':');
  if(compassAction(op,arg,source))return;
  if(view.page!=='classroom'&&(spreadAct(op,arg,source)||lessonAct(op,arg,source)))return;
  if(journeyAct(op,arg,source,local))return;
  if(op==='group'&&groups[Number(arg)-1]){
    if(theme==='map')openShore(view.id&&byId.get(view.id)?.갈래===+arg?view.id:waypoints()[+arg-1][0].아이디,source);else openView({page:'group',n:+arg},source);
  }else if(op==='card'&&byId.has(arg)){
    startCard(arg,source);
  }else if(op==='book'||op==='map')switchMode(op);
  else if(op==='today'){bookTop=0;el('.bookPage')?.scrollTo(0,0)}
  else if(op==='toc'){el('.contents h2')?.scrollIntoView({block:'start'});if(!syncing)el('.contents h2')?.focus({preventScroll:true})}
  else if(op==='search'){
    if(view.page==='search'){if(!syncing)el('input').focus()}
    else openView({page:'search',q:''},source);
  }else if(op==='egg'&&view.page==='search'){search('달걀');if(!syncing)el('input').focus()}
  else if(op==='query'&&view.page==='search')search(command.slice(6));
  else if(op==='home')home();
  else if(op==='back')back();
  else if(op==='next')showNext();
  else if(op==='pause'){
    paused=!paused;
    if(el('.tools')){el('.tools').innerHTML=promptTools();if(!syncing)el('[data-do=pause]')?.focus({preventScroll:true})}
    later();
  }else if(op==='plus'||op==='minus'||op==='fit'){
    const area=el('.waters');
    if(!area)return;
    const {width,height}=area.getBoundingClientRect();
    if(op==='fit'){camera={z:1,x:0,y:0};applyCamera(true)}
    else zoom(camera.z*(op==='plus'?1.36:1/1.36),width/2,height/2,true);
  }
}
let suppressUntil=0;
function applyCamera(smooth){
  const water=el('.waters'),content=el('.islands');if(!water||!content)return;
  const {width:w,height:h}=water.getBoundingClientRect();
  const bound=(value,size)=>Math.min(size*.12,Math.max(-size*(camera.z-.88),value));
  camera.x=camera.z===1?0:bound(camera.x,w);
  camera.y=camera.z===1?0:bound(camera.y,h);
  el('.atlas',main)?.classList.toggle('zoomed',camera.z>1.015);
  content.style.transition=smooth?'transform .4s '+ease:'none';
  content.style.transform=`translate(${camera.x}px,${camera.y}px) scale(${camera.z})`;
  el('.zoom [data-do=minus]').disabled=camera.z<=1;
  el('.zoom [data-do=plus]').disabled=camera.z>=3;
  later();
}
function zoom(z,x,y,smooth=false){
  const newZoom=Math.max(1,Math.min(3,z)), ratio=newZoom/camera.z;
  camera={z:newZoom,x:x-(x-camera.x)*ratio,y:y-(y-camera.y)*ratio};
  applyCamera(smooth);
}
function setupMap(){
  const area=el('.waters'),content=el('.islands');
  applyCamera(false);
  const points=new Map();
  let distance=0,last,origin,moved=false,wheelTimer,pinchEnd;
  // 물음이 길어져도 섬 이름을 가리지 않도록 아래 여백을 확보한다.
  const heightWatch=new ResizeObserver(([entry])=>{area.style.setProperty('--occupy',Math.ceil(entry.target.offsetHeight+parseFloat(getComputedStyle(entry.target).bottom)-(innerHeight<680?1:17))+'px')});
  heightWatch.observe(el('.invitation',main));
  cancelGesture=()=>{heightWatch.disconnect();clearTimeout(wheelTimer);points.clear()};
  function center(){
    const a=[...points.values()],u=a[0],v=a[1]||u;
    return {x:(u.x+v.x)/2,y:(u.y+v.y)/2,d:Math.hypot(u.x-v.x,u.y-v.y)};
  }
  const locationOf=e=>{
    const rect=area.getBoundingClientRect();
    return {x:e.clientX-rect.left,y:e.clientY-rect.top};
  };
  area.addEventListener('pointerdown',e=>{
    if(e.button!==0)return;
    clearTimeout(wheelTimer);
    if(!points.size){moved=false;pinchEnd=null;origin=locationOf(e);suppressUntil=0}
    points.set(e.pointerId,locationOf(e)); last=center();distance=last.d;
    if(points.size===2)moved=true;
    clearTimeout(timer);
  });
  area.addEventListener('pointermove',e=>{
    if(!points.has(e.pointerId))return;
    points.set(e.pointerId,locationOf(e));const cur=center();
    if(!moved&&Math.hypot(cur.x-origin.x,cur.y-origin.y)<6)return;
    if(!moved&&camera.z===1&&points.size===1)zoom(1.24,origin.x,origin.y);
    moved=true;
    if(!area.hasPointerCapture(e.pointerId))area.setPointerCapture(e.pointerId);
    camera.x+=cur.x-last.x;camera.y+=cur.y-last.y;
    if(distance&&cur.d)zoom(camera.z*cur.d/distance,cur.x,cur.y);
    else applyCamera(false);
    last=cur;distance=cur.d;
  });
  function arrive(point){
    if(!point||camera.z<2.72||points.size||view.page!=='home')return;
    const rect=area.getBoundingClientRect();
    const button=document.elementFromPoint(point.x+rect.left,point.y+rect.top)?.closest('.island');
    if(button&&area.contains(button))act('group:'+button.dataset.group,button);
  }
  const release=e=>{
    if(e.type==='lostpointercapture'&&e.target!==area)return;
    if(points.size===2&&moved&&e.type==='pointerup'){
      pinchEnd=last;
    }
    if(!points.delete(e.pointerId))return;
    if(moved)suppressUntil=performance.now()+270;
    if(points.size){last=center();distance=last.d}
    else {if(camera.z<1.09)zoom(1,0,0,true);else if(pinchEnd)wheelTimer=setTimeout(()=>arrive(pinchEnd),220);later()}
  };
  for(const name of ['pointerup','pointercancel','lostpointercapture'])area.addEventListener(name,release);
  area.addEventListener('wheel',e=>{
    e.preventDefault();
    const {x,y}=locationOf(e);
    zoom(camera.z*Math.exp(-Math.max(-180,Math.min(180,e.deltaY*(e.deltaMode===1?16:1)))*.0022),x,y);
    clearTimeout(wheelTimer);
    wheelTimer=setTimeout(()=>{if(camera.z<1.08)zoom(1,0,0,true);else if(e.deltaY<0)arrive({x,y})},230);
  },{passive:false});
  content.addEventListener('focusin',e=>{
    if(camera.z===1||!e.target.matches(':focus-visible'))return;
    const a=area.getBoundingClientRect(),b=e.target.getBoundingClientRect();
    if(b.left<a.left||b.right>a.right||b.top<a.top||b.bottom>a.bottom){
      camera.x+=a.left+a.width/2-b.left-b.width/2;
      camera.y+=a.top+a.height/2-b.top-b.height/2;
      applyCamera(true);
    }
  });
}
document.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b||b.inert)return;
  if(b.matches('.island')&&performance.now()<suppressUntil&&e.detail>0)return;
  const command=b.dataset.do||(b.dataset.group?'group:'+b.dataset.group:b.dataset.open?'card:'+b.dataset.open:'');
  if(command)act(command,b);
});
document.addEventListener('input',e=>{if(e.target.matches('.searchPage input'))act('query:'+e.target.value)});
document.addEventListener('pointerdown',()=>document.body.classList.remove('byKeys'));
document.addEventListener('keydown',e=>{
  document.body.classList.add('byKeys');
  if(el('main .waySheet[open]'))return;
  if(view.page==='classroom'){
    if(e.altKey||e.ctrlKey||e.metaKey)return;
    const k={ArrowLeft:'previousSlide',ArrowRight:'nextSlide',PageUp:'previousSlide',PageDown:'nextSlide',Escape:'back',f:'full',F:'full'}[e.key];
    if(k){e.preventDefault();act(k)}
    return;
  }
  if(compassKey(e))return;
  if(view.page==='gallery'&&!e.target.matches('input,select')&&!e.altKey&&!e.metaKey&&!e.ctrlKey){
    const go={ArrowLeft:'prevPrint',ArrowRight:'nextPrint',PageUp:'prevPrint',PageDown:'nextPrint','+':'larger','-':'smaller'}[e.key];
    if(go){e.preventDefault();act(go);return}
  }
  if(e.key==='Escape'){
    e.preventDefault();
    if(view.page!=='home')act('back');
    else if(camera.z!==1&&theme==='map')act('fit');
    else if(theme==='map')act('book');
    return;
  }
  if(e.target.matches('input,select')||e.metaKey||e.ctrlKey||e.altKey||view.page!=='home'||theme!=='map')return;
  if(e.key==='+'||e.key==='='||e.key==='-')act(e.key==='-'?'minus':'plus');
  const delta={ArrowLeft:[80,0],ArrowRight:[-80,0],ArrowUp:[0,65],ArrowDown:[0,-65]}[e.key];
  if(delta&&camera.z>1){e.preventDefault();camera.x+=delta[0];camera.y+=delta[1];applyCamera(true)}
});
document.addEventListener('visibilitychange',later);
reduced.addEventListener('change',()=>{if(el('.tools'))el('.tools').innerHTML=promptTools();later()});
window.addEventListener('resize',()=>{
  if(el('.islands')){
    els('.island').forEach((b,i)=>b.style.cssText=pos(plans()[i]));
    el('.track').outerHTML=route();applyCamera(false);
  }
  if(view.page==='gallery')paintSpread();if(view.page==='detail'||view.page==='classroom')threads();positionTowns();classFit();
});
if(embedded)window.addEventListener('message',e=>{
  if(e.origin!==location.origin||e.source!==parent||!e.data)return;
  const {type,action}=e.data;
  syncing=true;
  if(type==='d-scene'){
    intro(action);
  }else if(type==='d-sync'&&typeof action==='string'){
    const b=els('main button:not([hidden]),header:not([hidden]) button:not([hidden])').find(node=>(node.dataset.do||(node.dataset.group?'group:'+node.dataset.group:'card:'+node.dataset.open))===action);
    act(action,b,false);
  }else if(type==='d-clock'&&!paused&&theme==='map'&&view.page==='home'&&!reduced.matches&&!document.hidden&&camera.z<=1.08&&!el('.offer')?.matches(':hover,:focus'))showNext();
  syncing=false;
});
const entry=new URLSearchParams(location.search);
intro(location.protocol==='file:'?location.search.slice(1).split('&')[0]||'compass':entry.has('load')?'load':'compass');
if (byId.has(entry.get('card'))) openShore(entry.get('card'));
document.fonts.ready.then(()=>{threads();positionTowns();classFit();if(view.page==='gallery')paintSpread()});
