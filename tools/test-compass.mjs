// node --test tools/test-compass.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {loadCatalog,englishOverlay} from '../site/compass/catalog.mjs';

function fixture(){
  const source={
    index:{chapters:[{id:'one',t:'하나',no:1,cover:'a',sets:['set1']}],
      sets:{set1:{ch:'one',t:'묶음',cards:['a','b']}},
      cards:{a:{ch:'one',set:'set1',q:'수정 전'},b:{ch:'one',set:'set1'}}},
    'ch-one':{cards:{a:{id:'a',t:'첫 카드',q:'수정 후',kq:'아이 물음',cr:'출처'},b:{id:'b',t:'둘째 카드'}}},
    'hub-graph':{nodes:[],regions:[],edges:[{a:'a',b:'b',why:'왜?'}]},
    'advent-windows':{fixed:[{id:'a',date:'12-01'}],free:['a','b']}
  };
  const build=()=>loadCatalog({json:k=>source[k],text:()=>'',photo:id=>({url:id+'.webp'}),warn:()=>{}});
  return {source,build};
}

test('본문 검수 승인과 되돌리기가 오래된 색인보다 우선한다',async()=>{
  const {source,build}=fixture();
  const [a,b]=(await build()).카드;
  assert.equal(a.물음,'수정 후');
  assert.equal(a['아이에게 묻는 말'],'아이 물음');
  assert.equal(a['이어진 카드'][0].물음,'왜?');
  assert.equal(b['이어진 카드'][0].물음,'');
  source['ch-one'].cards.a.q='수정 전';
  assert.equal((await build()).카드[0].물음,'수정 전');
});

test('공개 카드 추가, 비공개 유지, 묶음 변경과 사진 제한',async()=>{
  const {source,build}=fixture();
  const ix=source.index;
  source['ch-one'].cards.c={id:'c',t:'셋째',compassPhoto:false};
  assert.equal((await build()).카드.length,2);
  ix.cards.c={ch:'one',set:'set1'};
  assert.equal((await build()).갈래[0]['카드 수'],3);
  ix.sets.set2={ch:'one',t:'새 묶음',cards:['c']};
  ix.chapters[0].sets.push('set2');
  ix.cards.c.set='set2';
  const item=(await build()).카드[2];
  assert.equal(item.묶음,'새 묶음');
  assert.equal(item.사진,null);
  assert.equal(item['본문 주소'],'https://christculture.net/#c-c');
});

test('목록이나 본문에서 사라진 카드는 연결·날짜·대표에서도 빠진다',async()=>{
  for(const key of ['index','ch-one']){
    const {source,build}=fixture();
    delete source[key].cards.a;
    const result=await build();
    assert.deepEqual(result.카드.map(c=>c.아이디),['b']);
    assert.equal(result.갈래[0]['대표 카드'],'b');
    assert.deepEqual(result.카드[0]['이어진 카드'],[]);
    assert.deepEqual(result['날짜가 정해진 카드'],[]);
    assert.deepEqual(result['대림절에 먼저 보일 카드'],['b']);
  }
});

test('영어 카드도 두 언어 모두 공개된 ID만 연결한다',async()=>{
  const {source,build}=fixture();
  const en=structuredClone(source);
  en['ch-one'].cards.a={t:'Example',q:'Question?'};
  const overlay=()=>build().then(ko=>englishOverlay(ko,k=>en[k]));
  assert.deepEqual(Object.keys(await overlay()),['a']);
  assert.equal((await overlay()).a['본문 주소'],'https://christculture.net/en/#c-a');
  delete source.index.cards.a;
  assert.equal(await overlay(),null);
});
