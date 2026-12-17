// Public card reader. The index supplies the list, only the requested chapter is fetched.
// renderScenes keeps captions, source links and the original sentence numbers in sync with review.
import {setSceneBase, loadSceneIndex, loadSceneDoc, renderScenes} from './scenes.js';
setSceneBase('../');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const safeUrl=u=>/^https?:\/\//i.test(u)?u:'#';
const asset=p=>/^(https?:)?\/\//i.test(p)?p:'../'+p;
const picsFor=p=>!!p?.src;

const icons={
  menu:'<path d="M8 6h13M8 12h13M8 18h13M3 6h.3M3 12h.3M3 18h.3"/>',
  teach:'<rect x="2.5" y="4" width="19" height="12.8" rx="1.3"/><path d="M12 17v4M8.5 21h7"/><path d="M10.5 8.2v4.6l3.7-2.3Z" fill="currentColor" stroke-width="1"/>',
  open:'<path d="M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6"/>',
  book:'<path d="M12 6.2Q7.7 3.2 2 4.5v14Q7.5 17 12 20q4.5-3 10-1.5v-14q-5.7-1.3-10 1.7V20"/>',
  close:'<path d="m5 5 14 14M19 5 5 19"/>',
  left:'<path d="m15 5-7 7 7 7"/>',right:'<path d="m9 5 7 7-7 7"/>',
  next:'<path d="M3 12h18m-7-7 7 7-7 7"/>',
  up:'<path d="M5 12h14m-7-7 7 7-7 7" transform="rotate(-90 12 12)"/>',
  down:'<path d="m5 9 7 7 7-7"/>',
  ext:'<path d="M6 18 18 6M7 6h11v11"/>',
  look:'<circle cx="10.3" cy="10.3" r="6.7"/><path d="M15.5 15.5 21 21M10.3 7.4v5.8m-2.9-2.9h5.8"/>',
  info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-9v.4"/>',
  layers:'<path d="M12 3 2 8l10 5 10-5L12 3Zm-10 9.2 10 5 10-5M2 16.5l10 5 10-5"/>',
  compass:'<circle cx="12" cy="12" r="9"/><path d="m16 8-2.6 5.4L8 16l2.6-5.4Z"/>',
  plus:'<path d="M4 12h16M12 4v16"/>',minus:'<path d="M4 12h16"/>',
  talk:'<path d="M12 3a9.5 8 0 0 0-7.3 13l-1 5 5.7-2.4A9.5 8 0 1 0 12 3Z"/><path d="M8 11h.1m3.8 0h.1m3.8 0h.1"/>',
  point:'<circle cx="12" cy="12" r="7.3"/><circle cx="12" cy="12" r="2.1"/><path d="M12 1v4m0 14v4M1 12h4m14 0h4"/>',
  folder:'<path d="M3 6q0-2 2-2h5l3 3h6q2 0 2 2v9q0 2-2 2H5q-2 0-2-2V6Z"/><path d="M12 17v-7m-3 3 3-3 3 3"/>',
  device:'<rect x="2.5" y="4" width="19" height="12.8" rx="1.3"/><path d="M12 17v4M8.5 21h7"/>',
  phone:'<rect x="6" y="2" width="12" height="20" rx="2"/><path d="M11 18.5h2"/>',
  check:'<path d="M4 13l5 5L20 6"/>',
  return:'<path d="M3 12h18M10 5l-7 7 7 7"/>',
  mark:'<path d="M12 0q.7 10.9 12 12Q12.7 13.1 12 24 11 13 0 12 11 11 12 0" fill="currentColor" stroke="none"/>',
  pages:'<path d="M6 20h13V4H6q-2 0-2 2v12q0 2 2 2Zm-2-2q0-2 2-2h13M9 4v8l2-1.4 2 1.4V4"/>'
};
const icon=(key,size=20)=>`<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">${icons[key]}</svg>`;
const logo=`<svg class="emblem" aria-hidden="true" viewBox="0 0 60 52" fill="none" stroke-linecap="round" stroke-linejoin="round">
<g stroke="#ad7932" stroke-width="1.55"><path d="M30 1v24M18 12h24M17 2l4 5m-11 5 6 4m33-4-6 4m-5-9 4-5"/><path d="M30 4c1 6 2 7 8 8-6 1-7 2-8 9-1-7-2-8-8-9 6-1 7-2 8-8Z" fill="#bc8c45"/></g>
<g stroke="currentColor" stroke-width="2.1"><path d="M30 48Q20 40 3 41V21l4 .3m46 0 4-.3v20q-17-1-27 7Z"/><path d="M30 45V28Q20 19 9 18v18q11 0 21 9 10-9 21-9V18q-11 1-21 10"/><path d="M14 25q7 1 12 6m8 0q5-5 12-6M14 30q7 1 12 6m8 0q5-5 12-6" stroke-width="1.2"/></g></svg>`;
function etching(){
 let rays='',water='',sky='';
 for(let j=0;j<=54;j++){
   let a=Math.PI*j/54,L=j%3===0?78:j%2===0?60:49;
   const pt=r=>[97+r*Math.cos(a),89-r*Math.sin(a)].map(i=>i.toFixed(2)).join(' ');
   rays+='M'+pt(28)+'L'+pt(L);
 }
 for(let i=0;i<14;i++){
  let y=89+i*3.55;water+=`M-60 ${y}q55 -14 121 0t112 0t112 0`;
  if(i<7)sky+=`M-10 ${i*3+60}C23 ${i*3+60} 36 ${i*2+76} 59 ${i*2+76}M134 ${i*2+69}C176 ${i*2+69} 186 ${i*3+44} 239 ${i*3+44}`;
 }
 return `<svg class="etch" viewBox="0 0 218 128" fill="none" stroke="currentColor" stroke-width=".78" aria-hidden="true">
 <path d="${rays}" opacity=".7"/><path d="M74 91a23 23 0 1 1 46-2M77 91a20 20 0 1 1 40-1"/>
 <path d="${water}${sky}"/><path fill="currentColor" stroke="none" d="M176 11q1 9 8 10-7 1-8 10-1-9-8-10 7-1 8-10M28 32q1 6 6 7-5 1-6 7-1-6-6-7 5-1 6-7M151 42q1 5 5 6-4 1-5 6-1-5-5-6 4-1 5-6"/></svg>`;
}

