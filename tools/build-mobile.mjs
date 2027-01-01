// Supplement the live index with information already in the PC manuscripts.
// Only short labels and credit lines are generated. All media and readers
// stay in their original locations, including the separate reading service.
import {readFileSync, writeFileSync, mkdirSync} from 'node:fs';
const root = new URL('../site/', import.meta.url);
const read = path => readFileSync(new URL(path, root), 'utf8').replace(/^\uFEFF/,'');
const index = JSON.parse(read('data/index.json'));
const credits = {}, deep = {}, photos = {};
const slug = /^[a-z0-9_-]+$/;
for (const {id} of index.chapters) {
  if (!slug.test(id)) continue;
  const {cards} = JSON.parse(read('data/ch-'+id+'.json'));
  for (const [key,c] of Object.entries(cards)) {
    if (!index.cards[key]) continue;
    credits[key] = [c.cr || '',c.cru || ''];
  }
}
const text = s => s?.replace(/<[^>]*>/g,'').replace(/&amp;/g,'&').replace(/&quot;/g,'"').trim();
for (const [id,path] of Object.entries(index.deep)) {
  if (!/^deep\/[\w-]+\.html$/.test(path)) continue;
  try {
    const page=read(path);
    const title = text(page.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)?.[1]);
    const set = text(page.match(/class="lc-set"[^>]*>(.*?)<\//)?.[1])?.replace(/\s*·\s*\d+$/,'');
    const src = page.match(/class="lc-in">\s*<img src="([\w./-]+)"/)?.[1];
    deep[id] = {title,set,cover:src && /^[\w-]+\/[\w.-]+$/.test(src) ? '/deep/'+src : null};
  } catch { console.warn('Missing deep metadata for '+id); }
}
try {
  for (const line of read('img/my/list.txt').split(/\r?\n/)) {
    if (!line.trim() || line.trim().startsWith('#')) continue;
    const [name,credit,url,pos] = line.split('|').map(s=>s.trim());
    const file=/\.(?:jpe?g|png|webp|gif)$/i.test(name) ? name : name+'.jpg';
    const id=file.replace(/\.[^.]+$/,'');
    if (!index.cards[id] || !slug.test(id)) continue;
    const xy=(pos||'').split(/[\s,]+/).map(Number);
    photos[id]={src:'/img/my/'+encodeURIComponent(file),credit:[credit||'사진 출처 미표기',url||''],cv:xy.length===2&&xy.every(v=>v>=0&&v<=100)?xy:[50,30]};
  }
} catch { console.warn('Custom photo list unavailable'); }
mkdirSync(new URL('mobile/',root),{recursive:true});
writeFileSync(new URL('mobile/labels.json',root),JSON.stringify({credits,deep,photos})+'\n');
console.log('Mobile catalogue: '+Object.keys(credits).length+' cards, '+Object.keys(deep).length+' readings');

