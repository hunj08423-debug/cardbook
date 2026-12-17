'use strict';
// 열한 갈래의 색유리. 섬과 책갈피의 작은 문양도 같은 배색을 공유한다.
const Rose = (() => {
  const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
  const palette=[
    ['#8d284b','#fc8950','#f7d790'],['#9b353b','#f4984b','#ffdaa1'],
    ['#263bb7','#338dd9','#5be0eb'],['#9a3738','#f39a3a','#ffde79'],
    ['#006076','#119ca0','#8cf2d7'],['#984034','#e6812f','#f8d290'],
    ['#305ea2','#45a7c7','#a0edf1'],['#8d285d','#eb6583','#ffc58c'],
    ['#45459f','#9182e8','#f6c9a6'],['#166364','#46a592','#b0e3bd'],
    ['#2b52a3','#4d9ae8','#b6f3ff']
  ];
  const gold='#e4bb70', pearl='#ffedb6', dark='#091e42';
  const circle=(r,stroke,width,fill='none',attrs='')=>`<circle r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${width}" ${attrs}/>`;
  const path=(d,fill,stroke='none',width=1)=>`<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`;
  // 소형 나침반은 바깥에 방위 표시, 안에 꽃잎과 십자가를 둔다.
  function compass(){
    return `<svg viewBox="-62 -62 124 124" aria-hidden="true" class="rose-compass">
      ${circle(50,gold,2.7,dark)}${circle(46,pearl,1)}${circle(43,gold,2,'none','stroke-dasharray="1 3"')}
      ${repeat(12,i=>{
        const [base,mid,light]=palette[[2,4,0,3,2,4][i%6]];
        return `<g transform="rotate(${i*30})">
          ${path('M0-12C-4-19-17-29 0-41C17-29 4-19 0-12Z',mid,pearl,1.6)}
          ${path('M0-39C-12-29-6-21 0-16Z',base)}
          ${path('M0-36L4-29 0-24 -4-29Z',light)}
        </g>`;
      })}
      ${repeat(4,i=>`<g transform="rotate(${i*90})">${path('M0-61L6-23 0-15 -6-23Z','#b68745',pearl,1.2)}${path('M0-61L0-15 -6-23Z',pearl)}</g>`)}
      ${circle(18,gold,2,dark)}${circle(14.5,pearl,.8,'#193f79')}
      <path d="M0-11V11M-8-3H8" stroke="#ffecae" stroke-width="3.2"/>
    </svg>`;
  }
  function arch(i){
    if(i===1||i===8)return '';
    const [base,mid,light]=palette[i];
    const rad=[89,96,84,90,90,87,87,88,94,87,86][i];
    const shard='M0-93C-13-86-16-80-9-66L0-33 9-66Q20-80 0-93Z';
    return `<g transform="translate(160 118) scale(${rad/100})" stroke-linejoin="round">
      <defs>
        <linearGradient id="enamel${i}" x1="0" y1="1" x2="0" y2="0">
          <stop stop-color="${dark}"/><stop offset=".46" stop-color="${base}"/>
          <stop offset=".84" stop-color="${mid}"/><stop offset="1" stop-color="${light}"/>
        </linearGradient>
        <radialGradient id="gleam${i}"><stop stop-color="${light}"/><stop offset=".66" stop-color="${mid}" stop-opacity=".57"/><stop offset="1" stop-color="${mid}" stop-opacity="0"/></radialGradient>
      </defs>
      ${circle(125,'none',0,`url(#gleam${i})`,'opacity=".72"')}
      ${path('M-96 48A107.3 107.3 0 1 1 96 48','#0e2149',gold,1.5)}
      ${path('M-90 47A101.5 101.5 0 1 1 90 47','#153570',pearl,1.2)}
      <path d="M-93 48A104.6 104.6 0 1 1 93 48" stroke="${gold}" stroke-width="2.5" stroke-dasharray="1.3 4" fill="none"/>
      ${repeat(13,k=>{
        const accent=k%2===1;
        return `<g opacity=".8" transform="rotate(${(k-6)*18})">
          ${path(shard,dark,'#091734',5)}
          ${path(shard,accent?'#2a5092':`url(#enamel${i})`,'url(#leaf)',1.9)}
          ${path('M0-91L0-41 -8-67Q-15-82 0-91Z',accent?'#152973':base)}
          ${path('M0-86Q10-74 0-66Q-10-74 0-86Z',accent?mid:light,pearl,.85)}
          ${path('M0-83L3-76 0-72 -3-76Z',accent?pearl:mid)}
          ${path('M-14-90L-11-84 -14-81 -17-85Z',gold)}
        </g>`;
      })}
      <path d="M-53 33A62.5 62.5 0 1 1 53 33" stroke="${pearl}" stroke-width="1.5" fill="none"/>
    </g>`;
  }
  function rim(i,coast){
    const [base,mid,light]=palette[i];
    const jewel=`<g transform="translate(0 35)">${path('M-42 0Q-20 1 0-10Q20 1 42 0Q24 3 0 13Q-24 3-42 0Z',dark,gold,1.15)}
        ${path('M0-8L9 1 0 10 -9 1Z',base,pearl,1.35)}
        ${path('M0-6L6 1 0 7 -5 1Z',mid)}
        ${path('M0-6L0 1 -5 1Z',pearl)}
        ${path('M0 1L6 1 0 7Z',light)}
        ${path('M-22 1L-13-1 -13 3Z M22 1L13-1 13 3Z',gold)}</g>`;
    return `<g stroke-linejoin="round">
      <path d="${coast}" fill="none" stroke="#12233f" stroke-width="7" transform="scale(.97 .91)"/>
      <path d="${coast}" fill="none" stroke="${mid}" stroke-width="3.8" opacity=".78" transform="scale(.97 .91)"/>
      <path d="${coast}" fill="none" stroke="${light}" stroke-width="3" stroke-dasharray="1.7 6" transform="scale(.97 .91)"/>
      <path d="${coast}" fill="none" stroke="url(#leaf)" stroke-width="2.3" transform="scale(.94 .81)"/>
      <path d="${coast}" fill="none" stroke="${pearl}" stroke-width="1.3"/>
      ${jewel}
    </g>`;
  }
  // 한 조각마다 그 갈래의 섬 사진을 그대로 사용한다. 글자는 지도에 도착한 뒤 표시한다.
  const lancet='M0-71 C-19-81-24-105-34-136 L-66-231 C-78-282-42-302 0-326 C42-302 78-282 66-231 L34-136 C24-105 19-81 0-71Z';
  function pane(i,number,id){
    const angle=360*number/11,r=angle*Math.PI/180;
    const x=Math.round(Math.sin(r)*204),y=Math.round(-Math.cos(r)*204);
    const [base,mid,light]=palette[i];
    // 회전해도 사진의 위쪽은 위를 향한다.
    const offset=[5,-7,44,-3,4,20,-8,-4,30,12,4][i];
    return `<g class="pane" data-number="${i}" style="--angle:${angle}deg">
      <g transform="rotate(${angle})">
        <clipPath id="pane${i}"><path d="${lancet}"/></clipPath>
        ${path(lancet,base,dark,15)}
        <g clip-path="url(#pane${i})">
          <image transform="rotate(${-angle})" href="${pictureFor(id,i)}" width="266" height="355" x="${x-133}" y="${y-177+offset}"/>
          ${path(lancet,'url(#sunbeam)',base,10)}
        </g>
        ${path(lancet,'none',pearl,3.5)}
        <g transform="scale(1.07 1.025)">${path(lancet,'none',gold,1.8)}</g>
      </g>
      <g transform="rotate(${angle+180/11})">
        ${path('M0-123Q-9-203 0-276Q9-203 0-123Z',mid,gold,1.4)}
        <g transform="translate(0 -303)">${circle(19,pearl,2,base)}${circle(14,gold,1.2,mid)}${path('M0-11L9 0 0 11 -9 0Z',light,pearl,1.2)}</g>
      </g>
    </g>`;
  }
  function windowArt(ids,sequence){
    return `<svg class="rose-wheel" viewBox="-390 -390 780 780" role="presentation" aria-hidden="true">
      <defs><linearGradient id="sunbeam" x1=".3" x2=".7" y1="0" y2="1">
       <stop stop-color="#fff6c3" stop-opacity=".2"/><stop offset=".6" stop-color="#d89a5a" stop-opacity=".04"/>
       <stop offset="1" stop-color="#131d54" stop-opacity=".6"/></linearGradient></defs>
      <g class="wheel-rim">
        ${circle(370,gold,1)}${circle(364,pearl,4,'#0d1c40')}${circle(355,pearl,1)}
        ${circle(348,gold,6,'none','stroke-dasharray="1.4 5.8"')}${circle(340,gold,2,'#172f63')}
        ${circle(334,gold,2.4,dark)}
      </g>
      ${sequence.map((i,n)=>pane(i,n,ids[i])).join('')}
      <g class="wheel-core">${circle(91,gold,3,dark)}${circle(85,gold,1)}${circle(79,pearl,3,'#203b74','stroke-dasharray="1 5"')}
        ${path('M0-68L68 0 0 68 -68 0Z','#152e60',gold,2.4)}${path('M0-54L54 0 0 54 -54 0Z','#2b4884',pearl,1.6)}
        <path d="M0-33V33M-24-6H24" stroke="${pearl}" stroke-width="5"/>
      </g>
    </svg>`;
  }
  let finish=()=>{};
  const gentle=matchMedia('(prefers-reduced-motion: reduce)');
  function stop(){finish()}
  gentle.addEventListener('change',stop);
  function unfold(map,from,ids,portrait){
    stop();
    if(gentle.matches || !map || !map.offsetWidth || !from)return;
    const economical=(navigator.hardwareConcurrency||8)<=2||(navigator.deviceMemory||8)<4;
    const islands=Array.from(map.querySelectorAll('.island'));
    const sequence=portrait?[1,2,4,7,10,9,8,5,3,0,6]:[4,2,3,6,10,9,8,7,5,0,1];
    const scene=document.createElement('div');
    scene.className='unfold';scene.setAttribute('aria-hidden','true');
    scene.innerHTML=windowArt(ids,sequence);
    document.body.append(scene);
    const wheel=scene.querySelector('.rose-wheel'), animations=[];
    const bounds=wheel.getBoundingClientRect(), unit=bounds.width/780;
    const mid={x:bounds.left+bounds.width/2,y:bounds.top+bounds.height/2};
    const startX=from.left+from.width/2-mid.x, startY=from.top+from.height/2-mid.y;
    const play=(target,frames,duration,delay=0,easing='cubic-bezier(.23,.72,.25,1)',fill='both')=>{
      const anim=target.animate(frames,{duration,delay,easing,fill});
      animations.push(anim);return anim;
    };
    let ended=false;
    function clear(){
      if(ended)return;
      ended=true;
      animations.forEach(a=>a.cancel());
      scene.remove();
      for(const name of ['pointerdown','keydown','wheel','resize'])window.removeEventListener(name,stop,true);
      finish=()=>{};
    }
    finish=clear;
    for(const name of ['pointerdown','keydown','wheel','resize'])window.addEventListener(name,stop,{capture:true,once:true,passive:true});
    play(scene,[{opacity:0},{opacity:1}],220);
    play(wheel,[
      {transform:`translate(${startX}px,${startY}px) scale(.075)`},
      {transform:'translate(0,0) scale(1)'}
    ],economical?400:570);
    const petals=scene.querySelectorAll('.pane');
    for(const [k,p] of petals.entries()){
      const idx=Number(p.dataset.number);
      const card=islands[idx], rect=card.querySelector('svg').getBoundingClientRect();
      const angle=k*2*Math.PI/11;
      // 상자 전체가 아니라 부채꼴 안의 사진 중심을 섬 위에 맞춘다.
      const dx=(rect.left+rect.width/2-mid.x)/unit-Math.sin(angle)*58;
      const dy=(rect.top+rect.height*.5-mid.y)/unit+Math.cos(angle)*58;
      const delay=(k%4)*28;
      if(!economical){
        play(p,[{opacity:0,transform:'scale(.14)'},{opacity:1,transform:'scale(1)'}],510,90+delay);
        play(p,[
          {opacity:1,transform:'translate(0,0) scale(1)'},
          {opacity:.96,offset:.5},
          {opacity:0,transform:`translate(${dx.toFixed(1)}px,${dy.toFixed(1)}px) scale(.28)`}
        ],600,835+delay,'cubic-bezier(.46,.04,.22,1)','forwards');
      }
      play(card,[{opacity:0,scale:'.78'},{opacity:1,scale:'1'}],470,(economical?485:1060)+delay);
    }
    if(!economical){
      play(scene.querySelector('.wheel-rim'),[{opacity:1},{opacity:0,transform:'scale(1.14)'}],330,755);
      play(scene.querySelector('.wheel-core'),[{opacity:1},{opacity:0,transform:'scale(.16)'}],380,810);
    }
    play(map.querySelector('.invitation'),[{opacity:0},{opacity:1}],400,economical?510:1140);
    play(scene,[{opacity:1},{opacity:0}],economical?410:560,economical?470:890,'ease-in-out','forwards');
    const end=play(map.querySelector('.zoom'),[{opacity:0},{opacity:1}],380,economical?610:1260);
    end.onfinish=clear;
    // 화면이 백그라운드로 들어갔다가 돌아와도 장면이 남지 않는다.
    setTimeout(clear,2000);
  }
  return {arch,rim,compass,unfold,stop};
})();