const $=(q,r=document)=>r.querySelector(q);
const $$=(q,r=document)=>Array.from(r.querySelectorAll(q));
const str=a=>(a||[]).join(' ');
const plain=x=>esc(str(x));
const pad=n=>String(n).padStart(2,'0');
const menuKey=(d,i)=>d.book+'.'+Number(d.ch)+'.'+(i+1);
const ref=d=>d.label||d.book+' '+d.ch;
const flat=docs=>docs.flatMap(d=>d.scenes.map((s,i)=>({d,i,s,key:menuKey(d,i)})));

const img=(p,attr='')=>`<img src="${esc(asset(p.src))}" width="${Number(p.w)||650}" height="${Number(p.h)||490}" alt="${esc(p.alt)}" ${attr}>`;
const btn=(action,label,content,cls='',attr='')=>`<button type="button" data-do="${action}" class="${cls}" aria-label="${esc(label)}" title="${esc(label)}" ${attr}>${content}</button>`;
const action=(key,caption,sym,cls='')=>btn(key,caption,icon(sym)+esc(caption),cls);
const part=(s,k)=>(s.parts||[]).find(x=>x.k===k);
const textOf=(s,k)=>plain(part(s,k)?.s);

function header(){
 return `<header class="mast"><div class="bound">
 <a class="brand" href="../../" aria-label="처음 만나는 기독교 문화 홈">${logo}<span>성경 장면 카드</span></a>
 <nav>${btn('menu','장면 목차',icon('menu',21)+'<span>장면 목차</span>','indexbtn')}
 ${btn('teach','아이와 함께 보기',icon('teach')+'<span><em>아이와 </em>함께 보기</span>','teach')}</nav></div></header>`;
}
function plate(p){
 return `<div class="mount"><button class="work" data-do="image" type="button" aria-label="그림 크게 보기">
 ${img(p,'fetchpriority="high"')}<span class="expand">${icon('open',18)}</span></button></div>`;
}
function gallery(s,root){
 const p=s.pic,zoom=p?.zoom;
 if(!picsFor(p))return '';
 const probe=zoom?.title||(p.keys?.length?'표시 살펴보기':'크게 보기');
 const cap=captionMarkup(root);
 return `<figure class="gallery">${plate(p)}
 <figcaption><div class="cap-actions">${action('probe',probe,zoom||p.keys?.length?'point':'look','probe')}
 ${cap?btn('caption','그림 설명',icon('info',17)+'그림 설명'+icon('down',15),'description','aria-expanded="false" aria-controls="caption"'):''}</div>
 ${p.zoom?.credit?'<p class="object-credit">'+esc(p.zoom.credit)+'</p>':''}<div hidden id="caption">${cap}</div></figcaption></figure>`;
}
function thumbnails(){
 let {d,i}=scene;
 let items=d.scenes.map((s,j)=>btn('to',s.kick+' · '+s.title,`<span class="mini">${picsFor(s.pic)?img(s.pic,'loading="lazy"'):'<b>'+esc((s.kick||s.ref).split(' · ')[1]||pad(j+1))+'</b>'}</span><span>${esc(s.ref.split(':').pop())}절</span>`,'choice',`data-key="${esc(menuKey(d,j))}" ${i===j?'aria-current="true"':''}`)).join('');
 return `<nav class="ribbon" aria-label="이 장의 장면"><div class="ribbon-head"><button type="button" data-do="menu">${esc(ref(d))} ${icon('down',15)}</button>
 <span>장면 <b>${pad(i+1)}</b> / ${pad(d.scenes.length)}</span></div>
 <div class="rail">${arrow(-1)}<div class="thumbs">${items}</div>${arrow(1)}</div></nav>`;
}
function arrow(step){
 const next=step>0,other=all[pos+step];
 return btn(next?'next':'prev',(next?'다음':'이전')+' 장면'+(other?' · '+other.s.title:''),icon(next?'right':'left',19),'arrow',other?'':'disabled');
}

