// 별도 패키지나 비밀 키 없이, 배포할 공개 자료만 읽는다.
import { readFileSync, writeFileSync, mkdirSync, existsSync, copyFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { loadCatalog, englishOverlay } from '../site/compass/catalog.mjs';

const here=dirname(fileURLToPath(import.meta.url));
const read=f=>readFileSync(f,'utf8').replace(/^\uFEFF/,'');
const hash=f=>createHash('sha256').update(readFileSync(f)).digest('hex').slice(0,20);

export async function buildCompass(site=join(here,'../site')) {
  const target=join(site,'compass/live');
  const small=JSON.parse(read(join(here,'compass-thumbnails.json')));
  const ignore=new Set(read(join(site,'.assetsignore')).split(/\r?\n/).map(s=>s.trim().replace(/^\//,'')));
  const remote=JSON.parse(read(join(here,'compass-files.json')));
  const available=f=>!ignore.has(f)&&(Object.hasOwn(remote,f)||existsSync(join(site,f)));
  const json=(name,dir='data')=>JSON.parse(read(join(site,dir,name+'.json')));
  mkdirSync(target,{recursive:true});
  const catalog=await loadCatalog({
    json, text:file=>read(join(site,file)),
    photo(id,own) {
      const custom=!!own && available('img/my/'+own.file);
      const file=custom?'img/my/'+own.file:'img/c/'+id+'.webp';
      if (!available(file)) { console.warn('사진 없음 '+id); return null }
      const ver=remote[file]||hash(join(site,file));
      const result={url:'../'+file+'?v='+ver,custom};
      // D6의 기존 섬네일은 원본이 동일할 때만 쓴다. 교체되면 새 실제 사진을 바로 사용한다.
      const thumb=join(site,'compass/작은사진',id+'.webp');
      if (!custom && ver===small[id] && (remote[file] || existsSync(thumb))) {
        const out=id+'-'+ver+'.webp';
        if (existsSync(thumb)) copyFileSync(thumb,join(target,out));
        result.small='live/'+out;
      }
      return result;
    }
  });
  const english=join(site,'en/data/index.json');
  if (existsSync(english)) {
    const en=await englishOverlay(catalog,key=>available('en/data/'+key+'.json')?json(key,'en/data'):null);
    if (en) {
      writeFileSync(join(target,'en.json'),JSON.stringify(en));
      catalog.english=true;
    }
  }
  writeFileSync(join(target,'catalog.json'),JSON.stringify(catalog));
  console.log('그림 나침반',catalog.갈래.length,'갈래',catalog.카드.length,'장',catalog.카드.filter(c=>c.사진).length,'사진');
  return catalog;
}
if (process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)) await buildCompass();
