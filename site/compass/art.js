'use strict';
// 지도 장식은 모두 벡터 선이다. 각 섬의 그림은 카드 사진의 일부를 원본 좌표로 보여 준다.
const engrave = (() => {
  const icons={
    importFile:'<path d="M5 16v4h14v-4M12 15V3M7 8l5-5 5 5"/>',
    exportFile:'<path d="M4 16v4h16v-4M12 3v12M7 10l5 5 5-5"/>',
    present:'<path d="M2 4h20M4 4v13h16V4M12 17v4m-4 0h8"/><path d="m10 8 4 2.5-4 2.5z" fill="currentColor"/>',
    route:'<circle cx="5" cy="18" r="3"/><circle cx="19" cy="6" r="3"/><path d="M8 18h8a3 3 0 0 0 0-6H8a3 3 0 0 1 0-6h8"/>',
    list:'<path d="M4 5h5v5H4zM14 5h6v5h-6zM4 14h5v5H4zM14 14h6v5h-6z"/>',
    full:'<path d="M9 4H3v5m12-5h6v5m0 6v5h-6M3 15v5h6"/>',
    pic:'<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="9" r="1.5"/><path d="m4 18 5-5 3 3 4-5 5 6"/>',
    talk:'<path d="M4 4h16v12H10l-6 5zM8 8h8m-8 4h5"/>',
    search:'<circle cx="10.5" cy="10.5" r="7.3"/><path d="m16 16 5 5"/>',
    book:'<path d="M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14"/>',
    map:'<path d="M2 5 9 3l6 3 7-2v15l-7 2-6-3-7 2zm7-2v15m6-12v15"/>',
    back:'<path d="M21 12H3m8-8-8 8 8 8"/>',
    arrow:'<path d="M3 12h18m-8-8 8 8-8 8"/>',
    close:'<path d="m5 5 14 14M5 19 19 5"/>',
    next:'<path d="M5 5v14l11-7z" fill="currentColor"/><path d="M19 5v14" stroke-width="2.5"/>',
    pause:'<path d="M8 5v14M16 5v14" stroke-width="3"/>',
    play:'<path d="M6 4v16l14-8z" fill="currentColor"/>',
    plus:'<path d="M4 12h16M12 4v16"/>',minus:'<path d="M4 12h16"/>',
    fit:'<path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5"/><circle cx="12" cy="12" r="2"/>',
    out:'<path d="M13 4h7v7m0-7L9 15m0-10H4v15h15v-5"/>',
    spark:'<path fill="currentColor" stroke="none" d="M12 0Q13 11 23 12 13 13 12 24 11 13 1 12 11 11 12 0"/>'
  };
  function icon(id) {
    return `<svg class="ico" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${icons[id]}</svg>`;
  }
  const rep=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('');
  const round=n=>Math.round(n*10)/10;
  const dot=(x,y,r,col,op=1)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${col}" opacity="${op}"/>`;
  const ring=(r,c,w=1,o=1,d='')=>`<circle r="${r}" stroke="${c}" stroke-width="${w}" fill="none" opacity="${o}" stroke-dasharray="${d||'none'}"/>`;
  const spark=(x,y,r)=>`<path transform="translate(${x} ${y}) scale(${r/10})" fill="#ffde95" d="M0 -12Q.8 -1 9 0Q1 1 0 12Q-1 1 -9 0Q-1 -1 0 -12"/>`;
  const gold='#e8bf76',cream='#fff2bd';
  const compass=Rose.compass;
  function rng(seed){
    return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  }
  function sky(){
    const rand=rng(591), int=n=>Math.floor(n*rand());
    const curves=[[28,283,680,211],[318,898,617,394],[1420,180,1090,533],[1647,994,1377,804],[944,551,975,491]];
    return `<svg viewBox="0 0 1920 1080" preserveAspectRatio="xMidYMid slice" width="100%" height="100%" aria-hidden="true">
    <defs>
      <pattern id="weave" width="5" height="5" patternUnits="userSpaceOnUse">
        <path stroke="#a9bde6" opacity=".045" d="M0 .5H5M1 0V2M3 2V4"/><path stroke="#00091d" opacity=".11" d="M0 3H5M2 0V5"/>
      </pattern>
      <radialGradient id="shine"><stop stop-color="#ffe6a5" stop-opacity=".6"/><stop offset="1" stop-color="#eeb758" stop-opacity="0"/></radialGradient>
      <linearGradient id="leaf" x1="0" x2="0.77" y1="0" y2="1"><stop stop-color="#9d6a38"/><stop offset=".33" stop-color="#ffe7a1"/><stop offset=".52" stop-color="#ad7331"/><stop offset=".83" stop-color="#f9dd97"/><stop offset="1" stop-color="#b68241"/></linearGradient>
      <linearGradient id="earth" x2=".1" y2="1"><stop stop-color="#78ada6"/><stop offset=".65" stop-color="#356c80"/><stop offset="1" stop-color="#244764"/></linearGradient>
      <pattern id="hatch" width="4" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(12)"><path d="M0 0V9" stroke="#fff2bc" opacity=".53" stroke-width="1.4"/></pattern>
    </defs>
    <rect width="1920" height="1080" fill="url(#weave)"/>
    <g fill="none" stroke="#b4d8ec" stroke-width=".9" opacity=".105">
      ${rep(13,i=>`<path d="M${i*180-120} 0q${(i-6)*26} 480 0 1080"/>`)}
      ${rep(8,i=>`<path d="M0 ${i*160-18}q990 ${(i-3.5)*32} 1920 0"/>`)}
    </g>
    ${curves.map(([x,y,u,v],idx)=>`<g transform="translate(${x} ${y}) rotate(${idx*57})" fill="none" stroke="#81c4db" stroke-width=".8" opacity=".18">${rep(15,i=>`<path transform="scale(${.54+i*.063})" d="M-300 50Q-190-109 -104-53T23-24Q105-12 125 45T300 53" />`)}</g>`).join('')}
    <g transform="translate(960 511)" opacity=".22">
      ${[178,187,210,335,338,660,670].map((n,i)=>ring(n,'#8eb7db',1,1,i===2?'2 7':'')).join('')}
      ${rep(32,i=>`<path d="M0 -94V-1170" stroke="#a7c8df" stroke-width=".65" opacity=".7" transform="rotate(${11.25*i})"/>`)}
      ${rep(120,i=>`<path d="M0 -337V-${i%5?342:350}" stroke="#e7bf73" stroke-width="1.6" transform="rotate(${3*i})"/>`)}
    </g>
    ${rep(510,i=>dot(int(1920),int(1080),(.35+rand()*1.22).toFixed(1),i%3?'#f4d799':'#b2e3ff',(.18+rand()*.65).toFixed(2)))}
    ${rep(36,i=>{const x=int(1850)+35,y=int(996)+42,r=3+int(6);return dot(x,y,r*2.5,'url(#shine)',.52)+spark(x,y,r)})}
    </svg>`;
  }
  // 사진의 경계와 받침의 위치. 좌표계는 카드 원본 크기인 480 × 640.
  const plates=[
    ['lig-wreath',240,546,.285,'M0 188 6 184 5 134 31 131 36 176 57 165 50 111 72 106 80 153 107 145 100 95 123 90 130 135 156 127 153 78 176 73 179 121 208 120 210 73 233 74 232 121 263 123 269 72 303 78 298 125 323 132 336 81 357 85 347 134 362 138 370 80 391 89 390 139 404 145 412 97 435 106 430 150 445 157 450 119 477 130 476 181 480 185 480 466 Q280 634 0 484Z',0],
    ['pas-supper',240,465,.389,'M0 467V310Q0 163 240 155T480 310V467Z',0],
    ['gl-chartres',240,375,.357,'M240 0A185 185 0 1 1 239.9 0Z',0],
    ['il-kells',240,611,.24,'M19 13H90V23H107V47H210Q241-14 279 47H383V25H400V14H470V81H456V101H438V277C478 280 479 343 438 346V520H455V541H469V604H383V579H280Q241 637 207 579H105V604H17V544H30V522H50V346C8 337 9 288 50 276V100H31V81H19Z',7],
    ['abb-michel',240,552,.32,'M0 498V360L32 351 41 325 79 311 90 280 94 258 105 238 133 238 146 213 181 212 189 192 196 181 241 177 242 145 256 109 264 29 270 109 284 146 298 149 338 168 342 194 353 208 391 207 397 194 408 238 411 279 444 285 469 320 480 319V517Q399 599 0 498Z',0],
    ['rus-basil',241,493,.337,'M49 488 59 411 93 376 113 297Q90 271 133 231L140 194 145 231Q170 256 170 274Q173 250 198 229L204 193 209 229 219 240 217 203 226 200 250 122 247 97Q236 85 255 66L258 36 261 67Q280 90 266 96L267 124 285 197 293 203 299 279 317 317 327 313 327 282Q308 259 345 222L349 187 353 221Q389 263 367 282L367 314 383 326 382 404 392 443 408 486Q251 509 49 488Z',0],
    ['new-mayflower',230,531,.343,'M80 423 91 369 115 355 83 328 95 318 74 203 107 271 110 215 176 220 180 206 150 208 120 174 181 177 182 99 187 177 252 184 215 210 193 207 200 220 260 228 268 200 274 236 340 242 344 306 365 336 308 405 377 389 373 408 349 453 332 520Q201 575 91 517Z',-3],
    ['spir-lift',235,606,.263,'M0 27Q167 41 220 91L242 47 287 53 308 97 480 97V607L222 623 203 573 0 567Z',-7],
    ['lit-dante',240,483,.375,'M0 414V172Q240-25 480 172V414Q240 505 0 414Z',0],
    ['res-tenboom',214,520,.324,'M32 346 43 333 168 314Q150 272 174 242Q97 165 158 72Q209 17 322 34Q416 72 411 183L385 232Q370 310 336 309L334 340Q455 378 480 412V487Q202 615 32 346Z',0],
    ['kc-jeondong',182,551,.292,'M0 549 9 424 86 366 97 327 95 277Q94 251 122 236L125 218 129 236Q160 261 149 324L173 306 174 201 189 182 189 142 182 124Q188 68 217 66L219 25 222 65Q250 67 263 120L258 170 280 185 278 196 288 297 297 270 304 287 325 319 326 366 339 394 359 547Z',0]
  ];
  function coast(i) {
    const rand=rng(567+i*250);
    const n=96,phase=rand()*6,p=[];
    for(let j=0;j<n;j++){
      const a=j*2*Math.PI/n, t=1+.057*Math.sin(a*5+phase)+.057*Math.cos(a*7+phase)+.04*Math.sin(a*11+phase)+.045*(rand()-.5);
      p.push([round(119*Math.cos(a)*t),round(31*Math.sin(a)*t+4*Math.sin(3*a+.1)+2*Math.sin(a*13+phase))]);
    }
    return 'M'+p.join('L')+'Z';
  }
  function isle(i){
    const [id,center,base,scale,d,tilt]=plates[i],r=rng(i*31+895);
    const shore=coast(i),c='coast'+i;
    const pic=`<g transform="translate(160 168) rotate(${tilt}) scale(${scale}) translate(-${center} -${base})">
      <clipPath id="${c}"><path d="${d}"/></clipPath>
      ${i===3?`<path d="${d}" transform="translate(-34 4)" fill="#813727" stroke="${gold}" stroke-width="6"/><path d="${d}" transform="translate(-17 2)" fill="#ffedc1" stroke="#ac6e2a" stroke-width="5"/>`:''}
      ${[1,8].includes(i)?`<g transform="translate(240 307) scale(1.139 1.14) translate(-240 -307)"><path d="${d}" fill="#1c305b" stroke="#dfb46b" stroke-width="3.5"/><path d="${d}" fill="none" stroke="${i===1?'#d07055':'#56a5d1'}" stroke-width="7" stroke-dasharray="3 5" transform="translate(240 307) scale(.966) translate(-240 -307)"/></g>`:''}
      <path d="${d}" fill="#d6bb7e" stroke="#142940" stroke-width="9" transform="translate(0 5)"/>
      <image href="${pictureFor(id,i)}" width="480" height="640" clip-path="url(#${c})"/>
      <path d="${d}" fill="none" stroke="${cream}" stroke-width="${1.32/scale}"/>
      ${[1,2,8].includes(i)?`<path d="${d}" fill="none" stroke="${gold}" stroke-width="3" transform="translate(240 ${base}) scale(1.045) translate(-240 -${base})"/>`:''}
    </g>`;
    return `<svg viewBox="0 0 320 220" aria-hidden="true" class="isle">
      <g transform="translate(160 166)">
        ${rep(3,j=>`<path d="${shore}" stroke="#a0e2e9" stroke-width="${j==0?1.5:.8}" fill="none" opacity="${.44-j*.125}" transform="scale(${1.045+.057*j} ${1.24+.15*j})"/>`)}
        <path d="${shore}" fill="#0e2446" stroke="#142849" stroke-width="5" transform="translate(0 13)"/>
        ${rep(11,j=>`<path d="${shore}" fill="${j>4?'#995e2f':'#ecc47f'}" stroke="#573c2b" stroke-width=".6" transform="translate(0 ${11-j})"/>`)}
        <path d="${shore}" fill="url(#hatch)" stroke="#ffda95" stroke-width="1.4" transform="translate(0 5)"/>
        <path d="${shore}" fill="url(#earth)" stroke="url(#leaf)" stroke-width="4"/>
        <path d="${shore}" fill="none" stroke="#ffebc0" stroke-width="1" transform="scale(.94 .83)"/>
        ${rep(15,k=>{let x=round((r()-.5)*194),y=round((r()-.5)*32);return `<path d="M${x} ${y}h${round(1+r()*16)}" stroke="#ffeaaf" opacity=".57" stroke-width="1.2"/>`})}
        ${Rose.rim(i,shore)}
      </g>
      ${Rose.arch(i)}
      ${pic}
      ${[[-111,87,7],[109,112,6],[95,42,4]].map(([x,y,s])=>spark(x+160+Math.floor(20*r()-10),y+Math.floor(17*r()),s)).join('')}
    </svg>`;
  }
  return {icon,sky,isle,compass,ids:plates.map(p=>p[0])};
})();