function more(root,s){
 const body=$('.sc-body',root);
 const notes=Array.from(body.children).filter(el=>el.matches('.sc-sec,.sc-view,.sc-fig'));
 const sources=$('.sc-how-body',body), links=$('.sc-more ul',body);
 const fold=(label,html,cls='')=>`<details class="fold ${cls}"><summary>${label}${icon('plus',19)}</summary><div class="inside">${html}</div></details>`;
 const again=$('.sc-again p:last-child',body);
 return `<section class="deeper" aria-label="장면 해설">
 <div class="reflect">${picsFor(s.pic)?'<div class="reminder">'+plate(s.pic)+'</div>':''}
 ${again?'<h2>'+icon('book',23)+'다시 보면</h2>'+again.outerHTML:''}</div>
 <div class="investigate">
 ${notes.length?`<h2 tabindex="-1" id="explanation">본문 설명</h2>
 <div class="inside essay">${notes.map(el=>el.outerHTML).join('')}</div>`:''}
 ${links?fold('더 보고 싶다면',links.outerHTML):''}
 ${sources?fold('어떻게 알아요? <small>출처 '+(s.srcs||[]).length+'곳</small>',sources.outerHTML,'sources sc-how'):''}
 </div></section>`;
}

// Keep the original sentence numbers, including annotations in the enlarged image.
function captionMarkup(root){
 const zoom=$('.sc-zoom-tpl',root)?.content;
 const pieces=[$('.sc-cap',root),$('.sc-pic-links',root),$('.sc-keys',root),
   zoom&&$('.sc-zoom-title',zoom),zoom&&$('.sc-keys',zoom),zoom&&$('.sc-zoom-cap',zoom)];
 return pieces.filter(Boolean).map(el=>el.outerHTML).join('');
}
function jumpToText(){
 const heading=$('#explanation');
 if(!heading)return;
 heading.focus({preventScroll:true});
 heading.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
}
function readScene(){
 const {s,d,i}=scene;
 const template=document.createElement('template');
 template.innerHTML=renderScenes({scenes:[s]});
 const root=template.content;
 const key=(s.kick||s.ref).split(/ *· */);
 const has=picsFor(s.pic);
 const lead=$('.sc-lead',root).innerHTML,question=$('.sc-ask-q',root)?.innerHTML||'';
 const read=s.read?.u?`<a class="verse" href="${esc(safeUrl(s.read.u))}" target="_blank" rel="noopener noreferrer" title="${esc(s.read.t)}">${icon('book',18)}성경 본문 읽기 ${icon('ext',16)}</a>`:'';
 const title=`<div class="title sc-head"><div class="meta"><div class="kicker">${esc(key[0])}${key[1]?icon('mark',11)+esc(key.slice(1).join(' · ')):''}</div>${read.replace("성경 본문 읽기","성경 읽기")}</div>
 <h1 tabindex="-1" class="${s.title.length>13?'long':''}">${esc(s.title)}</h1></div>`;
 const prompt=`<div class="prompt-wrap"><section class="prompt">${etching()}<h2>${icon('mark',16)}생각해 볼 물음</h2><p>${question}</p></section>${$(".sc-body > .sc-sec,.sc-body > .sc-view,.sc-body > .sc-fig",root)?btn("essay","본문 설명 읽기","본문 설명 읽기"+icon("down",17),"read-notes"):""}</div>`;
 $('#scpCards').innerHTML=`<article class="sc-card" id="scene-${esc(s.id)}" aria-label="${esc(s.title)}" data-scene="${esc(s.id)}">
 <div class="spread ${str(s.lead?.s).length>=100?'verbose':''} ${has?'':'type-only'}">
 ${title}${gallery(s,root)}
 <div class="scripture"><p>${lead}</p>${read}</div>${prompt}</div>
 ${thumbnails()}${more(root,s)}
 </article><footer class="closing">
 <p>${esc(s.foot||d.note||'시안 · 전문가 검수 전')}<br>틀린 곳을 발견하셨다면 <a href="mailto:askjihun@gmail.com">askjihun@gmail.com</a>으로 알려 주세요.</p>
 ${btn('top','맨 위로',icon('up',18),'arrow')}</footer>`;
 $('.thumbs [aria-current]')?.scrollIntoView({inline:'center',block:'nearest',behavior:'instant'});
 window.scrollTo(0,0);
 $('#announce').textContent=(s.kick||s.ref)+' '+s.title;

}

