(function(){'use strict';
// Only literal data from the author's story files is read. Coordinates and script expressions are not executed.
function literal(text, name){
 if(typeof text!=='string'||text.length>1800000) throw Error('자료 길이');
 const start=(name==='STORY'?/\b(?:let|const|var)\s+STORY\s*=\s*/:/\b(?:let|const|var)\s+문\s*=\s*/).exec(text);
 if(!start)throw Error('자료 형식');
 let i=start.index+start[0].length;
 try{return JSON.parse(text.slice(i).trim().replace(/;\s*$/,''))}catch{}
 const skip=()=>{while(i<text.length){
   if(/\s/.test(text[i])){i++;continue}
   if(text.startsWith('//',i)){let j=text.indexOf('\n',i+2);i=j===-1?text.length:j+1;continue}
   if(text.startsWith('/*',i)){let j=text.indexOf('*/',i+2);if(j===-1)throw Error('주석');i=j+2;continue}
   break
 }};
 const quoted=()=>{
   const q=text[i++];let str='';
   while(i<text.length){
    const c=text[i++];
    if(c===q)return str;
    if(c!=='\\'){str+=c;continue}
    const a=text[i++];
    if(a==='u'&&/^[0-9a-f]{4}$/i.test(text.slice(i,i+4))){str+=String.fromCharCode(parseInt(text.slice(i,i+4),16));i+=4}
    else str+=({n:'\n',r:'\r',t:'\t'}[a]??a)
   }
   throw Error('문자열')
 };
 const str=()=>text[i]==='"'||text[i]==="'";
 function parse(level=0){
   skip();if(level>32||i>=text.length)throw Error('자료 범위');
   if(str())return quoted();
   if(text[i]==='{'||text[i]==='['){
    const object=text[i++]==='{', end=object?'}':']', arr=object?Object.create(null):[];
    skip();
    while(i<text.length&&text[i]!==end){
     if(object){
      let key='';
      if(str())key=quoted();else while(i<text.length&&/[a-zA-Z가-힣0-9_$]/.test(text[i]))key+=text[i++];
      skip();if(text[i++]!==':')throw Error('키 '+i+' '+text.slice(i-12,i+12));
      arr[key]=parse(level+1)
     }else arr.push(parse(level+1));
     skip();if(text[i]===end)break;
     if(text[i++]!==',')throw Error('쉼표 '+i+' '+text.slice(i-12,i+12));skip()
    }
    if(text[i++]!==end)throw Error('범위 닫기');
    return arr
   }
   const from=i;let parens=0;
   while(i<text.length){
    if(!parens&&',]}'.includes(text[i]))break;
    if(str()){quoted();continue}
    if(text[i]==='(')parens++;
    if(text[i]===')')parens--;
    i++
   }
   const raw=text.slice(from,i).trim();
   return raw&&Number.isFinite(+raw)?+raw:raw==='true'?true:raw==='false'?false:null
 }
 return parse()
}
// Store only reader content. Skip music, scripts and desktop-only animation instructions.
const arr = a => Array.isArray(a) ? a : a==null ? [] : [a];
const str = a => typeof a==='string' ? a.trim() : '';
const remote = u => {try{const p=new URL(u);return /^https?:$/.test(p.protocol)?p.href:''}catch{return ''}};
const validId = id => /^[a-z0-9-]{1,65}$/.test(id);
function normalize(s,d){
 const scenes = s.장면.map(a=>({title:str(a.n),desc:str(a.l),ref:[a.v,a.절].map(str).filter(Boolean).join(' · '),groups:[]}));
 const notes=[], keys=new Map(), used=new Set();
 for(const [key,a] of Object.entries(d)){
    if(!a||!a.h)continue;
    const paragraphs = Array.isArray(a.x)?a.x.map(str):arr(a.b).map(x=>Array.isArray(x)?str(x[0]):'');
    const sources = arr(a.s).filter(Array.isArray).map(x=>[str(x[0]),remote(x[1])]).filter(x=>x[0]&&x[1]);
    keys.set(key,notes.length);
    notes.push({title:str(a.h),sub:str(a.w),ref:str(a.v),text:paragraphs.filter(Boolean),sources,activity:!!a.놀});
 }
 for(const g of s.글){
   const refs=arr(g.o||g.d).map(a=>keys.get(str(a).replace(/^\+/,''))).filter(Number.isInteger);
   refs.forEach(i=>used.add(i));
   const links=arr(g.이음).map(k=>s.이음길?.[k]||({david:['@david','그 사이의 이야기, 다윗과 골리앗'],abraham:['@abraham','아브라함과 셀 수 없는 별']})[k]).filter(a=>Array.isArray(a)&&str(a[0]).startsWith('@')&&validId(a[0].slice(1))).map(([a,t])=>[a.slice(1),str(t)]);
   scenes[g.s].groups.push({
     ref:str(g.v),lines:g.t.map(a=>[str(a.묻),str(a.x)||str(a.들)||str(a)||(g.침묵||g.꼴==='고요'?'⋯':''),a.말?1:0]),aside:str(g.g)||str(g.k),refs,links
   });
 }
 if(!scenes.length||scenes.some(a=>!a.title||!a.groups.length)||!notes.length) throw Error('본문 형식');
 return {scenes,notes,sceneForParagraph:s.글.map(g=>g.s),extra:notes.map((_,i)=>i).filter(i=>!used.has(i))};
}
async function current(id,fetchText){
 if(!validId(id))throw Error('잘못된 이야기 주소');
 const path='stories/'+id+'/';
 const embedded=id==='jonah'||id==='david';
 const [a,b]=await Promise.all([fetchText(path+'story.js'),embedded?null:fetchText(path+'doors.js').catch(()=>null)]);
 const s=literal(a,'STORY');
 const d=s.문||literal(b||await fetchText(path+'doors.js'),'문');
 return normalize(s,d);
}
async function render({id,item,fetchText,E}){
 if(!validId(id))throw Error('잘못된 이야기 주소');
 const book=await current(id,fetchText);
 const {scenes,notes,extra}=book;
 const count=scenes.length;
 const picture=typeof item.img==='string'&&/^\/stories\/(?:(?:sixdays|rebecca)\/)?img\/[a-z0-9_-]+\.(webp|png|jpe?g|avif)$/i.test(item.img)?item.img:'';
 const caption=str(item.alt)||item.title;
 const storageKey='cc-bible:last:'+id;
 let page=0;
 try{
   const saved=JSON.parse(localStorage.getItem(storageKey));
   if(saved&&scenes[saved.page]?.title===saved.title&&Number.isInteger(saved.page))page=saved.page;
 }catch{}
 // A handoff from an open picture takes priority over the old text bookmark.
 try{
   const pos=JSON.parse(sessionStorage.getItem('cc-story-reading'));
   if(pos?.id===id){
    sessionStorage.removeItem('cc-story-reading');
    const index=pos.scene!==undefined?Number(pos.scene):book.sceneForParagraph[Number(pos.paragraph)-1];
    if(Date.now()-pos.time<120000&&Number.isInteger(index)&&scenes[index])page=index
   }
 }catch{}
 const link=(url,txt,cls='')=>remote(url)?'<a class="'+cls+'" href="'+E(remote(url))+'" target="_blank" rel="noopener noreferrer">'+E(txt)+'</a>':E(txt);
 const source=label=>'<a class="br-source" href="/stories/'+E(id)+'/" data-original-story="'+E(id)+'">'+E(label)+'</a>';
 const image=picture?'<img class="br-img" decoding="async" src="'+E(picture)+'" alt="'+E(caption)+'">':'';
 const noteButton=i=>{
    const n=notes[i];
    return '<button type="button" class="br-note" data-br-note="'+i+'" aria-haspopup="dialog"><span>'+(n.activity?'체험':'더 읽기')+'</span>'+E(n.title.replace(/\s+/g,' '))+'<b aria-hidden="true">＋</b></button>';
 };
 const text=t=>E(t.replace(/[{}]/g,''));
 const styled=t=>text(t).replace(/\[{1,2}([^\[\]]+)\]{1,2}|\*([^*]+)\*/g,(_,a,b)=>'<strong>'+(a||b)+'</strong>');
 function group(g){
    let cursor=0;
    const mark=t=>t.split(/(\{[^{}]+\})/g).map((s,k)=>{
      if(k%2===0)return styled(s);
      const i=g.refs[cursor++]??(g.refs.length===1?g.refs[0]:undefined);
      return i===undefined?'<em>'+text(s)+'</em>':'<button type="button" class="br-term" aria-haspopup="dialog" data-br-note="'+i+'">'+text(s)+'</button>';
    }).join('');
    return '<div class="br-group">'+(g.ref?'<div class="br-ref">'+E(g.ref)+'</div>':'')+
      g.lines.map(([intro,t,quote])=>(intro?'<p class="br-intro">'+mark(intro)+'</p>':'')+
       (t?'<p'+(quote?' class="br-quote"':'')+'>'+mark(t)+'</p>':'')).join('')+
      g.refs.slice(cursor).map(noteButton).join('')+
      (g.aside?'<details class="br-gloss"><summary>원문 해설</summary><p>'+text(g.aside)+'</p>'+source('원문에서 그림과 함께 보기')+'</details>':'')+
      g.links.map(([to,title])=>'<a href="/stories/'+E(to)+'/" data-original-story="'+E(to)+'" class="br-related">'+E(title)+'</a>').join('')+'</div>';
 }
 function content(){
    const scene=scenes[page], end=page===count-1;
    return '<div class="br-controls"><div class="br-counter">'+(page+1)+' / '+count+'</div><progress aria-label="장면 진행도" value="'+(page+1)+'" max="'+count+'"></progress>'+
      '<button type="button" data-br-menu aria-haspopup="dialog">장면 목록 <span aria-hidden="true">☷</span></button></div>'+
      '<header class="br-head"><h2 tabindex="-1">'+E(scene.title)+'</h2><p>'+E(scene.desc)+'</p>'+(scene.ref?'<div class="br-caption">'+E(scene.ref)+'</div>':'')+'</header>'+
      scene.groups.map(group).join('')+
      (end&&extra.length?'<section class="br-extra"><h3>이야기 속 자료</h3>'+extra.map(noteButton).join('')+'</section>':'')+
      '<div class="br-nav">'+(page?'<button class="btn pale" data-br-page="'+(page-1)+'">이전 장면</button>':'<a href="#bible" class="btn pale">이야기관</a>')+
      (end?'<a href="#bible" class="btn">다른 이야기 보기</a>':'<button class="btn" data-br-page="'+(page+1)+'">다음 장면</button>')+'</div>'+
      (end?'<button data-br-page="0" class="br-restart">처음부터 다시 읽기</button>':'<p class="br-soon">다음 장면  ·  '+E(scenes[page+1].title)+'</p>');
 }
 const html='<article class="wrap page narrow br-reader">'+
    '<div class="br-cover"><div><h1>'+E(item.title)+'</h1><p>'+E(item.ref)+'</p></div>'+
    (image?'<button type="button" class="br-art" data-br-art aria-haspopup="dialog" aria-label="표지 그림 크게 보기">'+image+'<b aria-hidden="true">＋</b></button>':'')+'</div>'+
    '<section class="br-scene">'+content()+'</section>'+
    '<footer class="br-footer">'+source('원문에서 그림과 체험 보기')+'</footer>'+
    '<dialog class="br-panel" aria-labelledby="br-panel-title"></dialog></article>';
 function mount(root){
   const el=root.querySelector('.br-reader');
   if(!el)return;
   const cover=el.querySelector('.br-art');
   if(cover){
     const img=cover.querySelector('img');
     img.addEventListener('error',()=>cover.remove(),{once:true});
     if(img.complete&&!img.naturalWidth)cover.remove();
   }
   const panel=el.querySelector('.br-panel'), scene=el.querySelector('.br-scene');
   const open=(title,inside)=>{
     panel.innerHTML='<div class="br-panel-top"><strong id="br-panel-title">'+E(title)+'</strong><button type="button" data-br-close autofocus aria-label="닫기">×</button></div><div class="br-panel-in">'+inside+'</div>';
     panel.showModal();
     panel.scrollTop=0;
   };
   el.addEventListener('click',e=>{
     if(e.target===panel){
       const r=panel.getBoundingClientRect();
       if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)panel.close();
       return;
     }
     const b=e.target.closest('button');if(!b)return;
     const d=b.dataset;
     if(d.brClose!==undefined){panel.close();return}
     if(d.brArt!==undefined){
        open('표지 그림',image+'<p class="br-fine">'+E(caption)+'</p>'+source('원문에서 그림과 출처 보기'));
     }else if(d.brNote!==undefined){
        const n=notes[Number(d.brNote)];
        open(n.activity?'이야기 속 체험':'이야기 더 읽기',
          '<h2>'+E(n.title)+'</h2><p class="br-fine">'+[n.sub,n.ref].filter(Boolean).map(E).join(' · ')+'</p>'+
          n.text.map(t=>'<p>'+text(t)+'</p>').join('')+
          (n.sources.length?'<details class="br-cites"><summary>참고 자료 '+n.sources.length+'개</summary>'+n.sources.map(([title,url])=>link(url,title)).join('')+'</details>':'')+
          source(n.activity?'원문에서 체험하기':'원문에서 그림과 함께 보기'));
     }else if(d.brMenu!==undefined){
        open('장면 목록',scenes.map((s,i)=>'<button class="br-jump" data-br-page="'+i+'" '+(page===i?'aria-current="step"':'')+'><b>'+String(i+1).padStart(2,'0')+'</b><span>'+E(s.title)+'</span>'+(page===i?'<small>읽는 중</small>':'')+'</button>').join(''));
     }else if(d.brPage!==undefined){
        if(panel.open)panel.close();
        page=Number(d.brPage);
        if(!scenes[page])return;
        try{localStorage.setItem(storageKey,JSON.stringify({page,title:scenes[page].title}))}catch{}
        scene.innerHTML=content();
        scene.querySelector('h2').focus({preventScroll:true});
        scene.scrollIntoView({block:'start'});
     }
   });
 }
 return {html,live:true,mount};
}
window.BibleReader={render};
})();
