'use strict';
// Mobile edition of 처음 만나는 기독교 문화 (christculture.net).
// Text and church-calendar selection adapted from the original, CC BY-NC-SA 4.0.
const $=q=>document.querySelector(q), $$=q=>[...document.querySelectorAll(q)], main=$('#main'), sheet=$('#sheet'), lb=$('#lightbox');
const E=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const paths={
 home:'M3 10 12 3l9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z',
 book:'M12 6C9 4 5 4 2 4v14c3 0 7 0 10 2 3-2 7-2 10-2V4c-3 0-7 0-10 2v14',
 toc:'M8.5 5H21M8.5 12H21M8.5 19H21M3 5h.8M3 12h.8M3 19h.8',
 hub:'M21.6 12a9.6 9.6 0 1 1-19.2 0 9.6 9.6 0 1 1 19.2 0zM16.5 7.5 13.8 13.8 7.5 16.5 10.2 10.2z',
 album:'M6 5v14.7M6 21a2.25 2.25 0 0 1-2.25-2.25V5A2.25 2.25 0 0 1 6 2.75h13.3V21ZM12 3v8l2.3-1.5 2.2 1.5V3',
 find:'M17.5 10.3a7.3 7.3 0 1 1-14.6 0 7.3 7.3 0 1 1 14.6 0zM15.6 15.6 21 21',
 menu:'M3 5h18M3 12h18M3 19h18', close:'M5 5l14 14M19 5 5 19', back:'M15.5 4.5 8 12l7.5 7.5', next:'m9 5 7 7-7 7',
 save:'M5.5 4.5a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v17L12 17l-6.5 4.5Z',
 child:'M21.1 12.5a9.1 9.1 0 1 1-18.2 0 9.1 9.1 0 1 1 18.2 0zM12 3.5c-3 3 2 5 2.3 2M8.8 11.3v.5M15.2 11.3v.5M9.5 15a3.2 3.2 0 0 0 5 0',
 flip:'M8 13V3.4h8V13M16 18.8v1.8H8v-1.8M5 10c-2 .7-3 1.7-3 3 0 2.1 5 3.8 10 3.8s10-1.7 10-3.8c0-1.3-1-2.3-3-3m-1 4-3 2.7 3 2.3',
 check:'M4 12.5 9.5 18 20 6', zoom:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
 arch:'M2 9 12 3l10 6H2Zm3 3v6m4.5-6v6m5-6v6m4.5-6v6M2 21h20',
 moon:'M21 13A9 9 0 0 1 11 3a9 9 0 1 0 10 10Z',
 sun:'M12 2v2m7.07.93-1.42 1.42M22 12h-2m-.93 7.07-1.42-1.42M12 22v-2m-7.07-.93 1.42-1.42M2 12h2m.93-7.07 1.42 1.42M16.8 12a4.8 4.8 0 1 1-9.6 0 4.8 4.8 0 1 1 9.6 0',
 info:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 16v-5m0-3v.3',
 stack:'M9 6h11v15H9zM5 17 2 4l11-2',
};
function I(k,size=22,fill=false){return '<svg class="icon" aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="'+(fill?'currentColor':'none')+'" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[k]+'"/></svg>'}
const spark='<svg aria-hidden="true" class="star" width="23" height="23" viewBox="0 0 30 30" fill="currentColor"><path d="M15 0c1.6 12 3 13.4 15 15-12 1.6-13.4 3-15 15C13.4 18 12 16.6 0 15 12 13.4 13.4 12 15 0Z"/><path d="m6 6 9 7 9-7-7 9 7 9-9-7-9 7 7-9Z"/></svg>';
const original='https://christculture.net/', brand='처음 만나는 기독교 문화', key='book-v1';
const read=(k,def)=>{try{return JSON.parse(localStorage.getItem(k))||def}catch{return def}};
const P=Object.assign({got:{},ord:[],seen:{},saved:[],kid:false,last:'',font:1},read(key,{}));
let IX,C,S,ids,chapters,active,depth=history.state?.depth||0,seq=0,slide=0,scene=0,picks,deck,day,flipped=false,timer,filter='',term='',tab='cards',limit=12,bmark='got',chapterLimit=4;
if(!Array.isArray(P.saved))P.saved=[];
if(!Array.isArray(P.ord))P.ord=[];
if(!P.seen||typeof P.seen!=='object')P.seen={};
if(!P.got||typeof P.got!=='object')P.got={};
let viewKey=history.state?.uid||'first', cache={}, positions=new Map(), memoryOnly=false;
history.scrollRestoration='manual';
history.replaceState({...history.state,depth,uid:viewKey},'');
const save=()=>{try{localStorage.setItem(key,JSON.stringify(P))}catch{memoryOnly=true}};
const today=()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('.')};
function pick(seed,arr){let h=2166136261;for(const ch of seed){h^=ch.charCodeAt(0);h=Math.imul(h,16777619)}return arr[(h>>>0)%arr.length]}
function easter(y){ const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), mo = Math.floor((h + l - 7 * m + 114) / 31), da = ((h + l - 7 * m + 114) % 31) + 1; return new Date(y, mo - 1, da); }
function fin(w){ const c = String(w).charCodeAt(String(w).length - 1); return c >= 0xAC00 && c <= 0xD7A3 && (c - 0xAC00) % 28 > 0; }
const ida = w => fin(w) ? '이에요' : '예요', ira = w => fin(w) ? '이라서' : '라서';
const addD = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
function adventStart(y){ const x = new Date(y, 11, 25), w = x.getDay(); return addD(addD(x, -(w === 0 ? 7 : w)), -21); }
function season(now){
  const t = new Date(now.getFullYear(), now.getMonth(), now.getDate()), y = t.getFullYear();
  const E = easter(y), ash = addD(E, -46), palm = addD(E, -7), gf = addD(E, -2), pent = addD(E, 49), adv = adventStart(y), same = (a, b) => +a === +b;
  const W = {green: ['#2F6E50', '#24583F'], violet: ['#5E3E86', '#4A2F6C'], white: ['#F3EDE0', '#E6DCC6'], red: ['#A8292F', '#851D23']};
  let k, c;
  if (t >= new Date(y, 11, 25) || t <= new Date(y, 0, 6)) { k = '성탄 시기'; c = 'white'; }
  else if (t >= adv) { k = '대림절'; c = 'violet'; }
  else if (same(t, palm)) { k = '종려주일'; c = 'red'; }
  else if (same(t, gf)) { k = '성금요일'; c = 'red'; }
  else if (t >= ash && t < E) { k = '사순절'; c = 'violet'; }
  else if (same(t, pent)) { k = '성령강림절'; c = 'red'; }
  else if (t >= E && t < pent) { k = '부활 시기'; c = 'white'; }
  else { k = '연중 시기'; c = 'green'; }
  const word = {green: '초록색', violet: '보라색', white: '흰색', red: '붉은색'}[c];
  const line = k === '대림절' ? '대림절이에요. 많은 교회가 보라색을, 어떤 교회는 파란색을 써요.'
    : k === '연중 시기' ? '지금은 ‘연중 시기’예요. 많은 교회가 이때 초록색을 써요.'
    : `${k}${ida(k)}. 많은 교회가 ${word}을 써요.`;
  let until = Math.round((adv - t) / 864e5);
  return {k, c, col: W[c], line, word, toAdvent: (k === '연중 시기' && until > 0 && until <= 40) ? until : 0, adv};
}
const WD = ['일', '월', '화', '수', '목', '금', '토'], DAYMS = 864e5;
const dayNo = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / DAYMS);
function dayInfo(now){
  const s = season(now), t = new Date(now.getFullYear(), now.getMonth(), now.getDate()), y = t.getFullYear(), E = easter(y);
  const feasts = [[new Date(y, 11, 25), '성탄절'], [new Date(y, 0, 6), '주현절'], [E, '부활절'], [addD(E, -7), '종려주일'], [addD(E, -2), '성금요일'], [addD(E, -46), '재의 수요일'], [addD(E, 49), '성령강림절']];
  const f = feasts.find(([d]) => +d === +t);
  let line = '';
  if (s.k === '대림절') { const w = Math.floor((t - s.adv) / (7 * DAYMS)); line = `대림 ${['첫째', '둘째', '셋째', '넷째'][Math.max(0, Math.min(w, 3))]} 주`; }
  else if (s.toAdvent) line = `대림절까지 ${s.toAdvent}일`;
  return {s, t, red: t.getDay() === 0 || !!f, feast: f ? f[1] : '', line};
}
function todayStory(){
  const s = season(new Date());
  let all = IX.storyOrder.filter(id => { const c = IX.cards[IX.stories[id].card]; return c && !c.typ; });
  if(!all.length)all=IX.storyOrder;
  const chFor = (s.k === '대림절' || s.k === '성탄 시기') ? 'christmas' : (['사순절', '종려주일', '성금요일', '부활 시기'].includes(s.k) ? 'easter' : '');
  const sea = chFor ? all.filter(id => IX.cards[IX.stories[id].card].ch === chFor) : [];
  return pick('story-' + today(), sea.length && dayNo() % 2 === 0 ? sea : all);
}

