// node --test tools/test-exhibit-halls.cjs  (Playwright, Chromium, ffmpeg + libvpx)
// 로컬 코드만 실행하고 사진과 영상은 시험용 단색 자료로 대체한다.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const site = path.resolve(__dirname, '../site');
const origin = 'https://cardbook.test';
const order = 'siloam euraquilo scrolls olive kinnor caesarea wineskin millstone murex flatbread boat fleece shekel cistern papyrus silver incense'.split(' ');
const items = require('../site/data/exhibits.json').items.filter(i => i.hall === 'arch');
const byId = Object.fromEntries(items.map(i => [i.id, i]));
const manifest = require('../site/data/veo-clips.json');
const photos = items.filter(i => i.photoBy);
const current = '#xh-arch .xh-card.is-current';
const title = current + ' .xh-title a';
const stage = '[data-lb-stage]';
let browser;
const videos = {};
before(async () => {
  browser = await chromium.launch({executablePath: process.env.CHROMIUM_PATH || undefined});
  console.log('Chromium', browser.version());
  for (const size of ['160x90','90x160']) {
    videos[size] = execFileSync('ffmpeg', ['-loglevel','error','-f','lavfi','-i',
      'color=c=teal:s=' + size + ':r=10','-t','1','-c:v','libvpx','-an','-f','webm','-']);
  }
});
after(async () => { await browser?.close(); });

async function open(t, mode = 'ok', width = 390, file = 'index.html#hub') {
  const p = await browser.newPage({ viewport: {width, height: 844}, isMobile: width <= 760, hasTouch: width <= 760 });
  p.setDefaultTimeout(10000);
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  t.after(async () => { await p.close(); assert.deepEqual(errors, []); });
  await p.addInitScript(() => sessionStorage.setItem('cb-review-notice-seen-v1','1'));
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  const requests = [];
  await p.route('**/*', async route => {
    const u = new URL(route.request().url()), url = u.pathname;
    if (url.endsWith('/veo-clips.json')) {
      if (mode === 'slow') await gate;
      if (mode === '503') return route.fulfill({status:503});
      if (mode === 'invalid') return route.fulfill({body:'{bad'});
      const j = structuredClone(manifest);
      if (mode === 'partial') delete j.clips['veo-11'];
      if (mode === 'badEntry') {
        j.clips['veo-11'] = {};
        delete j.clips['object-cistern'].poster;
      }
      return route.fulfill({json:j});
    }
    if (url.endsWith('.mp4')) {
      requests.push(url);
      if (['404','noImage'].includes(mode) || (mode === 'hd404' && u.origin !== origin))
        return route.fulfill({status:404});
      return route.fulfill({contentType:'video/webm',body:videos[url.includes('object-')?'90x160':'160x90']});
    }
    if (/\.(webp|jpg|png|svg)$/.test(url)) {
      if (mode === 'noImage') return route.fulfill({status:404});
      const portrait = /m\/media\//.test(url);
      const size = portrait ? 'width="90" height="160"' : 'width="160" height="90"';
      return route.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" '+size+'><rect width="100%" height="100%" fill="teal"/></svg>'});
    }
    const f = path.resolve(site,'.'+url);
    if (u.origin === origin && f.startsWith(site+path.sep) && fs.statSync(f,{throwIfNoEntry:false})?.isFile())
      return route.fulfill({path:f});
    return route.fulfill({status:404});
  });
  const ready = mode !== 'slow' && p.waitForResponse(r => r.url().includes('/veo-clips.json'));
  await p.goto(origin+'/'+file,{waitUntil:'domcontentloaded'});
  if (ready) await ready;
  if (file.startsWith('index')) {
    await p.waitForSelector(mode === 'slow' ? '#xh-arch.xh-deck' : '.xh-lb',{state:'attached'});
    if (!['slow','503','invalid'].includes(mode)) await p.waitForSelector('#xh-arch video',{state:'attached'});
  } else await p.waitForSelector('#x-shekel');
  await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))));
  return {p,requests,release};
}