let kind,showQ,showNotes,curArt,viewerFull=false;
document.addEventListener("fullscreenchange",()=>{if(!document.fullscreenElement)viewerFull=false});
const overlay=()=>$('#overlay');
const closeButton=()=>btn('close','닫기',icon('close',23),'x');
function openModal(mode){
 const box=overlay();
 if(!box.open){openedBy=document.activeElement;box.showModal();document.body.classList.add('locked')}
 kind=mode;box.className=mode==='menu'?'directory':'theater';
 if(mode==='menu'){
   box.setAttribute('aria-label','장면 목차');
   box.innerHTML=`<header><h2>장면 목차</h2>${closeButton()}</header>
   ${docs.map(d=>`<section><h3>${esc(ref(d))}</h3>${d.scenes.map((s,i)=>btn('to',s.title,`${picsFor(s.pic)?img(s.pic,'loading="lazy"'):icon('book')}<small>${esc(s.ref)}</small><strong>${esc(s.title)}</strong>${s===scene.s?icon('check'):''}`,'entry',`data-key="${esc(menuKey(d,i))}" ${s===scene.s?'aria-current="true"':''}`)).join('')}</section>`).join('')}`;
   $('.entry[aria-current]',box)?.focus();return;
 }
 selected=-1;showQ=false;showNotes=mode==='probe';mag=1;
 drawViewer();$('.x',box).focus({preventScroll:true});
}
function dismiss(){
 const box=overlay();
 if(!box?.open)return;
 if(viewerFull&&document.fullscreenElement)document.exitFullscreen().catch(()=>{});
 box.close();box.innerHTML='';kind='';document.body.classList.remove('locked');openedBy?.focus({preventScroll:true});
}
function drawViewer(){
 const {s,d}=scene,p=s.pic,has=picsFor(p),teach=kind==='teach',box=overlay();
 const z=picsFor(p?.zoom)?p.zoom:null;
 curArt=showNotes&&z?z:p;
 const list=z?.items||p?.keys||[];
 const hotspots=curArt?.marks||[];
 const legend=showNotes&&list.length;
 const plainImage=has?`<div class="optic"><div class="canvas"><div class="original" style="--ratio:${Number(curArt.w)/Number(curArt.h)||1}">${img(curArt)}
 ${legend?hotspots.map(m=>btn('spot','표시 '+Number(m.n)+' 설명',Number(m.n),'pin',`data-n="${Number(m.n)}" style="left:${Number(m.x)}%;top:${Number(m.y)}%"`)).join(''):''}</div></div></div>`:
 `<div class="words"><h2>${esc(s.title)}</h2><p>${plain(s.lead?.s)}</p></div>`;
 const caption=curArt?.cap?.length?plain(curArt.cap):esc(curArt?.credit||str(p?.cap));
 box.setAttribute('aria-label',teach?'아이와 함께 보기':'그림 살펴보기');
 box.innerHTML=`<div class="stage ${legend?'show-notes':''} ${showQ?'with-q':''}">
 <header><div class="stage-title"><span>${esc(s.kick)}</span><strong>${esc(s.title)}</strong></div>
 <div class="tools">${has?btn('shrink','축소',icon('minus'))+btn('grow','확대',icon('look')):''}
 ${document.fullscreenEnabled?btn('full','전체 화면 전환',icon('open'),'full'):''}${closeButton()}</div></header>
 <section class="exhibit">${plainImage}
 ${legend?`<aside class="legend"><h3>${esc(z?.title||'그림 살펴보기')}</h3>${list.map(t=>btn('spot','표시 '+t.n+' '+(t.label||str(t.s)),`<b>${Number(t.n)}</b><span>${t.label?'<strong>'+esc(t.label)+'</strong> ':''}${plain(t.s)}</span>`,'clue',`data-n="${Number(t.n)}"`)).join('')}<small>${caption}</small></aside>`:''}
 </section>
 ${showQ?`<div class="q-on" aria-live="polite"><p>${textOf(s,'ask')}</p></div>`:(!legend&&!teach?`<p class="art-credit">${caption}</p>`:'')}
 <div class="controls">${teach?arrow(-1):''}
 ${has&&list.length?btn('notes',showNotes?'그림만 보기':'그림 살펴보기',icon('point')+(showNotes?'그림만 보기':'그림 살펴보기'),'notes',`aria-pressed="${showNotes}"`):''}
 ${teach?btn('reveal',showQ?'질문 숨기기':'질문 보기',icon('talk')+(showQ?'질문 숨기기':'질문 보기'),'reveal',`aria-pressed="${showQ}"`)+arrow(1):action('teach','함께 보기','teach','reveal')}
 </div></div>`;
 if(has){
  sizeImage();
  const view=$('.optic');let drag;
  view.addEventListener('pointerdown',e=>{if(mag<=1||e.target.closest('button')||e.pointerType==='touch')return;
   view.setPointerCapture(e.pointerId);drag=[e.clientX+view.scrollLeft,e.clientY+view.scrollTop]});
  view.onpointermove=e=>{if(drag){view.scrollLeft=drag[0]-e.clientX;view.scrollTop=drag[1]-e.clientY}};
  view.onlostpointercapture=()=>drag=null;
 }
}
function sizeImage(previous=1){
 const v=$('.optic');if(!v)return;
 const ar=Number(curArt.w)/Number(curArt.h)||1, w=v.clientWidth,h=v.clientHeight;
 const fit=Math.min(w,h*ar),x=(v.scrollLeft+w/2)/v.scrollWidth,y=(v.scrollTop+h/2)/v.scrollHeight;
 Object.assign($('.canvas').style,{width:w*mag+'px',height:h*mag+'px'});
 $('.original').style.width=fit*mag+'px';v.classList.toggle('zoomed',mag>1);
 v.scrollTo({left:mag*w*(previous===1?.5:x)-w/2,top:mag*h*(previous===1?.5:y)-h/2});
 $('[data-do="shrink"]').disabled=mag<=1;$('[data-do="grow"]').disabled=mag>=3;
}
function spot(t){
 selected=Number(t.dataset.n);
 $$('.stage [data-n]').forEach(n=>n.setAttribute('aria-pressed',Number(n.dataset.n)===selected));
 const target=$('.clue[data-n="'+selected+'"]');if(target)target.scrollIntoView({block:'nearest'});
 if(t.classList.contains('clue')){
   const point=$('.pin[data-n="'+selected+'"]');if(point&&mag>1)point.scrollIntoView({block:'center',inline:'center'});
 }
}

