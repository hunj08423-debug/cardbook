'use strict';
const scripts=new Map();
const typeLib={scripture:'BibleIndex',edition:'Edition',hall:'HallReader',bible:'BibleReader',folio:'Folio',diagrams:'CardDiagrams'};
function bundle(name){
 if(!Object.hasOwn(typeLib,name))throw Error('모듈 이름');
 if(window[typeLib[name]])return Promise.resolve(window[typeLib[name]]);
 if(!scripts.has(name)){
  const req=new Promise((res,rej)=>{
   const link=document.createElement('link'),script=document.createElement('script');
   link.rel='stylesheet';link.href=name+'.css';
   script.src=name+'.js';
   Promise.all([link,script].map(el=>new Promise((ok,no)=>{el.onload=ok;el.onerror=no;document.head.append(el)}))).then(()=>res(window[typeLib[name]]),rej)
  }).catch(e=>{scripts.delete(name);throw e});
  scripts.set(name,req);
 }
 return scripts.get(name)
}
function platesScreen(sub){
 const all=CardDiagrams.catalog;
 const item=all.find(t=>t.id===sub);
 if(!item){
  const tiles=all.slice(0,limit).map(t=>'<a class="tile diagramTile" href="#diagram-'+E(t.id)+'"><span class="picture"><img loading="lazy" src="'+E(t.cover)+'" alt=""></span><h3>'+E(t.title)+'</h3></a>');
  return pageWrap(heading('그림으로 보는 원리','궁금한 그림을 골라 세 단계로 펼쳐 보세요.')+group(tiles,'grid')+more(all.length-limit))
 }
 return pageWrap('<a class="backlabel" href="#diagrams">'+I('stack',18)+' 그림으로 보는 원리</a>'+CardDiagrams.html(item.id,null,E)+(C[item.id]?'<a class="btn pale" href="#c-'+item.id+'">이야기 카드 보기</a>':''),'narrow')
}
