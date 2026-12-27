/* 한국어 기본 카드. 화면용 자료가 없는 경우에는 원래 카드로 연다. */
window.CardReader = (() => {
  'use strict';
  const paths = new Map([
    ['epi-dive', '/_read/c/data/reader/epi-dive-38bd8bbf6993.json'],
    ['epi-chalk', '/_read/c/data/reader/epi-chalk-c77cbf8e67ae.json'],
    ['epi-rosca', '/_read/c/data/reader/epi-rosca-4580f0c9f2e0.json'],
    ['ee-koleda', '/_read/c/data/reader/ee-koleda-ffb8d11064ca.json'],
    ['arch-oxyrhynchus', '/_read/c/data/reader/arch-oxyrhynchus-1c365413c18b.json'],
    ['epi-timkat', '/_read/c/data/reader/epi-timkat-86cb4decb617.json'],
    ['arch-madaba', '/_read/c/data/reader/arch-madaba-08eff138eb78.json'],
    ['bk2-cuthbert', '/_read/c/data/reader/bk2-cuthbert-c45b31f116d9.json'],
    ['art-babel', '/_read/c/data/reader/art-babel-eef99b68b967.json'],
    ['ath-meteora', '/_read/c/data/reader/ath-meteora-86b1de21da77.json'],
    ['lig-wreath', '/_read/c/data/reader/lig-wreath-ee8eaba90eec.json'],
    ['art-opsolder', '/_read/c/data/reader/art-opsolder-cc10c70ff76f.json'],
    ['art-beaune', '/_read/c/data/reader/art-beaune-3efcb4810294.json'],
    ['art-ravenna', '/_read/c/data/reader/art-ravenna-d63a854deeb5.json'],
    ['sci2-pascal', '/_read/c/data/reader/sci2-pascal-f13a6ecc8253.json'],
    ['sci-meridian', '/_read/c/data/reader/sci-meridian-47541d42168b.json'],
    ['art2-dellarobbia', '/_read/c/data/reader/art2-dellarobbia-34e2d89e18a3.json'],
    ['poly-gideon', '/_read/c/data/reader/poly-gideon-a38e15034867.json'],
    ['poly-plantin', '/_read/c/data/reader/poly-plantin-b459d08ded17.json'],
    ['sci-salisburyclock', '/_read/c/data/reader/sci-salisburyclock-f4119f02738a.json'],
    ['art4-vermeer', '/_read/c/data/reader/art4-vermeer-78905df486a4.json'],
    ['sci2-santospirito', '/_read/c/data/reader/sci2-santospirito-ee2bc00d9468.json'],
    ['ren-isenheim', '/_read/c/data/reader/ren-isenheim-28088ee66783.json']
  ]);
  // 2026-12-25 지훈 님 승인(08:35) · 화환의 초 개수를 바로잡음: 18~24는 평일의 작은 초만 센 수라, 일요일의 초 넷을 더하면 22~28개다.
  // 승인본의 글은 비공개 자료실(lig-wreath-ee8eaba90eec.json)에 있어 보여 줄 때 바꾼다. 자료실의 글을 고쳐 올리면 이 두 줄을 지운다.
  const corrections = {'lig-wreath': ['해마다 18~24개로', '해마다 22~28개로']};
  const corrected = (id, d) => { const c = corrections[id]; if (c && d.body) d.body = d.body.map(edition => edition.map(p => p.replace(c[0], c[1]))); return d; };
  const pending = new Map();
  let detach = null;
  function load(id) {
    if (!paths.has(id) || MY[id]) return null;
    if (!pending.has(id)) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 4500);
      const req = fetch(paths.get(id), {signal: controller.signal})
        .then(r => { if (!r.ok) throw Error('reader'); return r.json(); })
        .then(d => {
          if (d.id !== id || !d.scenes?.length || !d.body?.[0]?.length || !d.body?.[1]?.length ||
              !d.question?.[1] || !d.thought?.[1] || !d.sources?.length) throw Error('edition');
          return corrected(id, d);
        })
        .catch(() => { pending.delete(id); return null; })
        .finally(() => clearTimeout(timer));
      pending.set(id, req);
    }
    return pending.get(id);
  }
  function dispose() { if (detach) detach(); detach = null; }
  function sourceLink(url, text) {
    if (!/^https:\/\//.test(url)) return esc(text);
    return `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(text)}</a>`;
  }
  // 장식은 선과 도형만 허용한다. 원격 문자열을 HTML로 삽입하지 않는다.
  function divider(xml) {
    const svg = new DOMParser().parseFromString(xml, 'image/svg+xml').documentElement;
    const allowed = ['viewBox','d','cx','cy','r','rx','ry','width','height','x','y','transform','aria-hidden','fill'];
    function convert(el) {
      if (!['svg','g','path','circle','ellipse','rect'].includes(el.tagName)) return '';
      const node = document.createElementNS('http://www.w3.org/2000/svg', el.tagName);
      for (const {name, value} of el.attributes) {
        if (allowed.includes(name) && (name !== 'fill' || /^(none|currentColor)$/.test(value))) node.setAttribute(name,value);
      }
      for (const child of el.children) node.append(convert(child));
      return node;
    }
    return convert(svg);
  }
  function wingViewer(frame, hero, photos) {
    const plates=photos.map(p=>[p.src,p.width,p.height]);
    const rig=el(frame,'rc-wings'), motion=matchMedia('(prefers-reduced-motion: reduce)');
    rig.setAttribute('aria-hidden','true');
    const original=frame.querySelector('img');
    const credit=hero.querySelector('figcaption a');
    const info=credit.querySelector('span');
    let active=0, index=-1, prepared=false, disposed=false, ready=false;
    function label(n){
      const p=photos[n];
      credit.href=p.link;
      credit.replaceChildren(p.author+' · '+p.licence,info);
      credit.setAttribute('aria-label',p.label+' · '+p.author+' · '+p.licence+' 사진 정보');
      frame.setAttribute('aria-label',p.label+' 사진 확대');
    }
    function show(i){
      const changed=index!==i;
      index=i;
      if (i<0) {
        stopMotion();
        rig.hidden=true;
        active=0;
        label(0);
        original.style.visibility='';
        return;
      }
      if(!prepared){
        prepared=true;
        Promise.all(photos.map(p=>new Promise((ok,fail)=>{
          const im=new Image();
          im.onload=ok; im.onerror=fail; im.src=p.src;
        }))).then(()=>{
          if(disposed)return;
          ready=true;
          if(index>=0)show(index);
        }).catch(()=>{ if(!disposed)prepared=false; });
      }
      if(!ready)return;
      active=i<5?0:i===7?2:1;
      label(active);
      original.style.visibility='hidden';
      rig.hidden=false;
      choreograph(i,i===0||!changed);
    }
    function zoom(){
      if(ready&&index>=0)choreograph(index,true);
      const p=photos[active];
      openLightbox(p.src,p.alt,frame);
      const box=document.getElementById('lbx');
      const img=box.querySelector('img');
      img.onerror=()=>{img.onerror=null; img.src=original.src; img.alt=original.alt};
      const creditLine=document.createElement('span');
      creditLine.textContent=p.label+' · '+p.author+' · '+p.licence;
      creditLine.className='rc-wings-credit';box.append(creditLine);
      const view=document.createElement('div'),button=document.createElement('button');
      view.className='rc-wings-zoom';button.type='button';
      img.before(view);view.append(button);button.append(img);
      button.setAttribute('aria-label','사진 두 배로 확대');
      button.setAttribute('aria-pressed','false');
      button.onclick=e=>{
        const r=img.getBoundingClientRect();
        const x=e.detail?(e.clientX-r.left)/r.width:.5,y=e.detail?(e.clientY-r.top)/r.height:.5;
        const magnify=button.getAttribute('aria-pressed')!=='true';
        button.setAttribute('aria-pressed',String(magnify));
        button.setAttribute('aria-label',magnify?'전체 사진으로 돌아가기':'사진 두 배로 확대');
        button.style.width=magnify?r.width*2+'px':'';
        view.scrollLeft=button.offsetWidth*x-view.clientWidth/2;
        view.scrollTop=button.offsetHeight*y-view.clientHeight/2;
      };
      view.onclick=e=>{if(e.target===view)closeLightbox()};
    }
    function el(parent,cls,bounds){
    const s=document.createElement('span');s.className=cls;
    if(bounds)['left','top','width','height'].forEach((k,i)=>s.style[k]=bounds[i]+'px');
    parent.append(s);return s;
  }
  function paint(target,id,source,dest){
    const [file,w,h]=plates[id], [sx,sy,sw,sh]=source,[x,y,width,height]=dest;
    const a=width/sw,b=height/sh;
    target.style.backgroundImage='url("'+file+'")';
    target.style.backgroundSize=w*a+'px '+h*b+'px';
    target.style.backgroundPosition=(x-sx*a)+'px '+(y-sy*b)+'px';
  }
  function plate(parent,id,source,dest,edge,extra=''){
    const result=el(parent,'fixed '+extra,dest);
    paint(result,id,source,[0,0,dest[2],dest[3]]);
    if(edge)result.style.clipPath='polygon('+edge+')';
    return result;
  }
  const room=plate(rig,0,[0,0,1200,873],[0,0,1200,873]);
  const santos=el(rig,'layer');
  plate(santos,0,[53,127,215,518],[53,127,215,518],'1% 1.9%,90% 1.7%,90% 0,100% 0,100% 100%,0 99%');
  plate(santos,0,[932,127,216,518],[932,127,216,518],'0 0,12% 0,12% 1.7%,100% 1.7%,100% 99.4%,0 100%');
  const shrine=el(rig,'layer');
  plate(shrine,2,[340,55,594,498],[267,57,666,590],'0 13.2%,25.2% 13.2%,25.2% .3%,75.2% .3%,75.2% 13.3%,100% 13.3%,98% 16%,98% 99.8%,2.8% 99.8%,2.8% 16%');
  plate(shrine,2,[308,552,656,174],[234,647,732,194],'3% 0,97% 0,97% 4%,100% 10%,98% 15%,97% 26%,94% 30%,91% 37%,88% 47%,86% 60%,84% 76%,83.8% 99%,15.5% 99%,15% 75%,13% 60%,11% 48%,8% 38%,5% 31%,2.9% 26%,2.9% 17%,0 10%,3% 4%');
  const dimShrine=Array.from(shrine.children).map(board=>el(board,'stageShade'));
  const lower=el(rig,'layer flap');
  const base=plate(lower,0,[239,663,728,170],[239,663,728,170],'0 0,100% 0,100% 18%,96% 25%,92% 38%,89% 58%,87% 74%,86% 99%,14% 99%,13% 75%,11% 60%,8% 39%,5% 26%,0 18%','base');
  const baseShade=el(base,'fall');
  const parts=[
    // 바깥과 안쪽의 앞뒷면
    [[[267,57,333,589],[600,57,333,589]],[[57,80,276,525],[950,79,274,526]]],
    [[[353,75,288,530],[641,75,289,530]],[[99,95,234,444],[945,95,231,444]]]
  ];
  // 각 판의 앞뒷면은 같은 축을 쓴다. 90도를 지나면 뒤쪽의 그림이 정방향으로 보인다.
  function makePair(number){
    const layer=el(rig,'layer duo');
    const leaves=[0,1].map(right=>{
      const edge=el(layer,'foil');
      const faces=[0,1].map(reverse=>{
        const highAtLeft=Boolean(right)!==Boolean(reverse);
        const high=number===0&&!reverse?157:(reverse?139:147);
        const shoulder=number===0&&!reverse?72:78;
        const step=highAtLeft?high:333-high;
        const l=highAtLeft?0:shoulder,r=highAtLeft?shoulder:0;
        const outline='M0 '+l+' H'+step+' V'+r+' H333 V589 H0 Z';
        const pivot=right?933:267;
        const face=el(layer,'leaf '+(right?'right':'left'));
        face.style.left=(highAtLeft?pivot-333:pivot)+'px';
        face.style.transformOrigin=(highAtLeft?'100%':'0%')+' 50%';
        face.style.clipPath='path("'+outline+'")';
        const surface=el(face,'surface');
        const pic=number+reverse;
        paint(surface,pic,parts[number][reverse][right],pic?[11,11,311,567]:[0,0,333,589]);
        if(pic){
          // 나무 몰딩과 금박의 반사선은 원본 위에 화면 요소로만 얹는다.
          const ns='http://www.w3.org/2000/svg';
          const mould=document.createElementNS(ns,'svg');
          mould.setAttribute('class','mould');mould.setAttribute('viewBox','0 0 333 589');
          for(const [width,color] of [[31,'#26180e'],[28,'#96714b'],[25,'#432a1a'],[20,'#957447'],[17,'#533327'],[13,'#2c1c16'],[7,'#755339'],[4,'#2e211c']]){
            const path=document.createElementNS(ns,'path');
            path.setAttribute('d',outline);path.setAttribute('fill','none');path.setAttribute('stroke',color);
            path.setAttribute('stroke-width',width);path.setAttribute('stroke-linejoin','miter');mould.append(path);
          }
          face.append(mould);
        }
        const shadow=el(face,'fall'),shine=el(face,'light');
        return {face,shadow,shine};
      });
      return {faces,edge,right};
    });
    return {layer,leaves};
  }
  const innerPair=makePair(1),outerPair=makePair(0);
  function swing(pair,t,covered){
    const flipped=t>.5, rad=Math.PI*t, depth=Math.sin(rad);
    for(const {faces,edge,right} of pair.leaves){
      const angle=(right?1:-1)*(t-(flipped?1:0))*180;
      const {face,shadow,shine}=faces[Number(flipped)];
      faces[Number(!flipped)].face.style.visibility='hidden';
      face.style.visibility='visible';
      face.style.transform='rotateY('+angle+'deg)';
      shadow.style.opacity=Math.min(.94,depth*.51+covered*.64);
      shine.style.opacity=depth*.5;
      shine.style.backgroundPosition=(t*100)+'% 0';
      edge.style.visibility=depth>.01?'visible':'hidden';
      if(depth>.01){
        const x=(right?933:267)+(right?-1:1)*333*Math.cos(rad);
        edge.style.transform='translate3d('+(x-3.5)+'px,0,'+(333*depth-4)+'px)';
        edge.style.opacity=depth;
      }
    }
  }
  function displayWings(p){
    const first=clamp(p),second=clamp(p-1);
    shrine.style.visibility=p>1?'visible':'hidden';
    for(const part of dimShrine)part.style.opacity=Math.pow(1-second,1.45)*.78;
    shrine.style.opacity=smooth(clamp(second*4));
    if(second>0)dimShrine[1].parentElement.style.opacity=smooth(clamp((second-.36)*4));
    innerPair.layer.classList.toggle('still',second===0||second===1);
    outerPair.layer.classList.toggle('still',first===0||first===1);
    innerPair.layer.style.visibility=p>0?'visible':'hidden';
    innerPair.layer.style.zIndex=p>1?'3':'1';
    outerPair.layer.style.zIndex='2';
    outerPair.layer.style.display=p>=2?'none':'block';
    santos.style.visibility=p>=1?'hidden':'visible';
    swing(outerPair,first,second);
    swing(innerPair,second,1-first);
    innerPair.layer.style.display=p<=0?'none':'block';
    const down=smooth(clamp((second-.35)/.55));
    base.style.transform='rotateX('+(down*99)+'deg)';
    baseShade.style.opacity=down*.78;
    base.style.opacity=1-smooth(clamp((down-.73)/.27));
  }

  const clamp=x=>Math.max(0,Math.min(1,x)), smooth=x=>x*x*(3-2*x);
  // x축 중심, y축 중심, 배율, 바깥·안쪽 열림 정도, 전시장 배경의 밝기
  const stops=[[600,436.5,1,0,1],[425,409,2.72,0,1],[531,485,3.26,0,1],[788,357,2.89,0,1],[600,305,1.43,0,.19],[600,439,.862,1,0],[1089,252,4.55,1,0],[600,439,.862,2,0]];
  let pose=stops[0].slice(),raf=0,prevAngle=-1;
  function renderPose(next){
    pose=next;
    const [x,y,scale,angle,ambient]=pose,unit=frame.getBoundingClientRect().width/1200;
    rig.style.transform='translate('+((600-x*scale)*unit)+'px,'+((436.5-y*scale)*unit)+'px) scale('+(scale*unit)+')';
    room.style.opacity=ambient;
    const flat=angle===0&&ambient===1;
    for(const item of [outerPair.layer,lower,santos])item.classList.toggle('flat',flat);
    if(prevAngle!==angle){displayWings(angle);prevAngle=angle}
  }
  function stopMotion(){
    cancelAnimationFrame(raf);raf=0;
  }
  function choreograph(to,instant=false){
    stopMotion();
    const target=stops[to];
    if(instant||motion.matches){renderPose(target.slice());return}
    const path=[],wide=stops[5];
    let at=pose.slice();
    const segment=(ms,dest)=>{
      if(dest.every((x,k)=>Math.abs(at[k]-x)<.0001))return;
      path.push([ms,at,dest]);at=dest;
    };
    if(at[3]!==target[3]){
      const open=[600,439,.862,at[3],0];
      segment(at[2]>2?940:720,open);
      if((at[3]-1)*(target[3]-1)<0)segment(1200,wide);
      segment(1680,[600,439,.862,target[3],0]);
    }
    segment(to===6?1160:860,target);
    if(!path.length)return;
    let start=performance.now();
    const play=now=>{
      while(path.length>1 && now-start>=path[0][0]){start+=path.shift()[0]}
      const [ms,from,dest]=path[0];
      const progress=smooth(clamp((now-start)/ms));
      const next=from.map((v,i)=>v+(dest[i]-v)*progress);
      // 확대할 때 시선이 화면을 가로질러 곧장 이동하게 한다.
      for(const k of [0,1])next[k]=(from[k]*from[2]*(1-progress)+dest[k]*dest[2]*progress)/next[2];
      renderPose(progress===1?dest.slice():next);
      if(progress<1||path.length>1)raf=requestAnimationFrame(play);
      else raf=0;
    };
    raf=requestAnimationFrame(play);
  }

    rig.hidden=true;
    return {
      show, zoom, align(){if(!rig.hidden)renderPose(pose)},
      dispose(){disposed=true;stopMotion()}
    };
  }
// 2026-12-27 지훈 님 요청. 검토한 카드만 기존 안내와 분류를 본문 뒤에서 펼친다.
  function cardGuide(c, item, caret) {
    const tags = IX.cards[c.id]?.tags;
    if (!item || !tags?.length) return '';
    const fields = [['원래 이름',item.o],['갈래',item.g],['만든 사람',item.m],['때',item.y],['나라·도시',item.p]];
    const details = fields.filter(([,v])=>v).map(([k,v])=>`<dt>${k}</dt><dd>${esc(v)}</dd>`).join('');
    return `<details class="rc-guide">
      <summary>자세히 · 분류와 안내 ${caret}</summary>
      <p class="rc-topics">${tags.map(esc).join(' · ')}</p>
      <div class="rc-geo"></div>
      <h3>${esc(item.t)}</h3>
      <dl class="facts">${details}</dl>
      ${cautions([...(c.c || []), ...(item.c || [])])}
      ${item.ac ? `<details class="rc-access"><summary>만나는 법 · 기존 안내</summary>
        <small>기존 자료에 기록된 내용이에요. 일정과 방문·판매 조건은 달라질 수 있어요.</small>
        ${para(item.ac)}</details>` : ''}
      <small>카드 ID　${esc(c.id)}</small>
    </details>`;
  }
  function mount(c, chd, d) {
    const id = c.id, ch = chOf(IX.cards[id].ch), set = IX.sets[c.set];
    const deep = IX.deep[id], item = chd.items[c.item], scenes = d.scenes;
    const link = (u,label) => `<a href="${esc(u)}">${esc(label)}</a>`;
    const svg = path => `<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${path}"/></svg>`;
    const caret = svg('M5 9l7 7 7-7');
    const book = svg('M12 6.7C9.6 4.9 6.1 4.5 2 5.1v13c4.1-.6 7.6-.2 10 1.6 2.4-1.8 5.9-2.2 10-1.6v-13c-4.1-.6-7.6-.2-10 1.6Zm0 0v13M5 9c1.5-.1 2.7 0 4 .5M5 12.3c1.5-.1 2.7 0 4 .5m6-3.3c1.3-.5 2.5-.6 4-.5m-4 3.8c1.3-.5 2.5-.6 4-.5');
    const guide = cardGuide(c, item, caret);
    const title = d.title || c.t;
    const credit = d.author + ' · ' + d.licence;
    const links = d.sources.map(([label,note,url]) => `<li>${sourceLink(url,label)}${note ? ' · '+esc(note) : ''}</li>`).join('');
    let page = 0, opened = false, touch = null, observer;
    panel.classList.add('rc-panel');
    sheet.classList.add('rc-sheet');
    panel.innerHTML = `
      <div class="rc-toolbar">
        <button type="button" data-edition="0">일반판</button><i></i><button type="button" data-edition="1">아이판</button>
        <button type="button" class="rc-close" aria-label="카드 닫기" title="닫기">${svg('M5 5l14 14M5 19 19 5')}</button>
      </div>
      <div class="rc-scroll" tabindex="0" aria-label="카드 내용">
        <figure class="rc-hero" data-card="${id}">
          <div class="rc-picture">
            <button type="button" class="rc-frame" aria-label="${esc(title)} 사진 확대" aria-haspopup="dialog">
              <img src="${esc(img(id))}" alt="${esc(d.alt)}" id="shImg" draggable="false" width="1200" height="${d.height}">
            </button>
          </div>
          <figcaption>
            <a href="${esc(d.creditUrl)}" aria-label="${esc(credit)} 사진 정보" target="_blank" rel="noopener noreferrer">${esc(credit)}<span> · 사진 정보</span></a>
            <button type="button" id="stGo" aria-controls="story" aria-expanded="false">
              <svg aria-hidden="true" viewBox="0 0 24 24"><rect x="1.5" y="3" width="21" height="18" rx="3.5"/><path fill="currentColor" stroke="none" d="M9 7l8 5-8 5Z"/></svg>
              ${svg('M5 15l7-7 7 7')}<span></span>
            </button>
          </figcaption>
          <div id="story" hidden>
            <p id="stText" aria-live="polite" aria-atomic="true"></p>
            <nav aria-label="장면 이동"><button type="button" id="stPrev">이전</button><span class="st-dots" role="img"></span><button type="button" id="stNext">다음</button></nav>
          </div>
        </figure>
        <div class="sh-body rc-page">
          <p class="crumbs">${link('#ch-'+ch.id,ch.no+'장 '+ch.t)}${set.k && ch.t!==set.k ? ` <span aria-hidden="true">›</span> ${esc(set.k)}` : ''}</p>
          <h2 class="sh-t" id="shTitle">${esc(title)}</h2>
          <p class="sh-tag">${esc(d.tag)}</p><p class="sh-by">${esc(d.by)}</p>
          <h3 class="rc-question"></h3>
          <section class="rc-prose" aria-label="본문"></section>
          <aside class="rc-thought"><h3>생각해 보기</h3><p></p></aside>
          <div class="rc-mark" aria-hidden="true"></div>
          <div id="edSlot"></div><div id="gvSlot"></div>
          ${guide}
          <details class="rc-foot">
            <summary>사진과 출처 ${caret}</summary>
            <p>${sourceLink(d.creditUrl,c.cr)} · ${sourceLink(d.licUrl,d.licence)}<br>장면에 따라 같은 이미지의 일부를 확대해 보여 줍니다.</p>
            <ul>${links}</ul>
            ${guide ? '' : '<div class="rc-geo"></div>'}
            ${item ? link('#i-'+c.item,'기존 안내와 자료 보기 →') : ''}
            <div class="sh-body rc-quote"><p class="line">“${esc(c.line)}”</p></div>
          </details>
          <section class="go-net-box rc-net" aria-label="이어 읽기" ${deep?'':'hidden'}>
            ${deep?`<a class="rc-deep" href="${esc(deep)}" target="_blank" rel="noopener" title="새 탭에서 깊이 있게 읽기">
              ${book}<span><strong>${esc(title)}</strong> <span>깊이 있게 읽기</span></span>${svg('M4 12h15m-6-6 6 6-6 6')}
            </a>`:''}
            <div class="rc-related"></div>
          </section>
          <p id="gotNote" class="got-note" hidden></p>
          <div id="rvSlot"></div>
        </div>
      </div>`;
    const find = s => panel.querySelector(s);
    const scroll = find('.rc-scroll'), hero = find('.rc-hero'), picture = find('.rc-frame');
    const toggle = find('#stGo'), next = find('#stNext'), prev = find('#stPrev');
    const note = find('#gotNote'), box = find('#story'), image = find('#shImg'), dots = find('.st-dots');
    const ratio = 1200/d.height;
    const wings = id==='ren-isenheim' && d.wings?.length===3 &&
      d.wings.every(p=>/^\/img\/reader\/ren-isenheim\/[\w-]+\.jpg$/.test(p.src)&&p.link.startsWith('https://commons.wikimedia.org/wiki/'))
      ? wingViewer(picture,hero,d.wings) : null;
    if(wings){
      find('.rc-foot p').innerHTML=d.wings.map(p=>esc(p.label)+' · '+sourceLink(p.link,p.author+' · 위키미디어 공용')+' · '+sourceLink(p.licUrl,p.licence)).join('<br>')+'<br>'+esc(d.wingNote);
    }
    hero.style.setProperty('--ratio', ratio);
    find('.rc-related').dataset.order = d.related.join(' ');
    find('.rc-mark').append(divider(d.mark));
    find('.rc-close').onclick = leaveSheet;
    if (window.cardReview) window.cardReview(id, find('#rvSlot'));
    if (window.goVisit) window.goVisit(id, find('#gvSlot'));
    function align() {
      if (!opened || !hero.isConnected) return;
      const [x,y,z] = scenes[page];
      const side = matchMedia('(max-height:525px) and (orientation:landscape) and (min-width:580px)').matches;
      const aspect = ratio>2 && !side && z>1 ? Math.min(ratio,Math.max(1.36,hero.clientWidth/340)) : ratio;
      const room = scroll.clientHeight-box.offsetHeight-find('figcaption').offsetHeight-3;
      picture.style.setProperty('--aspect',aspect);
      picture.style.setProperty('--fit',Math.max(120,Math.floor(room*aspect))+'px');
      if (wings) { wings.align(); return; }
      const offset = (pct,scale) => Math.max(100*(scale-z), Math.min(0,50*scale-pct*z));
      image.style.transform = `translate(${offset(x,1)}%,${offset(y,ratio/aspect)}%) scale(${z})`;
    }
    function refresh() {
      const got = !!stageOf(id);
      note.hidden = !got;
      if (got) note.innerHTML = gotLine(id);
      toggle.setAttribute('aria-expanded',String(opened));
      find('#stGo span').textContent = opened ? '이야기 접기' : got ? '이야기 다시 보기' : '이야기 펼치기';
    }
    function showScene(index) {
      page = index;
      find('#stText').textContent = scenes[page][P.kid?4:3];
      dots.innerHTML = scenes.map((_,i)=>i===page?'<i class="on"></i>':'<i></i>').join('');
      dots.setAttribute('aria-label',`${scenes.length}장면 중 ${page+1}번째`);
      prev.disabled = page===0;
      const wn = page===scenes.length-1 && stageOf(id) && window.CuratedPassport?.walkNext?.(); // 2026-12-25 지훈 님 요청(08:46) · 승인(08:57) · 산책 중에 다 읽은 카드면 다음 이야기로
      next.textContent = page<scenes.length-1 ? '다음' : wn ? wn.label+' →' : stageOf(id) ? '처음으로' : '카드 책에 꽂기';
      next.classList.toggle('walk',!!wn);
      align();
      wings?.show(page);
      scroll.scrollTop = 0;
    }
    function unfold(value) {
      opened = value;
      box.hidden = !opened;
      hero.classList.toggle('rc-open',opened);
      refresh();
      if (opened) { showScene(0); next.focus({preventScroll:true}); }
      else {
        wings?.show(-1);
        image.style.transform = 'none';
        picture.style.removeProperty('--aspect');
        toggle.focus({preventScroll:true});
      }
    }
    function edition(kid) {
      for (const b of panel.querySelectorAll('[data-edition]')) b.setAttribute('aria-pressed', String(+b.dataset.edition===+kid));
      find('.rc-question').textContent = d.question[+kid];
      find('.rc-prose').innerHTML = para(d.body[+kid]);
      find('.rc-thought p').textContent = d.thought[+kid];
      if (window.editorNote) {
        find('#edSlot').replaceChildren();
        window.editorNote(id,find('#edSlot'),{kid});
      }
      if (opened) showScene(page);
    }
    for (const b of panel.querySelectorAll('[data-edition]')) b.onclick = () => {
      const kid = b.dataset.edition === '1';
      if (kid === !!P.kid) return;
      P.kid = kid;
      save();
      $('#kid').setAttribute('aria-pressed',String(kid));
      edition(kid);
      const keep = cur;
      cur = {v:null,a:null};
      show(keep.v || 'home',keep.a);
    };
    toggle.onclick = () => unfold(!opened);
    prev.onclick = () => { if (page>0) showScene(page-1); };
    next.onclick = () => {
      if (page < scenes.length-1) return showScene(page+1);
      const wn = stageOf(id) && window.CuratedPassport?.walkNext?.();
      if (wn) return wn.go();
      if (stageOf(id)) return showScene(0);
      unfold(false);
      scroll.scrollTop = Math.max(0,hero.offsetHeight-scroll.clientHeight*.22);
      collect(id);
      refresh();
    };
    picture.onclick = () => wings ? wings.zoom() : openLightbox(image.currentSrc||image.src,d.alt,picture);
    hero.addEventListener('touchstart', e => { touch = opened && e.touches.length===1 ? e.touches[0] : null; }, {passive:true});
    hero.addEventListener('touchend', e => {
      if (!touch || !opened || !e.changedTouches.length) return;
      const dx = e.changedTouches[0].clientX-touch.clientX, dy = e.changedTouches[0].clientY-touch.clientY;
      touch = null;
      if (Math.abs(dx)<45 || Math.abs(dx)<Math.abs(dy)*1.4) return;
      const n = page + (dx<0?1:-1);
      if (n>=0 && n<scenes.length) showScene(n);
    }, {passive:true});
    function keys(e) {
      if (!opened || e.altKey || e.metaKey || e.ctrlKey || $('#lbx') || !$('#gfx').hidden || !hero.contains(e.target)) return;
      if (e.key==='ArrowLeft' && page>0) { e.preventDefault(); showScene(page-1); }
      if (e.key==='ArrowRight' && page<scenes.length-1) { e.preventDefault(); showScene(page+1); }
    }
    panel.addEventListener('keydown',keys);
    if ('ResizeObserver' in window) {
      observer = new ResizeObserver(align);
      [scroll,box,find('figcaption'),...(wings?[picture]:[])].forEach(el=>observer.observe(el));
    } else window.addEventListener('resize',align);
    detach = () => {
      wings?.dispose();
      observer?.disconnect();
      window.removeEventListener('resize',align);
      panel.removeEventListener('keydown',keys);
      panel.classList.remove('rc-panel');
      sheet.classList.remove('rc-sheet');
    };
    edition(!!P.kid);
    refresh();
    if (autoStory === id) { autoStory = null; if (!stageOf(id)) unfold(true); }
  }
  return {load,mount,dispose};
})();