function respond(e){
 const t=e.target.closest('#scpCards [data-do],.mast [data-do],#overlay [data-do]');
 if(!scene && t)return;
 if(!t){if(e.target===overlay())dismiss();return}
 e.preventDefault();
 const how=t.dataset.do;
 if(['menu','teach','probe','image'].includes(how)){openModal(how);return}
 if(how==='essay'){jumpToText();return}
 if(how==='caption'){
  const cap=$('#caption');cap.hidden=!cap.hidden;t.setAttribute('aria-expanded',String(!cap.hidden));
 }else if(how==='close')dismiss();
 else if(how==='to'){dismiss();gotoKey(t.dataset.key)}
 else if(how==='top')window.scrollTo(0,0);
 else if(how==='prev'||how==='next')navigate(how==='prev'?-1:1);
 else if(how==='spot')spot(t);
 else if(how==='full'){
   if(document.fullscreenElement)document.exitFullscreen();
   else document.documentElement.requestFullscreen().then(()=>{viewerFull=true}).catch(()=>{t.hidden=true});
 }else if(how==='grow'||how==='shrink'){const prev=mag;mag=Math.min(3,Math.max(1,mag+(how==='grow'?.5:-.5)));sizeImage(prev)}
 else if(how==='reveal'||how==='notes'){
  if(how==='reveal'){showQ=!showQ;showNotes=false}
  else{showNotes=!showNotes;showQ=false}
  mag=1;drawViewer();$('[data-do="'+how+'"]').focus({preventScroll:true});
 }
}

