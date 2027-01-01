/* Cards and deep readings are the same-origin documents used on desktop.
   The mobile book owns the top-level history. A frame is created only on open. */
'use strict';
window.Edition=(()=>{
 let mounted=null;
 const normalize=p=>p.replace(/\.html$/,'').replace(/\/index$/,'/');
 const validDate=s=>/^\d{4}\.\d{2}\.\d{2}$/.test(s);
 const clone=v=>JSON.parse(JSON.stringify(v));
 function seed(id){
  const k='deep3-'+id;
  const v=read(k,null)||P.deep?.[k];
  if(v&&typeof v==='object'&&v.ach&&!Array.isArray(v.ach)){
   if(!v.ach.s1&&P.got[id])v.ach.s1=validDate(P.got[id])?P.got[id]:today();
  }
  try{
   if(v||P.got[id])localStorage.setItem(k,JSON.stringify(v||{ach:{s1:validDate(P.got[id])?P.got[id]:today()}}));
   localStorage.setItem('deep-kid',JSON.stringify(!!P.kid))
  }catch{}
 }
 function record(id,data,kid){
  if(!data?.ach)return;
  if(kid!==undefined)P.kid=!!kid;
  if(!P.got[id]&&validDate(data.ach.s1)){
   P.got[id]=data.ach.s1;P.ord=P.ord.filter(i=>i!==id).concat(id)
  }
  // deep3 owns the full record including private notes in its native key.
  save()
 }
 function follow(href,id,subpage,walk){
  const url=new URL(href,location.origin+'/');
  if(!/^https?:$/.test(url.protocol))return;
  if(url.origin!==location.origin)return window.open(url.href,'_blank','noopener,noreferrer');
  const path=normalize(url.pathname), hash=url.hash.slice(1), from=history.state?.from||'';
  const move=dest=>dest===from&&depth>0?goBack():go(dest);
  if(path==='/'||path==='/mobile/'){
   if(hash==='c-'+id&&subpage){
    if(from.split('~')[0]===hash&&depth>0)return goBack();
    history.replaceState(history.state,'','#'+hash+(walk?'~'+walk.id:''));render();return
   }
   if(/^(?:(?:c|ch|i|s|walk|deep)-[a-z0-9_-]+|hub|album|toc|home|notes|find|stories|depths|all)$/.test(hash))return move(hash);
   if(!hash)return move('home')
  }
  const target=Object.keys(IX.deep).find(k=>normalize('/'+IX.deep[k])===path);
  if(target&&!url.hash)return move('deep-'+target);
  const exhibit=IX.halls.flatMap(h=>h.items).find(it=>normalize(new URL(it.url).pathname)===path);
  if(exhibit&&!url.hash&&!url.search)return move('exhibit-'+exhibit.id);
  // Retain filters and anchors on original maps, sources and specialised views.
  window.open(url.href,'_blank','noopener,noreferrer')
 }
 function page(id,subpage,state){
  if(!Object.hasOwn(C,id)||subpage&&!Object.hasOwn(IX.deep,id))throw Error('목록을 확인해 주세요.');
  const chapter=chapters[C[id].ch];
  const walk=IX.walks.find(w=>w.id===(subpage?(history.state?.from||''):active).split('~')[1]&&w.ids.includes(id));
  const code=(subpage?'deep-':'c-')+id;
  const title=subpage?detailFor(code).title:C[id].t;
  const url=subpage?'/'+IX.deep[id]:'/#c-'+id;
  const fallback=subpage?url:'/?view=pc#c-'+id;
  function mount(){
   const frame=document.createElement('iframe'),marker=main.querySelector('.edition-holder');
   frame.title=title+(subpage?' 깊이 읽기':' 이야기 카드');frame.className='edition-frame';
   frame.setAttribute('data-cc-edition',code);frame.setAttribute('allow','fullscreen');frame.allowFullscreen=true;
   if(subpage){seed(id);rememberDetail(code)}
   else{P.last=id;P.guided=true;P.part=-1;save()}
   document.body.classList.add('in-edition');
   const instance={
    id,frame,subpage,walk,code,title,prior:state?.pc,progress:P,book:IX,
    ready(){
     if(!frame.isConnected||mounted!==instance)return;
     marker.classList.add('is-ready');clearTimeout(timer);
    },
    exit(){
     if(!frame.isConnected)return;
     if(depth>0)return goBack();
     history.replaceState({depth:0,uid:viewKey},'','#'+(subpage?'depths':'ch-'+chapter.id));
     const groups=Math.ceil((chapter.sets.indexOf(C[id].set)+1)/4)*4;
     render(subpage?undefined:{chapterLimit:Math.max(4,groups),origin:{key:code,index:0,top:130,direct:true}})
    },
    onProgress(value){
     if(!frame.isConnected||mounted!==instance)return;
     for(const k of ['got','seen','ord','last','part','font','kid','guided','saved']){
      if(value[k]!==undefined)P[k]=clone(value[k])
     }
    },
    onRecord:(data,kid)=>record(id,data,kid),
    resetReading(){if(P.deep){delete P.deep['deep3-'+id];save()}},
    follow:href=>follow(href,id,subpage,walk),
    bookmark:()=>bookmark(code),
    toggle(){
     P.saved=P.saved.includes(code)?P.saved.filter(c=>c!==code):[code,...P.saved];
     save();return P.saved.includes(code)
    },
    advance(){
     if(!walk)return null;
     const next=walk.ids[walk.ids.indexOf(id)+1];
     return next?{label:'다음 이야기',go:()=>go('c-'+next+'~'+walk.id)}:
                 {label:'산책 목록',go:()=>go('walk-'+walk.id)}
    }
   };
   mounted=instance;
   const slow=()=>{
    if(!frame.isConnected||marker.classList.contains('is-ready'))return;
    const el=marker.querySelector('.edition-status');
    el.innerHTML='<p>이야기를 여는 데 시간이 걸리고 있어요.</p><button class="btn" data-action="retry">다시 열기</button> <a class="btn pale" href="'+E(fallback)+'">원본 보기</a> <button class="btn pale" data-action="back">돌아가기</button>'
   };
   const timer=setTimeout(slow,11000);
   frame.addEventListener('error',slow);
   frame.src=url;marker.append(frame);
   return ()=>{
    clearTimeout(timer);document.body.classList.remove('in-edition');
    if(mounted===instance)mounted=null
   }
  }
  return {title,live:true,mount,html:'<div class="edition-holder"><div class="edition-status" role="status">이야기를 펼치고 있어요</div></div>'}
 }
 function state(){try{const snap=mounted?.frame.contentWindow?.captureCard?.();return snap&&clone(snap)}catch{}}
 function connect(frame){return mounted?.frame===frame?mounted:null}
 return {page,state,connect}
})();
