'use strict';
let lessonTitle='',pendingPlan=null;
function lessonPlan(){
  const title=lessonTitle||'';
  const rows=walked.map(({id,via},i)=>{
    const c=byId.get(id);
    return `<li>
      <button data-open="${esc(id)}" class="walkCard"><span class="number">${i+1}</span>${photo(c,true)}<span>
        <small>${esc(groups[c.갈래-1].이름)}</small><b>${esc(c.제목)}</b>${via?.text?'<span>'+esc(via.text)+'</span>':''}
      </span></button>
      <div class="order">${[['upPath','앞으로','↑'],['downPath','뒤로','↓'],['omitPath','빼기','×']].map(([op,word,mark],j)=>
        `<button data-do="${op}:${i}" aria-label="${i+1}번째 카드 ${word}" title="${word}" ${j===0&&!i||j===1&&i===walked.length-1?'disabled':''}>${mark}</button>`).join('')}</div></li>`;
  }).join('');
  return `<section class="inside journal">${bar('<h1>지나온 길</h1>')}
    <div class="pageScroll"><div class="walks">
      <div class="desk">
        <label>수업 이름<input type="text" id="lessonTitle" placeholder="나의 수업" value="${esc(title)}" maxlength="60"></label>
        <div class="files">${btn('readPath','수업 불러오기','importFile')}<button class="saveFile" data-do="savePath" ${rows?'':'disabled'}>${icon('exportFile')}수업 저장</button></div>
      </div>
      <p class="fileNote" role="status">수업 파일 하나에 사진과 질문이 담겨요. 다른 컴퓨터에서 바로 열 수 있어요.</p>
      <div class="confirmPlan" hidden></div>
      ${rows?`<div class="walkhead"><span>${walked.length}장</span>${btn('class','이 순서로 함께 보기','present','startSet')}</div>
        <ol>${rows}</ol><div class="walkfoot">${btn('undoPath','변경 취소','back','undo') }${btn('clearWalk','기록 비우기','','eraseWalk')}</div>`:
        `<div class="noSteps">${icon('route')}<p>사진을 열면 그 순서대로 여기에 모여요.</p>${btn('north','그림 나침반','map','startSet')}${undoState?btn('undoPath','변경 취소','back'):''}</div>`}
    </div></div></section>`;
}
let undoState=null;
function fileNote(msg){
  const p=el('main .fileNote');if(p)p.textContent=msg;
}
function applyPlan(ids,name,keepUndo=true,scroll=0){
  if(keepUndo)undoState={ids:walked.map(v=>v.id),name:lessonTitle};
  lessonTitle=name;walked.length=0;trail=[];pendingPlan=null;
  ids.forEach((id,i)=>{walked.push({id,via:i?connection(ids[i-1],id):null});record(byId.get(id).갈래)});
  view.scroll=scroll;
  render();
}
function lessonAct(op,arg,source){
  if(view.page!=='journal')return false;
  const ids=walked.map(v=>v.id),scroll=el('main .pageScroll')?.scrollTop||0;
  const i=+arg;
  if(op==='titlePath'){
    lessonTitle=arg;
    const field=el('#lessonTitle');if(field&&field.value!==arg)field.value=arg;
  }else if(op==='clearWalk')applyPlan([], '');
  else if(op==='undoPath'&&undoState){
    const old=undoState;undoState=null;applyPlan(old.ids,old.name,false,scroll);
  }else if(op==='omitPath'&&ids[i]){
    ids.splice(i,1);applyPlan(ids,lessonTitle,true,scroll);
  }else if(op==='upPath'||op==='downPath'){
    const j=op==='upPath'?i-1:i+1;
    if(!ids[j]||!ids[i])return true;
    [ids[i],ids[j]]=[ids[j],ids[i]];
    applyPlan(ids,lessonTitle,true,scroll);
    const row=els('main .walks li')[j];row?.scrollIntoView({block:'nearest'});
    if(!syncing)el('.walkCard',row)?.focus({preventScroll:true});
  }else if(op==='savePath')saveFile();
  else if(op==='readPath'){
    const input=el('#readPath');input.value='';input.click();
  }else if(op==='acceptPlan'&&pendingPlan){
    const items=arg==='add'?[...ids,...pendingPlan.ids]:pendingPlan.ids;
    const title=arg==='add'&&lessonTitle?lessonTitle:pendingPlan.name;
    const plan={ids:items,name:title};
    send('newPath:'+JSON.stringify(plan));applyPlan(items,title);fileNote('수업을 불러왔습니다.');
  }else if(op==='cancelPlan'){
    pendingPlan=null;el('.confirmPlan').hidden=true;fileNote('기존 수업을 유지했습니다.');
  }else return false;
  return true;
}
document.addEventListener('input',e=>{
  if(e.target.id==='lessonTitle'){
    lessonTitle=e.target.value;send('titlePath:'+lessonTitle);
  }
});
function validPlan(p){
  return p&&typeof p.name==='string'&&p.name.length<=60&&Array.isArray(p.ids)&&p.ids.length&&p.ids.every(id=>byId.has(id));
}
function restorePlan(content){
  try{
    const plan=JSON.parse(content);if(validPlan(plan))applyPlan(plan.ids,plan.name);
  }catch{fileNote('수업을 불러오지 못했습니다.')}
}
// 파일의 실행 코드나 주소를 사용하지 않고 차례와 수업 이름만 읽는다.
document.querySelector('#readPath').addEventListener('change',async e=>{
  const file=e.target.files[0];e.target.value='';if(!file)return;
  const origin=view;
  pendingPlan=null;el('.confirmPlan').hidden=true;
  try{
    const text=await file.text();
    if(view!==origin)return;
    const start='<script id="walk-order" type="application/json">',a=text.indexOf(start),b=text.indexOf('</script>',a);
    if(a===-1||b<0)throw Error();
    const p=JSON.parse(text.slice(a+start.length,b));
    if(p.version!==1||!Array.isArray(p.ids)||!p.ids.every(id=>typeof id==='string'))throw Error();
    const ids=p.ids.filter(id=>byId.has(id)),skipped=p.ids.length-ids.length;
    if(skipped&&!ids.length){fileNote('현재 공개된 카드가 없습니다. 원래 수업 파일을 직접 열면 저장 당시의 내용을 볼 수 있어요.');return}
    if(!validPlan({...p,ids}))throw Error();
    pendingPlan={...p,ids};
    if(!walked.length && !skipped){lessonAct('acceptPlan','replace');return}
    const options=el('.confirmPlan');
    options.innerHTML=`<p>${esc(p.name)} · ${ids.length}장${skipped?' · 현재 공개되지 않은 '+skipped+'장은 제외됩니다.':''}</p>${walked.length?btn('acceptPlan:add','뒤에 추가'):''}${btn('acceptPlan:replace',walked.length?'이 수업으로 교체':'남은 카드 불러오기')}${btn('cancelPlan','취소')}`;
    options.hidden=false;el('button',options).focus();
    fileNote(skipped?'원래 파일은 그대로 유지됩니다.':'현재 수업에 이어서 추가하거나 교체할 수 있어요.');
  }catch{
    fileNote('이 지도에서 저장한 수업 파일인지, 같은 카드 자료가 있는지 확인해 주세요. 지금 차례는 유지됩니다.');
  }
});
function assetScript(src){
  return new Promise((resolve,reject)=>{
    const script=document.createElement('script');
    script.src=src;script.onload=resolve;script.onerror=reject;document.head.append(script);
  });
}
let packReady;
const jsonInScript=o=>JSON.stringify(o).replaceAll('<','\\u003c').replaceAll('>','\\u003e');
// 저장할 카드의 현재 공개 사진만 읽는다. 사진 없는 카드는 빈칸으로 남긴다.
async function lessonPictures(ids){
  const images=new Map();
  if(location.protocol==='file:'){
    for(const id of ids)if(byId.get(id).사진)images.set(id,'data:image/webp;base64,'+window.SAVED_PHOTOS[id]);
    return images;
  }
  const queue=ids.filter(id=>byId.get(id).사진);
  async function collect(){
    while(queue.length){
      const id=queue.shift(),c=byId.get(id);
      const url=new URL(c.사진,location.href);
      if(url.origin!==location.origin)throw Error('사진 경로');
      const response=await fetch(url);
      if(!response.ok)throw Error('사진 없음');
      const blob=await response.blob();
      if(!/^image\/(webp|png|jpeg|gif)$/i.test(blob.type))throw Error('사진 형식');
      const src=await new Promise((resolve,reject)=>{
        const reader=new FileReader();
        reader.onload=()=>resolve(reader.result);
        reader.onerror=reject;
        reader.readAsDataURL(blob);
      });
      images.set(id,src);
    }
  }
  await Promise.all(Array.from({length:Math.min(4,queue.length)},collect));
  return images;
}
async function saveFile(){
  const ids=walked.map(v=>v.id);if(!ids.length)return;
  const name=lessonTitle.trim()||'나의 수업';
  const node=el('main .saveFile');
  if(node)node.disabled=true;
  fileNote('수업에 쓸 사진을 모으고 있습니다.');
  try{
    if(!packReady)packReady=Promise.all([assetScript('교실틀.js'),location.protocol==='file:'?assetScript('사진꾸러미.js'):null]);
    await packReady;
    const plan={version:1,name,ids};
    const unique=[...new Set(ids)];
    const images=await lessonPictures(unique);
    const cards=unique.map(id=>{
      const c=byId.get(id);
      const image=images.get(id);
      if(c.사진&&!image)throw Error('사진');
      return {...c,작은사진:undefined,사진:image||'',
        '이어진 카드':c['이어진 카드'].filter(l=>unique.includes(l.아이디))};
    });
    const template=window.SAVED_SHELL;
    const html=template.replace('[[CLASS_NAME]]',()=>esc(name)).replace('[[CLASS_ORDER]]',()=>jsonInScript(plan)).replace('[[CLASS_CARDS]]',()=>jsonInScript(cards));
    const blob=new Blob([html],{type:'text/html;charset=utf-8'});
    const a=document.createElement('a');
    a.href=URL.createObjectURL(blob);
    a.download='수업 - '+name.replace(/[\\/:*?"<>|]/g,'_')+'.html';
    document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),120000);
    fileNote('다운로드에서 ‘'+a.download+'’ 파일을 확인하세요. 이 파일 하나를 교회 컴퓨터로 옮기면 됩니다.');
  }catch(e){
    packReady=null;
    fileNote('수업에 필요한 자료를 불러오지 못했어요. 인터넷 연결을 확인하고 다시 저장해 주세요. 지금 순서는 그대로 남아 있어요.');
  }finally{if(node)node.disabled=false}
}
