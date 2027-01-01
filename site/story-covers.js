// Covers belong to the long story, independently of its linked collectible card.
// Store only the public source URL and attribution here, never the photo itself.
(()=>{
 'use strict';
 const covers=new Map([
  ['marianne-cope',{
   src:'https://upload.wikimedia.org/wikipedia/commons/c/c5/Mother_Marianne_Cope_sitting.jpg',
   alt:'수도복을 입고 무릎에 책을 올려놓은 마리안 코프 수녀의 흑백 초상',
   cr:'마리안 코프 수녀 · 촬영자와 촬영 연도 미상 · 미국 퍼블릭 도메인 · 위키미디어 공용',
   cru:'https://commons.wikimedia.org/wiki/File:Mother_Marianne_Cope_sitting.jpg',
   position:'50% 11%', focus:[50,9,1.42]
  }]
 ]);
 window.storyCover=id=>covers.get(id);
 window.storyCoverImage=(cover,mode)=>{
  const template=document.createElement('template');
  template.innerHTML='<img>';
  const image=template.content.firstElementChild;
  image.dataset.storyCover=mode;
  image.setAttribute('referrerpolicy','no-referrer');
  image.alt=mode==='full'?cover.alt:'';
  if(mode==='tile')image.setAttribute('loading','lazy');
  image.setAttribute('decoding','async');
  image.style.objectPosition=cover.position;
  image.setAttribute('src',cover.src);
  return image.outerHTML
 };
 // If the archive is unavailable, keep the source link and the story intact.
 document.addEventListener('error',e=>{
  const photo=e.target;
  if(!photo.matches?.('img[data-story-cover]'))return;
  const frame=photo.closest('.sh-frame,button[data-story-zoom],.zoomwrap .big');
  if(!frame){photo.remove();return}
  const note=document.createElement('p');
  note.textContent='사진을 불러오지 못했어요. 아래 사진 정보에서 원본을 볼 수 있어요.';
  note.style.cssText='margin:0;padding:20px;font-size:15px;background:#eee9df;color:#1c355d';
  frame.replaceWith(note)
 },true)
})();