function daily(){
 day=today();
 const sid=todayStory(),id=S[sid].card;
 if(P.tday?.d!==day||!Object.hasOwn(C,P.tday.id)){
  let pool=ids.filter(k=>k!==id&&!P.got[k]);
  P.tday={d:day,id:pick(day,pool.length?pool:ids)};save()
 }
 deck=P.tday.id;flipped=P.flip===day;
 picks=[...new Set([sid,'tischendorf-sinaiticus','last-supper-survives-1943','duccio-maesta-procession-1311',...IX.storyOrder])].filter(k=>S[k]).slice(0,3);
 slide=0;
}
function toast(t){clearTimeout(timer);$('#toast').textContent=t;$('#toast').classList.add('show');timer=setTimeout(()=>$('#toast').classList.remove('show'),2400)}
function photo(id,alt='',lazy=true){
 if(!Object.hasOwn(C,id))return '<img src="back.svg" alt="">';
 const path=IX.photos[id]||'/img/c/'+id+'.webp', [x,y]=C[id].cv;
 return path?'<img src="'+E(path)+'" style="object-position:'+x+'% '+y+'%" alt="'+E(alt)+'" '+(lazy?'loading="lazy"':'')+' decoding="async">':fallback(id)
}
function fallback(id){return '<span class="fallback" style="--tint:'+chapters[C[id].ch].color+'">'+spark+'<span>'+E(C[id].t)+'</span></span>'}
document.addEventListener('error',e=>{
 const img=e.target;if(img.tagName!=='IMG')return;
 const id=img.closest('[data-image]')?.dataset.image;
 if(C&&id&&C[id]){
  const c=C[id],cap=$('#caption'),src='/img/c/'+id+'.webp';
  if(img.getAttribute('src')!==src&&!img.dataset.retried){
   img.dataset.retried='1';
   if(IX.photos[id]===img.getAttribute('src')&&c.standard){
    Object.assign(c,c.standard);delete IX.photos[id];
    if(cap?.dataset.id===id)cap.innerHTML=credit(id);
   }
   img.src=IX.photos[id]||src;
   img.style.objectPosition=c.cv.join('% ')+'%';return
  }
  img.outerHTML=fallback(id)
 }else if(img.closest('[data-cover]'))img.replaceWith(document.createTextNode('그림을 불러오지 못했어요.'))
},true);
const pic=(id,cl='picture',alt='',lazy=true)=>'<span class="'+cl+'" data-image="'+id+'">'+photo(id,alt,lazy)+'</span>';
function external(u,t,cl=''){return /^https?:\/\//.test(u)?'<a target="_blank" rel="noopener noreferrer" class="'+cl+'" href="'+E(u)+'">'+E(t)+'</a>':''}
const nav=[['home','오늘','home'],['toc','차례','book'],['hub','둘러보기','hub'],['bible','성경 이야기','arch'],['album','내 카드 책','album']];
function navFor(target,mobile){
 return nav.map(([k,t,ic])=>'<a href="#'+k+'" '+(k===target?'aria-current="page"':'')+'>'+(mobile?I(ic,23):'')+'<span>'+t+'</span></a>').join('')
}
const act=(a,label,ic,cls='ib')=>'<button type="button" data-action="'+a+'" class="'+cls+'" aria-label="'+label+'">'+I(ic)+'</button>';
const logo='<a class="logo" href="#home"><img src="mark.svg" alt="" width="34" height="34">'+brand+'</a>';
function header(){
 const inner=active!=='home',reader=isReading(active);
 let target=active.startsWith('ch-')?'toc':/^(walk|hall|stories|diagram|depths|exhibit|deep-)/.test(active)?'hub':/^bible[-/]/.test(active)?'bible':active;
 $('#bar').innerHTML='<div class="wrap top">'+(inner?act('back','이전 화면','back','ib goback'):'')+logo+'<nav aria-label="주요 메뉴">'+navFor(target,false)+'</nav><div class="tools">'+(reader?'<button class="ib fontbtn" data-action="font" aria-label="글자 크기 조절">가<span>가</span></button>':'<a class="ib" aria-label="찾기" href="#find">'+I('find',24)+'</a>')+act('menu','전체 메뉴','menu')+'</div></div>';
 $('#tabs').innerHTML=navFor(target,true);
 document.body.classList.toggle('reading',reader);
 document.documentElement.style.setProperty('--size',[1,1.125,1.31][P.font]+'rem');
}
const guideTitle=window.CCBookTheme?'이용 안내':'이 책에 대하여';
function themeButton(){
 if(!window.CCBookTheme)return '';
 const dark=document.documentElement.dataset.bookTheme==='dark';
 const label=dark?'기본 테마로 변경':'다크 모드로 변경';
 return '<button type="button" class="ib theme-toggle" data-action="theme" title="'+label+'" aria-label="'+label+'">'+I(dark?'sun':'moon')+'</button>'
}
document.addEventListener('bookthemechange',()=>{
 const button=sheet.querySelector('.theme-toggle');
 if(!button)return;
 const focus=button===document.activeElement;
 button.outerHTML=themeButton();
 if(focus)sheet.querySelector('.theme-toggle').focus({preventScroll:true});
});
function menu(){
 sheet.innerHTML='<div class="sheet-head">'+logo+themeButton()+act('close','메뉴 닫기','close')+'</div><button class="switchrow" data-action="kid" aria-pressed="'+P.kid+'">'+I('child')+'아이와 함께 <span class="switch"></span></button><nav>'+[...nav,['find','찾기','find'],['depths','깊이 읽기','stack'],['diagrams','그림으로 보는 원리','toc'],['walks','테마 산책','sun'],['stories','긴 이야기','toc'],['notes',guideTitle,'info'],['sync','PC 원본 연동','flip']].map(([k,t,i])=>'<a href="#'+k+'">'+I(i)+' '+t+'</a>').join('')+'</nav><div class="minor">'+external(original+'compass/','그림 나침반')+'<a href="/?view=pc">PC 화면 보기</a>'+'</div>';
 sheet.showModal()
}
const pages={diagrams:'그림으로 보는 원리',depths:'깊이 읽기',sync:'PC 원본 연동',home:brand,toc:'차례',hub:'둘러보기',bible:'성경 이야기',find:'찾기',album:'내 카드 책',walks:'테마 산책',stories:'긴 이야기',notes:guideTitle};
function bookmark(code,hero=false){
 const yes=P.saved.includes(code);
 return '<button aria-label="'+(yes?'책갈피 해제':'책갈피에 저장')+'" aria-pressed="'+yes+'" class="ib bm '+(hero?'over':'')+'" data-bookmark="'+code+'">'+I('save',22,yes)+'</button>'
}
const section=(title,url,t='모두 보기')=>'<div class="section-head"><h2>'+title+'</h2>'+(url?'<a class="more" href="#'+url+'">'+t+'</a>':'')+'</div>';
const heading=(title,sub='')=>'<header class="pagehead"><h1>'+E(title)+'</h1>'+(sub?'<p>'+E(sub)+'</p>':'')+'</header>';
const dayLabel=()=>{const d=dayInfo(new Date());return (d.t.getMonth()+1)+'월 '+d.t.getDate()+'일 '+WD[d.t.getDay()]+'요일'};
const specials={
 'tischendorf-sinaiticus':['시나이 사본의 긴 여행','시나이산의 한 수도원에서 런던까지,<br>1,600년 된 성경은 어떻게 건너갔을까요?'],
 'last-supper-survives-1943':['폭격에서 살아남은 최후의 만찬','수도원 식당의 지붕이 무너진 그날 밤,<br>무엇이 레오나르도의 그림을 지켜 냈을까요?'],
 'duccio-maesta-procession-1311':['그림을 따라 걸은 도시','시민들이 가게 문을 닫고 거리로 나왔어요.<br>사람들이 따라간 그림에는 누가 있었을까요?']
};
function sameFeature(sid,s){
 const titles={"last-supper-survives-1943": 1591697889, "duccio-maesta-procession-1311": 2793504557, "tischendorf-sinaiticus": 3249632852};
 let n=2166136261;
 for(const c of s.t+'|'+s.lead)n=Math.imul(n^c.codePointAt(0),16777619);
 return titles[sid]===(n>>>0)
}
function hero(){
 const sid=picks[slide], s=S[sid], special=sameFeature(sid,s)?specials[sid]:null, first=sid==='tischendorf-sinaiticus'&&C['egy-sinai'], title=special?.[0]||s.t, code='s-'+sid;
 const cover=window.storyCover?.(sid),imageId=first?'egy-sinai':s.card;
 return `<div class="heroart" ${cover?'':`data-image="${imageId}"`}>${cover?window.storyCoverImage(cover,'hero'):photo(imageId,'',false)}</div>
 <div class="wrap herowrap">
 <div class="story-intro"><div class="eyebrow">${spark}${['오늘의 이야기','추천 이야기','추천 이야기'][slide]}<i></i></div>
 <h1 class="${title.length>23?'long':''}"><a href="#${code}">${E(title)}</a></h1>
 <p>${special?.[1]||E(s.lead.split(/(?<=\.)\s/)[0])}</p>
 <div class="hero-acts"><a class="btn cream" href="#${code}">${I('book',20)}이야기 읽기</a>${bookmark(code,true)}</div>
 </div><div class="pager" aria-label="이야기 선택">${picks.map((k,i)=>`<button data-slide="${i}" aria-label="${E(S[k].t)}" aria-pressed="${slide===i}"><i></i></button>`).join('')}</div>
 <button data-action="credit" class="caption">그림 출처 ${I('info',14)}</button>
 </div>`
}
function dailyCard(){
 const d=dayInfo(new Date()), c=C[deck];
 return `<div class="daytext"><div class="dayline">${I('sun',18)} ${dayLabel()}<span>·</span>${d.feast||d.s.k}</div>
 <h2>${flipped?E(c.t):'오늘의 카드'}</h2>
 <p>${flipped?E(c.tag):'하루에 한 장씩, 나만의 카드 책을 채워 보세요.'}</p>
 ${flipped?`<a href="#c-${deck}" class="btn">${I('book',18)}${P.got[deck]?'다시 읽기':'카드 읽기'}</a>`:`<button class="btn" data-action="flip">${I('flip',18)}카드 뒤집기</button>`}</div>
 <button class="fan ${flipped?'flipped':''}" data-action="${flipped?'open':'flip'}" aria-label="${flipped?'오늘의 카드 읽기':'오늘의 카드 뒤집기'}"><span class="shine">${spark.repeat(4)}</span><span class="stack"><span class="back"></span><span class="back"></span><span class="frontcard"><span class="back"></span>${pic(deck,'face','',false)}</span></span></button>`
}
function walkTile(w){
 return `<a class="tile" href="#walk-${w.id}">${pic(w.coverCardId)}<h3>${E(w.shortTitle)}</h3><span class="meta">카드 ${w.ids.length}장 · ${w.minutes}분</span></a>`
}
function cardTile(id,context=''){
 let c=C[id];return `<a href="#c-${id}${context}" class="tile cardtile">${pic(id)}${P.got[id]?'<span class="have" aria-label="모은 카드">'+I('check',16)+'</span>':''}<h3>${E(c.t)}</h3><span class="meta">${E(IX.sets[c.set].k)}</span></a>`
}
function storyTile(sid){
 const s=S[sid],cover=window.storyCover?.(sid);
 const thumb=cover?`<span class="picture">${window.storyCoverImage(cover,'tile')}</span>`:pic(s.card);
 return `<a href="#s-${sid}" class="row">${thumb}<span><small>${E(chapters[C[s.card].ch].t)}</small><strong>${E(s.t)}</strong></span></a>`
}
function resume(){
 if(!P.last||!C[P.last])return '';
 return `<a class="resume" href="#c-${P.last}">${I('book',18)}<span>이어서 읽기</span><b>${E(C[P.last].t)}</b></a>`
}
const halls=()=>[{title:'성경 이야기관',id:'bible',items:IX.bible},...IX.halls];
function hallTiles(){
 return '<div class="grid halls">'+halls().map((h,i)=>`<a class="hall" href="#${i?'hall-'+h.id:'bible'}">${i===1&&detailMedia['exhibit-pascal']?detailThumb('exhibit-pascal','picture'):i===3&&detailMedia['exhibit-annunciation']?detailThumb('exhibit-annunciation','picture'):pic(['art-babel','hand-matthew','arch-madaba','ren-annunciation'][i])}<span>${h.title}</span></a>`).join('')+'</div>'
}
function home(){
 const walks=IX.walks.length===6?[2,3,0,4,1,5].map(i=>IX.walks[i]):IX.walks, list=IX.storyOrder.filter(s=>!picks.includes(s));
 return `<section class="hero" aria-label="오늘 펼친 쪽">${hero()}</section>
 <div class="wrap">
 <div class="toprow"><section class="daily">${dailyCard()}</section>
 <section class="walkrail">${section('테마 산책','walks')}<div class="rail">${walks.map(walkTile).join('')}</div></section></div>
 ${resume()}
 <section class="block">${section('전시관 둘러보기','hub')} ${hallTiles()}</section>
 ${highlights()}
 <section class="block stories">${section('마음을 움직이는 이야기','stories')}<div class="rows">${[0,1,2,3].slice(0,list.length).map(n=>storyTile(list[(dayNo()+n)%list.length])).join('')}</div></section>
 <section class="block">${section('처음 만나는 카드','toc','차례 보기')}<div class="rail cards">${['hand-adam','gl-chartres','pas-supper','abb-michel','il-kells','bq-angelus'].filter(k=>C[k]).map(k=>cardTile(k)).join('')}</div></section></div>`
}

const chapterCards=ch=>ch.sets.flatMap(k=>IX.sets[k].cards);
const group=(arr,cl='grid cards')=>'<div class="'+cl+'">'+arr.join('')+'</div>';
const pageWrap=(content,cl='')=>'<div class="wrap page '+cl+'">'+content+'</div>';
function toc(){
 return pageWrap(heading('차례','그림과 노래, 건축과 문학을 담은 '+IX.chapters.length+'개 장')+
 group(IX.chapters.map(ch=>`<a class="row" href="#ch-${ch.id}">${pic(ch.cover)}<span><small>${ch.no}장 · ${ch.n}장의 카드</small><strong>${E(ch.t)}</strong></span></a>`),'rows'))
}
function chapter(ch){
 const sets=ch.sets.map(k=>IX.sets[k]);
 return pageWrap(heading(ch.no+'장  '+ch.t,ch.intro)+sets.slice(0,chapterLimit).map(s=>`<section class="set">${section(E(s.t))}${group(s.cards.map(id=>cardTile(id)))}</section>`).join('')+more(sets.length-chapterLimit,'chapters'))
}
function hub(){
 return pageWrap(heading('둘러보기')+hallTiles()+highlights()+
 '<a class="plateLink" href="#diagrams"><img loading="lazy" src="diagrams/kch-geumsan-3.svg" alt=""><span><small>단계별 도해 21점</small><b>그림으로 보는 원리</b></span>'+I('back',20)+'</a>'+
 '<section class="block">'+section('테마 산책','walks')+'<div class="rail">'+IX.walks.map(walkTile).join('')+'</div></section>'+
 '<section class="block">'+section('긴 이야기','stories')+group(IX.storyOrder.slice(0,4).map(storyTile),'rows')+'</section>'+
 '<div class="minor">'+external(original+'compass/','그림 나침반')+external(original+'#pilgrim','천로역정 특집')+'</div>')
}
function hall(h){return hallPage(h)}
function walk(w){
 return pageWrap(heading(w.title,w.desc)+
 '<p class="detailmeta">카드 '+w.ids.length+'장 · 약 '+w.minutes+'분</p>'+group(w.ids.map((id,i)=>`<a class="row" href="#c-${id}~${w.id}">${pic(id)}<span><small>${i+1}번째 카드${P.got[id]?' · 읽음':''}</small><strong>${E(C[id].t)}</strong></span></a>`),'rows'))
}
function more(n,a='more'){return n>0?'<button class="btn pale loadmore" data-action="'+a+'">더 보기 <span>'+n+'개 남음</span></button>':''}
const clean=s=>s.toLowerCase().normalize('NFC').replace(/\s+/g,'');
const lookup={};
function buildIndex(){
 for(const k of Object.keys(lookup))delete lookup[k];
 Object.entries(IX.items).forEach(([k,v])=>{(lookup[v.card]??=[]).push(v)});
 ids.forEach(id=>{
  const c=C[id];c.search=clean([c.t,IX.deepInfo[id]?.title,IX.deepInfo[id]?.set,id==='egy-sinai'?'시나위 쌍둥이 자매 아그네스 마거릿':'',c.tag,c.q,c.kq,c.by,chapters[c.ch].t,IX.sets[c.set].k,IX.sets[c.set].t,...(lookup[id]||[]).flatMap(it=>[it.t,it.o,it.p,it.h,it.m,it.g,it.y])].join(' '));
 });
}
function search(){
 return pageWrap(heading('찾기')+`<label class="searchbox">${I('find')}<input id="query" type="search" inputmode="search" autocomplete="off" aria-label="검색어" placeholder="제목, 작품, 인물로 찾아보세요" value="${E(term)}"></label>
 <div id="results">${results()}</div>`)
}
function results(){
 const q=clean(term);
 if(!q&&!filter)return '<div class="chips">'+['성탄','다윗','스테인드글라스','바흐','한국','레오나르도'].map(k=>'<button data-term="'+k+'">'+k+'</button>').join('')+'</div><section class="block">'+section('추천 카드')+group(['nat-honthorst','lib-admont','hand-adam','gl-chartres','pas-supper','ren-maesta'].filter(k=>C[k]).map(k=>cardTile(k)))+'</section>';
 const cards=ids.filter(k=>C[k].search.includes(q)&&(!filter||C[k].ch===filter)),st=IX.storyOrder.filter(k=>clean([S[k].t,S[k].lead,S[k].k,C[S[k].card].t].join('')).includes(q)&&(!filter||C[S[k].card].ch===filter)),ex=halls().flatMap(h=>h.items.map(it=>({...it,h:h.title,code:(h.id==='bible'?'bible-':'exhibit-')+it.id}))).filter(it=>!filter&&clean([it.title,it.ref,it.desc,it.h,it.related].join('')).includes(q));
 const lbs={cards:'카드',stories:'긴 이야기',ex:'전시',deep:'깊이 읽기'},lists={cards,stories:st,ex,deep:cards.filter(k=>IX.deep[k])};
 let on=tab in lists?tab:'cards';if(!lists[on].length)on=Object.keys(lists).find(t=>lists[t].length)||on;
 let a=lists[on];return `<div class="segments">${Object.entries(lbs).map(([k,v])=>`<button data-search="${k}" aria-pressed="${on===k}" ${lists[k].length?'':'disabled'}>${v} ${lists[k].length}</button>`).join('')}</div>
 ${!a.length?'<p class="empty">검색 결과가 없어요. 이름을 조금 짧게 적어 보세요.</p>':group(a.slice(0,limit).map(k=>on==='cards'?cardTile(k):on==='stories'?storyTile(k):on==='deep'?depthTile(k):entryRow(k.code,k.h)),on==='cards'||on==='deep'?'grid cards':on==='ex'?'entries':'rows')}${more(a.length-limit)}`
}
function searchUpdate(){limit=12;$('#results').innerHTML=results()}
function album(){
 const got=[...new Set([...P.ord,...ids.filter(i=>P.got[i])])].filter(k=>C[k]&&P.got[k]).reverse();
 const saved=P.saved.filter(k=>isReader(k)?!!detailFor(k):k.startsWith('s-')?S[k.slice(2)]:C[k.slice(2)]);
 const chs=IX.chapters.filter(ch=>chapterCards(ch).some(id=>P.got[id]));
 const list=bmark==='got'?got:saved;
 const content=!list.length?`<div class="empty">${I(bmark==='got'?'stack':'save',38)}<h2>${bmark==='got'?'첫 카드를 모아 보세요':'책갈피가 비어 있어요'}</h2><p>${bmark==='got'?'이야기를 끝까지 읽으면 카드를 책에 꽂을 수 있어요.':'카드, 이야기, 전시, 깊이 읽기에서 책갈피를 누르면 여기에 모여요.'}</p><a class="btn" href="${bmark==='got'?'#c-'+deck:'#stories'}">${bmark==='got'?'오늘의 카드 읽기':'이야기 고르기'}</a></div>`:
 bmark==='got'?group(got.slice(0,limit).map(k=>cardTile(k))):group(saved.slice(0,limit).map(bookRow),'rows');
 return pageWrap(heading('내 카드 책')+
 `<div class="gauge"><span>모은 카드 <b>${got.length}</b> / ${ids.length}장</span><progress max="${ids.length}" value="${got.length}"></progress></div>
 ${resume()}<div class="segments"><button data-album="got" aria-pressed="${bmark==='got'}">모은 카드 ${got.length}</button><button data-album="saved" aria-pressed="${bmark==='saved'}">책갈피 ${saved.length}</button></div>
 ${content}${more(list.length-limit)}${recentSection()}
 <details><summary>순례 여권 · ${chs.length} / ${IX.chapters.length}장</summary><p>한 장에서 카드를 한 개 이상 모으면 그 장에 도장이 찍혀요.</p><div class="stamps">${IX.chapters.map(ch=>`<a href="#ch-${ch.id}" class="${chs.includes(ch)?'inked':''}">${chs.includes(ch)?I('check',17):''}${ch.no}장 ${E(ch.t)}</a>`).join('')}</div></details>
 <details id="backup"><summary>기록 보관과 불러오기</summary><p>이 브라우저에만 기록이 남아요. 같은 브라우저에서는 PC 화면과 모바일 화면이 카드 책을 함께 써요. 다른 기기로 옮기려면 파일로 저장한 뒤 불러와 주세요.</p>
 <div class="actions"><button class="btn" data-action="export">파일로 저장</button><button class="btn pale" data-action="import">기록 불러오기</button><input id="upload" type="file" accept=".json,application/json" hidden></div></details>`)
}
function notes(){
 const intro=window.CCBookTheme?'<p>전체 메뉴 위쪽의 달을 누르면 다크 모드로, 해를 누르면 밝은 기본 화면으로 바뀌어요.</p><h2>이 책에 대하여</h2>':'';
 return pageWrap(heading(guideTitle)+`<article class="prose">${intro}<p>「처음 만나는 기독교 문화」는 그림과 노래, 성당과 책, 사람들의 이야기를 하루 한 편씩 읽고 그림 카드를 모으는 책이에요.</p>
 <a class="btn pale" href="#sync">PC 원본 연동 확인</a><h2>아이와 함께 읽을 때</h2><p>메뉴나 카드에서 ‘아이와 함께’를 켜면 카드의 질문과 장면이 쉬운 문장으로 바뀌어요. 긴 이야기와 상세 자료는 어른이 먼저 읽어 주세요.</p>
 <h2>아직 전문가 검수 전이에요</h2><p>이 책은 AI의 도움을 받아 초안을 썼어요. 잘못된 내용이 있을 수 있으니 이름, 연도, 인용 등은 각 글에 표시된 출처와 함께 살펴보세요. </p>
 <h2>글과 그림의 출처</h2><p>${external(original,brand)}의 글과 교회력, 카드 선정을 모바일용으로 편집했습니다. 원문과 편집한 글은 ${external('https://creativecommons.org/licenses/by-nc-sa/4.0/deed.ko','CC BY-NC-SA 4.0')} 조건으로 나눌 수 있어요. 그림은 각 작품에 표시된 조건을 따릅니다. 화면에 맞게 크기와 표시 범위를 조정했어요.</p>
 <details><summary>그림별 출처와 이용 조건</summary>${ids.map(id=>'<p><b>'+E(C[id].t)+'</b><br>'+credit(id)+'</p>').join('')}</details>
 <p>제목 글꼴은 <a href="/compass/fonts/OFL-gowun.txt" target="_blank" rel="noopener">고운바탕</a>을 사용했어요.</p>
 <p>${external(original+'?view=pc#notes','만든 이의 노트 읽기')}</p></article>`,'narrow')
}
const textParas=t=>(Array.isArray(t)?t:[t]).filter(p=>p&&typeof p==='string').map(p=>'<p>'+E(p)+'</p>').join('');
const block=(name,v)=>v?.length?'<h2>'+name+'</h2>'+textParas(v):'';
const details=(name,body)=>body?'<details><summary>'+name+'</summary>'+body+'</details>':'';
function sources(arr){
 const urls=new Set();
 return details('참고 자료와 출처',arr.filter(v=>v?.u&&!urls.has(v.u)&&urls.add(v.u)).map(v=>'<p>'+external(v.u,v.l||v.u)+'</p>').join(''))
}
function cautions(arr){
 const unique=new Set();
 return arr.filter(v=>v.x&&!unique.has(v.x)&&unique.add(v.x)).map(v=>'<aside class="notice"><b>'+E(v.t)+'</b> '+E(v.x)+'</aside>').join('')
}
function credit(id){
 const [txt,url]=C[id].credit;
 if(!txt)return '<a href="#c-'+id+'">카드에서 그림 출처 보기</a>';

 return E(txt)+' '+(url?external(url,'작품 정보'):'')
}
const disclaimer='<div class="disclaim"><a href="#notes">'+I('info',16)+' AI 초안 · 전문가 검수 전</a></div>';
const titleBar=(title,code,crumb)=>`<div class="titlebar"><div><div class="crumb">${crumb}</div><h1>${E(title)}</h1></div>${bookmark(code)}</div>`;
function collectBox(id){
 const yes=P.got[id];
 return `<div class="collectbox">${pic(id)}<div><span class="meta">${yes?'내 카드 책에 꽂힌 카드':'이어진 카드'}</span><h3><a href="#c-${id}">${E(C[id].t)}</a></h3>${yes?'<a href="#album" class="btn">'+I('check',18)+'카드 책 보기</a>':'<button class="btn" data-collect="'+id+'">'+I('album',18)+'카드 책에 꽂기</button>'}</div></div>`
}
function figure(id,c,focus){
 const no=IX.photos[id]===null;
 return `<figure class="painting">${no?fallback(id):`<button data-zoom="${id}" aria-label="그림 크게 보기" data-image="${id}" ${focus?'style="--x:'+focus[0]+'%;--y:'+focus[1]+'%;--scale:'+Math.min(3.5,focus[2])+'"':''}>${photo(id,c.alt,false)}<span>${I('zoom',19)}</span></button>`}
 <figcaption id="caption" data-id="${id}">${credit(id)}</figcaption></figure>`
}
function storyCredit(sid,id){
 const cover=window.storyCover?.(sid);
 return cover?E(cover.cr)+' '+external(cover.cru,'사진 정보'):credit(id)
}
function storyFigure(sid,id,c){
 const cover=window.storyCover?.(sid);
 if(!cover)return figure(id,c);
 const [x,y,scale]=cover.focus||[50,50,1];
 return `<figure class="painting"><button data-story-zoom="${E(sid)}" aria-label="사진 크게 보기" style="--x:${x}%;--y:${y}%;--scale:${scale}">${window.storyCoverImage(cover,'full')}<span>${I('zoom',19)}</span></button>
 <figcaption>${storyCredit(sid,id)}</figcaption></figure>`
}
function story(sid,d){
 const id=S[sid].card,c=d.cards[id],st=d.stories[sid];
 const kidWarn=P.kid&&!st.a?.includes('아이')?'<aside class="notice">청소년과 어른을 위한 이야기예요. <a href="#c-'+id+'">아이와 읽는 카드 보기</a></aside>':'';
 return pageWrap(`<article>${titleBar(st.t,'s-'+sid,'<a href="#stories">긴 이야기</a> · '+E(chapters[C[id].ch].t))}<p class="dateline">${E(st.k)}</p>${kidWarn}${disclaimer}
 ${storyFigure(sid,id,c)}<div class="prose"><p class="lead">${E(st.lead)}</p>${textParas(st.body)}${block('지금 그 자리',st.after)}${block('확실하지 않은 것',st.unc)}</div>
 ${cautions(st.c||[])}${collectBox(id)}${sources(st.src||[])}
 <div class="actions">${IX.deep[id]?'<a class="btn" href="#deep-'+id+'">'+I('book',19)+' 깊이 읽기</a>':''}<a class="btn pale" href="#c-${id}">카드 자세히 보기</a><a class="btn pale" href="#stories">다른 이야기</a></div></article>`,'narrow reader')
}
function collect(id){
 if(!C[id]||P.got[id])return false;P.got[id]=today();P.ord.push(id);save();
 toast(memoryOnly?'브라우저 저장이 꺼져 있어 이번에만 간직해요.':'내 카드 책에 한 장을 꽂았어요.');return true
}
function exportBook(){
 const nativeDeep={...P.deep};
 for(const id of Object.keys(IX.deep))for(const prefix of ['deep3-','deep2-']){
  const k=prefix+id,v=read(k,null);if(v)nativeDeep[k]=v;
 }
 const obj={kind:'card-book',v:1,app:brand,saved:new Date().toISOString(),book:{got:P.got,ord:P.ord,seen:P.seen,saved:P.saved,lines:P.lines||{}},deep:nativeDeep,cards:Object.keys(P.got).length};
 const link=document.createElement('a');link.download='card-book-'+today()+'.json';link.href=URL.createObjectURL(new Blob([JSON.stringify(obj)],{type:'application/json'}));link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000)
}
async function restore(file){
 if(!file)return;
 try{
  if(file.size>10000000)throw Error();
  const r=JSON.parse(await file.text());
  if(r?.kind!=='card-book'||r.v!==1||typeof r.book?.got!=='object'||!r.book.got)throw Error();
  let n=0;
  for(const [k,v] of Object.entries(r.book.got)){
   if(!Object.hasOwn(C,k)||(v!==true&&!/^\d{4}\.\d{2}\.\d{2}$/.test(v)))continue;
   if(!P.got[k]){P.got[k]=v;n++}else if(typeof v==='string'&&v<P.got[k])P.got[k]=v
  }
  P.ord=[...new Set([...(Array.isArray(r.book.ord)?r.book.ord:[]),...P.ord,...Object.keys(P.got)])].filter(k=>typeof k==='string'&&Object.hasOwn(C,k)&&P.got[k]);
  if(Array.isArray(r.book.saved))P.saved=[...new Set([...P.saved,...r.book.saved.filter(k=>typeof k==='string'&&(detailFor(k)||(/^[sc]-[a-z0-9-]+$/.test(k)&&Object.hasOwn(k[0]==='c'?C:S,k.slice(2)))))])];
  P.lines??={};
  for(const [k,v] of Object.entries(r.book.lines||{}))if(Object.hasOwn(C,k)&&typeof v==='string'&&!P.lines[k])P.lines[k]=v.slice(0,600);
  for(const [k,v] of Object.entries(r.deep||{}))if(/^deep[23]-[a-z0-9-]+$/.test(k)&&v?.ach&&typeof v.ach==='object'){
   const id=k.slice(6);if(!Object.hasOwn(IX.deep,id))continue;
   const rank=m=>Object.keys(m?.ach||{}).filter(t=>/^s[1-5]$/.test(t)).length;
   const old=read(k,null);
   if(old&&rank(old)>=rank(v))continue;
   const safe={...v,ach:Object.fromEntries(Object.entries(v.ach).filter(([s,d])=>/^s[1-5]$/.test(s)&&/^\d{4}\.\d{2}\.\d{2}$/.test(d)))};
   if(!Array.isArray(safe.visits))safe.visits=[];
   if(typeof safe.line!=='string')safe.line='';
   try{localStorage.setItem(k,JSON.stringify(safe))}catch{memoryOnly=true}
  }
  for(const k of Object.keys(r.book.seen||{}))if(/^[a-z0-9-]+$/.test(k))P.seen[k]=1;
  save();bmark='got';await render();toast(memoryOnly?'저장 공간이 부족해요. 파일로 저장해 주세요.':n+'장의 카드를 새로 합쳤어요.')
 }catch{toast('카드 책에서 저장한 JSON 파일을 골라 주세요.')}
}
function screenState(){return {pc:window.Edition?.state(),y:scrollY,x:$$('.rail,.selector').map(v=>v.scrollLeft),deepGroup,exGroup,term,tab,limit,chapterLimit,bmark,slide,scene}}
const originalRoute=/^(?:deep-[a-z0-9_-]+|c-[a-z0-9_-]+(?:~[a-z0-9_-]+)?)$/;
function editionLinks(path){
 return [...main.querySelectorAll('a[href]')].filter(n=>n.getAttribute('href')==='#'+path||
  (n.dataset.originalStory&&'bible-'+n.dataset.originalStory===path))
}
function restoreEditionOrigin(origin,ticket){
 const link=editionLinks(origin.key)[origin.index];if(!link)return;
 if(origin.key.startsWith('bible-'))link.focus({preventScroll:true});
 let previous=scrollY;
 const adjust=()=>{
  if(ticket!==seq||!link.isConnected||Math.abs(scrollY-previous)>4)return;
  const box=link.getBoundingClientRect();
  if(origin.direct&&box.top>=88&&box.bottom<innerHeight-85)return;
  window.scrollBy({top:box.top-origin.top,behavior:'instant'});previous=scrollY
 };
 adjust();requestAnimationFrame(adjust);document.fonts?.ready.then(adjust)
}
// A native navigation gives the original story the full viewport. Save the
// catalogue entry in its own history record, even when the browser evicts it.
function openOriginalStory(id,link){
 const code='bible-'+id;
 if(!detailFor(code))return;
 const route=routePath();
 rememberDetail(code);
 if(link){
  const snap=screenState();
  snap.origin={key:code,index:Math.max(0,editionLinks(code).indexOf(link)),top:link.getBoundingClientRect().top};
  positions.set(viewKey,snap);
  try{history.replaceState({...history.state,storyOrigin:{route,snap}},'')}catch{}
 }
 try{sessionStorage.setItem('cc-story-origin',JSON.stringify({id,route,back:!!link,time:Date.now()}))}catch{}
 if(!link)location.replace('/stories/'+id+'/')
}
function savedStoryOrigin(state){
 const s=state?.storyOrigin;
 return s?.route===routePath()?s.snap:undefined
}
function fromIllustratedStory(id){
 if(depth||!id||history.length<2||!document.referrer)return false;
 const ref=new URL(document.referrer);
 return ref.origin===location.origin&&ref.pathname==='/stories/'+id+'/'
}
function go(path){
 if(!path||path==='main')return;
 if(sheet.open)sheet.close();
 if(lb.open)lb.close();
 if(location.hash==='#'+path){window.scrollTo(0,0);return}
 const snapshot=screenState();
 if(originalRoute.test(path)||(/^bible(?:\/|$)/.test(active)&&path.startsWith('bible-'))){
  const links=editionLinks(path);
  const index=links.findIndex(n=>{const r=n.getBoundingClientRect();return r.bottom>0&&r.top<innerHeight});
  if(index!==-1)snapshot.origin={key:path,index,top:links[index].getBoundingClientRect().top}
 }
 positions.set(viewKey,snapshot);
 viewKey=Math.random().toString(36).slice(2);
 history.pushState({uid:viewKey,depth:++depth,from:active},'','#'+path);
 render()
}
function routePath(){return location.hash.slice(1)||'home'}
function goBack(){
 if(active?.startsWith('bible/')&&!depth&&!sheet.open&&!lb.open){
  history.replaceState({depth:0,uid:viewKey},'','#bible');return render()
 }
 if(sheet.open)return sheet.close();if(lb.open)return lb.close();
 if(depth>0||routePath().startsWith('text-')&&fromIllustratedStory(active.slice(6)))history.back();
 else if(active.startsWith('bible-')){history.replaceState({depth:0,uid:viewKey},'','#bible');render()}
 else{history.replaceState({depth:0,uid:viewKey},'','#home');render()}
}
window.addEventListener('popstate',ev=>{
 if(!IX)return;
 positions.set(viewKey,screenState());
 if(sheet.open)sheet.close();if(lb.open)lb.close();
 depth=ev.state?.depth||0;viewKey=ev.state?.uid||'first';
 render(positions.get(viewKey)||savedStoryOrigin(ev.state))
});
async function chapterData(k){
 if(cache[k]&&Date.now()-cache[k].time<300000)return cache[k].data;
 const book=IX;
 const value=await CardSource.chapter(k,book,release?.ref);
 if(IX===book){cache[k]={time:Date.now(),data:value.data};cacheLabels.set(k,value.live)}
 return value.data
}
function currentCard(){return active.slice(2).split('~')[0]}
function walkContext(){
 const [id,w]=active.slice(2).split('~');
 return IX.walks.find(x=>x.id===w&&x.ids.includes(id))
}
function updatePage(y){
 const token=++seq;
 return [token,()=>{if(token===seq)window.scrollTo(0,y||0)}]
}
async function render(state){
 if(!IX)return;
 const [ticket,scroll]=updatePage(state?.y);
 if(typeof viewCleanup==='function'){try{viewCleanup()}catch{}}
 viewCleanup=null;
 contentStatus='';
 if(pending){const b=pending;pending=null;useBook(b)}
 deepGroup=state?.deepGroup||'';exGroup=state?.exGroup||'';
 active=routePath();
 // Old bookmarks follow the illustrated story. Only #text- opts into the reader.
 if(active.startsWith('bible-')&&detailFor(active))return openOriginalStory(active.slice(6));
 if(active.startsWith('text-')&&detailFor('bible-'+active.slice(5)))active='bible-'+active.slice(5);
 if(today()!==day)daily();
 if(active==='all')active='find';

 term=state?.term||'';tab=state?.tab||'cards';limit=state?.limit||12;chapterLimit=state?.chapterLimit||4;
 bmark=state?.bmark||'got';slide=state?.slide||0;scene=state?.scene||0;
 header();
 let html='',title=pages[active],mount=null;
 const sub=active.split('-').slice(1).join('-'),id=currentCard(), w=IX.walks.find(x=>x.id===sub),h=IX.halls.find(x=>x.id===sub);
 try{
 if(active==='home')html=home();
 else if(active==='sync')html=syncScreen();
 else if(active==='depths')html=depthCatalogue();
 else if(active==='diagrams'||active.startsWith('diagram-')){
  await bundle('diagrams');if(ticket!==seq)return;
  title=CardDiagrams.catalog.find(t=>t.id===sub)?.title||pages.diagrams;html=platesScreen(sub);mount=()=>CardDiagrams.mount(main)
 }
 else if(active.startsWith('i-')&&Object.hasOwn(IX.items,sub)){
  const it=IX.items[sub];title=it.t;
  const [d]=await Promise.all([chapterData(C[it.card].ch),bundle('folio')]);if(ticket!==seq)return;
  html=Folio.guide(sub,d)
 }
 else if(originalRoute.test(active)&&(active.startsWith('deep-')?Object.hasOwn(IX.deep,sub):Object.hasOwn(C,id))){
  const deep=active.startsWith('deep-');
  main.innerHTML='<div class="loading">이야기를 펼치고 있어요</div>';
  const lib=await bundle('edition');if(ticket!==seq)return;
  const result=await lib.page(deep?sub:id,deep,state);if(ticket!==seq)return;
  html=result.html;title=result.title;mount=result.mount;contentStatus=result.live?'live':'copy';
 }
 else if(isReader(active)&&detailFor(active)){
  const d=detailFor(active);title=d.title;
  main.innerHTML='<div class="loading">이야기를 펼치고 있어요</div>';
  try{
   const result=await openDetail(d,active);if(ticket!==seq)return;
   html=result.html;mount=result.mount;contentStatus=result.live?'live':'copy';rememberDetail(active)
  }catch(error){
   if(ticket!==seq)return;
   console.warn('모바일 원고를 열 수 없습니다',error);html=missingDetail(d);contentStatus='copy'
  }
 }
 else if(active==='toc')html=toc();
 else if(active==='hub')html=hub();
 else if(active==='bible'||active.startsWith('bible/')){
  title='성경 이야기관';
  try{
   if(!window.BibleIndex)main.innerHTML='<div class="loading">성경 목차를 펼치고 있어요</div>';
   const index=await bundle('scripture');if(ticket!==seq)return;
   const library=await index.index(IX.bible);if(ticket!==seq)return;
   const page=index.page(library,active.slice(6));
   html=page.html;mount=page.mount;title=page.title
  }catch(err){
   console.warn('성경 목차를 열 수 없습니다',err);
   if(!['main','side'].includes(exGroup))exGroup='';
   html=hall(halls()[0])
  }
 }
 else if(active==='find')html=search();
 else if(active==='album')html=album();
 else if(active==='notes')html=notes();
 else if(active==='stories')html=pageWrap(heading('마음을 움직이는 이야기','긴 이야기 '+IX.storyOrder.length+'편')+group(IX.storyOrder.slice(0,limit).map(storyTile),'rows')+more(IX.storyOrder.length-limit));
 else if(active==='walks')html=pageWrap(heading('테마 산책')+group(IX.walks.map(walkTile),'grid walks'));
 else if(active.startsWith('ch-')&&Object.hasOwn(chapters,sub)){title=chapters[sub].t;html=chapter(chapters[sub])}
 else if(active.startsWith('walk-')&&w){title=w.title;html=walk(w)}
 else if(active.startsWith('hall-')&&h){title=h.title;html=hall(h)}
 else if(active.startsWith('s-')&&Object.hasOwn(S,sub)){
  const cid=S[sub].card,k=C[cid].ch;
  title=S[sub].t;
  main.innerHTML='<div class="loading">이야기를 펼치고 있어요</div>';
  const d=await chapterData(k);if(ticket!==seq)return;
  html=story(sub,d);
 }else html=pageWrap(heading('이 페이지를 찾을 수 없어요.')+'<a class="btn" href="#home">오늘로 돌아가기</a>');
 }catch(e){console.error(e);html='<div class="empty">이야기를 열지 못했어요.<p><button class="btn" data-action="retry">다시 시도</button></p></div>'}
 if(ticket!==seq)return;
 main.innerHTML=html;
 if(mount)try{viewCleanup=mount($('.detail-root'))}catch(e){console.error(e);if(detailFor(active))main.innerHTML=missingDetail(detailFor(active))}
 document.title=title&&title!==brand?title+' · '+brand:brand;
 $('body > footer').innerHTML=`<div class="wrap">${paperNotice()}<p>${brand}</p><a href="#sync" class="source-label">${syncLabel()}</a><a href="#notes">AI 초안 · 전문가 검수 전</a><a href="#notes">${window.CCBookTheme?'이용 안내 · 출처':'이 책과 출처'}</a>${'<a href="/?view=pc">PC 화면 보기</a>'}</div>`;
 if(state?.x)$$('.rail,.selector').forEach((r,i)=>r.scrollLeft=state.x[i]||0);
 const selected=$('.selector [aria-pressed=true]');
 if(selected&&!state?.origin)selected.parentElement.scrollLeft=Math.max(0,selected.offsetLeft-35);
 scroll();
 if(state?.origin)restoreEditionOrigin(state.origin,ticket);
 if(!state&&!document.body.classList.contains('in-edition')){main.focus({preventScroll:true});if(active==='find')$('#query')?.focus({preventScroll:true})}
}

