/* The Bible gallery reads the same canon and passage map as the PC site.
   A story gets one shelf location and can be found under all cited books. */
window.BibleIndex = (()=>{
 'use strict';
 const parts={OT:'구약',NT:'신약'};
 const headings={GEN:'모세오경',JOS:'역사서',JOB:'시가서',ISA:'대예언서',HOS:'소예언서',MAT:'복음서',ACT:'역사서',ROM:'바울서신',HEB:'일반서신',REV:'예언서'};
 const groups={OT:'구약',NT:'신약',main:'본편',side:'곁이야기'};
 const fallback=window.CardSource.canon;
 async function canon(){
  const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),3600);
  try{
   const r=await fetch('/bible/data/canon.json',{cache:'no-cache',signal:ctrl.signal});
   if(!r.ok)throw Error('목차');
   const list=(await r.json()).books.filter(b=>Object.hasOwn(parts,b.testament));
   if(list.length===fallback.length&&list.every((b,i)=>b.code===fallback[i].code&&b.ko&&b.testament===fallback[i].testament))return list;
  }catch{}finally{clearTimeout(timer)}
  return fallback
 }
 let cached;
 async function index(items){
  if(cached?.items===items)return cached;
  const canonBooks=await canon();let genre='';
  const books=canonBooks.map((b,i)=>({...b,i,genre:genre=headings[b.code]||genre}));
  const byId=Object.fromEntries(books.map(b=>[b.code,b]));
  const names=[...books].sort((a,b)=>b.ko.length-a.ko.length);
  const rows=items.map(item=>{
   const ref=String(item.ref||'').trim(), refs={...item.refs};
   // Use the first book in the printed reference, even when another book
   // comes first in the secondary chapter index (Elijah, resurrection).
   const lead=names.find(b=>ref.startsWith(b.ko))||books.find(b=>refs[b.code]);
   const start=Number(ref.slice(lead?.ko.length||0).match(/^\s*(\d+)/)?.[1])||refs[lead?.code]||1;
   if(lead&&!refs[lead.code])refs[lead.code]=start;
   // A new story may be published before the secondary index is complete.
   for(const fragment of ref.split(/[,·]/).slice(1)){
    const book=names.find(b=>fragment.trim().startsWith(b.ko));
    if(book&&!refs[book.code])refs[book.code]=Number(fragment.match(/\d+/)?.[0])||1
   }
   return {...item,primary:lead?.code||'',testament:lead?.testament||'',refs,start}
  }).sort((a,b)=>(byId[a.primary]?.i??999)-(byId[b.primary]?.i??999)||a.start-b.start);
  for(const b of books)b.stories=rows.filter(r=>r.refs[b.code]).sort((a,c)=>a.refs[b.code]-c.refs[b.code]);
  const lists={'':rows,OT:rows.filter(r=>r.testament==='OT'),NT:rows.filter(r=>r.testament==='NT'),main:rows.filter(r=>!r.side),side:rows.filter(r=>r.side)};
  cached={books,rows,lists,byId,items};
  return cached
 }
 const localRef=(r,b)=>{
  const ref=r.side?r.ref.split(',')[0]:r.ref;
  if(!b||b.code===r.primary)return ref;
  const cite=ref.split(/,\s*/).find(s=>s.startsWith(b.ko));
  const chapters=r.citations?.[b.code]?.join(', ')||r.refs[b.code];
  return cite||b.ko+' '+chapters+(b.unit||'장');
 };
 function story(r,b){
  const type=r.side?'<em>곁이야기</em>':'';
  const image=r.img?`<img src="${E(r.img)}" alt="" loading="lazy" decoding="async">`:'';
  return `<li><a class="bi-story" href="/stories/${E(r.id)}/" data-original-story="${E(r.id)}">
   <span class="bi-art" data-plate="${E(r.id)}">${I('book',28)}${image}</span>
   <span class="bi-copy"><small>${E(localRef(r,b)).replace(/(\d)–(\d)/g,'$1\u2060–\u2060$2')}${type}</small><strong>${E(r.title)}</strong>
   <span>${E(r.desc)}</span></span></a></li>`
 }
 function shelf(b,rows){
  const meta=b?[parts[b.testament],b.genre].join(' · '):'';
  const title=b?.ko||'다른 이야기';
  return `<section class="bi-shelf"><div class="bi-label"><h2>${E(title)}</h2><span>${rows.length}편</span><i></i><small>${meta}</small></div>
    <ul class="bi-stories">${rows.map(r=>story(r,b)).join('')}</ul></section>`
 }
 function page(lib,key){
  const {books,rows,lists,byId}=lib;
  const selected=Object.hasOwn(byId,key)?byId[key]:null;
  const filter=Object.hasOwn(groups,key)?key:'';
  const list=selected?selected.stories:lists[filter];
  const zone=selected?.testament||filter;
  const scope=selected?.ko||groups[filter]||'';
  const title=scope?scope+' · 성경 이야기관':'성경 이야기관';
  const choice=(code,label)=>`<a href="#bible${code?'/'+code:''}"${!selected&&code===filter?' aria-current="page"':''}>${label} <span>${lists[code].length}</span></a>`;
  const bookMode=!!selected||filter==='main'||filter==='side';
  const head=`<header class="bi-sky"><div class="wrap"><div class="bi-title"><h1>성경 이야기관</h1><p>창세기부터 요한계시록까지</p></div></div></header>
  <div class="bi-bar"><nav class="wrap" aria-label="성경 이야기 분류">
   ${choice('','전체')}${choice('OT','구약')}${choice('NT','신약')}
   <button type="button" class="bi-open" aria-haspopup="dialog" aria-controls="bi-contents">${I('toc',18)}목차</button>
  </nav></div>`;
  let body='';
  if(!rows.length){
   body='<div class="empty"><p>이야기 목록을 불러오지 못했어요.</p><button class="btn" data-action="sync">다시 불러오기</button></div>'
  }else if(bookMode){
   const next=selected&&books.find(b=>b.i>selected.i&&b.stories.length);
   const small=selected?parts[selected.testament]+' · '+selected.genre:'성경 이야기관';
   body=`<header class="bi-intro"><small>${small}</small><div><h2>${E(scope)}</h2>${list.length?' <span>'+(selected?'관련 ':'')+list.length+'편</span>':''}<a href="#bible" aria-label="선택 해제하고 전체 보기">${I('close',18)}전체</a></div>
    ${selected?.summary?'<p>'+E(selected.summary)+'</p>':''}</header>`;
   body+=list.length?`<ul class="bi-stories">${list.map(r=>story(r,selected)).join('')}</ul>`:
    `<div class="bi-empty"><p>${selected?'이 책에 연결된 이야기는 아직 없어요.':'아직 올라온 이야기가 없어요.'}</p>
    ${next?`<a class="btn pale" href="#bible/${next.code}">${E(next.ko)} 이야기 읽기</a>`:''}</div>`
  }else{
   const sections=new Map();
   for(const row of list){if(!sections.has(row.primary))sections.set(row.primary,[]);sections.get(row.primary).push(row)}
   body=[...sections].map(([code,entries])=>shelf(byId[code],entries)).join('')
  }
  const footer=`<div class="bi-end"><button type="button" class="bi-open" aria-haspopup="dialog" aria-controls="bi-contents">${I('book',18)}성경 목차</button><a class="backlabel" href="#hub">${I('arch',17)}전시관 둘러보기</a></div>`;
  const html=`<div class="bi-catalog">${head}<div class="wrap bi-body">${body}${footer}</div>
   <dialog id="bi-contents" aria-labelledby="bi-index-title"></dialog></div>`;
  function mount(){
   const host=main.querySelector('.bi-catalog'),dialog=host.querySelector('dialog');
   let side=zone==='NT'?'NT':'OT';
   const switcher=(t)=>`<button type="button" data-part="${t}" aria-pressed="${side===t}">${parts[t]} <small>${books.filter(b=>b.testament===t).length}권</small></button>`;
   function bookGrid(){
    const groups=new Map();
    for(const b of books.filter(b=>b.testament===side)){
     if(!groups.has(b.genre))groups.set(b.genre,[]);
     groups.get(b.genre).push(b)
    }
    return [...groups].map(([genre,options])=>`<section><h3>${genre}</h3><div class="bi-books">${options.map(b=>{
     const n=b.stories.length;
     return `<a href="#bible/${b.code}" ${b===selected?'aria-current="page"':''} aria-label="${E(b.ko)}${n?', 관련 이야기 '+n+'편':', 책 소개'}">${E(b.ko)}${n?'<span>'+n+'</span>':''}</a>`
    }).join('')}</div></section>`).join('')
   }
   function open(){
    dialog.innerHTML=`<div class="bi-top"><div><h2 id="bi-index-title">성경 목차</h2><button type="button" data-dismiss class="ib" aria-label="목차 닫기" autofocus>${I('close')}</button></div>
     <nav class="bi-kind" aria-label="이야기 종류">${choice('main','본편')}${choice('side','곁이야기')}</nav>
     <div role="group" aria-label="성경 구분">${switcher('OT')}${switcher('NT')}</div></div>
     <div class="bi-scroll"><p>숫자는 다른 책에 실린 글을 포함한 관련 이야기 수예요.</p><div class="bi-index">${bookGrid()}</div></div>`;
    dialog.showModal();
   }
   function click(e){
    if(e.target.closest('.bi-open'))return open();
    if(!dialog.open)return;
    if(e.target===dialog){
     const r=dialog.getBoundingClientRect();
     if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();
     return
    }
    const button=e.target.closest('[data-part]');
    if(button){
     side=button.dataset.part;
     for(const tab of dialog.querySelectorAll('[data-part]'))tab.setAttribute('aria-pressed',String(tab===button));
     dialog.querySelector('.bi-index').innerHTML=bookGrid();
     dialog.querySelector('.bi-scroll').scrollTop=0;
    }else if(e.target.closest('a,[data-dismiss]'))dialog.close()
   }
   function failed(e){if(e.target.matches('.bi-art img'))e.target.remove()}
   host.addEventListener('click',click);
   host.addEventListener('error',failed,true);
   for(const img of host.querySelectorAll('.bi-art img'))if(img.complete&&!img.naturalWidth)img.remove();
   return ()=>{if(dialog.open)dialog.close();host.removeEventListener('click',click);host.removeEventListener('error',failed,true)}
  }
  return {html,mount,title}
 }
 return {index,page}
})();
