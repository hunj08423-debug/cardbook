/* Only enhance the original story when the reader came from /mobile/.
   Leave all scene, zoom, and detail history handlers with the author. */
(()=>{
 'use strict';
 const match=location.pathname.match(/^\/stories\/([a-z0-9][\w-]*)\/(?:index\.html)?$/);
 const bar=document.getElementById('bar'),go=bar?.querySelector('#go');
 if(!match||!go||bar.classList.contains('mobile-story'))return;
 const id=match[1],ref=document.referrer?new URL(document.referrer):null;
 const from=ref?.origin===location.origin?ref.pathname:'';
 const mobile=/^\/mobile\/(?:index\.html)?$/.test(from);
 let last;
 try{last=JSON.parse(sessionStorage.getItem('cc-story-origin'))}catch{}
 const prior=history.state?.mobileStory;
 const returning=prior?.id===id;
 const linked=last?.id===id&&Date.now()-last.time<120000;
 const next=last?.id&&from==='/stories/'+last.id+'/';
 if(!returning&&!mobile&&!linked&&!next)return;
 const route=returning?prior.route:(linked||next?last.route:'bible');
 const back=returning?prior.back:!!(mobile&&linked&&last.back);
 const entry={id,route,back};
 try{history.replaceState({...history.state,mobileStory:entry},'')}catch{}
 try{sessionStorage.setItem('cc-story-origin',JSON.stringify({id,route}))}catch{}

 const gallery=/^bible(?:\/(?:[A-Z0-9]{2,3}|main|side))?$/.test(route)?route:'bible';
 const url='/mobile/#'+gallery;
 const backLink=document.createElement('a');
 backLink.className='story-back';
 backLink.setAttribute('aria-label',back&&route==='find'?'검색 결과로 돌아가기':
  back&&route==='album'?'내 카드 책으로 돌아가기':'성경 이야기관으로 돌아가기');
 backLink.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" width="23" height="23" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M15.5 4.5 8 12l7.5 7.5"/></svg>';
 const reading=document.createElement('a');
 reading.href='/mobile/#text-'+id;
 reading.textContent='글로 읽기';
 reading.className='story-text';
 // Most originals expose the current scene in the navigation. Others mark
 // the current paragraph (1-based, since 0 is the cover).
 reading.addEventListener('click',e=>{
  if(e.defaultPrevented||e.button!==0||e.metaKey||e.altKey||e.shiftKey||e.ctrlKey)return;
  const scene=document.querySelector('#nav [data-s][aria-current="true"]')?.dataset.s;
  const paragraph=document.querySelector('#tb .b.on[data-i]')?.dataset.i;
  try{
   sessionStorage.setItem('cc-story-reading',JSON.stringify({id,scene,paragraph,time:Date.now()}))
  }catch{}
 });

 const css=document.createElement('style');
 css.textContent=`
 #bar.mobile-story>a{display:inline-flex;align-items:center;justify-content:center;min-height:44px;flex:none;color:inherit;text-decoration:none;white-space:nowrap}
 #bar.mobile-story .story-back{width:44px;margin-left:-14px;margin-right:-8px}
 #bar.mobile-story .story-text{padding:0 6px;font-size:15px;font-weight:500}
 #bar.mobile-story .story-text:hover{text-decoration:underline;text-underline-offset:4px}
 #bar.mobile-story #go{white-space:nowrap;flex:none;min-height:44px}
 #bar.mobile-story>b{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
 @media(max-width:1100px){
  #bar.mobile-story{gap:6px;padding-inline:max(16px,env(safe-area-inset-left)) max(12px,env(safe-area-inset-right))}
  #bar.mobile-story #nn,#bar.mobile-story #nav{display:none}
 }
 @media(max-width:500px){
  #bar.mobile-story #now{display:none!important}
  #bar.mobile-story>b{font-size:clamp(14px,4vw,16px);line-height:1.32;letter-spacing:-.035em;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;white-space:normal;word-break:keep-all;overflow-wrap:anywhere}
  #bar.mobile-story>b .nb{white-space:normal}
  #bar.mobile-story #go,#bar.mobile-story .story-text{font-size:14px;letter-spacing:-.025em}
  #bar.mobile-story #go{padding:0 12px}
 }
 @media(max-width:430px) and (max-height:670px) and (orientation:portrait){
  #fr.ly #tb .b.hero h1{font-size:clamp(24px,7vw,29px);line-height:1.18;margin-bottom:4px}
  #fr.ly #tb .b.hero .l{line-height:1.46;letter-spacing:-.025em}
  #fr.ly #tb .b.hero .l+.l{margin-top:4px}
  #fr.ly #tb .b.hero #start{margin-top:8px;min-height:44px}
 }
 @media(max-width:350px){
  #bar.mobile-story{gap:3px}
  #bar.mobile-story #go{padding:0 9px}
 }`;
 document.head.appendChild(css);
 bar.classList.add('mobile-story');
 bar.prepend(backLink);
 go.before(reading);
 function bind(a,goBack){
  a.href=url;
  if(goBack&&history.length>1)a.addEventListener('click',e=>{
   if(e.defaultPrevented||e.button!==0||e.metaKey||e.altKey||e.shiftKey||e.ctrlKey)return;
   e.preventDefault();history.back()
  })
 }
 bind(backLink,back);
 document.querySelectorAll('.nx a[href="../"]').forEach(a=>bind(a,back&&gallery===route))
})();