function changeSlide(i){
 slide=(i+picks.length)%picks.length;$('.hero').innerHTML=hero()
}
function overlay(html){
 lb.innerHTML=act('close','닫기','close')+html;lb.showModal()
}
document.addEventListener('click',e=>{
 const el=e.target.closest('button,a');if(!el){if(e.target===sheet||e.target===lb){const box=e.target.getBoundingClientRect();if(e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom)e.target.close()}return}
 const href=el.getAttribute('href');
 const storyId=el.dataset.originalStory;
 if(storyId&&!e.defaultPrevented&&e.button===0&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey){
  if(routePath()==='text-'+storyId&&fromIllustratedStory(storyId)){
   e.preventDefault();history.back();return
  }
  openOriginalStory(storyId,el);return
 }
 if(href?.startsWith('#')&&href!=='#main'&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey){e.preventDefault();
  const dest=href.slice(1);
  if(dest==='bible'&&active.startsWith('bible-')&&history.state?.from?.startsWith('bible/'))return goBack();
  if(history.state?.from===dest&&(isReader(active)&&dest===detailFor(active)?.back||active.startsWith('i-')||active.startsWith('diagram-')))return goBack();
  go(dest);return}
 const dt=el.dataset;
 if(dt.depth!==undefined)return showCatalog('depth',dt.depth);
 if(dt.exgroup!==undefined)return showCatalog('exgroup',dt.exgroup);
 if(dt.bookmark){
  const code=dt.bookmark;
  if(P.saved.includes(code)){P.saved=P.saved.filter(k=>k!==code);toast('책갈피를 뺐어요.')}else{P.saved.unshift(code);toast('내 카드 책의 책갈피에 저장했어요.')}
  save();el.outerHTML=bookmark(code,el.classList.contains('over'));return
 }
 if(dt.slide!==undefined)return changeSlide(Number(dt.slide));
 if(dt.collect){if(collect(dt.collect))el.closest('.collectbox').outerHTML=collectBox(dt.collect);return}
 if(dt.storyZoom){
  const sid=dt.storyZoom,cover=window.storyCover?.(sid);
  if(cover)overlay(`<div class="zoomwrap"><span class="big">${window.storyCoverImage(cover,'full')}</span><p>${storyCredit(sid,S[sid].card)}</p></div>`);
  return
 }
 if(dt.zoom){
  const id=dt.zoom;
  if(Object.hasOwn(C,id))overlay('<div class="zoomwrap">'+pic(id,'big',C[id].t,false)+'<p>'+credit(id)+'</p></div>');return
 }
 if(dt.term){term=dt.term;$('#query').value=term;searchUpdate();return}
 if(dt.search){tab=dt.search;searchUpdate();return}
 if(dt.album){bmark=dt.album;limit=12;main.innerHTML=album();return}
 switch(dt.action){
 case 'menu':menu();break;
 case 'theme':window.CCBookTheme?.choose(document.documentElement.dataset.bookTheme==='dark'?'light':'dark');break;
 case 'sync':sync(true);break;
 case 'back': goBack();break;
 case 'close':(lb.open?lb:sheet).close();break;
 case 'font':P.font=(P.font+1)%3;save();document.documentElement.style.setProperty('--size',[1,1.125,1.31][P.font]+'rem');toast('글자 크기 · '+['보통','크게','아주 크게'][P.font]);break;
 case 'kid':P.kid=!P.kid;save();el.setAttribute('aria-pressed',String(P.kid));if(isReading(active))render(screenState());if(!sheet.open)toast(P.kid?'아이와 읽는 문장으로 바꿨어요.':'일반 문장으로 바꿨어요.');break;
 case 'credit':overlay('<div class="creditpopup"><h2>표지 그림</h2><p>'+storyCredit(picks[slide],picks[slide]==='tischendorf-sinaiticus'&&C['egy-sinai']?'egy-sinai':S[picks[slide]].card)+'</p></div>');break;
 case 'flip':{
  flipped=true;P.flip=day;save();
  const d=$('.daily');d.classList.add('turning');d.innerHTML=dailyCard();d.querySelector('a').focus({preventScroll:true});break
 }
 case 'open':go('c-'+deck);break;

 case 'more':limit+=12;render(screenState());break;
 case 'chapters':chapterLimit+=4;render(screenState());break;
 case 'export':exportBook();break;
 case 'import':$('#upload').click();break;
 case 'retry':if(IX)render(screenState());else boot();break;
 }
});
document.addEventListener('input',e=>{if(e.target.id==='query'){term=e.target.value;tab='cards';searchUpdate()}});
document.addEventListener('change',e=>{if(e.target.id==='upload')restore(e.target.files[0])});
let touch=null;
main.addEventListener('touchstart',e=>{
 const el=e.target.closest('.hero,.scene');if(isReader(active)){touch=null;return}
 touch=el&&e.touches.length===1?{x:e.touches[0].clientX,y:e.touches[0].clientY,hero:el.classList.contains('hero')}:null
},{passive:true});
main.addEventListener('touchend',e=>{
 if(!touch||e.touches.length)return;
 const dx=e.changedTouches[0].clientX-touch.x,dy=e.changedTouches[0].clientY-touch.y;
 if(Math.abs(dx)>50&&Math.abs(dx)>2*Math.abs(dy)){
  const s=dx>0?-1:1;
  if(touch.hero)changeSlide(slide+s);

 }
 touch=null
},{passive:true});
document.addEventListener('visibilitychange',()=>{
 if(!document.hidden&&IX){
  if(today()!==day){daily();if(active==='home')render()}
  if(Date.now()-checked>300000)sync()
 }
});
setInterval(()=>{if(IX&&!document.hidden&&Date.now()-checked>=300000)sync()},300000);
window.addEventListener('online',()=>{if(IX)sync(true)});
async function boot(){
 try{
  const bundle=await CardSource.checkNow();
  useBook(bundle);checked=Date.now();
  await render(savedStoryOrigin(history.state))
 }catch(err){
  console.error(err);
  main.innerHTML='<div class="empty">카드 책을 불러오지 못했어요.<p><button class="btn" data-action="retry">다시 시도</button> <a class="btn pale" href="/?view=pc">PC 화면 열기</a></p></div>'
 }
}
boot();
