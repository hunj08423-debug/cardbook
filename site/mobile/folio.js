'use strict';
window.Folio=(()=>{
 const list=v=>Array.isArray(v)?v:[];
 const prose=value=>textParas(value);
 function detailCard(it,includeTitle=true){
  const facts=[['원래 이름',it.o],['갈래',it.g],['만든 사람',it.m],['시대',it.y],['장소',it.p]].filter(a=>a[1]);
  return `<div class="fc-facts">${includeTitle?'<h2>'+E(it.t)+'</h2>':''}
   <dl>${facts.map(([k,v])=>'<dt>'+k+'</dt><dd>'+E(v)+'</dd>').join('')}</dl>
   ${it.h?'<h3>'+E(it.h)+'</h3>':''}${prose(it.s)}
   ${it.w?'<h3>왜 의미 있을까요?</h3>'+prose(it.w):''}
   ${it.ac?'<h3>만나는 법</h3>'+prose(it.ac)+'<small>방문 일정과 요금은 공식 안내에서 한 번 더 확인해 주세요.</small>':''}
  </div>`
 }
 function sourceLinks(links){
  return list(links).filter(v=>v?.u).map(v=>'<div>'+external(v.u,v.l||v.u)+(v.note?'<p class="fc-by">'+E(v.note)+'</p>':'')+'</div>').join('')
 }
 function guide(k,d){
  const it=d.items[k],id=IX.items[k].card;
  if(!it)throw Error('자료가 없습니다');
  return pageWrap(`<a href="#c-${id}" class="backlabel">${I('book',18)} ${E(C[id].t)} 카드</a>
  <h1>${E(it.t)}</h1>${figure(id,d.cards[id])}
  <div class="fc-body">${detailCard(it,false)}${cautions(list(it.c))}${sourceLinks(it.ln)}${sources(list(it.src))}</div>
  <a class="btn fc-back" href="#c-${id}">카드로 돌아가기</a>`,'narrow reader fc-guide')
 }
 return {guide}
})();
