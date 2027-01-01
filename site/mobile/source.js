/* PC and mobile use the same deployed files. No second publication or
   connection to the source repository is needed in the reader's browser. */
'use strict';
window.CardSource = (() => {
 const spine='GEN창세기 EXO출애굽기 LEV레위기 NUM민수기 DEU신명기 JOS여호수아 JDG사사기 RUT룻기 1SA사무엘상 2SA사무엘하 1KI열왕기상 2KI열왕기하 1CH역대상 2CH역대하 EZR에스라 NEH느헤미야 EST에스더 JOB욥기 PSA시편 PRO잠언 ECC전도서 SNG아가 ISA이사야 JER예레미야 LAM예레미야애가 EZK에스겔 DAN다니엘 HOS호세아 JOL요엘 AMO아모스 OBA오바댜 JON요나 MIC미가 NAM나훔 HAB하박국 ZEP스바냐 HAG학개 ZEC스가랴 MAL말라기 MAT마태복음 MRK마가복음 LUK누가복음 JHN요한복음 ACT사도행전 ROM로마서 1CO고린도전서 2CO고린도후서 GAL갈라디아서 EPH에베소서 PHP빌립보서 COL골로새서 1TH데살로니가전서 2TH데살로니가후서 1TI디모데전서 2TI디모데후서 TIT디도서 PHM빌레몬서 HEB히브리서 JAS야고보서 1PE베드로전서 2PE베드로후서 1JN요한일서 2JN요한이서 3JN요한삼서 JUD유다서 REV요한계시록';
 const canon=spine.split(' ').map((word,i)=>({code:word.slice(0,3),ko:word.slice(3),testament:i<39?'OT':'NT'}));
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
  // Keep secondary passages from the desktop chapter index. Its text is never executed.
  const refs=new Map(),citations=new Map();
  const chart=band.match(/(?:^|[,;\s])장표\s*=\s*["']([^"']*)["']/)?.[1]||'';
  for(const row of chart.split('|')){
    const match=/^\s*([A-Z0-9]{3})\s+(\d+)(?:-\d+)?\s+([\w-]+)\s*$/.exec(row);
    if(!match)continue;
    const [,code,n,key]=match;
    if(!refs.has(key))refs.set(key,{});
    const byBook=refs.get(key);
    if(!citations.has(key))citations.set(key,{});
    const spans=citations.get(key);
    (spans[code]??=[]).push(row.trim().split(/\s+/)[1].replace('-','–'));
    byBook[code]=Math.min(byBook[code]||Infinity,Number(n));
  }
  const plates={
    sixdays:['/stories/sixdays/img/u-map.webp','바다 괴물이 그려진 1539년의 지도'],
    rebecca:['/stories/rebecca/img/leaf.webp','우물가의 리브가와 낙타들이 그려진 보라색 양피지']
  };
  book.bible=[...first,...side].map(([key,ref,title,desc,img,alt],i)=>({id:key,ref,title,desc,side:i>=first.length,
    url:'https://christculture.net/stories/'+key+'/',refs:refs.get(key)||{},citations:citations.get(key)||{},
    related:canon.filter(b=>refs.get(key)?.[b.code]).map(b=>b.ko).join(' '),
    img:image(img)?'/stories/'+img:(plates[key]?.[0]||''),alt:alt||plates[key]?.[1]||''})).filter(a=>id(a.id));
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
 return {checkNow,chapter,reader,canon};
})();
