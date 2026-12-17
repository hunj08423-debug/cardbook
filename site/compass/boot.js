'use strict';
(async function boot(){
  const offline=location.protocol==='file:';
  const load=src=>new Promise((resolve,reject)=>{
    const script=document.createElement('script');
    script.src=src;
    script.async=false;
    script.onload=resolve;
    script.onerror=()=>reject(new Error(src));
    document.head.append(script);
  });
  const json=async src=>{
    const result=await fetch(src,{cache:'no-cache'});
    if (!result.ok) throw Error(src+' '+result.status);
    return result.json();
  };
  const panel=document.querySelector('#loading');
  try {
    if (offline) {
      await load('자료.js');
    } else {
      let catalog;
      try {
        catalog=await json('live/catalog.json');
        if (catalog.version!==1 || !catalog.카드?.length) throw Error('catalog');
      } catch {
        const {readSite}=await import('./catalog.mjs');
        catalog=await readSite();
      }
      if (catalog.english) {
        const english=await json('live/en.json').catch(()=>null);
        const preferEnglish=new URLSearchParams(location.search).get('lang')==='en';
        for (const c of catalog.카드) {
          const match=english?.[c.아이디];
          if (!match) continue;
          c.영문제목=match.제목;
          c.영문주소=match['본문 주소'];
          if (preferEnglish) {
            c.한글제목=c.제목;
            c.한국어주소=c['본문 주소'];
            Object.assign(c,match);
          }
        }
      }
      window.SOURCE=catalog;
      // 같은 공개 표시 코드를 두 화면에서 사용한다. 초대·관리 API는 호출하지 않는다.
      await Promise.all(['../review/card.js?v=2','../editor-notes.js?v=3'].map(file=>load(file).catch(console.warn)));
    }
    await Promise.all(['journey.js','spread.js','portable.js','compass.js','atlas.js'].map(f=>load(f+'?v=sync1')));
    if (!document.querySelector('main > section')) throw Error('첫 화면');
    panel.remove();
    document.body.classList.remove('loading');
    if (offline) document.querySelector('#offlineHint').hidden=false;
  } catch (e) {
    console.error(e);
    panel.innerHTML='<p>카드 목록을 불러오지 못했어요.</p><button type="button">다시 시도</button><a href="../">홈페이지로</a>';
    panel.querySelector('button').onclick=()=>location.reload();
  }
})();