async function pick(p,i) {
  await p.locator('#xh-arch .xh-list-open').tap();
  await p.locator('[data-slide="'+i+'"]').tap();
  await p.waitForSelector('.xh-index',{state:'detached'});
}
async function state(p) {
  return p.evaluate(() => {
    const root = document.querySelector('#xh-arch');
    const ids = s => [...root.querySelectorAll(s)].map(el=>el.dataset.id);
    const deck = ids('.xh-grid > .xh-card'), gallery = ids('.xh-card.has-preview');
    root.querySelector('.xh-list-open').click();
    const dlg = root.querySelector('.xh-index');
    const rows = [...dlg.querySelectorAll('[data-slide]')].map(el=>Array.from(el.childNodes).filter(n=>n.nodeType===3).map(n=>n.textContent).join('').trim());
    const links = dlg.querySelectorAll('.xh-index-body a').length;
    dlg.close();
    return {deck,gallery,rows,links};
  });
}
function check(s) {
  console.log('deck, gallery, buttons, links',s.deck.length,s.gallery.length,s.rows.length,s.links,s.deck.join(','));
  assert.deepEqual(s.deck,order);
  assert.deepEqual(s.gallery,order);
  assert.deepEqual(s.rows,order.map(id=>byId[id].title));
  assert.equal(s.links,0);
}
test('전시 17개의 순서, 순환, 마지막 상세의 선택과 포커스',async t=>{
  const {p} = await open(t);
  check(await state(p));
  assert.equal(items.length,17);
  assert.equal(items.filter(i=>i.group==='labs').length,9);
  const seen = await p.evaluate(()=>{
    const root = document.querySelector('#xh-arch'), ids = [];
    for(let i=0;i<18;i++){
      ids.push([...root.querySelectorAll('.xh-card')].filter(c=>c.getClientRects().length).map(c=>c.dataset.id));
      root.querySelector('.xh-steps button:last-child').click();
    }
    return ids;
  });
  assert.deepEqual(seen,[...order,order[0]].map(id=>[id]));
  await p.locator('#xh-arch .xh-steps button:first-child').tap();
  await p.locator(title).tap();
  const all = await p.evaluate(()=>{
    const rows = [];
    for(let i=0;i<17;i++){
      rows.push(['t','k','n'].map(key=>document.querySelector('[data-lb-'+key+']').textContent));
      document.querySelector('[data-lb-next]').click();
    }
    return rows;
  });
  assert.deepEqual(all,order.map((id,i)=>[byId[id].title,'고고과학관 · '+(byId[id].group==='labs'?'손으로 움직여 보기':'장면과 그림'),(i+1)+' / 17']));
  await p.locator('[data-lb-prev]').tap();
  await p.locator('[data-lb-x]').tap();
  await p.waitForSelector(current+'[data-id="incense"]');
  assert.equal(await p.evaluate(()=>document.activeElement.closest('.xh-card')?.dataset.id),'incense');
  await p.locator('#xh-arch .xh-list-open').tap();
  assert.equal(await p.locator('.xh-index [aria-current]').getAttribute('data-slide'),'16');
});
for(const mode of ['503','invalid','partial','badEntry','slow']) test('영상 목록 '+mode,async t=>{
  const {p,release} = await open(t,mode);
  const s = await state(p);
  if(mode==='slow') {
    console.log('before response',s.deck.length,s.gallery.length);
    await pick(p,2);
    release();
    await p.waitForSelector('#xh-arch video',{state:'attached'});
    assert.equal(await p.locator(current).getAttribute('data-id'),'scrolls');
  }
  check(s);
  if(mode!=='slow') {
    await pick(p,6);
    await p.locator(title).tap();
    assert.equal(await p.locator(stage+' img').getAttribute('src').then(v=>v.split('/').pop()),'veo-11b.webp');
    assert.equal(await p.locator(stage+' .xh-ai').count(),1);
    assert.equal(await p.locator('[data-lb-n]').textContent(),'7 / 17');
  }
  if(mode==='badEntry') assert.equal(await p.locator('[data-id="cistern"] .xh-ai').count(),0);
});
test('고화질 404 후 기본판 재생',async t=>{
  const {p,requests}=await open(t,'hd404');
  await pick(p,6);
  await p.locator(title).tap();
  await p.waitForFunction(()=>document.querySelector('[data-lb-stage] video')?.currentTime>0);
  console.log(requests);
  assert.ok(requests.some(s=>/veo-11-\d+.mp4/.test(s)));
  assert.ok(requests.includes('/media/veo/veo-11b.mp4'));
});
for(const mode of ['404','noImage']) test('영상 최종 오류 '+mode,async t=>{
  const {p}=await open(t,mode);
  await pick(p,6);
  await p.evaluate(src=>{
    document.addEventListener('error',e=>{
      if(e.target.matches?.('[data-lb-stage] video') && e.target.getAttribute('src')===src)
        setTimeout(()=>{ window.baseVideoFailed=true; },0);
    },true);
  },manifest.clips['veo-11'].src);
  await p.locator(title).tap();
  await p.waitForFunction(()=>window.baseVideoFailed);
  if(mode==='noImage') await p.waitForFunction(()=>document.querySelector('[data-lb-stage] video')?.error || document.querySelector('[data-lb-stage] [role=status]'));
  const stats=await p.locator(stage).evaluate(s=>[s.querySelector('video')?.error?.code,s.querySelectorAll('button').length,s.querySelectorAll('img').length]);
  console.log('MediaError, controls, img',stats);
  if(mode==='404'){
    assert.equal(stats[2],1);
    await p.waitForSelector(stage+' img');
    assert.equal(await p.locator(stage+' .xh-ai').count(),1);
  } else assert.equal(await p.locator(stage+' [role=status]').count(),1);
  assert.equal(await p.locator(stage+' button').count(),0);
  await p.locator('[data-lb-next]').tap();
  assert.equal(await p.locator('[data-lb-t]').textContent(),byId.millstone.title);
});
for(const mode of ['ok','503']) test('사진 3건과 AI 표시, 출처 앵커 '+mode,async t=>{
  const {p}=await open(t,mode,360);
  assert.equal(photos.length,3);
  for(const it of photos){
    const clip=manifest.clips[it.hubClip];
    const ai=mode==='ok';
    // 장애 상태에서는 원본의 카드 번호가 바뀌므로 실물 사진은 ID로 찾는다.
    const at=await p.locator('#xh-arch .xh-card').evaluateAll((els,id)=>els.findIndex(el=>el.dataset.id===id),it.id);
    assert.ok(at>=0);
    await pick(p,at);
    const m=p.locator(current+' .xh-media');
    assert.equal(await m.locator('.xh-ai').isVisible(),ai);
    assert.equal(await m.locator('img').getAttribute('src'),ai?clip.poster:it.img);
    assert.equal(await m.locator('img').getAttribute('alt'),ai?clip.alt:it.alt);
    await m.tap();
    assert.equal(await p.locator(stage+' .xh-ai').isVisible(),ai);
    if(ai) {
      await p.waitForFunction(()=>document.querySelector('[data-lb-stage] video')?.currentTime>0);
      const box=await p.locator(stage).boundingBox();
      assert.ok(Math.abs(box.width/box.height-9/16)<0.01);
      assert.equal(await p.locator(stage+' video').getAttribute('src'),clip.src);
    } else {
      assert.equal(await p.locator(stage+' img').getAttribute('alt'),it.alt);
    }
    const credit=p.locator('[data-lb-extra] .xh-credit');
    assert.equal(await credit.isVisible(),true);
    assert.equal(await credit.getAttribute('href'),it.href+'#photos');
    assert.ok((await credit.textContent()).includes(it.photoBy));
    assert.equal(await p.locator('[data-lb-extra] a[href$="#film"]').count(),ai && it.films===1?0:1);
    await p.locator('[data-lb-x]').tap();
    const html=fs.readFileSync(path.join(site,it.href),'utf8');
    const evidence=await p.evaluate(({html,it,clip})=>{
      const doc=new DOMParser().parseFromString(html,'text/html');
      const img=doc.querySelector('#photos img[src="../'+it.img+'"]');
      const figure=img.closest('figure');
      return [img.alt,figure.querySelector('small').textContent.includes(it.photoBy),
        !!figure.querySelector('small a[href^="https://commons.wikimedia.org/"]'),
        doc.querySelectorAll('#film video').length,
        !!doc.querySelector('#film video[src="../'+clip.src+'"][poster="../'+clip.poster+'"][aria-label*="AI"]')];
    },{html,it,clip});
    assert.deepEqual(evidence,[it.alt,true,true,it.films,true]);
  }
});
for (const cleanPath of [false, true]) {
  for (const back of ['link','history','photo']) {
    test('개별 전시에서 복귀 '+back+(cleanPath?' · 운영 주소':' · .html'), async t=>{
      const {p}=await open(t);
      await pick(p,11);
      await p.locator(title).tap();
      await p.locator('[data-lb-next]').tap();
      await p.locator(back==='photo'?'[data-lb-extra] .xh-credit':'[data-lb-go]').tap();
      await p.waitForURL('**/shekel-scale.html*');
      if(back==='photo') assert.equal(await p.evaluate(()=>location.hash),'#photos');
      if (cleanPath) {
        // 운영 서버가 307로 .html을 제거한 뒤 돌아갈 때의 document.referrer를 재현한다.
        await p.evaluate(() => history.replaceState(history.state, '',
          location.pathname.replace(/\.html$/, '') + location.search + location.hash));
      }
      if(back==='history') await p.goBack();
      else await p.locator('a.back').tap();
      await p.waitForURL('**/index.html#hub');
      await p.waitForSelector('#xh-arch video',{state:'attached'});
      await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))));
      const pos=await p.locator(current).evaluate(c=>[c.dataset.id,scrollY,c.getBoundingClientRect().top]);
      console.log(back,pos);
      if (cleanPath && back !== 'history') {
        assert.equal(await p.evaluate(()=>document.referrer), origin+'/exhibit/shekel-scale');
      }
      assert.equal(pos[0],'shekel');
      assert.ok(pos[2]>=0 && pos[2]<844);
    });
  }
}
for(const mode of ['ok','503','404']) test('검색 페이지 '+mode,async t=>{
  const {p}=await open(t,mode,390,'exhibits.html#arch');
  assert.equal(await p.locator('article.h-arch').count(),17);
  for(const it of photos){
    const row=p.locator('#x-'+it.id);
    assert.equal(await row.locator('.thumb img').getAttribute('src'),it.img);
    assert.equal(await row.locator('.thumb .ai').count(),0);
    assert.ok((await row.locator('a[href="'+it.href+'#photos"]').textContent()).includes(it.photoBy));
  }
  const waiting=await p.locator('article.h-arch .wait').count();
  console.log('waiting',waiting);
  assert.equal(waiting,0);
  if(mode==='404'){
    // video.error는 이벤트 처리 전에 설정될 수 있어 기본판의 error 이벤트가 끝난 뒤 검사한다.
    await p.evaluate(src=>{
      document.addEventListener('error',e=>{
        if(e.target.matches?.('#x-wineskin video') && e.target.getAttribute('src')===src)
          setTimeout(()=>{ window.baseVideoFailed=true; },0);
      },true);
    },manifest.clips['veo-11'].src);
    await p.locator('[data-play="wineskin"]').tap();
    await p.waitForFunction(()=>window.baseVideoFailed);
    assert.equal(await p.locator('[data-play="wineskin"]').isEnabled(),true);
    assert.equal(await p.locator('#x-wineskin .thumb').getAttribute('href'),byId.wineskin.href);
  }
});
test('760px와 761px의 경계, PC 대표 12개',async t=>{
  const {p}=await open(t,'ok',1024);
  for(const width of [1024,761,760,390]){
    await p.setViewportSize({width,height:844});
    const ids=await p.locator('#xh-arch .xh-card:visible').evaluateAll(nodes=>nodes.map(n=>n.dataset.id));
    assert.deepEqual(ids,order.slice(0,width>760?12:1));
  }
});
test('터치로 12→13, 상세 13→14, 닫기와 역방향',async t=>{
  const {p}=await open(t);
  const input=await p.context().newCDPSession(p);
  async function swipe(selector,dir){
    const el=p.locator(selector);
    await el.evaluate(e=>e.scrollIntoView({block:'center',behavior:'instant'}));
    const b=await el.boundingBox();
    const y=b.y+b.height/2, x=b.x+b.width/2;
    for(const [type,dx] of [['touchStart',60],['touchMove',20],['touchMove',-60],['touchEnd',0]]){
      await input.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x:x+dx*dir,y}]});
    }
  }
  await pick(p,11);
  await swipe(current+' .xh-media',1);
  assert.equal(await p.locator(current).getAttribute('data-id'),'shekel');
  await p.locator(title).tap();
  await swipe(stage,1);
  assert.equal(await p.locator('[data-lb-n]').textContent(),'14 / 17');
  await p.locator('[data-lb-x]').tap();
  await p.waitForSelector(current+'[data-id="cistern"]');
  await swipe(current+' .xh-media',-1);
  assert.equal(await p.locator(current).getAttribute('data-id'),'shekel');
});
test('카드 영상이 실패하면 실험 화면에 AI 배지를 남기지 않음',async t=>{
  const {p}=await open(t,'404');
  const m=p.locator(current+' .xh-media');
  await m.locator('video').evaluate(v=>{ v.preload='auto'; v.load(); });
  await m.locator('video').waitFor({state:'detached'});
  assert.equal(await m.locator('img').getAttribute('src'),'img/halls/lab-01.webp');
  assert.equal(await m.locator('.xh-ai').count(),0);
});
