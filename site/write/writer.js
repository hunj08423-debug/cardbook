'use strict';
const $=id=>document.getElementById(id);
const cards=[],byId=new Map(),chapters=new Map();
async function getData(file){
  const response=await fetch('data/'+file+'.json');
  if(!response.ok)throw new Error('card data unavailable');
  return response.json();
}
async function init(){
  try{
    const {chapters:groups,cards:all}=await getData('index');
    for(const g of groups){
      for(const [id,c] of Object.entries(all)){
        if(c.ch!==g.id)continue;
        const item={id,t:c.t,loc:c.by||'',ch:c.ch,group:g.t};
        cards.push(item);byId.set(id,item);
      }
    }
    if(!cards.length)throw new Error('no cards');
    $('filter').placeholder='제목이나 장소로 찾기 · '+cards.length+'장';
    $('fields').disabled=false;$('load').disabled=false;
    fill('kc-myeongdong');
  }catch{
    $('status').textContent='카드 목록을 읽지 못했습니다. 연결 상태를 확인하고 새로 고침해 주세요.';
  }
}
let lastCard;
async function showPhoto(card){
  if(lastCard===card)return;
  lastCard=card;
  $('thumb').style.backgroundImage='none';
  $('thumb').setAttribute('aria-label','사진 없음');$('credit').textContent='';
  if(!card||card.id==='kch-underwood')return;
  try{
    if(!chapters.has(card.ch))chapters.set(card.ch,getData('ch-'+card.ch));
    const info=(await chapters.get(card.ch)).cards[card.id];
    if(lastCard!==card||!info)return;
    $('thumb').style.backgroundImage='url("img/c/'+encodeURIComponent(card.id)+'.webp")';
    $('thumb').setAttribute('aria-label',info.alt||card.t);
    $('credit').textContent=info.cr||'';
  }catch{
    chapters.delete(card.ch);
    if(lastCard===card)$('credit').textContent='사진 자료를 불러오지 못했어요.';
  }
}
let dirty=false;
function fill(id){
 const q=$('filter').value.replace(/\s/g,'').toLowerCase();
 const all=cards.filter(c=>(c.t+c.loc+c.group).replace(/\s/g,'').toLowerCase().includes(q));
 $('card').replaceChildren(...all.map(c=>new Option(c.t+'  ·  '+c.group,c.id)));
 if(!all.length)$('card').add(new Option('다른 검색어를 입력하세요',''));
 else if(all.some(c=>c.id===id))$('card').value=id;
 preview();
}
function preview(){
 const c=byId.get($('card').value);
 $('title').textContent=c?.t||'카드를 골라 주세요';
 $('category').textContent=c?.group||'';
 showPhoto(c);
 const text=($('child').checked&&$('kid').value.trim())||$('story').value.trim();
 $('text').classList.toggle('empty',!text);
 $('text').textContent=text||'글을 적으면 여기에 미리 보입니다.';
 const date=$('day').value;
 $('meta').textContent=(date?date.replace(/(\d+)-0?(\d+)-0?(\d+)/,'$1년 $2월 $3일')+' · ':'')+$('how').value;
}
$('form').oninput=ev=>{
 if(ev.target.id==='filter'){fill($('card').value);return}
 $('status').textContent='';dirty=true;preview()
};
$('child').onchange=preview;
$('form').onsubmit=ev=>{
 ev.preventDefault();const c=byId.get($('card').value);
 if(!c||!$('story').value.trim()){$('status').textContent='카드를 고르고 글을 적어 주세요.';return}
 const note=readDraft();
 const obj={notes:{[c.id]:[note]}};
 const link=document.createElement('a');link.href=URL.createObjectURL(new Blob([JSON.stringify(obj,null,2)],{type:'application/json'}));
 link.download='한마디_'+c.t.replace(/[\\/:*?"<>|]/g,'_')+(note.date?'_'+note.date:'')+'.json';
 document.body.append(link); link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(link.href),30000);
 $('status').textContent='내려받기 목록에서 ‘'+link.download+'’을 확인하세요. 원래 홈페이지의 자료 파일은 그대로 두세요.';dirty=false;
};
$('load').onclick=()=>{if(!dirty||confirm('아직 저장하지 않은 글이 있어요. 다른 한마디를 열까요?'))$('file').click()};
$('file').onchange=async()=>{
 const file=$('file').files[0];$('file').value='';if(!file)return;
 try{
  if(file.size>1024*1024)throw Error();
  const data=JSON.parse((await file.text()).replace(/^\uFEFF/,'')),ids=Object.keys(data.notes),id=ids[0];
  if(ids.length!==1||!byId.has(id)||!Array.isArray(data.notes[id])||data.notes[id].length!==1)throw Error();
  const n=data.notes[id][0];
  if(typeof n.text!=='string'||Object.keys(n).some(k=>!['text','how','date','kid'].includes(k)||typeof n[k]!=='string'))throw Error();
  if(n.how&&![...$('how').options].some(o=>o.value===n.how))throw Error();
  $('filter').value='';$('day').value=n.date||'';$('how').value=n.how||'직접 다녀와서';$('story').value=n.text;
  $('kid').value=n.kid||'';$('extra').open=!!n.kid;$('child').checked=false;fill(id);
  dirty=false;$('status').textContent='저장한 글을 열었습니다.';
 }catch{$('status').textContent='이 화면에서 저장한 한마디 한 편을 골라 주세요.'}
};
$('licenses').onclick=()=>{$('notice').hidden=!$('notice').hidden;if(!$('notice').hidden)$('notice').scrollIntoView()};
addEventListener('beforeunload',ev=>{if(dirty){ev.preventDefault();ev.returnValue=''}});

function readDraft(){
  return {date:$('day').value,how:$('how').value,text:$('story').value.trim(),kid:$('kid').value.trim()};
}
// The card iframe reads its draft only while this dialog is open. No text in URLs or storage.
window.cardbookDraft=id=>{
  if(!$('showCard').open||id!==$('card').value)return null;
  return readDraft();
};
$('try').onclick=()=>{
  if(!$('form').reportValidity())return;
  if(!$('story').value.trim()){$('story').focus();return}
  const card=byId.get($('card').value);
  if(!card)return;
  $('showCard').showModal();
  $('frame').src='./?note-preview=1#c-'+encodeURIComponent(card.id);
};
$('done').onclick=()=>$('showCard').close();
$('showCard').onclose=()=>{$('frame').src='about:blank';};
init();
