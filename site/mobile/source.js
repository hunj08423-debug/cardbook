/* PC and mobile use the same deployed files. No second publication or
   connection to the source repository is needed in the reader's browser. */
'use strict';
window.CardSource = (() => {
 const id = s => typeof s === 'string' && /^[a-z0-9][\w-]*$/.test(s) && s!=='constructor';
 const path = s => typeof s === 'string' && /^(stories|exhibit|study|data|deep)\/(?:[\w-]+\/)*[\w-]+\.(?:html|json|js)$/.test(s);
 const image = s => typeof s==='string' && /^(?:[\w-]+\/)*[\w.-]+\.(?:webp|svg|png|jpe?g|gif)$/i.test(s);
 async function request(url){
  const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),10000);
  try {
   const r=await fetch(url,{cache:'no-cache',signal:ctrl.signal});
   if(!r.ok)throw Error(url+' '+r.status);
   return (await r.text()).replace(/^\uFEFF/,'');
  } finally {clearTimeout(timer)}
 }
 const json=async url=>JSON.parse(await request(url));
 const safe=async (fn,alt)=>{try{return await fn()}catch{return alt}};
 // Only literal array data; never run the scripts in a story as shell code.
 function arrayAfter(text,name){
  const m=new RegExp('(?:^|[,;\\s])'+name+'\\s*=\\s*\\[').exec(text);
  if(!m)return [];
  const start=m.index+m[0].length-1;
  let depth=0,quote=false;
  for(let n=start;n<text.length;n++){
   if(quote&&text[n]==='\\'){n++;continue}
   if(text[n]==='"')quote=!quote;
   if(quote)continue;
   if(text[n]==='[')depth++;
   if(text[n]===']'&&!--depth)return JSON.parse(text.slice(start,n+1))
  }
  return []
 }
 function catalogue(book,labels,courses,exhibits,band){
  const {cards,chapters,sets}=book;
  if(!Array.isArray(chapters)||!book.storyOrder?.length||!cards||!sets||!book.deep)throw Error('목록 형식');
  book.photos={};book.deepInfo={};
  for(const ch of chapters) {
    if(!id(ch.id)||!ch.sets?.every(k=>id(k)&&sets[k]?.cards?.every(c=>id(c)&&cards[c]?.ch===ch.id)))throw Error('장 목록');
    ch.n=ch.sets.reduce((n,s)=>n+sets[s].cards.length,0);
  }
  for(const [key,c] of Object.entries(cards)){
    if(!id(key)||!id(c.set)||!sets[c.set])throw Error('카드 목록');
    c.cv=Array.isArray(c.cv)?c.cv:[50,50];
    c.credit=labels.credits?.[key]||['',''];
    const custom=labels.photos?.[key];
    if(custom?.src?.startsWith('/img/my/')){
      c.standard={cv:c.cv,credit:c.credit};
      c.cv=custom.cv;c.credit=custom.credit;book.photos[key]=custom.src;
    }
  }
  for(const [key,link] of Object.entries(book.deep)){
    if(!id(key)||!cards[key]||!/^deep\/[\w-]+\.html$/.test(link))throw Error('깊이 읽기 경로');
    book.deepInfo[key]=labels.deep?.[key]||{};
  }
  book.walks=(courses.courses||[]).filter(w=>id(w.id)&&cards[w.coverCardId]&&Array.isArray(w.steps)).map(w=>{
    const ids=[...new Set(w.steps.map(t=>t.id).filter(i=>id(i)&&cards[i]))];
    return {...w,ids,shortTitle:w.shortTitle||w.title,minutes:Number(w.minutes)||ids.length*3}
  }).filter(w=>w.ids.length);
  const hallNames={people:'사람관',arch:'고고과학관',rest:'쉼관'};
  book.halls=Object.entries(hallNames).map(([hall,title])=>({id:hall,title,items:(exhibits.items||[])
    .filter(a=>a.hall===hall&&a.id!=='journey'&&a.status!=='준비 중'&&id(a.id)&&path(a.href)&&/^(study|exhibit)\//.test(a.href))
    .map(a=>({...a,url:'https://christculture.net/'+a.href,desc:a.what||'',
      img:image(a.img)?(a.img.includes('/')?'/':'/img/halls/')+a.img:''}))}));
  const first=arrayAfter(band,'L'),side=arrayAfter(band,'곁');
  book.bible=[...first,...side].map(([key,ref,title,desc,img,alt],i)=>({id:key,ref,title,desc,side:i>=first.length,
    url:'https://christculture.net/stories/'+key+'/',img:image(img)?'/stories/'+img:'',alt})).filter(a=>id(a.id));
  return book
 }
 let latest=null,previous=null;
 async function checkNow(){
   const parts=await Promise.all([
     json('/data/index.json'),
     safe(()=>json('/mobile/labels.json'),latest?.[1]||{}),
     safe(()=>json('/data/curated-courses.json'),latest?.[2]||{}),
     safe(()=>json('/data/exhibits.json'),latest?.[3]||{}),
     safe(()=>request('/stories/band.js'),latest?.[4]||'')
   ]);
   const revision=JSON.stringify(parts);
   const book=catalogue(...parts);
   const changed=revision!==previous;
   latest=parts;previous=revision;
   return {book,changed,ref:'site',live:true,time:Date.now()}
 }
 async function chapter(key){
   if(!id(key))throw Error('잘못된 장');
   const data=await json('/data/ch-'+key+'.json');
   if(!data?.cards||!data.stories)throw Error('본문 형식');
   return {data,live:true}
 }
 function reader(){
   const read=async value=>{
     const p=value.replace(/^\//,'').split(/[?#]/)[0];
     if(!path(p))throw Error('자료 위치');
     return request('/'+p)
   };
   return read
 }
 return {checkNow,chapter,reader};
})();