$('#scpMain').insertAdjacentHTML('beforebegin',header());

const indexDocs=[];
let docs=indexDocs, all=[], pos=-1, scene, openedBy, selected=-1, mag=1;
let generation=0;
function address(){
 const hash=location.hash.slice(1).toUpperCase();
 const parsed=/^([1-3]?[A-Z]{2,3})\.(\d{1,3})(?:\.(\d{1,3}))?$/.exec(hash);
 if(!parsed)return all[0]?.key;
 return parsed[1]+'.'+Number(parsed[2])+'.'+(Number(parsed[3])||1);
}
function message(text){
 $('#scpCards').innerHTML=`<div class="unavailable"><p>${esc(text)}</p>
 <a href="./">장면 카드 처음으로</a></div>`;
}
async function gotoKey(key,update=true,teaching=false){
 const run=++generation, next=all.findIndex(item=>item.key===key);
 if(next<0){
   dismiss();
   pos=-1;scene=null;
   message('이 주소의 장면을 찾을 수 없어요.');
   return;
 }
 const {d:meta,i}=all[next];
 const doc=await loadSceneDoc(meta.book,meta.ch);
 if(run!==generation)return;
 const s=doc?.scenes?.[i];
 if(!s||s.id!==meta.scenes[i].id){
   dismiss();
   pos=-1;scene=null;
   message('장면을 불러오지 못했어요. 새로고침한 뒤 다시 열어 주세요.');
   return;
 }
 // Preserve board links and the full chapter for the existing reviewer.
 if(update && location.hash!=='#'+key)history.pushState(null,'','#'+key);
 if(!teaching)dismiss();
 const focusTitle=!!scene;
 pos=next;
 scene={d:doc,i,s,key};
 docs=indexDocs.map(d=>d===meta?doc:d);
 document.title=s.title+' · '+ref(doc)+' · 성경 장면 카드';
 readScene();
 const root=$('#scpCards');
 window.SCENES_NOW={doc,root};
 window.dispatchEvent(new CustomEvent('scenes:chapter',{detail:window.SCENES_NOW}));
 if(teaching && overlay().open){
   openedBy=$('.mast .teach');
   openModal('teach');
 }else if(focusTitle&&!$('dialog[open]')&&!$('#rvSheet:not([hidden])')){
   $('h1',root).focus({preventScroll:true});
 }
}
function navigate(step){
 const next=all[pos+step];
 if(scene&&next)gotoKey(next.key,true,kind==='teach'&&overlay().open);
}
async function startReader(){
 $('.skip').addEventListener('click',e=>{e.preventDefault();$('#scpCards').focus()});
 const catalog=await loadSceneIndex();
 for(const [key,item] of Object.entries(catalog.chapters||{})){
   const [book,ch]=key.split('.');
   if(item.scenes?.length)indexDocs.push({...item,book,ch:Number(ch)});
 }
 all=flat(indexDocs);
 if(!all.length){
   message('지금은 볼 수 있는 장면이 없어요. 잠시 후 다시 열어 주세요.');
   return;
 }
 document.addEventListener('click',respond);
 document.addEventListener('keydown',e=>{
   if(e.defaultPrevented||e.altKey||e.ctrlKey||e.metaKey||e.target.closest('select,input,textarea,[contenteditable]'))return;
   if($('#rvSheet:not([hidden]),#cbReviewNotice[open]')|| (overlay().open&&kind!=='teach'))return;
   if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();navigate(e.key==='ArrowLeft'?-1:1)}
 });
 window.addEventListener('resize',()=>sizeImage(mag));
 window.addEventListener('hashchange',()=>gotoKey(address(),false));
 overlay().addEventListener('cancel',e=>{e.preventDefault();dismiss()});
 await gotoKey(address(),false);
}
startReader();
